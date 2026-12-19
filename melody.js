// Single-line transcription. Store concert MIDI and eighth-note units in 4/4.
// Written pitch, diagrams and the playback voice follow the current sax.
const Melody=(()=>{
  const storage='sax-studio-melodies-v1';
  const types={1:'eighth',2:'quarter',3:'quarter',4:'half',6:'half',8:'whole'};
  const horn=()=>Number($('horn').value);
  const beats=n=>n/2+(n===2?' beat':' beats');
  const fit=m=>m<58?m+12*Math.ceil((58-m)/12):m>90?m-12*Math.ceil((m-90)/12):m;
  let draft=null, tempo=80, clicks=false;

  // The live trail and score use the same accepted notes. Keep spans only,
  // so a long take never has to reprocess previous microphone frames.
  function capture(bpm){
    const unit=30000/bpm, stable=[];
    let active;
    function add(time,midi){
      if(midi==null||time<0)return;
      const gap=time-(active?.last??-Infinity);
      if(gap<115 && Math.abs(midi-active.m)<.68){
        active.last=time;
      }else{
        active={m:Math.round(midi),start:time,last:time};
      }
      if(active.last-active.start<Math.min(90,unit*.36))return;
      const prev=stable.at(-1);
      if(prev?.m===active.m && active.start-prev.last<125)prev.last=time;
      else stable.push(active);
      return active.m;
    }
    return {add,stable,score:()=>quantize(stable,unit)};
  }
  function transcribe(frames,bpm){
    const take=capture(bpm);
    for(const f of frames)take.add(f.time,f.midi);
    return take.score();
  }
  function quantize(stable,unit){
    if(!stable.length)return [];
    // Snap absolute boundaries, so rounding errors never accumulate over a song.
    const out=[];
    let cursor=Math.floor(Math.round(stable[0].start/unit)/8)*8;
    stable.forEach((s,i)=>{
      const next=stable[i+1];
      const start=Math.max(cursor,Math.round(s.start/unit));
      const end=next && next.start-s.last<unit*.62?next.start:s.last+32;
      if(start>cursor)out.push({m:null,n:start-cursor});
      cursor=Math.max(start+1,Math.round(end/unit));
      out.push({m:s.m,n:cursor-start});
    });
    return out;
  }

  function transpose(events,offset){
    const raw=events.map(e=>e.m===null?null:e.m+offset);
    const notes=raw.filter(m=>m!==null);
    if(!notes.length)return {notes:raw,shift:0,folded:false};
    const lo=Math.min(...notes),hi=Math.max(...notes);
    const shift=lo<58?fit(lo)-lo:hi>90?fit(hi)-hi:0;
    const folded=lo+shift<58||hi+shift>90;
    return {shift,folded,notes:raw.map(m=>m===null?null:fit(m+shift))};
  }
  function matches(events,offset){
    const weights=Array(12).fill(0),home=weights.slice();
    const sounded=events.filter(e=>e.m!==null);
    for(const e of sounded)weights[e.m%12]+=e.n;
    const distinct=weights.filter(Boolean).length;
    if(distinct<3)return [];
    home[sounded.at(-1).m%12]+=.09;
    home[sounded[0].m%12]+=.04;
    const total=weights.reduce((a,b)=>a+b);
    const options=[];
    for(const k of SongAnalysis.rank(weights,Array(12).fill(0),[],[],home)){
      const type=k.minor?'Natural minor':'Major';
      const heard=patterns[type].map(d=>weights[(k.root+d)%12]);
      const count=heard.filter(Boolean).length;
      if(heard.reduce((a,b)=>a+b)<total*.85||count<Math.ceil(distinct*.8))continue;
      options.push({root:(k.root+offset)%12,type,concert:k.root,count,distinct});
    }
    // Prefer scales that explain every pitch. Keep the musical ranking for ties.
    return options.sort((a,b)=>b.count-a.count).slice(0,3);
  }
  function suggestion(events,offset){return matches(events,offset)[0]||null}

  // The score and MusicXML share duration splitting and bar boundaries.
  function barLength(meter='4/4'){
    const [top,bottom]=meter.split('/').map(Number);
    return top*8/bottom;
  }
  function measures(events,notes,meter='4/4'){
    const width=barLength(meter);
    const bars=[];
    let tick=0;
    events.forEach(({n},i)=>{
      let left=n;
      while(left){
        if(tick%width===0)bars.push([]);
        const size=[8,6,4,3,2,1].find(k=>k<=left && k<=width-tick%width);
        const m=notes[i];
        bars.at(-1).push({i,m,n:size,from:m!==null&&left<n,to:m!==null&&size<left});
        tick+=size;
        left-=size;
      }
    });
    return bars;
  }
  function xml(bars,bpm,offset,meter='4/4',title=''){
    const [top,bottom]=meter.split('/');
    const escaped=title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const transpose=({2:1,9:5,14:8,21:12})[offset];
    const part=bars.map((bar,i)=>{
      const header=i?'':`<attributes><divisions>2</divisions><key><fifths>0</fifths></key>
        <time><beats>${top}</beats><beat-type>${bottom}</beat-type></time><clef><sign>G</sign><line>2</line></clef>
        <transpose><diatonic>-${transpose%7}</diatonic><chromatic>-${offset%12}</chromatic>${offset>=12?'<octave-change>-1</octave-change>':''}</transpose></attributes>
        <direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`;
      const body=bar.map(({m,n,from,to})=>{
        const name=m===null?'':pitch(m);
        const alter=name.includes('♯')?1:name.includes('♭')?-1:0;
        const value=m===null?'<rest/>':`<pitch><step>${name[0]}</step><alter>${alter}</alter><octave>${name.at(-1)}</octave></pitch>`;
        const ties=kind=>(from?`<${kind} type="stop"/>`:'')+(to?`<${kind} type="start"/>`:'');
        return `<note>${value}<duration>${n}</duration>${ties('tie')}<type>${types[n]}</type>${n===3||n===6?'<dot/>':''}${from||to?'<notations>'+ties('tied')+'</notations>':''}</note>`;
      }).join('');
      const incomplete=bar.reduce((a,e)=>a+e.n,0)<barLength(meter);
      return `<measure number="${i+1}"${incomplete?' implicit="yes"':''}>${header}${body}</measure>`;
    }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">${title?'<movement-title>'+escaped+'</movement-title>':''}<part-list><score-part id="P1"><part-name>Saxophone</part-name></score-part></part-list><part id="P1">${part}</part></score-partwise>`;
  }

  function glyph({m,n,from,to},cancel){
    const dotted=n===3||n===6;
    const dot=y=>dotted?`<circle cx="13" cy="${y}" r="1.9"/>`:'';
    if(m===null){
      const rest=n>=4?`<rect x="-6" y="${n===8?42:47}" width="12" height="5"/>`:
        n===1?'<circle cx="-4" cy="45" r="3"/><path d="M-5 47 Q0 49 6 43 L-2 64" fill="none" stroke="currentColor" stroke-width="2.6"/>':
        '<path d="M-4 35 L5 46 L0 52 L6 60 Q-6 55 0 68 Q-12 56 2 57 L-5 49 L0 44 Z"/>';
      return rest+dot(48);
    }
    const name=pitch(m),step='CDEFGAB'.indexOf(name[0])+(+name.at(-1)-4)*7;
    const y=82-step*5,dir=y>=52?1:-1,tip=y-30*dir;
    let g='';
    for(let l=82;l<=y;l+=10)g+=`<path d="M-11 ${l}h22" stroke="currentColor"/>`;
    for(let l=22;l>=y;l-=10)g+=`<path d="M-11 ${l}h22" stroke="currentColor"/>`;
    if(name.length>2||cancel)g+=`<text x="-21" y="${y+6}" font-size="18">${cancel?'♮':name[1]}</text>`;
    g+=`<ellipse cy="${y}" rx="6" ry="4" transform="rotate(-20 0 ${y})" fill="${n>=4?'#101931':'currentColor'}" stroke="currentColor" stroke-width="2"/>`+dot(y-3);
    if(n<8)g+=`<path stroke="currentColor" stroke-width="1.7" d="M${dir*5.5} ${y}V${tip}"/>`;
    if(n===1)g+=`<path d="M${dir*5.5} ${tip}q15 ${12*dir} 6 ${21*dir}q5 ${-9*dir} -6 ${-13*dir}"/>`;
    if(from||to)g+=`<path d="${from?`M-24 ${y+dir*11} Q-14 ${y+dir*14} -6 ${y+dir*7}`:''} ${to?`M6 ${y+dir*7} Q14 ${y+dir*14} 24 ${y+dir*11}`:''}" stroke="currentColor" fill="none" stroke-width="2"/>`;
    return g;
  }

  function measure(bar,index){
    const [top,bottom]=draft.meter.split('/');
    const width=55+Math.max(4,bar.length)*64,cell=(width-55)/bar.length;
    const altered=new Set();
    const tiles=bar.map(({i,m,n,from})=>`<button class="hm-note" data-i="${i}" aria-label="${m===null?'Rest':pitch(m)}, ${beats(n)}">
      <strong>${m===null?'Rest':pitch(m)}</strong><small>${from?'tie · ':''}${beats(n)}</small>
      ${m===null?'<span>–</span>':`<svg viewBox="0 0 220 410" aria-hidden="true">${diagram(fing(m,false))}</svg>`}</button>`).join('');
    const symbols=bar.map((e,j)=>{
      const name=e.m===null?'':pitch(e.m),line=name[0]+name.at(-1);
      const cancel=name.length===2&&altered.has(line);
      if(name.length>2)altered.add(line);
      else altered.delete(line);
      return `<g data-i="${e.i}" transform="translate(${55+cell*(j+.5)},0)">${glyph(e,cancel)}</g>`;
    }).join('');
    return `<div class="hm-bar"><div style="min-width:${Math.max(260,bar.length*65+55)}px">
      <svg class="hm-staff" viewBox="0 0 ${width} 110" aria-hidden="true">
      <path d="M0 32H${width}M0 42H${width}M0 52H${width}M0 62H${width}M0 72H${width}M${width-1} 32v40" stroke="#7588a9" fill="none"/>
      <text x="4" y="19" fill="#aebfde" font-size="13">Bar ${index+1}</text>
      <text x="2" y="67" font-size="51" font-family="serif">𝄞</text>
      <text x="34" y="49" font-weight="bold" font-size="19" text-anchor="middle" transform="translate(7 0)">${top}<tspan x="34" dy="19">${bottom}</tspan></text>${symbols}</svg>
      <div class="hm-tiles" style="padding-left:${5500/width}%">${tiles}</div></div></div>`;
  }

  function saved(){
    const list=JSON.parse(localStorage.getItem(storage)||'[]');
    return list.filter(s=>s && typeof s.name==='string' &&
      (s.meter===undefined||typeof s.meter==='string'&&/^(?:[1-9]|1[0-2])\/(?:2|4|8)$/.test(s.meter)) && Number.isInteger(s.bpm) &&
      s.bpm>=50&&s.bpm<=150&&Array.isArray(s.events)&&s.events.length>0&&s.events.length<=5000&&
      s.events.every(e=>e && (e.m===null||Number.isInteger(e.m)&&e.m>=20&&e.m<=112) &&
        Number.isInteger(e.n)&&e.n>0&&e.n<=4000) && s.events.reduce((t,e)=>t+e.n,0)<20000);
  }

  function open(root){
    let recording=false, playing=false, take, startTime, meter;
    let selected=-1, page=0, speed=1, loop=false, first=1, last=1, bars=[], written, key;
    let notice='', failed=false, choices=[], choice=0, undo=null;
    const get=id=>root.querySelector('#hm'+id);
    const say=text=>{notice=text;if(get('Notice'))get('Notice').textContent=text};
    let importer;
    function closeImport(){
      importer?.cancel();importer=null;
      get('Picker')?.remove();
      if(get('Editor'))get('Editor').hidden=false;
    }
    function showImport(file){
      if(playing||recording)return;
      if(!importer){
        halt();
        get('Editor').hidden=true;
        const host=document.createElement('div');
        host.id='hmPicker';host.className='hm-card';
        root.append(host);
        importer=MusicXML.picker(host,score=>{
          const previous=draft;
          load(score.events,score.bpm,score.title,null,score.meter,true);
          if(previous)undo={label:'import',snapshot:previous};
          tempo=score.bpm;
          notice=score.warnings.join(' ');
          render();
        },closeImport);
      }
      if(file)importer.file(file);
      else importer.browse('muse');
    }
    function load(events,bpm,name='',id=null,meter='4/4',sheet=false){
      draft={events,bpm,name,id,meter,sheet};
      choice=0;undo=null;
      selected=-1; page=0; speed=1; loop=false; first=1;last=Math.ceil(events.reduce((a,e)=>a+e.n,0)/barLength(meter));
      notice='';failed=false;
    }
    function library(box,show){
      box.replaceChildren();
      const heading=document.createElement('h3');
      heading.textContent='Saved melodies';
      box.append(heading);
      let list;
      try{list=saved()}catch{box.append('Local storage unavailable.');return}
      if(!list.length)box.append('Save a draft from Melody to play it again here.');
      list.forEach((s,i)=>{
        const row=document.createElement('div'),pick=document.createElement('button'),remove=document.createElement('button');
        pick.textContent=s.name+' · '+s.bpm+' BPM';
        pick.onclick=()=>{load(s.events,s.bpm,s.name,s.id,s.meter,s.sheet);tempo=s.bpm;show()};
        remove.textContent='Remove';
        remove.onclick=()=>{
          if(!confirm('Remove “'+s.name+'” from this device?'))return;
          list.splice(i,1);
          try{localStorage.setItem(storage,JSON.stringify(list));library(box,show)}
          catch{remove.textContent='Remove failed'}
        };
        row.append(pick,remove);box.append(row);
      });
    }
    function save(){
      draft.name=get('Name').value.trim()||'Melody '+new Date().toLocaleString();
      draft.id=draft.id||Date.now();
      try{
        localStorage.setItem(storage,JSON.stringify([draft,...saved().filter(s=>s.id!==draft.id)]));
        get('Name').value=draft.name;
        if(get('Title'))get('Title').textContent=draft.name;
        say('Saved on this device. Open Saved to play it again.');
      }catch{say('Could not save locally. Export the sheet to keep it.')}
    }
    function remember(label){
      undo={label,snapshot:{...draft,events:draft.events.slice()}};
    }
    function record(){
      halt();
      recording=true;failed=false;notice='';take=capture(tempo);startTime=null;
      root.innerHTML=`<div class="hm-card hm-capture">
        <div class="hm-kicker" id="hmStatus">Starting microphone…</div>
        <div class="hm-stage">
          <div class="hm-wheel">
            <svg viewBox="0 0 360 360" aria-hidden="true">${SongKey.pitchWheel()}</svg>
            <div class="hm-center"><span id="hmCaption">Ready</span><strong id="hmLive">–</strong><span id="hmConcert">${tempo} BPM</span></div>
          </div>
          <div class="hm-monitor">
            <div id="hmPulse">${[1,2,3,4].map(n=>'<b>'+n+'</b>').join('')}</div>
            <div class="hm-trail-head">Written notes <span id="hmCount">0</span></div>
            <div id="hmTrail" aria-label="Recent written notes"><span>Hum after four clicks</span></div>
            <div id="hmInput" class="mic-input" hidden></div>
            <div class="hm-line"><button id="hmStop" data-hm="stop">■ Stop</button>
              <button id="hmRetry" data-hm="retry" hidden>Retry mic</button></div>
            <p>Leave a small gap between repeated notes.</p>
          </div>
        </div></div>`;
      meter=Listening.levelMeter('hm',get('Stop'));
      const step=60000/tempo,offset=horn(),sectors=root.querySelectorAll('[data-pc]');
      let lastTick=-Infinity,live=null,heardAt=-Infinity,low=Infinity,high=-Infinity,shift=0;
      function display(m){
        live=m;
        const note=m===null?null:fit(m+offset+shift);
        get('Caption').textContent='Written';
        get('Live').textContent=note===null?'–':pitch(note);
        get('Concert').textContent=note===null?'Listening':'Concert '+pitch(m);
        for(const el of sectors)el.classList.toggle('hm-on',note!==null && +el.dataset.pc===note%12);
      }
      function trail(m){
        low=Math.min(low,m);high=Math.max(high,m);
        // Apply the same octave adjustment as the final score as range expands.
        shift=transpose([{m:low},{m:high}],offset).shift;
        const strip=get('Trail');
        const recent=take.stable.slice(-16);
        strip.innerHTML=recent.map(s=>`<b>${pitch(fit(s.m+offset+shift))}</b>`).join('');
        strip.scrollLeft=strip.scrollWidth;
        get('Count').textContent=take.stable.length;
      }
      Listening.start(()=>{
        meter.show();
        startTime=performance.now()+4*step;
      },(sample,now)=>{
        const time=now-startTime, tick=Math.floor(time/step);
        if(tick>=-4 && tick!==lastTick){
          lastTick=tick;
          const count=(tick+4)%4;
          get('Status').textContent=tick<0?'Count in · Get ready':'Recording · Bar '+(1+Math.floor(tick/4));
          [...get('Pulse').children].forEach((el,i)=>el.classList.toggle('hm-on',i===count));
          if(tick<0||clicks)sound(0,true,count===0);
          if(tick<0)get('Live').textContent=count+1;
          if(!tick){display(null);get('Trail').firstChild.textContent='Hum now'}
        }
        if(time<0)return;
        const midi=sample&&sample.confidence>=.8?sample.midi-Tuning.offset:null;
        const count=take.stable.length;
        const m=take.add(time,midi);
        if(m!==undefined){
          heardAt=time;
          if(count!==take.stable.length)trail(m);
          if(m!==live)display(m);
        }else if(live!==null && time-heardAt>190)display(null);
        if(time>=600000)finish('Ten minutes captured. Save this draft before starting another.');
      },msg=>finish(msg,true),{meter,session:{source:'Key Finder'}});
    }
    function finish(message='',error=false){
      Listening.stop();meter.hide();recording=false;
      const events=take.score();
      take=null;
      if(events.length)load(events,tempo);
      failed=error;
      notice=message||(!events.length?'No clear notes yet. Hum a little closer after the count-in.':'');
      render();
    }
    function stop(){
      closeImport();halt();
      if(recording)finish();
      if(playing){playing=false;selected=-1;render()}
    }
    function play(){
      halt();
      playing=true;selected=-1;
      const section=loop?bars.slice(first-1,last):bars;
      const sequence=[];
      section.forEach((bar,j)=>bar.forEach(e=>{
        const tail=sequence.at(-1);
        if(tail&&tail.i===e.i)tail.n+=e.n;
        else sequence.push({...e,bar:j+(loop?first-1:0)});
      }));
      page=Math.floor(sequence[0].bar/4);
      render();
      function run(){
        playPhrase(sequence.map(e=>e.m),i=>sequence[i].n*30/draft.bpm/speed,i=>{
          const e=sequence[i];
          selected=e.i;
          const next=Math.floor(e.bar/4);
          if(next!==page){page=next;drawBars()}
          mark();
        },ok=>{
          if(ok!==false&&loop&&playing){run();return}
          playing=false;selected=-1;render();
        });
      }
      run();
    }
    function mark(){
      root.querySelectorAll('[data-i]').forEach(el=>el.classList.toggle('hm-on',Number(el.dataset.i)===selected));
      if(playing){
        const tile=root.querySelector('.hm-note.hm-on');
        if(tile){
          const box=tile.closest('.hm-bar');
          const x=tile.getBoundingClientRect().left-box.getBoundingClientRect().left;
          if(x<0||x+tile.clientWidth>box.clientWidth)box.scrollLeft+=x-box.clientWidth/2+tile.clientWidth/2;
        }
      }
    }
    function drawBars(){
      get('Sheet').innerHTML=bars.slice(page*4,page*4+4).map((b,i)=>measure(b,page*4+i)).join('');
      get('Position').textContent='Bars '+(page*4+1)+'–'+Math.min(page*4+4,bars.length)+' of '+bars.length;
      get('Prev').disabled=page===0||playing;
      get('Next').disabled=(page+1)*4>=bars.length||playing;
      mark();
    }
    function editor(){
      const e=draft.events[selected],m=written.notes[selected];
      get('Edit').hidden=!e||playing;
      if(!e||playing)return;
      get('Edit').innerHTML=`<div class="hm-line">
        <label>Written note<select id="hmPitch"><option value="">Rest</option>${range(58,90).map(v=>`<option value="${v}" ${v===m?'selected':''}>${pitch(v)}</option>`).join('')}</select></label>
        <label>Length<select id="hmLength">${[...new Set([...range(1,8),e.n])].map(n=>`<option value="${n}" ${n===e.n?'selected':''}>${beats(n)}</option>`).join('')}</select></label>
        <button data-hm="insert">+ Note</button><button data-hm="delete" ${draft.events.length===1?'disabled':''}>Delete</button>
        <button data-hm="done">Done</button></div>
        <div class="hm-line"><button data-hm="before" ${selected===0?'disabled':''}>Trim before</button>
        <button data-hm="after" ${selected===draft.events.length-1?'disabled':''}>Trim after</button></div>`;
    }
    function scalePanel(disabled){
      if(!key){
        const few=new Set(written.notes.filter(m=>m!==null).map(m=>m%12)).size<3;
        return `<p class="hm-tip">${few?'Hum at least three different notes to compare scales.':'No clear major or minor match. Try a phrase that ends on the home note.'}</p>`;
      }
      const name=(root,k)=>scaleRoot(root,k.type)+(k.type==='Major'?' major':' minor');
      const options=choices.map((k,i)=>`<button data-hm="choose" data-option="${i}" aria-pressed="${i===choice}" ${disabled}>${name(k.root,k)}<small>Concert ${name(k.concert,k)}</small></button>`).join('');
      const scale=patterns[key.type].map(n=>60+key.root+n);
      const heard=new Set(written.notes.filter(m=>m!==null).map(m=>m%12));
      const labels=spellScale(scale,key.type).map((s,i)=>{
        const hit=heard.has(scale[i]%12);
        return `<b class="${hit?'hm-hit':''}" aria-label="${s.slice(0,-1)}${hit?', heard':''}">${s.slice(0,-1)}</b>`;
      }).join('');
      return `<div class="hm-tip">
        <div class="hm-tools"><strong>Possible scales · Written</strong><span>${key.count} of ${key.distinct} pitches fit</span></div>
        <div class="hm-choices">${options}</div>
        <div class="hm-tools"><div class="hm-pitches">${labels}</div><button data-hm="scale" ${disabled}>Explore scale →</button></div>
        <p>Gold marks notes you played. ${choices.length>1?'More than one scale could fit. Tap a match to compare.':''}</p></div>`;
    }
    function render(){
      if(recording)return;
      closeImport();
      root.innerHTML=`<input type="file" hidden id="hmFile" accept=".musicxml,.xml,.mxl,application/xml,text/xml,application/vnd.recordare.musicxml,application/vnd.recordare.musicxml+xml">
        <div id="hmEditor"><div class="hm-card hm-intro">
        <div><div class="hm-kicker">Melody · 4/4</div><h3>Hum a melody</h3>
        <p>Hum one note at a time after four clicks. Tap Stop to see your sax notes and fingerings.</p></div>
        <div class="hm-setup">
        <div class="hm-line"><button data-hm="slower" aria-label="Decrease tempo">−</button>
        <strong id="hmTempo">${tempo} BPM</strong><button data-hm="faster" aria-label="Increase tempo">+</button>
        <button data-hm="clicks" title="Keep clicking while you hum" aria-pressed="${clicks}">Beat ${clicks?'on':'off'}</button></div>
        <div class="hm-line"><button class="hm-main" data-hm="record">● ${failed?'Retry mic':draft?'Try again':'Record melody'}</button>
        ${draft?'<button data-hm="discard">Discard</button>':'<button data-hm="demo">Try example</button>'}</div></div></div>
        <div id="hmNotice" role="status"></div></div>`;
      if(draft?.sheet){
        const head=root.querySelector('.hm-intro');
        head.className='hm-tools hm-score-head';
        head.innerHTML=`<h3 id="hmTitle"></h3><div class="hm-line hm-setup">
          <button data-hm="slower" aria-label="Decrease tempo">−</button><strong>${draft.bpm} BPM</strong>
          <button data-hm="faster" aria-label="Increase tempo">+</button><button data-hm="discard">Discard</button></div>`;
        get('Title').textContent=draft.name||'New melody';
      }
      get('File').onchange=e=>{
        const file=e.target.files[0];
        e.target.value='';
        if(file)showImport(file);
      };
      say(notice);
      if(undo && !playing)get('Notice').insertAdjacentHTML('beforeend',`<button data-hm="undo">Undo ${undo.label}</button>`);
      root.querySelectorAll('.hm-setup button').forEach(b=>b.disabled=playing);
      if(!draft){
        get('Editor').insertAdjacentHTML('beforeend',`<div class="hm-card hm-build">
          <div><div class="hm-kicker">Sheet music</div><h3>Build a melody</h3>
          <p>Open a score from Files, browse online or begin with a single note.</p></div>
          <div class="hm-line"><button data-hm="import">Import MusicXML</button>
          <button data-hm="browse">Browse scores</button><button data-hm="new">+ New melody</button></div></div>`);
        get('Editor').insertAdjacentHTML('beforeend','<p class="hm-help">The beat flashes while you hum. Turn Beat on for audible clicks throughout. For best results, use headphones with the beat on.</p>');
        return;
      }
      const {events,bpm}=draft;
      written=transpose(events,horn());
      bars=measures(events,written.notes,draft.meter);
      choices=matches(events,horn());
      if(choice>=choices.length)choice=0;
      key=choices[choice];
      page=Math.min(page,Math.floor((bars.length-1)/4));
      last=Math.max(1,Math.min(last,bars.length));first=Math.min(first,last);
      const disabled=playing?'disabled':'';
      const barOptions=value=>bars.map((_,i)=>`<option ${value===i+1?'selected':''}>${i+1}</option>`).join('');
      const hint=written.folded?'Some notes moved by octaves to fit your sax.':written.shift?'Shifted '+Math.abs(written.shift/12)+' octave(s) '+(written.shift>0?'up':'down')+' to fit your sax.':'';
      get('Editor').insertAdjacentHTML('beforeend',`<div class="hm-card">
        <div class="hm-tools"><div><h3>Written melody</h3><p>${events.filter(e=>e.m!==null).length} notes · ${draft.meter} · ${bpm} BPM · Tap a note to hear or edit it. ${hint}</p></div>
        <div class="hm-line"><button class="hm-main" data-hm="play" aria-pressed="${playing}">${playing?'■ Stop':'▶ Play'}</button>
        <select id="hmSpeed" aria-label="Playback speed" ${disabled}>${[1,.75,.5].map(v=>`<option value="${v}" ${v===speed?'selected':''}>${v*100}%</option>`).join('')}</select>
        <button data-hm="loop" aria-pressed="${loop}" ${disabled}>Loop</button></div></div>
        ${draft.sheet?'':scalePanel(disabled)}
        ${loop?`<div class="hm-line">From bar <select id="hmFirst" aria-label="First bar" ${disabled}>${barOptions(first)}</select> to <select id="hmLast" aria-label="Last bar" ${disabled}>${barOptions(last)}</select></div>`:''}
        <div class="hm-line" ${bars.length<=4?'hidden':''}><button id="hmPrev" data-hm="prev" aria-label="Previous bars">←</button><strong id="hmPosition"></strong><button id="hmNext" data-hm="next" aria-label="Next bars">→</button></div>
        <div id="hmEdit" hidden></div><div id="hmSheet"></div>
        ${draft.sheet?scalePanel(disabled):''}
        <div class="hm-line hm-save"><input id="hmName" aria-label="Melody title" maxlength="60" placeholder="Name this melody">
        <button data-hm="save">Save</button><button data-hm="export">Export MusicXML</button>
        <button data-hm="import" ${disabled}>Import MusicXML</button><button data-hm="browse" ${disabled}>Browse scores</button></div>
        <p>Draft rhythm rounds to half beats. Save keeps notes and timing on this device. No voice recording is saved.</p></div>`);
      get('Name').value=draft.name;
      get('Name').oninput=e=>{
        draft.name=e.target.value;
        if(get('Title'))get('Title').textContent=draft.name||'New melody';
      };
      drawBars();editor();
    }

    function edit(){
      choice=0;undo=null;notice='';
      render();
      page=Math.floor(bars.findIndex(b=>b.some(e=>e.i===selected))/4);
      drawBars();
      halt();
      const m=written.notes[selected];
      if(m!=null)sound(m);
    }
    root.onchange=e=>{
      const value=+e.target.value;
      switch(e.target.id){
        case 'hmPitch':{
          const note=draft.events[selected];
          const delta=note.m===null?written.shift:written.notes[selected]-note.m-horn();
          note.m=value?value-horn()-delta:null;
          edit();break;
        }
        case 'hmLength':draft.events[selected].n=value;edit();break;
        case 'hmSpeed':speed=value;break;
        case 'hmFirst':first=value;last=Math.max(last,value);render();break;
        case 'hmLast':last=value;first=Math.min(first,value);render();break;
      }
    };
    root.onclick=e=>{
      const b=e.target.closest('[data-hm],[data-i]');
      if(!b)return;
      if(b.hasAttribute('data-i')){
        if(playing)return;
        selected=+b.dataset.i;mark();editor();
        halt();
        if(written.notes[selected]!==null)sound(written.notes[selected]);
        if(get('Edit').getBoundingClientRect().top<90)get('Edit').scrollIntoView({block:'center'});
        return;
      }
      switch(b.dataset.hm){
        case 'slower':case 'faster':
          tempo=Math.max(50,Math.min(150,(draft?.sheet?draft.bpm:tempo)+(b.dataset.hm==='slower'?-5:5)));
          if(draft?.sheet)draft.bpm=tempo;
          render();break;
        case 'clicks':clicks=!clicks;render();break;
        case 'import':get('File').click();break;
        case 'browse':showImport();break;
        case 'new':
          halt();load([{m:60-horn(),n:2}],tempo,'',null,'4/4',true);
          selected=0;render();get('Edit').scrollIntoView({block:'center'});break;
        case 'record':record();break;
        case 'discard':
          halt();remember('discard');draft=null;notice='Draft discarded. ';failed=false;render();break;
        case 'undo':{
          const old=undo.snapshot;
          load(old.events,old.bpm,old.name,old.id,old.meter,old.sheet);tempo=old.bpm;render();break;
        }
        case 'before':case 'after':{
          halt();remember('trim');
          draft.events=b.dataset.hm==='before'?draft.events.slice(selected):draft.events.slice(0,selected+1);
          selected=-1;choice=page=0;loop=false;first=1;last=Infinity;
          notice='Melody trimmed. ';render();break;
        }
        case 'choose':choice=+b.dataset.option;render();break;
        case 'retry':stop();record();break;
        case 'stop':stop();break;
        case 'demo':
          load([[60,2],[62,2],[64,2],[67,2],[69,3],[67,1],[64,2],[null,2],
            [65,2],[64,2],[62,4],[60,6],[null,2]].map(([m,n])=>({m:m===null?null:m-14,n})),tempo,'First steps');
          render();break;
        case 'play':if(playing)stop();else play();break;
        case 'loop':loop=!loop;render();break;
        case 'prev':case 'next':page+=b.id==='hmNext'?1:-1;selected=-1;drawBars();editor();break;
        case 'done':selected=-1;editor();mark();break;
        case 'insert':draft.events.splice(selected+1,0,{m:draft.events[selected].m,n:2});selected++;edit();break;
        case 'delete':draft.events.splice(selected,1);selected=Math.min(selected,draft.events.length-1);edit();break;
        case 'save':save();break;
        case 'export':{
          const file=new Blob([xml(bars,draft.bpm,horn(),draft.meter,draft.name)],{type:'application/vnd.recordare.musicxml+xml'});
          const a=document.createElement('a');
          a.href=URL.createObjectURL(file);a.download=(draft.name||'Sax Studio melody')+'.musicxml';
          document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);break;
        }
        case 'scale':
          navigateToTab('Scales');$('root').value=key.root;$('scale').value=key.type;regenerate();break;
      }
    };
    return {render,stop,library};
  }
  return {open,capture,transcribe,transpose,suggestion,matches,measures,xml};
})();
