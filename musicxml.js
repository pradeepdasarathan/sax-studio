// Local, single-line MusicXML import. Only the sheet browser uses the network.
const MusicXML=(()=>{
  const limit=8*1024*1024;
  const check=(ok,message='This score is incomplete or damaged.')=>{if(!ok)throw new Error(message)};
  const children=(el,name)=>Array.from(el.children).filter(node=>node.localName===name);
  const first=(el,name)=>Array.from(el.children).find(node=>node.localName===name);
  const value=(el,name)=>first(el,name)?.textContent.trim();
  const all=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name));
  const text=bytes=>new TextDecoder(bytes[0]===255?'utf-16le':bytes[0]===254?'utf-16be':'utf-8').decode(bytes);
  function parse(bytes){
    // Standard MusicXML files often declare an external DTD. Never resolve it.
    const src=text(bytes).replace(/<!DOCTYPE\s+[\w:-]+\s*(?:PUBLIC\s+["'][^"']*["']\s*["'][^"']*["']|SYSTEM\s+["'][^"']*["'])?\s*>/i,'');
    check(!/<!ENTITY|<!DOCTYPE|<\?xml-stylesheet/i.test(src),'Export a plain MusicXML file without custom entities or stylesheets.');
    const doc=new DOMParser().parseFromString(src,'application/xml');
    check(!all(doc,'parsererror').length,'Could not read the XML. Choose a MusicXML score.');
    return doc.documentElement;
  }
  async function read(stream,max=limit){
    const reader=stream.getReader(),chunks=[];
    let size=0;
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>max){await reader.cancel();throw new Error('Score too large. Export a single part under 8 MB.')}
      chunks.push(value);
    }
    const result=new Uint8Array(size);
    let at=0;
    for(const chunk of chunks){result.set(chunk,at);at+=chunk.length}
    return result;
  }
  // Read the ZIP directory so entries with data descriptors also work.
  // Expand only the MusicXML container and its first score, never other assets.
  async function unpack(bytes){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
    const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
    let end=bytes.length-22;
    while(end>=0 && end>=bytes.length-65557 && u32(end)!==0x06054b50)end--;
    check(end>=0 && u32(end)===0x06054b50 && u16(end+10)<=2000,'Invalid or unsupported MXL archive.');
    const files=new Map();
    let p=u32(end+16);
    for(let i=0;i<u16(end+10);i++){
      check(u32(p)===0x02014b50);
      const len=u16(p+28);
      files.set(text(bytes.subarray(p+46,p+46+len)),p);
      p+=46+len+u16(p+30)+u16(p+32);
    }
    async function extract(name){
      const pos=files.get(name);
      check(pos!==undefined,'Missing score inside the MXL file.');
      const offset=u32(pos+42),method=u16(pos+10),length=u32(pos+24);
      check(u32(offset)===0x04034b50 && !(u16(pos+8)&1) && length<=limit,'Unsupported or oversized MXL entry.');
      const start=offset+30+u16(offset+26)+u16(offset+28);
      const data=bytes.subarray(start,start+u32(pos+20));
      if(method===0){check(data.length===length);return data}
      let inflate;
      try{inflate=new DecompressionStream('deflate-raw')}catch{}
      check(method===8 && inflate,'Open an uncompressed .musicxml file in this browser.');
      const result=await read(new Blob([data]).stream().pipeThrough(inflate),length);
      check(result.length===length);
      return result;
    }
    const container=parse(await extract('META-INF/container.xml'));
    return extract(all(container,'rootfile')[0]?.getAttribute('full-path'));
  }

  const staff=n=>value(n,'staff')||'1', voice=n=>value(n,'voice')||'1';
  const line=n=>JSON.stringify([staff(n),voice(n)]);
  async function open(bytes,filename){
    check(bytes.length && bytes.length<=limit,'Choose a nonempty score under 8 MB.');
    const score=parse(bytes[0]===80&&bytes[1]===75?await unpack(bytes):bytes);
    check(score.localName==='score-partwise','Choose a partwise MusicXML score (.musicxml, .xml or .mxl).');
    const names=new Map(all(score,'score-part').map(p=>[p.id,value(p,'part-name')]));
    const title=(value(score,'movement-title')||all(score,'work-title')[0]?.textContent||filename.replace(/\.(musicxml|mxl|xml)$/i,'')).trim().slice(0,60);
    const lines=[];
    for(const part of children(score,'part')){
      const found=new Map();
      for(const n of all(part,'note')){
        if(!first(n,'pitch')||first(n,'grace'))continue;
        found.set(line(n),'Staff '+staff(n)+' · Voice '+voice(n));
      }
      const name=names.get(part.id)||part.id||'Melody';
      for(const [id,detail] of [...found].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true})))lines.push({part,id,name:name+(found.size>1?' · '+detail:'')});
    }
    check(lines.length,'No pitched melody found. Choose a score with sung or instrumental notes.');
    const bpm=all(score,'direction').map(tempoOf).find(Boolean)||
      all(score,'sound').map(tempoOf).find(Boolean);
    return {title,lines:lines.map(l=>l.name),select:(index,writtenFor=0)=>melody(lines[index],bpm,writtenFor)};
  }

  // Units are eighth notes. This grid includes the 480-divisions scores,
  // triplets, quintuplets and septuplets without changing the hum editor.
  const grid=t=>Math.round(t*5040)/5040;
  const dynamicLevels={pppp:16,ppp:25,pp:37,p:54,mp:71,mf:89,f:107,ff:121,fff:127,ffff:127};
  const attacks=['sf','sfp','sfpp','sfz','sffz','fp','fz','rf','rfz'];
  function tempoOf(el){
    const sound=el.localName==='sound'?el:first(el,'sound');
    let bpm=Number(sound?.getAttribute('tempo'));
    const mark=all(el,'metronome')[0];
    if(!bpm&&mark){
      const factor=({whole:4,half:2,quarter:1,eighth:.5,'16th':.25})[value(mark,'beat-unit')]||1;
      bpm=Number(value(mark,'per-minute'))*factor*(first(mark,'beat-unit-dot')?1.5:1);
    }
    return bpm>0&&Number.isFinite(bpm)?Math.round(Math.max(10,Math.min(360,bpm))*100)/100:0;
  }
  function chord(el,offset){
    function pc(tag){
      const note=first(el,tag);
      if(!note)return;
      const n=({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[value(note,tag+'-step')]+Number(value(note,tag+'-alter')||0)+offset;
      if(Number.isInteger(n))return (n%12+12)%12;
    }
    const root=pc('root'),kind=value(el,'kind');
    if(root==null||!kind||!/^[a-z0-9-]+$/.test(kind))return;
    return {root,kind,bass:pc('bass'),label:first(el,'kind').getAttribute('text')?.slice(0,24)||''};
  }
  function direction(el,at,staffId,voiceId,list){
    const tempo=tempoOf(el);
    if(tempo)list.push({at,tempo});
    if(value(el,'staff')&&staff(el)!==staffId||value(el,'voice')&&voice(el)!==voiceId)return;
    for(const tag of ['words','rehearsal']){
      for(const item of all(el,tag)){
        const label=item.textContent.trim().slice(0,240);
        if(label)list.push({at,[tag]:label});
      }
    }
    const sound=el.localName==='sound'?el:first(el,'sound');
    const symbol=all(el,'dynamics')[0]?.firstElementChild?.localName;
    if(attacks.includes(symbol)){
      list.push({at,attack:symbol});
      if(symbol.endsWith('p'))list.push({at,level:symbol==='sfpp'?37:54});
      return;
    }
    if(symbol==='other-dynamics'){
      const label=all(el,'other-dynamics')[0].textContent.trim();
      if(label)list.push({at,words:label.slice(0,48)});
    }
    const numeric=sound?.getAttribute('dynamics');
    const level=numeric!=null?Number(numeric):dynamicLevels[symbol];
    if(Number.isFinite(level))list.push({at,level:Math.max(0,Math.min(level,127)),
      ...(Object.hasOwn(dynamicLevels,symbol)?{symbol}:{})});
    for(const w of all(el,'wedge')){
      const wedge=w.getAttribute('type');
      if(['crescendo','diminuendo','stop'].includes(wedge))
        list.push({at,wedge,number:Number(w.getAttribute('number'))||1});
    }
  }
  function expression(el){
    const out={};
    for(const name of ['staccato','tenuto','accent','strong-accent','staccatissimo'])
      if(all(el,name).length)out[name]=true;
    for(const s of all(el,'slur')){
      const key=({start:'starts',stop:'stops'})[s.getAttribute('type')];
      if(typeof key==='string')(out[key]??=[]).push(Number(s.getAttribute('number'))||1);
    }
    for(const tag of ['fermata','breath-mark','caesura','arpeggiate'])
      if(all(el,tag).length)out[tag]=true;
    const ornament=['trill-mark','mordent','inverted-mordent','turn','inverted-turn'].find(k=>all(el,k).length);
    if(ornament)out.ornament=ornament;
    const lyrics=children(el,'lyric').slice(0,12).map(l=>({
      text:(value(l,'text')||'').slice(0,100),syllabic:value(l,'syllabic')||''
    })).filter(l=>l.text);
    if(lyrics.length)out.lyrics=lyrics;
    const ratio=first(el,'time-modification');
    if(ratio){
      const actual=Number(value(ratio,'actual-notes')),normal=Number(value(ratio,'normal-notes'));
      if([actual,normal].every(v=>Number.isInteger(v)&&v>0&&v<=1024)){
        out.ratio={actual,normal};
        const print=({whole:8,half:4,quarter:2,eighth:1,'16th':.5,'32nd':.25})[value(el,'type')];
        if(typeof print==='number')out.ratio.printed=print*(first(el,'dot')?1.5:1);
        for(const t of all(el,'tuplet')){
          const type=t.getAttribute('type');
          if(type==='start'||type==='stop')out.ratio[type]=true;
        }
      }
    }
    if(el.hasAttribute('dynamics'))out.velocity=Math.max(0,Math.min(127,Number(el.getAttribute('dynamics'))||0));
    return out;
  }
  function melody({part,id},speed,writtenFor){
    const [staffId,voiceId]=JSON.parse(id);
    const layout=[],directions=[],graces=[];
    const free=!all(part,'time').length;
    const marked=all(part,'transpose').some(tr=>!tr.hasAttribute('number')||tr.getAttribute('number')===staffId);
    const warnings=new Set(),timeline=[];
    let bpm=speed||80;
    if(!speed)warnings.add('No tempo marked. Using 80 BPM.');
    let fifths,mode;
    if(all(part,'sound').some(d=>['dacapo','dalsegno','tocoda'].some(k=>d.hasAttribute(k))))
      warnings.add('Da capo, dal segno and coda jumps are not played.');
    if(all(part,'octave-shift').length)warnings.add('Octave lines use the pitches encoded in the file.');
    if(all(part,'words').length)warnings.add('Text directions are reading cues.');
    let divisions,offset=marked?0:-writtenFor,meter='4/4',barSize=8,base=0;
    const durations=el=>{
      const duration=Number(value(el,'duration'))*2/divisions;
      check(Number.isFinite(duration)&&duration>0,'This part is missing note timing.');
      return duration;
    };
    for(const measure of children(part,'measure')){
      let cursor=0,onset=0,extent=0;
      const group=[],spec={};
      for(const bar of children(measure,'barline')){
        const repeat=first(bar,'repeat');
        if(repeat?.getAttribute('direction')==='forward')spec.forward=true;
        if(repeat?.getAttribute('direction')==='backward'){
          const times=Number(repeat.getAttribute('times'));
          spec.repeat=Number.isInteger(times)&&times>0?Math.min(8,times):2;
        }
        for(const ending of children(bar,'ending')){
          const type=ending.getAttribute('type'),nums=ending.getAttribute('number')||'';
          if(!/^\d+(?:,\s*\d+)*$/.test(nums))continue;
          if(type==='start')spec.ending=nums;
          else if(['stop','discontinue'].includes(type))spec.end={type,nums};
        }
      }

      for(const el of measure.children){
        if(el.localName==='attributes'){
          if(first(el,'divisions'))divisions=Number(value(el,'divisions'));
          const time=first(el,'time');
          if(time){
            const top=Number(value(time,'beats')),bottom=Number(value(time,'beat-type'));
            const next=top+'/'+bottom;
            check(Number.isInteger(top)&&top>=1&&top<=12&&[2,4,8].includes(bottom)&&children(time,'beats').length===1,'Choose a score with a simple time signature.');
            meter=next;barSize=top*8/bottom;
          }
          for(const tr of children(el,'transpose')){
            if(tr.hasAttribute('number')&&tr.getAttribute('number')!==staffId)continue;
            offset=Number(value(tr,'chromatic'))+12*Number(value(tr,'octave-change')||0);
            check(Number.isInteger(offset),'This score has an unsupported transposition.');
          }
          const key=children(el,'key').find(k=>!k.hasAttribute('number')||k.getAttribute('number')===staffId);
          if(key&&first(key,'fifths')){
            const f=Number(value(key,'fifths'));
            if(Number.isInteger(f)){
              fifths=f+7*(offset%12);
              mode=value(key,'mode');
            }
          }
        }else if(el.localName==='harmony'&&staff(el)===staffId){
          const harmony=chord(el,offset);
          const at=grid(base+cursor+Number(value(el,'offset')||0)*2/(divisions||1));
          if(harmony&&Number.isFinite(at))directions.push({at:Math.max(0,at),harmony});
        }else if(el.localName==='direction'||el.localName==='sound'){
          const at=grid(base+cursor+Number(value(el,'offset')||0)*2/(divisions||1));
          if(Number.isFinite(at))direction(el,Math.max(0,at),staffId,voiceId,directions);
        }else if(el.localName==='backup'||el.localName==='forward'){
          cursor+=(el.localName==='backup'?-1:1)*durations(el);
          check(cursor>-.001);
          extent=Math.max(extent,cursor);
        }else if(el.localName==='note'){
          const grace=first(el,'grace'),chord=!!first(el,'chord');
          const n=grace?0:durations(el);
          if(!chord){onset=cursor;cursor+=n}
          extent=Math.max(extent,onset+n);
          if(line(el)!==id)continue;
          if(first(el,'rest')){
            graces.length=0;
            const marks=expression(el);
            if(Object.keys(marks).length)group.push({m:null,marks,start:onset,end:onset+n});
            continue;
          }
          const pitch=first(el,'pitch');
          check(pitch,'Choose a pitched part.');
          const step=value(pitch,'step'),alter=Number(value(pitch,'alter')||0);
          const m=12*(Number(value(pitch,'octave'))+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[step]+alter+offset;
          check(Number.isInteger(m)&&m>=20&&m<=112,'This part has an unsupported pitch. Try another part.');
          if(grace){
            const g={m,slash:grace.getAttribute('slash')==='yes',...expression(el)};
            for(const attr of ['steal-time-following','steal-time-previous','make-time']){
              const v=Number(grace.getAttribute(attr));
              if(v>0&&Number.isFinite(v))g[attr]=attr==='make-time'?v*2/divisions:Math.min(100,v);
            }
            if(graces.length<16)graces.push(g);
            else warnings.add('Very long grace groups shortened.');
            continue;
          }
          const ties=[...children(el,'tie'),...all(el,'tied')].map(t=>t.getAttribute('type'));
          const marks=expression(el);
          if(graces.length)marks.graces=graces.splice(0);
          const note={m,marks,start:onset,end:onset+n,from:ties.includes('stop')||ties.includes('continue'),to:ties.includes('start')||ties.includes('continue')};
          const prev=group.at(-1);
          if(chord&&prev&&prev.start===onset){
            warnings.add('Chords use the highest note.');
            if(m>prev.m)group[group.length-1]={...note,marks:{...prev.marks,...marks}};
            else Object.assign(prev.marks,marks);
          }else group.push(note);
        }
      }
      const width=extent||barSize;
      const length=grid(grid(base+width)-grid(base));
      check(length>0 && layout.length<5000,'Invalid measure length or score too long.');
      if(fifths!=null){
        spec.fifths=fifths;
        if(mode&&/^[a-z]+$/.test(mode))spec.mode=mode;
      }
      layout.push({meter,n:length,...spec});
      for(const note of group){
        note.start+=base;note.end+=base;
        const prev=timeline.at(-1);
        if(prev&&note.m===prev.m&&(note.from||prev.to)&&Math.abs(note.start-prev.end)<.001){
          // A tie may cross into a tuplet. Keep its printed pieces but
          // play and edit it as one note.
          if(prev.marks.ratio||note.marks.ratio||prev.marks.pieces){
            const piece=t=>({n:grid(t.end-t.start),ratio:t.marks.ratio});
            (prev.marks.pieces??=[piece(prev)]).push(piece(note));
          }
          prev.end=note.end;prev.to=note.to;Object.assign(prev.marks,note.marks);
          if(prev.marks.pieces)delete prev.marks.ratio;
        }else timeline.push(note);
      }
      base+=width;
      check(Math.round(base)<20000,'This score is too long. Export a shorter section.');
    }
    const events=[];
    let cursor=0;
    function push(m,n,marks){
      n=grid(n);if(!n)return;
      check(n>0&&n<=4000&&events.length<5000,'Choose a shorter, single melody line.');
      events.push({m,n,...marks});
    }
    for(const note of timeline){
      const start=grid(note.start),end=grid(note.end);
      if(Math.abs(start-note.start)>.001||Math.abs(end-note.end)>.001)warnings.add('Some rhythms rounded to fit the timing grid.');
      check(start>=cursor,'Overlapping notes in this voice. Try another part.');
      if(end<=start){warnings.add('A note was shorter than the timing grid.');continue}
      push(null,start-cursor);push(note.m,end-start,note.marks);cursor=end;
    }
    check(cursor>0,'No notes long enough for the timing grid.');
    push(null,grid(base)-cursor);
    directions.sort((a,b)=>a.at-b.at);
    for(let i=directions.length-1;i>=0;i--){
      const d=directions[i];
      if(d.tempo&&d.at===0){bpm=d.tempo;directions.splice(i,1)}
    }
    if(directions.length>20000)throw Error('Too many score markings. Export a shorter section.');
    if(directions.some(d=>d.tempo))warnings.add('Follows tempo changes.');
    if(layout.some(b=>b.repeat))warnings.add('Follows written repeats.');
    if(events.some(e=>e.arpeggiate))warnings.add('Rolled chords use the melody note.');
    const mixed=layout.some(b=>b.meter!==layout[0].meter);
    return {events,bpm,meter:layout[0].meter,layout,free,directions,marked,
      meterLabel:free?'Free meter':mixed?'Mixed meter':meter,warnings:[...warnings]};
  }

  const sources={
    muse:{name:'MuseTrainer',site:'https://musetrainer.github.io/library/',index:'https://musetrainer.github.io/library/'},
    lieder:{name:'OpenScore Lieder',site:'https://fourscoreandmore.org/openscore/lieder/',index:'https://raw.githubusercontent.com/OpenScore/Lieder/main/data/corpus_conversion.json'}
  };
  async function fetchFile(url,signal){
    const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal});
    check(response.ok && response.body,'Score unavailable. Check your connection or choose a file instead.');
    return read(response.body);
  }
  async function catalogue(source,signal){
    const index=text(await fetchFile(sources[source].index,signal));
    const list=[];
    if(source==='muse'){
      // Read just the public score links. Never inject remote markup.
      for(const match of index.matchAll(/href="(https:\/\/musetrainer\.github\.io\/library\/scores\/[^"<>]+\.mxl)"/gi)){
        const url=new URL(match[1]);
        if(!url.pathname.startsWith('/library/scores/'))continue;
        list.push({url:url.href,title:decodeURIComponent(url.pathname.split('/').pop()).replace(/\.mxl$/i,'').replaceAll('_',' ')});
      }
    }else{
      for(const entry of JSON.parse(index)){
        const path=entry.out?.match(/^\.\.\/scores\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+\.mxl)$/);
        if(!path||path.includes('..'))continue;
        // The published catalog still uses the old composer folder.
        const folders=path.slice(1);
        if(folders[0]==='Hensel,_Fanny_(Mendelssohn)')folders[0]='Hensel,_Fanny';
        const url='https://raw.githubusercontent.com/OpenScore/Lieder/main/scores/'+folders.map(encodeURIComponent).join('/');
        const title=(path[3]+' · '+path[1]+(path[2]==='_'?'':' · '+path[2])).replaceAll('_',' ');
        list.push({title,url});
      }
    }
    check(list.length,'No scores available from this library right now.');
    return list;
  }
  // Keep the editor intact while choosing a score. Never use downloaded text as HTML.
  const catalogues=new Map();
  function picker(host,onOpen,onClose){
    host.innerHTML=`<div class="hm-tools"><h3>Browse scores</h3>
      <button type="button" id="mxCancel">Cancel</button></div>
      <div class="mx-sources">
        <button id="mxFile">Import MusicXML</button>
        <button data-source="muse">MuseTrainer</button>
        <button data-source="lieder">OpenScore Lieder</button>
      </div>
      <p id="mxMessage" role="status"></p>
      <div id="mxPreview" hidden>
        <h3 id="mxTitle"></h3>
        <label>Melody line<select id="mxPart"></select></label>
        <p id="mxInfo"></p>
        <p id="mxPitch"></p>
        <label class="mx-written"><input type="checkbox" id="mxWritten">Already written for my sax</label>
        <p id="mxWarnings"></p>
        <button class="hm-main" id="mxOpen">Open melody</button>
      </div>
      <div id="mxList" hidden>
        <input id="mxSearch" type="search" placeholder="Search scores" aria-label="Search scores">
        <div class="hm-tools"><span id="mxCount"></span><a id="mxLink" target="_blank" rel="noopener noreferrer">Visit library ↗</a></div>
        <div id="mxResults"></div>
        <button id="mxMore">Show more</button>
      </div>`;
    const el=id=>host.querySelector('#mx'+id);
    let pending,entries=[],visible;
    function cancel(){pending?.abort()}
    function start(){
      cancel();
      pending=new AbortController();
      el('Preview').hidden=true;
      el('Message').textContent='Opening…';
      return pending.signal;
    }
    function problem(e){
      el('Message').textContent=e instanceof TypeError?'Unable to open this score. Check your connection or try a local MusicXML file.':
        e instanceof RangeError?'Damaged MXL file. Try another score.':e.message;
    }
    function preview(score){
      const select=el('Part');
      el('Title').textContent=score.title;
      select.replaceChildren(...score.lines.map((s,i)=>new Option(s,i)));
      select.parentElement.hidden=score.lines.length===1;
      el('Preview').hidden=false;
      el('Message').textContent='Choose one melody to play on your sax. Opening it replaces the current draft.';
      const written=el('Written'),instrument=$('horn');
      function update(){
        const btn=el('Open');
        btn.disabled=true;written.parentElement.hidden=true;
        try{
          const offset=Number(instrument.value);
          const result=score.select(+select.value,written.checked?offset:0);
          written.parentElement.hidden=result.marked;
          const first=result.events.findIndex(e=>e.m!==null);
          const concert=result.events[first].m;
          const fitted=Melody.transpose(result.events,offset);
          const source=result.marked?'File transposition applied':written.checked?'Written part':'Concert score';
          el('Pitch').textContent=source+' · First note '+pitch(concert)+' concert → '+pitch(fitted.notes[first])+' on '+instrument.selectedOptions[0].textContent;
          if(fitted.shift||fitted.folded)result.warnings.push('Octave adjusted to fit your sax.');
          const count=result.events.filter(e=>e.m!==null).length;
          el('Info').textContent=score.lines.length===1?score.lines[0]+' · ':'';
          el('Info').textContent+=count+' notes · '+result.meterLabel+' · '+result.bpm+' BPM';
          el('Warnings').textContent=result.warnings.join(' ');
          btn.disabled=false;
          btn.onclick=()=>onOpen({...result,title:score.title});
        }catch(e){
          el('Pitch').textContent='';
          el('Info').textContent='';
          el('Warnings').textContent=e.message;
        }
      }
      select.onchange=()=>{written.checked=false;update()};
      written.onchange=update;
      select.onchange();
      host.scrollIntoView({block:'nearest'});
    }
    async function choose(file,entry){
      const signal=start();
      try{
        if(file)check(file.size<=limit,'Choose a score under 8 MB.');
        const bytes=file?new Uint8Array(await file.arrayBuffer()):await fetchFile(entry.url,signal);
        const score=await open(bytes,file?.name||entry.title);
        if(signal.aborted)return;
        if(entry)score.title=entry.title.slice(0,60);
        preview(score);
      }catch(e){if(!signal.aborted)problem(e)}
    }
    const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    function results(){
      const words=normalize(el('Search').value).split(/\s+/);
      const items=entries.filter(e=>words.every(w=>normalize(e.title).includes(w)));
      el('Count').textContent=items.length+' scores';
      el('Results').replaceChildren(...items.slice(0,visible).map(entry=>{
        const button=document.createElement('button');
        button.textContent=entry.title;
        button.onclick=()=>choose(null,entry);
        return button;
      }));
      el('More').hidden=visible>=items.length;
    }
    async function browse(id){
      const signal=start();
      el('List').hidden=true;
      host.querySelectorAll('[data-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.source===id)));
      try{
        const list=catalogues.get(id)||await catalogue(id,signal);
        if(signal.aborted)return;
        catalogues.set(id,list);
        entries=list;
        el('Link').href=sources[id].site;
        el('Message').textContent=id==='muse'?'Try “Ode to Joy” or “Minuet”. For piano, start with staff 1.':'Try “Brahms” or “Schubert”. Singstimme means the vocal line.';
        el('Search').value='';
        visible=20;
        el('List').hidden=false;
        results();
      }catch(e){if(!signal.aborted)problem(e)}
    }
    el('Search').oninput=()=>{visible=20;results()};
    el('More').onclick=()=>{visible+=20;results()};
    el('Cancel').onclick=onClose;
    host.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>browse(b.dataset.source));
    el('File').onclick=()=>host.parentElement.querySelector('#hmFile').click();
    return {cancel,browse,file:file=>choose(file)};
  }
  return {open,limit,catalogue,sources,fetchFile,picker};
})();
