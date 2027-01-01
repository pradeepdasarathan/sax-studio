// Single-line transcription. Store concert MIDI with lengths in eighth-note units.
// Written pitch, diagrams and the playback voice follow the current sax.
const Melody=(()=>{
  const storage='sax-studio-melodies-v1';
  const types={.25:'32nd',.5:'16th',.75:'16th',1:'eighth',1.5:'eighth',2:'quarter',3:'quarter',4:'half',6:'half',8:'whole'};
  const horn=()=>Number($('horn').value);
  function beats(n){
    const fraction=({[1/3]:'⅙',[2/3]:'⅓',[4/3]:'⅔'})[n];
    return (fraction||Number((n/2).toFixed(3)))+(n===2||fraction?' beat':' beats');
  }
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
  const sizes=[8,6,4,3,2,1.5,1,.75,.5,.25];
  const dottedSize=n=>[6,3,1.5,.75].includes(n);
  const articulations=['staccato','staccatissimo','tenuto','accent','strong-accent'];
  function meterLabel(score){
    return score.free?'Free meter':score.layout?.some(b=>b.meter!==score.meter)?'Mixed meter':score.meter;
  }
  const grid=n=>Math.round(n*5040)/5040;
  const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const divisions=10080,units=n=>Math.round(n*divisions/2);
  const noteMarks=[...articulations,'starts','velocity','lyrics','ornament','arpeggiate'];
  const endMarks=['stops','fermata','breath-mark','caesura'];
  // Convert the concert signature back to written fifths, avoiding double sharps.
  function signature(fifths,offset){
    if(fifths==null)return 0;
    const f=fifths+offset*7;
    return ((f+5)%12+12)%12-5;
  }
  function accidental(step,f){
    return (f>0?'FCGDAEB':'BEADGCF').slice(0,Math.abs(f)).includes(step)?Math.sign(f):0;
  }
  function spelled(m,f){
    if(!f)return pitch(m);
    const natural=[0,2,4,5,7,9,11],letters='CDEFGAB';
    for(let i=0;i<7;i++){
      const a=accidental(letters[i],f);
      if((m-natural[i]-a)%12===0)return letters[i]+(a>0?'♯':a<0?'♭':'')+(Math.floor((m-a)/12)-1);
    }
    const names=f<0?['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B']:['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
    return names[m%12]+(Math.floor(m/12)-1);
  }
  function measures(events,notes,meter='4/4',score={}){
    const bars=[],layout=score.layout||[],directions=score.directions||[];
    const pitched=events.findIndex(e=>e.m!=null);
    const offset=pitched<0?0:((notes[pitched]-events[pitched].m)%12+12)%12;
    let tick=0,room=0,bar,di=0;
    events.forEach((event,i)=>{
      const {n}=event,m=notes[i];
      let left=n,piece=0,part=event.pieces?.[0]?.n;
      while(left>0){
        if(!room){
          const spec=layout[bars.length];
          const meterHere=spec?.meter||bars.at(-1)?.meter||meter;
          room=spec?.n||barLength(meterHere);
          bar=Object.assign([],{...spec,meter:meterHere,start:tick,free:!!score.free,directions:[],
            key:signature(spec?.fifths,offset),offset});
          bars.push(bar);
          while(di<directions.length && directions[di].at<grid(tick+room))
            bar.directions.push(directions[di++]);
        }
        const available=Math.min(left,room,part||Infinity);
        const ratio=event.pieces?.[piece]?.ratio||event.ratio;
        const nominal=ratio?available*ratio.actual/ratio.normal:available;
        const exact=ratio?.printed||sizes.find(k=>Math.abs(k-nominal)<.0002);
        // Preserve the performed duration separately from the printed note value.
        const irregular=ratio||!Number.isInteger(available*4);
        const size=irregular?available:sizes.find(k=>k<=available);
        if(!size||size<1/5040)throw Error('Invalid note duration');
        const from=m!==null&&left<n,to=m!==null&&size<left;
        const e={i,m,n:size,from,to,at:tick};
        if(irregular){
          e.printed=exact||sizes.find(k=>k<=nominal)||.25;
          if(exact&&ratio)e.ratio=ratio;
          else{
            const gcd=(a,b)=>b?gcd(b,a%b):a;
            const a=units(e.printed),b=units(size),div=gcd(a,b);
            if(a!==b)e.ratio={actual:a/div,normal:b/div};
          }
        }
        if(left===n){
          for(const key of noteMarks)if(event[key]!=null)e[key]=event[key];
          if(m!==null&&event.graces)e.graces=event.graces.map(g=>({...g,m:fit(g.m+(m-event.m))}));
        }
        if(size===left)for(const key of endMarks)if(event[key]!=null)e[key]=event[key];
        if(part){
          part=grid(part-size);
          if(!part)part=event.pieces[++piece]?.n;
        }
        bar.push(e);
        tick=grid(tick+size);left=grid(left-size);room=grid(room-size);
      }
    });
    while(di<directions.length&&directions[di].at===tick)bar.directions.push(directions[di++]);
    return bars;
  }

  function pitchXML(m,key){
    if(m===null)return '<rest/>';
    const name=spelled(m,key),alter=name.includes('♯')?1:name.includes('♭')?-1:0;
    return '<pitch><step>'+name[0]+'</step><alter>'+alter+'</alter><octave>'+name.at(-1)+'</octave></pitch>';
  }
  function harmonyXML(h,offset,key,delta){
    function tone(tag,m){
      const name=spelled(60+(m+offset)%12,key),alter=name.includes('♯')?1:name.includes('♭')?-1:0;
      return '<'+tag+'><'+tag+'-step>'+name[0]+'</'+tag+'-step><'+tag+'-alter>'+alter+'</'+tag+'-alter></'+tag+'>';
    }
    return '<harmony>'+tone('root',h.root)+'<kind text="'+esc(h.label)+'">'+esc(h.kind)+'</kind>'+
      (h.bass!=null?tone('bass',h.bass):'')+'<offset>'+delta+'</offset></harmony>';
  }
  function directionXML(d,bar){
    const delta=units(d.at-bar.start);
    if(d.harmony)return harmonyXML(d.harmony,bar.offset,bar.key,delta);
    let mark,sound='';
    if(d.words)mark='<words>'+esc(d.words)+'</words>';
    else if(d.rehearsal)mark='<rehearsal>'+esc(d.rehearsal)+'</rehearsal>';
    else if(d.tempo){
      mark='<metronome><beat-unit>quarter</beat-unit><per-minute>'+d.tempo+'</per-minute></metronome>';
      sound='<sound tempo="'+d.tempo+'"/>';
    }else if(d.wedge)mark='<wedge type="'+d.wedge+'" number="'+d.number+'"/>';
    else{
      mark='<dynamics><'+(d.symbol||d.attack||'other-dynamics')+'/></dynamics>';
      if(d.level!=null)sound='<sound dynamics="'+d.level+'"/>';
    }
    return '<direction><direction-type>'+mark+'</direction-type><offset sound="yes">'+delta+'</offset>'+sound+'</direction>';
  }
  function notationXML(e){
    const ties=kind=>(e.from?'<'+kind+' type="stop"/>':'')+(e.to?'<'+kind+' type="start"/>':'');
    const slurs=kind=>(e[kind+'s']||[]).map(n=>'<slur type="'+kind+'" number="'+n+'"/>').join('');
    const art=[...articulations,'breath-mark','caesura'].filter(a=>e[a]).map(a=>'<'+a+'/>').join('');
    const tuple=['start','stop'].filter(t=>e.ratio?.[t]).map(t=>'<tuplet type="'+t+'"/>').join('');
    const marks=ties('tied')+slurs('stop')+slurs('start')+tuple+
      (e.ornament?'<ornaments><'+e.ornament+'/></ornaments>':'')+
      (art?'<articulations>'+art+'</articulations>':'')+(e.fermata?'<fermata/>':'')+(e.arpeggiate?'<arpeggiate/>':'');
    return marks?'<notations>'+marks+'</notations>':'';
  }
  function graceXML(g,key){
    let attrs=g.slash?' slash="yes"':'';
    for(const a of ['steal-time-previous','steal-time-following','make-time'])
      if(g[a])attrs+=' '+a+'="'+(a==='make-time'?units(g[a]):g[a])+'"';
    return '<note><grace'+attrs+'/>'+pitchXML(g.m,key)+'<type>eighth</type>'+notationXML(g)+'</note>';
  }
  function barline(b,left){
    const ending=left?b.ending&&{nums:b.ending,type:'start'}:b.end;
    const repeat=left?b.forward&&'<repeat direction="forward"/>':b.repeat&&'<repeat direction="backward" times="'+b.repeat+'"/>';
    if(!ending&&!repeat)return '';
    return '<barline location="'+(left?'left':'right')+'">'+(ending?'<ending number="'+esc(ending.nums)+'" type="'+ending.type+'"/>':'')+(repeat||'')+'</barline>';
  }
  function xml(bars,bpm,offset,meter='4/4',title=''){
    const transpose=({2:1,9:5,14:8,21:12})[offset];
    const part=bars.map((bar,i)=>{
      const signature=bar.meter||meter,[top,bottom]=signature.split('/');
      const prev=bars[i-1];
      const time=bar.free||prev?.meter===signature?'':'<time><beats>'+top+'</beats><beat-type>'+bottom+'</beat-type></time>';
      const key=bar.fifths==null||prev&&prev.key===bar.key&&prev.mode===bar.mode?'':'<key><fifths>'+bar.key+'</fifths>'+(bar.mode?'<mode>'+esc(bar.mode)+'</mode>':'')+'</key>';
      const attributes=(i?'':'<divisions>'+divisions+'</divisions>')+key+time+(i?'':'<clef><sign>G</sign><line>2</line></clef>'+
        '<transpose><diatonic>-'+transpose%7+'</diatonic><chromatic>-'+offset%12+'</chromatic>'+(offset>=12?'<octave-change>-1</octave-change>':'')+'</transpose>');
      const header=(attributes?'<attributes>'+attributes+'</attributes>':'')+(i?'':directionXML({at:0,tempo:bpm},bar));
      const directions=bar.directions.map(d=>directionXML(d,bar)).join('');
      const body=bar.map(e=>{
        const n=e.printed||e.n;
        const ties=(e.from?'<tie type="stop"/>':'')+(e.to?'<tie type="start"/>':'');
        const velocity=e.velocity!=null?' dynamics="'+e.velocity+'"':'';
        const ratio=e.ratio?'<time-modification><actual-notes>'+e.ratio.actual+'</actual-notes><normal-notes>'+e.ratio.normal+'</normal-notes></time-modification>':'';
        const lyrics=(e.lyrics||[]).map((l,j)=>'<lyric number="'+(j+1)+'">'+(l.syllabic?'<syllabic>'+esc(l.syllabic)+'</syllabic>':'')+'<text>'+esc(l.text)+'</text></lyric>').join('');
        return (e.graces||[]).map(g=>graceXML(g,bar.key)).join('')+'<note'+velocity+'>'+pitchXML(e.m,bar.key)+'<duration>'+units(e.n)+'</duration>'+ties+'<type>'+types[n]+'</type>'+(dottedSize(n)?'<dot/>':'')+ratio+notationXML(e)+lyrics+'</note>';
      }).join('');
      const incomplete=bar.free||grid(bar.reduce((a,e)=>a+e.n,0))!==barLength(signature);
      return '<measure number="'+(i+1)+'"'+(incomplete?' implicit="yes"':'')+'>'+barline(bar,true)+header+directions+body+barline(bar,false)+'</measure>';
    }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0">'+(title?'<movement-title>'+esc(title)+'</movement-title>':'')+'<part-list><score-part id="P1"><part-name>Saxophone</part-name></score-part></part-list><part id="P1">'+part+'</part></score-partwise>';
  }

  // Resolve wedges against the whole piece so a loop can start mid-crescendo.
  function envelope(directions=[]){
    const levels=new Map(),open=new Map(),ramps=[];
    for(const d of directions){
      if(d.level!=null)levels.set(d.at,d.level);
      if(!d.wedge)continue;
      if(d.wedge!=='stop')open.set(d.number,d);
      else{
        const start=open.get(d.number);
        if(start&&start.at<d.at)ramps.push({start,end:d.at});
        open.delete(d.number);
      }
    }
    const points=[...levels].map(([at,value])=>({at,value}));
    for(const {start,end} of ramps){
      const lower=points.findLast(p=>p.at<=start.at)?.value??71;
      const upper=levels.get(end)??Math.max(20,Math.min(127,lower+(start.wedge==='crescendo'?34:-34)));
      points.push({at:start.at,value:lower});
      const target=points.find(p=>p.at===end);
      if(target)target.ramp=true;
      else points.push({at:end,value:upper,ramp:true});
      points.sort((a,b)=>a.at-b.at);
    }
    return t=>{
      let lo={at:0,value:71};
      for(const p of points){
        if(p.at>t)return p.ramp?lo.value+(p.value-lo.value)*(t-lo.at)/(p.at-lo.at):lo.value;
        lo=p;
      }
      return lo.value;
    };
  }
  // A practice loop already specifies its path. Full playback follows the score.
  function route(bars,first,last,repeats){
    const order=[],stack=[];
    let start=0,pass=1,ending=null,total=0;
    let visits=0;
    for(let j=0;j<last;j++){
      if(++visits>40000)throw Error('Too many repeat jumps. Try a shorter loop.');
      const b=bars[j];
      if(repeats&&b.forward&&stack.at(-1)?.start!==j){
        stack.push({start:j,pass:1});pass=1;
      }
      if(b.ending)ending=b.ending.split(',').map(Number);
      if(j>=first-1&&(!repeats||!ending||ending.includes(pass))){
        total+=b.length;
        if(total>40000)throw Error('Repeat sequence too long. Try a shorter loop.');
        order.push(j);
      }
      if(b.end)ending=null;
      if(!repeats||!b.repeat)continue;
      if(!stack.length)stack.push({start,pass:1});
      const frame=stack.at(-1);
      if(frame.pass<b.repeat){
        pass=++frame.pass;
        j=frame.start-1;
        ending=null;
      }else{
        pass=frame.pass;stack.pop();start=j+1;
      }
    }
    return order;
  }

  function scoreClock(score,speed){
    const tempos=[{at:0,tempo:score.bpm,time:0}];
    const elapsed=(d,t)=>(t-d.at)*30/d.tempo/speed;
    for(const d of score.directions||[])if(d.tempo){
      const prev=tempos.at(-1);
      tempos.push({...d,time:prev.time+elapsed(prev,d.at)});
    }
    return t=>{
      let lo=0,hi=tempos.length;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(tempos[mid].at<=t)lo=mid;else hi=mid;
      }
      const d=tempos[lo];
      return d.time+elapsed(d,t);
    };
  }
  function decorate(out,e,style,seconds,key){
    const note={...e,seconds,style};
    if(!e.ornament||e.m==null||seconds<.13){out.push(note);return}
    function neighbor(dir){
      const name=spelled(e.m,key),i='CDEFGAB'.indexOf(name[0]);
      const next=(i+dir+7)%7;
      const target=[0,2,4,5,7,9,11][next]+accidental('CDEFGAB'[next],key);
      const step=((target-e.m)*dir%12+12)%12||1;
      return Math.max(58,Math.min(90,e.m+dir*Math.min(3,step)));
    }
    const upper=neighbor(1),lower=neighbor(-1);
    const patterns={
      'inverted-mordent':[e.m,upper],mordent:[e.m,lower],
      turn:[upper,e.m,lower],'inverted-turn':[lower,e.m,upper],
      'trill-mark':Array.from({length:Math.min(32,2*Math.max(1,Math.floor(seconds/.18)))},(_,i)=>i%2?upper:e.m)
    };
    const pitches=patterns[e.ornament];
    if(!pitches){out.push(note);return}
    const unit=e.ornament==='trill-mark'?seconds/(pitches.length+1):Math.min(.075,seconds*.52/pitches.length);
    for(const m of pitches)out.push({i:e.i,bar:e.bar,m,join:true,seconds:unit,style:{level:style.level*.92}});
    note.seconds-=unit*pitches.length;
    out.push(note);
  }
  function performanceNotes(bars,score,first=1,last=bars.length,speed=1,repeats=first===1&&last===bars.length){
    const time=scoreClock(score,speed),levelAt=envelope(score.directions);
    const attacks=new Map((score.directions||[]).filter(d=>d.attack).map(d=>[d.at,d.attack]));
    const sequence=[],slurs=new Set();
    const join=mark=>{
      for(const n of mark.stops||[])slurs.delete(n);
      for(const n of mark.starts||[])slurs.add(n);
    };
    for(let j=0;j<first-1;j++)for(const e of bars[j])join(e);
    let previous=-1;
    for(const j of route(bars,first,last,repeats)){
      if(previous!==-1&&j!==previous+1)slurs.clear();
      for(const e of bars[j]){
        const tail=sequence.at(-1);
        for(const grace of e.graces||[])join(grace);
        join(e);
        if(tail&&tail.i===e.i&&grid(tail.at+tail.n)===e.at){
          tail.n=grid(tail.n+e.n);tail.join=slurs.size>0;
          for(const k of endMarks)if(e[k])tail[k]=e[k];
        }else sequence.push({...e,bar:j,join:slurs.size>0});
      }
      previous=j;
    }
    const out=[];
    const gain=x=>Math.min(1.18,x/100);
    for(const e of sequence){
      if(out.length>60000)throw Error('Too many notes. Try a shorter loop.');
      const level=e.velocity??levelAt(e.at),end=e.velocity??levelAt(e.at+e.n-.00001);
      const attack=attacks.get(e.at),loud=e.accent||e['strong-accent']||attack;
      const length=time(grid(e.at+e.n))-time(e.at);
      let seconds=length*(e.fermata?(score.hold??1.5):1);
      const gap=e.caesura?.3:e['breath-mark']?.15:0;
      const gate=e.staccatissimo?.3:e.staccato?.5:e.tenuto||e.join?1:loud?.91:1;
      const style={level:gain(attack?Math.max(100,level*1.35):level*(e['strong-accent']?1.4:loud?1.24:1)),endLevel:gain(end),
        strong:level>=98||!!loud,separate:gate<1||gap>0,gate};
      if(e.graces?.length){
        const prev=out.at(-1),group=e.graces;
        const sum=k=>group.reduce((s,g)=>s+(g[k]||0),0);
        const takePrevious=prev&&sum('steal-time-previous');
        const budget=takePrevious?Math.min(.48,takePrevious/100)*prev.seconds:
          Math.min(seconds*.48,sum('make-time')*length/e.n||sum('steal-time-following')*.01*seconds||group.length*Math.min(.085,length/e.n*.3));
        if(takePrevious)prev.seconds-=budget;
        else seconds-=budget;
        for(const g of group)out.push({i:e.i,bar:e.bar,m:g.m,seconds:budget/group.length,join:true,
          style:{level:gain(level*.78),endLevel:gain(level*.85)}});
      }
      const pause=Math.min(gap/speed,seconds*.36);
      decorate(out,e,style,seconds-pause,bars[e.bar].key);
      if(pause)out.push({i:e.i,bar:e.bar,m:null,seconds:pause,style:{}});
    }
    for(let i=1;i<out.length;i++){
      const a=out[i-1],b=out[i];
      a.style.after=b.style.before=Math.min(a.join?.035:.022,a.seconds*.23,b.seconds*.23);
    }
    return out;
  }

  function glyph({m,n,from,to,printed,written},cancel,key=0,show=true){
    n=printed||n;
    const dotted=dottedSize(n),flags=n<.5?3:n<1?2:n<2?1:0;
    const dot=y=>dotted?`<circle cx="13" cy="${y}" r="1.9"/>`:'';
    if(m===null){
      const rest=n>=4?`<rect x="-6" y="${n===8?42:47}" width="12" height="5"/>`:
        flags?`<path d="M6 40 L-3 67" fill="none" stroke="currentColor" stroke-width="2.4"/>`+
          Array.from({length:flags},(_,i)=>`<g transform="translate(${-i*2.5} ${i*7})"><circle cx="-4" cy="41" r="3"/><path d="M-5 43 Q0 45 6 40" fill="none" stroke="currentColor" stroke-width="2"/></g>`).join(''):
        '<path d="M-4 35 L5 46 L0 52 L6 60 Q-6 55 0 68 Q-12 56 2 57 L-5 49 L0 44 Z"/>';
      return rest+dot(48);
    }
    const name=written||spelled(m,key),step='CDEFGAB'.indexOf(name[0])+(+name.at(-1)-4)*7;
    const y=82-step*5,dir=y>=52?1:-1,tip=y-30*dir;
    let g='';
    for(let l=82;l<=y;l+=10)g+=`<path d="M-11 ${l}h22" stroke="currentColor"/>`;
    for(let l=22;l>=y;l-=10)g+=`<path d="M-11 ${l}h22" stroke="currentColor"/>`;
    if(show&&(name.length>2||cancel))g+=`<text x="-21" y="${y+6}" font-size="18">${cancel?'♮':name.slice(1,-1)}</text>`;
    g+=`<ellipse cy="${y}" rx="6" ry="4" transform="rotate(-20 0 ${y})" fill="${n>=4?'#101931':'currentColor'}" stroke="currentColor" stroke-width="2"/>`+dot(y-3);
    if(n<8)g+=`<path stroke="currentColor" stroke-width="1.7" d="M${dir*5.5} ${y}V${tip}"/>`;
    for(let f=0;f<flags;f++)g+=`<path d="M${dir*5.5} ${tip+f*6*dir}q15 ${10*dir} 6 ${17*dir}q5 ${-7*dir} -6 ${-11*dir}"/>`;
    if(from||to)g+=`<path d="${from?`M-24 ${y+dir*11} Q-14 ${y+dir*14} -6 ${y+dir*7}`:''} ${to?`M6 ${y+dir*7} Q14 ${y+dir*14} 24 ${y+dir*11}`:''}" stroke="currentColor" fill="none" stroke-width="2"/>`;
    return g;
  }

  // One score event per Coach note. Keep the Practice spelling and use the
  // same eighth-note units and note shapes as the Melody reader.
  function coachStaff(piece,columns){
    const scale=piece.scale.names.slice(0,7);
    const signs=scale.map(n=>n.slice(1,-1));
    const fifths=signs.reduce((n,s)=>n+(s.includes('♯')?s.length:-s.length),0);
    const standard=Math.abs(fifths)<=7 && scale.every((n,i)=>{
      const a=accidental(n[0],fifths);
      return signs[i]===(a===1?'♯':a===-1?'♭':'');
    });
    const signature=standard?fifths:0;
    const ys=signature>0?[32,47,27,42,57,37,52]:[52,37,57,42,62,47,67];
    const key=ys.slice(0,Math.abs(signature)).map((y,i)=>
      `<text x="${32+i*11}" y="${y+6}" font-size="20">${signature>0?'♯':'♭'}</text>`).join('');
    const meterX=44+Math.abs(signature)*11;
    const start=meterX+18,barWidth=columns===4?164:156,width=start+barWidth*columns;
    const chords=piece.chords.filter(Boolean);
    const lines=[];
    for(let first=0;first<chords.length;first+=columns){
      let body='';
      for(let j=0;j<columns;j++){
        const bar=first+j+1,x=start+j*barWidth;
        body+=`<g class="pc-measure" data-bar="${bar}">
          <text x="${x+4}" y="12" class="pc-number">${bar}</text>
          <text x="${x+barWidth/2}" y="12" text-anchor="middle" class="pc-chord">${chords[bar-1].label}</text>
          <path d="M${x+barWidth-1} 32v40" stroke="#aabbcf" stroke-width="${bar===chords.length?4:1.3}"/>`;
        if(bar===chords.length)body+=`<path d="M${x+barWidth-7} 32v40" stroke="currentColor"/>`;
        const events=piece.bars.flatMap((b,i)=>b===bar?[i]:[]);
        // Slightly compress the spacing of sustained notes to give pickups room.
        const weight=i=>Math.sqrt(piece.rhythm[i]);
        const total=events.reduce((s,i)=>s+weight(i),0);
        let cursor=x+3;
        const printed=new Set();
        for(const i of events){
          const size=(barWidth-8)*weight(i)/total;
          const written=piece.names[i],n=piece.rhythm[i]*2;
          const show=!standard && !printed.has(written);
          const left=show && written.length>2?Math.max(26,size/2):size/2;
          const cx=cursor+left;
          const label='Bar '+bar+', '+written+', '+beats(n);
          body+=`<g role="button" tabindex="0" aria-label="${label}" data-do="note-${i}" data-step="${i}" data-midi="${piece.notes[i]}" transform="translate(${cx} 0)">
            <rect class="pc-pick" x="${-left}" y="15" width="${size}" height="80"/>
            <rect class="pc-beam" x="-14" y="17" width="28" height="77" rx="8"/>
            ${glyph({m:piece.notes[i],n,written},false,signature,show)}</g>`;
          printed.add(written);
          cursor+=size;
        }
        body+='</g>';
      }
      lines.push(`<svg viewBox="0 -6 ${width+3} 106" role="group" aria-label="Bars ${first+1} to ${first+columns}">
        <path d="${[32,42,52,62,72].map(y=>'M0 '+y+'H'+width).join('')}" fill="none" stroke="#8193b4" stroke-width="1.25"/>
        <text x="1" y="67" font-size="52" font-family="serif">𝄞</text>${key}
        <text x="${meterX}" y="50" font-family="serif" font-size="23" font-weight="bold" text-anchor="middle">${piece.meter}<tspan x="${meterX}" dy="20">4</tspan></text>
        ${body}</svg>`);
    }
    return lines.join('');
  }

  function chordName(h,bar){
    const pc=m=>spelled(60+(m+bar.offset)%12,bar.key).slice(0,-1);
    const suffix=({major:'',minor:'m',dominant:'7',diminished:'°','diminished-seventh':'°7',
      'major-seventh':'maj7','minor-seventh':'m7',augmented:'+', 'half-diminished':'ø7'})[h.kind]??h.kind;
    return pc(h.root)+(h.label||suffix)+(h.bass==null?'':'/'+pc(h.bass));
  }
  function measure(bar,index,details=false){
    const [top,bottom]=bar.meter.split('/');
    const key=bar.key,margin=58+11*Math.abs(key);
    const signs=(key>0?[32,47,27,42,57,37,52]:[52,37,57,42,62,47,67]).slice(0,Math.abs(key))
      .map((y,i)=>'<text x="'+(30+11*i)+'" y="'+(y+6)+'" font-size="19">'+(key>0?'♯':'♭')+'</text>').join('');
    const width=margin+Math.max(4,bar.length)*(bar.some(e=>e.graces)?98:80),cell=(width-margin)/bar.length;
    const center=j=>margin+cell*(j+.5);
    const cues=bar.map(()=>[]);
    function cue(j,label){
      if(label&&!cues[j].includes(label))cues[j].push(label);
    }
    if(bar.forward)cue(0,'Repeat from here');
    if(bar.ending)cue(0,'Ending '+bar.ending);
    if(bar.repeat)cue(bar.length-1,'Repeat ×'+bar.repeat);
    const marks=bar.directions.map(d=>{
      const j=Math.max(0,bar.findLastIndex(e=>e.at<=d.at));
      if(d.words||d.rehearsal)cue(j,d.words||d.rehearsal);
      if(d.tempo)cue(j,d.tempo+' BPM');
      if(details&&d.harmony)cue(j,chordName(d.harmony,bar));
      const label=d.symbol||d.attack||(d.wedge==='crescendo'?'cresc.':d.wedge==='diminuendo'?'dim.':'');
      return label?`<text x="${center(Math.max(0,j))}" y="121" font-size="15" fill="#77ded0" font-style="italic" text-anchor="middle">${label}</text>`:'';
    }).join('');
    let slurs='';
    const arcs=new Map();
    function arc(left,right){
      if(right<=left)return;
      slurs+=`<path d="M${left} 9 Q${(left+right)/2} -5 ${right} 9" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
    }
    bar.forEach((e,i)=>{
      for(const note of [...(e.graces||[]),e]){
      for(const id of note.stops||[]){arc(arcs.get(id)??margin,center(i));arcs.delete(id)}
      for(const id of note.starts||[])arcs.set(id,center(i)-(note===e?0:34));
      }
    });
    for(const left of arcs.values())arc(left,width-3);
    const altered=new Map();
    const tiles=bar.map((e,j)=>{
      const {i,m,n,from,graces}=e;
      const name=m===null?'Rest':spelled(m,key);
      if(e.fermata)cue(j,'Hold');
      if(e['breath-mark'])cue(j,'Breathe');
      if(e.caesura)cue(j,'Pause');
      if(e.ornament)cue(j,({'trill-mark':'Trill','inverted-mordent':'Upper mordent','inverted-turn':'Inverted turn'})[e.ornament]||e.ornament);
      if(e.ratio?.start)cue(j,({3:'Triplet',6:'Sextuplet'})[e.ratio.actual]||e.ratio.actual+' in '+e.ratio.normal);
      const words=details&&e.lyrics?.length?'<small>'+e.lyrics.map(l=>esc(l.text)).join(' · ')+'</small>':'';
      const hints=cues[j].map(label=>'<small class="hm-cue">'+esc(label)+'</small>').join('');
      return '<button class="hm-note" data-i="'+i+'">'+hints+
        (graces?'<small>'+graces.map(g=>spelled(g.m,key)).join(' ')+' ↗</small>':'')+
        '<strong>'+name+'</strong><small>'+(from?'tie · ':'')+beats(n)+'</small>'+words+
        (m===null?'<span>–</span>':'<svg viewBox="0 0 220 410" aria-hidden="true">'+diagram(fing(m,false))+'</svg>')+'</button>';
    }).join('');
    const symbols=bar.map((e,j)=>{
      const name=e.m===null?'':spelled(e.m,key),line=name[0]+name.at(-1);
      const delta=name.includes('♯')?1:name.includes('♭')?-1:0;
      const show=(altered.get(line)??accidental(name[0],key))!==delta;
      if(name)altered.set(line,delta);
      const art=e.staccato?'●':e.staccatissimo?'▼':e['strong-accent']?'∧':e.accent?'>':e.tenuto?'–':'';
      const grace=(e.graces||[]).slice(-1).map(g=>`<g transform="translate(-34 22) scale(.57)">${glyph({m:g.m,n:1},false,key)}</g>`).join('');
      return `<g data-i="${e.i}" transform="translate(${center(j)},0)">${grace}${glyph(e,delta===0,key,show)}${art?`<text text-anchor="middle" y="105" font-size="13">${art}</text>`:''}</g>`;
    }).join('');
    return `<div class="hm-bar"><div style="min-width:${width}px">
      <svg class="hm-staff" viewBox="0 0 ${width} ${marks?128:110}" aria-hidden="true">
      <path d="M0 32H${width}M0 42H${width}M0 52H${width}M0 62H${width}M0 72H${width}M${width-1} 32v40" stroke="#7588a9" fill="none"/>
      <text x="4" y="19" fill="#aebfde" font-size="13">${bar.free?'Line':'Bar'} ${index+1}</text>
      <text x="2" y="67" font-size="51" font-family="serif">𝄞</text>
      ${signs}${bar.free?'':`<text x="34" y="49" font-weight="bold" font-size="19" text-anchor="middle" transform="translate(${margin-48} 0)">${top}<tspan x="34" dy="19">${bottom}</tspan></text>`}${slurs}${symbols}${marks}</svg>
      <div class="hm-tiles" style="padding-left:${margin*100/width}%">${tiles}</div></div></div>`;
  }

  const tabKey='sax-studio-score-tab-v1';
  function saved(){
    return JSON.parse(localStorage.getItem(storage)||'[]').filter(validScore);
  }
  function validScore(s){
    return s && typeof s.name==='string' &&
      (s.meter===undefined||typeof s.meter==='string'&&/^(?:[1-9]|1[0-2])\/(?:2|4|8)$/.test(s.meter)) && Number.isFinite(s.bpm) &&
      (!s.layout||Array.isArray(s.layout)&&s.layout.every(b=>b&&/^(?:[1-9]|1[0-2])\/(?:2|4|8)$/.test(b.meter)&&Number.isFinite(b.n)&&b.n>=1/5040&&b.n>0)) &&
      (!s.directions||Array.isArray(s.directions)&&s.directions.every(d=>d&&Number.isFinite(d.at)&&(!d.symbol||/^(?:p{1,4}|f{1,4}|mf|mp)$/.test(d.symbol)))) &&
      s.bpm>=10&&s.bpm<=360&&Array.isArray(s.events)&&s.events.length>0&&s.events.length<=5000&&
      s.events.every(e=>e && (e.m===null||Number.isInteger(e.m)&&e.m>=20&&e.m<=112) &&
        Number.isFinite(e.n)&&e.n>=1/5040&&e.n>0&&e.n<=4000) && s.events.reduce((t,e)=>t+e.n,0)<20000;
  }

  function open(root){
    let recording=false, playing=false, take, startTime, meter;
    let selected=-1, page=0, speed=1, loop=false, first=1, last=1, bars=[], written, key;
    let notice='', failed=false, choices=[], choice=0, undo=null;
    const get=id=>root.querySelector('#hm'+id);
    const say=text=>{notice=text;if(get('Notice'))get('Notice').textContent=text};
    let importer,details=false,resumeAt=null,position=0,restored=false;
    // Session recovery is independent of the user's Saved library. Only keep
    // sheet data and playback options, never microphone input or the source file.
    function checkpoint(active=true){
      try{
        if(!draft?.sheet){sessionStorage.removeItem(tabKey);return}
        sessionStorage.setItem(tabKey,JSON.stringify({draft,active,page,first,last,loop,speed,details,resumeAt,horn:horn()}));
      }catch{
        try{sessionStorage.removeItem(tabKey)}catch{}
      }
    }
    if(!draft){
      try{
        const state=JSON.parse(sessionStorage.getItem(tabKey));
        if(state?.draft?.sheet&&validScore(state.draft)){
          draft=state.draft;
          if([1,.75,.5].includes(state.speed))speed=state.speed;
          if(Number.isInteger(state.page)&&state.page>=0)page=state.page;
          if(Number.isInteger(state.first)&&Number.isInteger(state.last)&&state.first>0&&state.last>=state.first){
            first=state.first;last=state.last;loop=!!state.loop;
          }
          if(Number.isInteger(state.resumeAt)&&state.resumeAt>=0)resumeAt=state.resumeAt;
          details=!!state.details;
          restored=!!state.active;
          if(restored&&[2,9,14,21].includes(state.horn))$('horn').value=state.horn;
          notice='Score restored in this tab.';
        }
      }catch{}
    }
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
          load(score.events,score.bpm,score.title,null,score.meter,true,score);
          if(previous)undo={label:'import',snapshot:previous};
          tempo=Math.min(150,Math.max(50,Math.round(score.bpm)));
          notice=score.warnings.join(' ');
          render();
        },closeImport);
      }
      if(file)importer.file(file);
      else importer.browse('muse');
    }
    function load(events,bpm,name='',id=null,meter='4/4',sheet=false,meta={}){
      const {layout,directions,free}=meta;
      draft={events,bpm,name,id,meter,sheet,layout,directions,free,hold:meta.hold};
      details=false;resumeAt=null;
      choice=0;undo=null;
      selected=-1; page=0; speed=1; loop=false; first=1;last=Infinity;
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
        pick.onclick=()=>{load(s.events,s.bpm,s.name,s.id,s.meter,s.sheet,s);tempo=Math.min(150,Math.max(50,Math.round(s.bpm)));show()};
        remove.textContent='Remove';
        remove.onclick=()=>{
          if(!confirm('Remove “'+s.name+'” from this device?'))return;
          list.splice(i,1);
          try{
            localStorage.setItem(storage,JSON.stringify(list));
            if(draft?.id===s.id){draft.id=null;checkpoint(false)}
            library(box,show);
          }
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
        checkpoint();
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
      if(playing){playing=false;selected=-1;resumeAt=null;render()}
      checkpoint(false);
    }
    function suspend(){
      halt();
      if(recording)finish();
      if(playing){
        resumeAt=position;
        playing=false;selected=-1;render();
      }else checkpoint();
    }
    function play(){
      halt();
      playing=true;selected=-1;
      let sequence;
      try{sequence=performanceNotes(bars,draft,loop?first:1,loop?last:bars.length,speed,!loop)}
      catch(e){playing=false;say(e.message);return}
      position=resumeAt!=null&&resumeAt<sequence.length?resumeAt:0;
      // Replay the current note from its attack, including any grace group.
      while(position>0&&sequence[position-1].i===sequence[position].i)position--;
      resumeAt=null;
      page=Math.floor(sequence[position].bar/4);
      render();
      function run(start){
        const part=start?sequence.slice(start):sequence;
        playPhrase(part.map(e=>e.m),i=>part[i].seconds,i=>{
          position=start+i;
          const e=part[i];
          selected=e.i;
          const next=Math.floor(e.bar/4);
          if(next!==page){page=next;drawBars()}
          mark();
        },ok=>{
          if(ok!==false&&loop&&playing){position=0;run(0);return}
          if(ok===false)resumeAt=position;
          playing=false;selected=-1;render();
        },part.map(e=>e.style));
      }
      run(position);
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
      get('Sheet').innerHTML=bars.slice(page*4,page*4+4).map((b,i)=>measure(b,page*4+i,details)).join('');
      get('Position').textContent=(draft.free?'Lines ':'Bars ')+(page*4+1)+'–'+Math.min(page*4+4,bars.length)+' of '+bars.length;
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
        <label>Length<select id="hmLength">${[...new Set([...(draft.sheet?[.25,.5,.75,1,1.5]:[]),...range(1,8),e.n])].map(n=>`<option value="${n}" ${n===e.n?'selected':''}>${beats(n)}</option>`).join('')}</select></label>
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
        checkpoint();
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
      bars=measures(events,written.notes,draft.meter,draft);
      choices=matches(events,horn());
      if(choice>=choices.length)choice=0;
      key=choices[choice];
      page=Math.min(page,Math.floor((bars.length-1)/4));
      last=Math.max(1,Math.min(last,bars.length));first=Math.min(first,last);
      if(!playing)checkpoint();
      const disabled=playing?'disabled':'';
      const barOptions=value=>bars.map((_,i)=>`<option ${value===i+1?'selected':''}>${i+1}</option>`).join('');
      const lyrics=events.some(e=>e.lyrics?.length),chords=draft.directions?.some(d=>d.harmony);
      const extra=[chords?'Chords':'',lyrics?'Lyrics':''].filter(Boolean).join(' + ');
      const entry=bars.findIndex(b=>b.some(n=>n.m!==null));
      const intro=entry>0?`Melody starts at ${draft.free?'line':'bar'} ${entry+1}. `:'';
      const hint=written.folded?'Some notes moved by octaves to fit your sax.':written.shift?'Shifted '+Math.abs(written.shift/12)+' octave(s) '+(written.shift>0?'up':'down')+' to fit your sax.':'';
      get('Editor').insertAdjacentHTML('beforeend',`<div class="hm-card">
        <div class="hm-tools"><div><h3>Written melody</h3><p>${events.filter(e=>e.m!==null).length} notes · ${meterLabel(draft)} · ${bpm} BPM · ${intro}Tap a note to hear or edit it. ${hint}</p></div>
        <div class="hm-line"><button class="hm-main" data-hm="play" aria-pressed="${playing}">${playing?'■ Stop':resumeAt!==null?'▶ Resume':'▶ Play'}</button>
        <select id="hmSpeed" aria-label="Playback speed" ${disabled}>${[1,.75,.5].map(v=>`<option value="${v}" ${v===speed?'selected':''}>${v*100}%</option>`).join('')}</select>
        <button data-hm="loop" aria-pressed="${loop}" ${disabled}>Loop</button>
        ${extra?`<button data-hm="details" aria-pressed="${details}">${extra}</button>`:''}
        ${events.some(e=>e.fermata)?`<label>Holds <select id="hmHold" ${disabled}>${[1,1.5,2].map(v=>`<option value="${v}" ${(draft.hold??1.5)===v?'selected':''}>${v}×</option>`).join('')}</select></label>`:''}</div></div>
        ${draft.sheet?'':scalePanel(disabled)}
        ${loop?`<div class="hm-line">From ${draft.free?'line':'bar'} <select id="hmFirst" aria-label="First bar" ${disabled}>${barOptions(first)}</select> to <select id="hmLast" aria-label="Last bar" ${disabled}>${barOptions(last)}</select></div>`:''}
        <div class="hm-line" ${bars.length<=4?'hidden':''}><button id="hmPrev" data-hm="prev" aria-label="Previous bars">←</button><strong id="hmPosition"></strong><button id="hmNext" data-hm="next" aria-label="Next bars">→</button></div>
        <div id="hmEdit" hidden></div><div id="hmSheet"></div>
        ${draft.sheet?scalePanel(disabled):''}
        <div class="hm-line hm-save"><input id="hmName" aria-label="Melody title" maxlength="60" placeholder="Name this melody">
        <button data-hm="save">Save</button><button data-hm="export">Export MusicXML</button>
        <button data-hm="import" ${disabled}>Import MusicXML</button><button data-hm="browse" ${disabled}>Browse scores</button></div>
        <p>${draft.sheet?'':'Draft rhythm rounds to half beats. '} Save keeps notes and timing on this device. No voice recording is saved.</p></div>`);
      get('Name').value=draft.name;
      get('Name').onchange=()=>checkpoint();
      get('Name').oninput=e=>{
        draft.name=e.target.value;
        if(get('Title'))get('Title').textContent=draft.name||'New melody';
      };
      drawBars();editor();
    }

    function retime(at,oldLength,newLength){
      if(!draft.directions)return;
      draft.directions=draft.directions.map(d=>{
        if(d.at<at)return d;
        if(d.at<at+oldLength)return {...d,at:grid(at+(d.at-at)*newLength/oldLength)};
        return {...d,at:grid(d.at+newLength-oldLength)};
      });
    }
    const onset=index=>grid(draft.events.slice(0,index).reduce((n,e)=>n+e.n,0));
    function trim(start,end){
      const {layout,directions}=draft;
      if(layout){
        let pos=0;
        draft.layout=layout.map(b=>{
          const lo=Math.max(start,pos);
          pos=grid(pos+b.n);
          return {...b,n:grid(Math.min(end,pos)-lo)};
        }).filter(b=>b.n>0);
        // A trim can cut off one side of a repeat or ending.
        for(const bar of draft.layout){
          delete bar.forward;delete bar.repeat;delete bar.ending;delete bar.end;
        }
        draft.meter=draft.layout[0]?.meter||draft.meter;
      }
      if(directions){
        const prior=directions.findLast(d=>d.tempo&&d.at<=start);
        if(prior)draft.bpm=prior.tempo;
        draft.directions=directions.filter(d=>d.at>=start&&d.at<end&&!(d.at===start&&d.tempo)).map(d=>({...d,at:grid(d.at-start)}));
        if(start&&!draft.directions.some(d=>d.at===0&&d.level!=null))
          draft.directions.unshift({at:0,level:envelope(directions)(start)});
      }
    }
    function edit(){
      resumeAt=null;choice=0;undo=null;notice='';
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
          if(!value)draft.events[selected]={m:null,n:note.n};
          else note.m=value-horn()-delta;
          edit();break;
        }
        case 'hmLength':retime(onset(selected),draft.events[selected].n,value);draft.events[selected].n=value;delete draft.events[selected].ratio;delete draft.events[selected].pieces;edit();break;
        case 'hmSpeed':speed=value;checkpoint();break;
        case 'hmHold':draft.hold=value;checkpoint();break;
        case 'hmFirst':resumeAt=null;first=value;last=Math.max(last,value);render();break;
        case 'hmLast':resumeAt=null;last=value;first=Math.min(first,value);render();break;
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
          const delta=b.dataset.hm==='slower'?-5:5;
          if(draft?.sheet){
            const next=Math.max(10,Math.min(360,draft.bpm+delta));
            for(const d of draft.directions||[])if(d.tempo)
              d.tempo=Math.round(Math.min(360,Math.max(10,d.tempo*next/draft.bpm))*100)/100;
            draft.bpm=next;
          }else tempo=Math.max(50,Math.min(150,tempo+delta));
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
          load(old.events,old.bpm,old.name,old.id,old.meter,old.sheet,old);tempo=old.bpm;render();break;
        }
        case 'before':case 'after':{
          halt();remember('trim');
          if(b.dataset.hm==='before')trim(onset(selected),onset(draft.events.length));
          else trim(0,onset(selected+1));
          draft.events=b.dataset.hm==='before'?draft.events.slice(selected):draft.events.slice(0,selected+1);
          resumeAt=null;selected=-1;choice=page=0;loop=false;first=1;last=Infinity;
          notice='Melody trimmed. The selection plays straight through. ';render();break;
        }
        case 'choose':choice=+b.dataset.option;render();break;
        case 'retry':stop();record();break;
        case 'stop':stop();break;
        case 'demo':
          load([[60,2],[62,2],[64,2],[67,2],[69,3],[67,1],[64,2],[null,2],
            [65,2],[64,2],[62,4],[60,6],[null,2]].map(([m,n])=>({m:m===null?null:m-14,n})),tempo,'First steps');
          render();break;
        case 'play':if(playing)stop();else play();break;
        case 'details':details=!details;render();break;
        case 'loop':resumeAt=null;loop=!loop;render();break;
        case 'prev':case 'next':page+=b.id==='hmNext'?1:-1;selected=-1;drawBars();editor();break;
        case 'done':selected=-1;editor();mark();break;
        case 'insert':retime(onset(selected+1),0,2);draft.events.splice(selected+1,0,{m:draft.events[selected].m,n:2});selected++;edit();break;
        case 'delete':retime(onset(selected),draft.events[selected].n,0);draft.events.splice(selected,1);selected=Math.min(selected,draft.events.length-1);edit();break;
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
    return {render,stop,suspend,restored,library};
  }
  return {open,capture,transcribe,transpose,suggestion,matches,measures,xml,coachStaff,glyph,performance:performanceNotes};
})();
