// Key Finder uses concert pitch for detection. The shared scale spelling and
// fingering functions supply the corresponding written saxophone notes.
const SongKey = (() => {
  const storage='sax.song-keys.v1';
  const fifths=[0,7,2,9,4,11,6,1,8,3,10,5];
  const name=k=>scaleRoot(k.root,k.minor?'Natural minor':'Major');
  const title=k=>name(k)+(k.minor?' minor':' major');
  const short=k=>name(k)+(k.minor?'m':'');
  const relative=k=>({root:(k.root+(k.minor?3:9))%12,minor:!k.minor});
  const same=(a,b)=>!!a && !!b && a.root===b.root && a.minor===b.minor;
  const transposed=(k,horn)=>({root:(k.root+horn)%12,minor:k.minor});
  function scale(k) {
    const type=k.minor?'Natural minor':'Major';
    const midi=[...patterns[type],12].map(n=>60+k.root+n);
    return {midi,names:spellScale(midi,type),type};
  }
  function wheel(pitches=false) {
    const point=(r,degrees)=>{
      const a=degrees*Math.PI/180;
      return [180+r*Math.sin(a),180-r*Math.cos(a)].map(n=>n.toFixed(2)).join(' ');
    };
    return (pitches?[false]:[false,true]).map(minor=>fifths.map((pc,i)=>{
      const k={root:(pc+(minor?9:0))%12,minor};
      const a=i*30,outer=minor?119:175,inner=minor?70:121;
      const [x,y]=point((outer+inner)/2,a).split(' ');
      const path='M'+point(outer,a-14.7)+'A'+outer+' '+outer+' 0 0 1 '+point(outer,a+14.7)+
        ' L'+point(inner,a+14.7)+'A'+inner+' '+inner+' 0 0 0 '+point(inner,a-14.7)+'Z';
      if(pitches)return `<g data-pc="${pc}"><path d="${path}"/><text x="${x}" y="${y}" dy=".35em" text-anchor="middle">${N[pc]}</text></g>`;
      return `<g role="button" aria-label="Concert ${title(k)}" tabindex="0" data-root="${k.root}" data-minor="${+minor}" class="${minor?'sk-minor':'sk-major'}">
        <path d="${path}"/><text x="${x}" y="${y}" dy=".35em" text-anchor="middle">${short(k)}</text></g>`;
    }).join('')).join('');
  }
  // Keep the voicing intact if a chord needs moving into the sax's range.
  function pianoNotes(pcs,octave,horn){
    const concert=[...pcs].sort((a,b)=>a-b).map(pc=>12*(octave+1)+pc);
    let shift=0;
    if(concert.length){
      while(concert[0]+horn+shift<58)shift+=12;
      while(concert.at(-1)+horn+shift>90)shift-=12;
    }
    return {concert,written:concert.map(m=>m+horn+shift),shift};
  }
  const chordShapes=[
    ['major',[0,4,7]],['minor',[0,3,7]],['diminished',[0,3,6]],
    ['major 7',[0,4,7,11]],['minor 7',[0,3,7,10]],['dominant 7',[0,4,7,10]]
  ];
  function describeChord(notes){
    for(const [quality,steps] of chordShapes){
      if(steps.length!==new Set(notes.map(m=>m%12)).size)continue;
      for(const root of notes){
        const intervals=notes.map(m=>(m-root+120)%12);
        if(!intervals.every(d=>steps.includes(d)))continue;
        const tonic=scaleRoot(root%12,steps[1]===4?'Major':'Natural minor');
        // Spell stacked thirds even in inversions, e.g. E major uses G♯, not A♭.
        const labels=notes.map((m,i)=>{
          const degree=(letters.indexOf(tonic[0])+2*steps.indexOf(intervals[i]))%7;
          const octave=Math.round((m-natural[degree])/12)-1;
          const accidental=m-12*(octave+1)-natural[degree];
          return letters[degree]+(accidental<0?'♭':'♯').repeat(Math.abs(accidental))+octave;
        });
        return {name:tonic+' '+quality,labels};
      }
    }
    const labels=notes.map(pitch);
    return {name:notes.length===1?labels[0]:notes.map(m=>N[m%12]).join(' · ')||'—',labels};
  }
  function pianoCard(concert,written,label=pitch(written)){
    const keys=fing(written,false);
    const fingers=defs.filter(d=>keys.includes(d[0])).map(d=>d[3]).join(', ')||'All keys open';
    return `<button class="sk-piano-card" data-sax="${written}" aria-label="Piano ${pitch(concert)}. Hear written ${label}. ${fingers}">
      <span><span class="sk-instrument">Piano </span>${pitch(concert)}</span><strong>${label}</strong>
      <svg aria-hidden="true" viewBox="12 -4 194 398">${diagram(keys)}</svg></button>`;
  }
  function chordView(written,concert){
    const sax=describeChord(written);
    const rows=Math.ceil(written.length/5);
    return {written:sax.name,concert:describeChord(concert).name,
      columns:rows?Math.ceil(written.length/rows):1,
      cards:written.map((m,i)=>pianoCard(concert[i],m,sax.labels[i])).join('')};
  }
  function piano(attr='piano') {
    const whites=[0,2,4,5,7,9,11];
    return N.map((n,i)=>{
      const white=whites.indexOf(i);
      const x=white<0?whites.indexOf(i-1)+.7:white;
      return `<button class="${white<0?'sk-black':'sk-white'}" data-${attr}="${i}" style="left:${100*x/7}%" aria-label="Concert ${n}"><i></i><span>${n}</span></button>`;
    }).join('');
  }
  const mic='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg>';
  function markup() {
    return `<div id="songRoom">
      <div class="sk-head"><h2>Key Finder</h2>
        <div class="sk-tabs" role="group" aria-label="Key Finder tools">
          <button data-page="listen">Listen</button><button data-page="piano">Piano</button><button data-page="melody">Melody</button><button data-page="manual">Manual</button><button data-page="saved">Saved</button>
        </div>
      </div>
      <div id="skLive">
        <section class="sk-wheel-card">
          <div class="sk-bar"><div id="skState">Mic off</div><button id="skReset">↺ Reset</button></div>
          <div class="sk-wheel">
            <svg viewBox="0 0 360 360" role="group" aria-label="Concert keys in fifths. Outer major, inner minor.">${wheel()}</svg>
            <div class="sk-center"><small id="skKind">CONCERT</small><strong id="skRoot">?</strong><span id="skScore">Choose a key</span></div>
          </div>
          <div class="sk-window" role="group" aria-label="Listening window">
            <button data-window="8">8 sec</button><button data-window="20">20 sec</button><button data-window="0">Whole song</button>
          </div>
          <div class="mic-input" id="skInput" hidden></div>
          <div class="sk-controls"><button id="skListen" class="on">${mic}Listen</button><button id="skRetry" hidden>Retry mic</button><button id="skDemo">Try demo</button></div>
          <div id="skHint" role="status"></div>
        </section>
        <div class="sk-right">
          <section class="sk-scale">
            <div class="sk-pitches">
              <div class="sk-pair">
                <div><small>CONCERT KEY</small><h3 id="skConcert">—</h3></div>
                <span aria-hidden="true">→</span>
                <div><small id="skHorn"></small><h3 id="skWritten">—</h3></div>
              </div>
              <div class="sk-keyboard" role="group" aria-label="Concert piano. Tap to hear a saxophone reference">${piano()}</div>
              <div class="sk-legend"><span>Scale</span><span>Root</span><span id="skNoteLegend">Heard now</span></div>
              <div id="skQuick" hidden></div>
              <div id="skHeard">Concert notes heard · —</div>
              <div id="skRelation"></div>
              <button id="skCompare" hidden></button>
            </div>
            <div class="sk-fingerings">
              <div class="sk-subhead"><h3>Written fingerings</h3><button id="skSave" hidden>＋ Save song</button></div>
              <form id="skForm" hidden><label>Song name<input id="skName" required maxlength="80" autocomplete="off"></label><button class="on">Save</button></form>
              <p id="skMessage" role="status"></p>
              <div id="skNotes"></div>
              <div id="skActions" hidden><button aria-pressed="false" id="skPlay">▶ Play scale</button><button class="on" id="skPractice">Practice scale →</button>
                <button id="skOpen">Full scale</button><button id="skPenta">Pentatonic</button>
              </div>
            </div>
          </section>
          <section class="sk-results">
            <div class="sk-bar"><h3>Top matches</h3><small id="skFit"></small></div>
            <div id="skMatches"></div>
          </section>
        </div>
      </div>
      <section id="skPiano" hidden>
        <div class="sk-piano-left">
        <div class="sk-bar">
          <div class="sk-tabs" role="group" aria-label="Piano mode">
            <button id="skSingle">Note</button><button id="skChord">Chord</button>
          </div>
          <div class="sk-octave" role="group" aria-label="Piano octave">
            <button id="skLower" aria-label="Lower piano octave">−</button>
            <span id="skOctave"></span>
            <button id="skHigher" aria-label="Raise piano octave">+</button>
          </div>
        </div>
        <div class="sk-pair" aria-live="polite">
          <div><small>PIANO · CONCERT</small><h3 id="skPianoName"></h3></div>
          <span aria-hidden="true">→</span>
          <div><small id="skSaxLabel"></small><h3 id="skSaxName"></h3></div>
        </div>
        <div class="sk-keyboard" id="skPianoKeys" role="group" aria-label="Concert piano notes">${piano('key')}</div>
        <p id="skPianoHelp"></p>
        </div>
        <div class="sk-piano-right">
        <div class="sk-bar"><h3><span>Written </span>fingerings</h3>
          <button id="skClear">Clear</button>
          <button id="skArp" class="on" aria-pressed="false"></button>
        </div>
        <p id="skShift" role="status" hidden></p>
        <div id="skCards"></div>
        </div>
      </section>
      <div id="skMelody" hidden></div>
      <div id="skManual" hidden></div>
      <div id="skSaved" hidden><h3>Saved songs</h3><p>Concert keys saved in this browser. Change your instrument to see what to play.</p><div id="skLibrary"></div><div id="skSavedMelodies"></div></div>
    </div>`;
  }
  let current=null, previous=null, windowSize=20;
  function open(root) {
    root.innerHTML=markup();
    const room=$('songRoom'), sectors=[...room.querySelectorAll('.sk-wheel g')];
    const melody=Melody.open($('skMelody'));
    const meter=Listening.levelMeter('sk',$('skListen'));
    let key=previous, result=null, source=key?'Selected':'', mode='', demoTimer, playback=null;
    let compute, lastSound, lastUpdate, pending, wins=0, chartKey='', page='listen';
    // Display only. Remember accepted notes between frames without feeding them
    // back into scoring or extending the analysis window.
    let lastNote=null, lastHeard=[];
    let songs=[], storageOK=true;
    try {
      const items=JSON.parse(localStorage.getItem(storage)||'[]');
      songs=items.filter(s=>s && typeof s.label==='string' && typeof s.minor==='boolean' && Number.isInteger(s.root) && s.root>=0 && s.root<12);
    }catch{storageOK=false}
    const horn=()=>Number($('horn').value);
    const written=()=>transposed(key,horn());
    const say=msg=>{if($('skHint').textContent!==msg)$('skHint').textContent=msg};
    const message=msg=>{$('skMessage').textContent=msg};
    const liveHelp='Play music near the mic, or tap a key. Major is outside, minor inside.';
    function stopScale(){
      halt();
      finishScale();
    }
    function finishScale(){
      if(playing)pianoTransport(false);
      $('skQuick').hidden=true;
      playback=null;
      $('skPlay').setAttribute('aria-pressed','false');
      $('skPlay').textContent='▶ Play scale';
      room.querySelectorAll('.sk-playing').forEach(b=>b.classList.remove('sk-playing'));
    }
    function stop(msg) {
      if(page==='melody')melody.stop();
      stopScale();
      meter.hide();
      $('skListen').hidden=false;
      room.classList.remove('sk-hearing');
      if(mode){
        clearInterval(demoTimer);
        Listening.stop();
        mode='';
        compute=null;
        $('skState').textContent='Mic off';
        $('skListen').innerHTML=mic+'Listen';
        $('skDemo').hidden=false;
        room.classList.remove('sk-active');
        if(!key)render();
        say(msg||'Stopped. Listen again to start a new scan.');
      }
      if(msg)say(msg);
      highlight(null);
    }
    function highlight(loud){
      const transpose=horn();
      const held=loud==null && lastNote!=null;
      room.classList.toggle('sk-held',held && !key);
      const legend=held?'Last heard':'Heard now';
      if($('skNoteLegend').textContent!==legend)$('skNoteLegend').textContent=legend;
      for(const b of room.querySelectorAll('[data-piano]')){
        const pc=+b.dataset.piano;
        b.classList.toggle('sk-loud',pc===loud);
        b.classList.toggle('sk-last',held && lastHeard.includes(pc));
      }
      const notes=(held?'Last concert notes':'Concert notes heard')+' · '+(lastHeard.map(i=>N[i]).join('  ')||'—');
      if($('skHeard').textContent!==notes)$('skHeard').textContent=notes;
      if(!key && lastNote!=null){
        room.classList.toggle('sk-hearing',!held);
        $('skRoot').textContent=N[lastNote];
        $('skKind').textContent=held?'LAST NOTE':'NOTE HEARD';
        $('skScore').textContent=!mode?'Stopped':held?'Listening…':'Finding key…';
      }
      for(const b of room.querySelectorAll('[data-written]'))b.classList.toggle('sk-heard',loud!==null && (+b.dataset.written-transpose)%12===loud);
    }
    function renderChart() {
      const id=(key?short(key):'?')+horn();
      if(chartKey===id)return;
      chartKey=id;
      $('skForm').hidden=true;
      message('');
      $('skSave').hidden=$('skActions').hidden=!key;
      $('skHorn').textContent=$('horn').selectedOptions[0].textContent.toUpperCase()+' · WRITTEN';
      $('skConcert').textContent=key?title(key):'—';
      $('skWritten').textContent=key?title(written()):'—';
      $('skCompare').hidden=!key;
      if(key)$('skCompare').textContent='Try '+title(relative(key))+' →';
      const tones=key?scale(key).midi.map(n=>n%12):[];
      for(const b of room.querySelectorAll('[data-piano]')){
        const i=+b.dataset.piano;
        b.classList.toggle('sk-tone',tones.includes(i));
        b.classList.toggle('sk-home',key?.root===i);
      }
      if(!key){
        $('skNotes').innerHTML='<p>Your saxophone scale will appear here.</p>';
        return;
      }
      const {midi,names}=scale(written());
      $('skNotes').innerHTML=midi.map((m,i)=>`<button data-written="${m}" aria-label="Hear ${names[i]}. ${defs.filter(d=>fing(m,false).includes(d[0])).map(d=>d[3]).join(', ')||'All keys open'}">
        <strong>${names[i]}</strong><svg aria-hidden="true" viewBox="12 -4 194 398">${diagram(fing(m,false))}</svg></button>`).join('');
    }
    function render(){
      const matches=result?.matches||[];
      const automatic=source==='Estimate'||source==='Demo';
      const holding=automatic && key && !same(key,matches[0]);
      const confidence=holding?'Last match':result?.confidence+'% confidence';
      if(key || lastNote==null){
        room.classList.remove('sk-hearing');
        $('skRoot').textContent=key?short(key):'?';
        $('skKind').textContent=automatic?source.toUpperCase():'CONCERT';
        $('skScore').textContent=key?(automatic?confidence:source):mode?'Listening…':'Choose a key';
      }
      for(const g of sectors){
        const item={root:+g.dataset.root,minor:!!+g.dataset.minor};
        g.setAttribute('aria-pressed',String(same(item,key)));
        g.classList.toggle('sk-close',matches.slice(0,3).some(k=>same(k,item)));
      }
      $('skFit').textContent=matches.length?'Scale fit':'';
      if(matches.length){
        for(let i=0;i<matches.length;i++){
          const m=matches[i];
          let b=$('skMatches').children[i];
          if(!b || !b.matches('button')){
            if(!i)$('skMatches').replaceChildren();
            b=document.createElement('button');
            b.innerHTML='<span></span><i></i><strong></strong>';
            $('skMatches').append(b);
          }
          b.dataset.matchIndex=i;
          b.setAttribute('aria-pressed',String(same(m,key)));
          b.firstElementChild.textContent=title(m);
          b.lastElementChild.textContent=m.fit+'%';
          b.style.setProperty('--fit',m.fit+'%');
        }
      }else $('skMatches').innerHTML='<p>Listen for a few chords to compare possible keys.</p>';
      renderChart();
      if(!key)$('skRelation').textContent='Listen to a song or select its concert key.';
      else if(holding)$('skRelation').textContent='Showing the last stable key.';
      else if(automatic && result?.home!=null)
        $('skRelation').textContent='Possible home note · concert '+N[result.home]+'. Compare the relative key.';
      else $('skRelation').textContent='Relative key · Same notes, different home note';
      highlight(mode?result?.loud??null:null);
    }
    function choose(root,minor,label='Selected') {
      const returnToWheel=page!=='listen'||$('skConcert').getBoundingClientRect().bottom<0;
      stop();
      lastNote=null;lastHeard=[];
      key=previous={root,minor};
      source=label;
      switchPage('listen');
      say('Tap a fingering to hear it, or try the full scale.');
      render();
      if(returnToWheel)$('skConcert').scrollIntoView({block:'nearest'});
    }
    function reset(){
      stop(liveHelp);
      lastNote=null;lastHeard=[];
      result=key=previous=null;
      source='';
      $('skForm').hidden=true;
      render();
    }
    function update(input,now,spacing) {
      const next=compute(input,now,spacing);
      if(next.loud!=null){
        lastNote=next.loud;
        lastHeard=next.heard.includes(lastNote) && next.heard.length<10 ? next.heard : [lastNote];
      }
      if(next.signal)lastSound=now;
      // Report interruptions immediately, even between slower key estimates.
      const inputState=mode==='mic'?meter.state:'';
      const issue=inputState==='Paused'?'Mic paused. Tap Retry mic.':
        inputState==='No signal'?'No sound yet. Play some music nearby.':'';
      if(now-lastUpdate<280){
        if(issue)say(issue);
        highlight(next.loud);
        return;
      }
      lastUpdate=now;
      result=next;
      const best=next.matches[0];
      if(best) {
        wins=same(pending,best)?wins+1:1;
        pending=best;
        if(wins>=3 || same(key,best)){
          if(!same(key,best))key=previous={root:best.root,minor:best.minor};
          source=mode==='demo'?'Demo':'Estimate';
          if(mode==='mic')PracticeTracker.match(title(key));
        }
      } else {
        // A gap breaks the candidate streak, not the last confirmed chart.
        pending=null;
        wins=0;
      }
      if(mode==='demo')say('Silent demo · Simulated chords in G major.');
      else if(issue)say(issue);
      else if(inputState==='Checking')say('Play a song near your microphone.');
      else if(now-lastSound>1300)say(inputState==='Quiet'?'Very quiet. Move closer to the music.':'Sound detected. Play a clear melody or a few chords.');
      else if(next.heard.length>=10)say('Many notes overlap. Try a clearer melody or a shorter section.');
      else if(!key)say('Listening for more notes and chords…');
      else if(!same(key,best))say('Keeping '+title(key)+' while listening for a new key.');
      else if(next.confidence<65)say('Several keys fit. Try another phrase or choose a match.');
      else say('Likely '+title(key)+'. Tap Stop to keep this result.');
      render();
    }
    function start(demo) {
      reset();
      mode=demo?'demo':'mic';
      compute=demo?SongAnalysis.session(windowSize):SongAnalysis.stream(windowSize,Tuning.a);
      lastSound=performance.now();
      lastUpdate=-Infinity;
      wins=0;pending=null;
      $('skDemo').hidden=true;
      $('skListen').textContent='■  Stop';
      room.classList.add('sk-active');
      $('skState').textContent=demo?'Demo · Mic off':'Starting…';
      say(demo?'Silent demo · Simulated chords in G major.':'Waiting for microphone permission. Choose Allow in your browser to listen.');
      if(demo){
        // Same ranking pipeline, with synthetic features and no audio or mic.
        const chords=[[7,11,2],[0,4,7],[2,6,9],[7,11,2],[4,7,11],[9,0,4],[2,6,9],[7,11,2]];
        let i=0;
        const step=()=>{
          const chord=chords[Math.floor(i/9)%chords.length];
          const notes=N.map((_,j)=>chord.includes(j)?(j===chord[0] ? .46 : .27):0);
          update({notes,bass:N.map((_,j)=>+(j===chord[0])),loud:chord[Math.floor(i/3)%3]},performance.now());
          if(++i===72)stop('Demo complete · G major chord progression. Mic off.');
        };
        demoTimer=setInterval(step,120);
        step();
      }else Listening.start(()=>{
        meter.show();
        $('skState').textContent='Mic on';
        say('Play a song near your microphone.');
      },update,msg=>{
        stop(msg);
        $('skListen').hidden=true;
        $('skRetry').hidden=false;
      },{spectrum:true,meter,session:{source:'Key Finder'}});
    }
    let octave=4, chord=false, selected=[0], playing=false;
    const pianoKeys=[...$('skPianoKeys').querySelectorAll('[data-key]')];
    function markPiano(index){
      $('skCards').querySelectorAll('[data-sax]').forEach((card,i)=>card.classList.toggle('sk-playing',i===index));
      for(const b of pianoKeys)b.classList.toggle('sk-playing',+b.dataset.key===selected[index]);
    }
    function pianoTransport(active){
      playing=active;
      $('skArp').setAttribute('aria-pressed',String(active));
      $('skArp').textContent=active?'■ Stop':selected.length>1?'▶ Play arpeggio':'▶ Hear note';
      $('skArp').disabled=!selected.length;
      if(!active)markPiano(-1);
    }
    function drawPiano(){
      const {concert,written,shift}=pianoNotes(selected,octave,horn());
      $('skSingle').setAttribute('aria-pressed',String(!chord));
      $('skChord').setAttribute('aria-pressed',String(chord));
      $('skLower').disabled=octave===3;
      $('skHigher').disabled=octave===5;
      $('skOctave').textContent='C'+octave+' – B'+octave;
      const view=chordView(written,concert);
      $('skPianoName').textContent=view.concert;
      $('skSaxLabel').textContent=$('horn').selectedOptions[0].textContent.toUpperCase()+' · WRITTEN';
      $('skSaxName').textContent=view.written;
      for(const b of pianoKeys){
        const pc=+b.dataset.key;
        b.setAttribute('aria-label','Piano '+N[pc]+octave);
        b.setAttribute('aria-pressed',String(selected.includes(pc)));
      }
      $('skPianoHelp').textContent=!chord?'Tap a piano key to hear it and see what to finger.':
        selected.length<3?'Tap keys to add or remove notes. Try C, E and G.':'Tap a fingering to hear it, or play the notes in order.';
      $('skShift').hidden=!shift;
      $('skShift').textContent=shift?'Played '+(Math.abs(shift)===12?'one octave':'two octaves')+(shift>0?' higher':' lower')+' to fit your sax.':'';
      $('skClear').hidden=!chord;
      $('skClear').disabled=!selected.length;
      // Balance the rows at five per row at most, e.g. six notes become 3 + 3.
      $('skPiano').classList.toggle('sk-stacked',written.length>=5);
      $('skCards').style.setProperty('--columns',view.columns);
      $('skCards').innerHTML=view.cards||
        '<button id="skExample">Try C major · C E G</button>';
      pianoTransport(false);
    }
    function setPianoMode(multi){
      if(chord===multi)return;
      stopScale();
      chord=multi;
      selected=chord?[]:[selected[0]??0];
      drawPiano();
    }
    $('skSingle').onclick=()=>setPianoMode(false);
    $('skChord').onclick=()=>setPianoMode(true);
    $('skClear').onclick=()=>{stopScale();selected=[];drawPiano()};
    $('skLower').onclick=()=>{stopScale();octave--;drawPiano()};
    $('skHigher').onclick=()=>{stopScale();octave++;drawPiano()};
    $('skPianoKeys').onclick=e=>{
      const b=e.target.closest('[data-key]');
      if(!b)return;
      stopScale();
      const pc=+b.dataset.key;
      if(!chord)selected=[pc];
      else if(selected.includes(pc))selected=selected.filter(n=>n!==pc);
      else selected=[...selected,pc].sort((a,b)=>a-b);
      drawPiano();
      const index=selected.indexOf(pc);
      if(index!==-1)sound(pianoNotes(selected,octave,horn()).written[index]);
    };
    $('skCards').onclick=e=>{
      if(e.target.closest('#skExample')){
        stopScale();selected=[0,4,7];drawPiano();return;
      }
      const b=e.target.closest('[data-sax]');
      if(!b)return;
      stopScale();sound(+b.dataset.sax);
    };
    $('skArp').onclick=()=>{
      if(playing){stopScale();return}
      stopScale();
      const {written}=pianoNotes(selected,octave,horn());
      if(!written.length)return;
      pianoTransport(true);
      playPhrase(written,()=>.72,markPiano,()=>pianoTransport(false));
    };
    function switchPage(to){
      if(page===to && to==='melody')return;
      if(page!==to)stop();
      page=to;
      $('skLive').hidden=to!=='listen';
      $('skPiano').hidden=to!=='piano';
      if(to==='piano'&&!playing)drawPiano();
      if(to==='piano'&&location.hash!=='#piano')history.replaceState(history.state,'','#piano');
      if(to!=='piano'&&location.hash==='#piano')history.replaceState(history.state,'','#key-finder');
      $('skMelody').hidden=to!=='melody';
      if(to==='melody')melody.render();
      $('skManual').hidden=to!=='manual';
      $('skSaved').hidden=to!=='saved';
      for(const b of room.querySelectorAll('[data-page]'))b.setAttribute('aria-pressed',String(b.dataset.page===to));
      if(to==='manual')finder($('skManual'));
      if(to==='saved')library();
    }
    function library(){
      melody.library($('skSavedMelodies'),()=>switchPage('melody'));
      const list=$('skLibrary');
      list.replaceChildren();
      if(!songs.length)list.textContent=storageOK?'No songs yet. Choose a key and tap Save song.':'Browser storage is unavailable.';
      songs.forEach((s,i)=>{
        const row=document.createElement('div');
        row.innerHTML='<button><strong></strong><span></span></button><button>Remove</button>';
        row.querySelector('strong').textContent=s.label;
        row.querySelector('span').textContent=title(s)+' → '+title(transposed(s,horn()))+' written';
        row.firstChild.onclick=()=>choose(s.root,s.minor,'Saved');
        row.lastChild.onclick=()=>{
          if(!confirm('Remove “'+s.label+'” from saved songs?'))return;
          if(store(songs.filter((_,j)=>i!==j)))library();
          else row.lastChild.textContent='Remove failed';
        };
        list.append(row);
      });
    }
    function store(list){
      try{localStorage.setItem(storage,JSON.stringify(list));songs=list;storageOK=true;return true}
      catch{return false}
    }
    function openScale(action) {
      const {root,minor}=written();
      navigateToTab('Scales');
      $('root').value=root;
      $('scale').value=action==='pentatonic'?(minor?'Minor pentatonic':'Major pentatonic'):(minor?'Natural minor':'Major');
      regenerate();
      if(action==='practice')$('coachScale').click();
      window.scrollTo(0,0);
    }
    function play(){
      if(playback!==null){stopScale();return}
      stop();
      const tiles=room.querySelectorAll('[data-written]');
      playback=true;
      $('skPlay').setAttribute('aria-pressed','true');
      $('skPlay').textContent='■ Stop scale';
      playPhrase(Array.from(tiles,b=>+b.dataset.written),()=>.675,i=>{
        tiles[i-1]?.classList.remove('sk-playing');
        tiles[i].classList.add('sk-playing');
      },finishScale);
    }
    function windows(){
      room.querySelectorAll('[data-window]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.window===windowSize)));
    }
    room.addEventListener('click',e=>{
      const b=e.target.closest('[data-page],[data-window],.sk-wheel g,[data-piano],[data-written],[data-match-index]');
      if(!b)return;
      const d=b.dataset;
      if(d.page)switchPage(d.page);
      else if(d.window!==undefined && +d.window!==windowSize){
        windowSize=+d.window;
        windows();
        if(mode==='mic'){
          compute=SongAnalysis.stream(windowSize,Tuning.a);
          result=null;pending=null;wins=0;
          say('New listening window · Play a few chords.');
          render();
        }else if(mode==='demo')start(true);
      }else if(d.minor!==undefined)choose(+d.root,!!+d.minor);
      else if(d.matchIndex!==undefined){
        const m=result.matches[+d.matchIndex];choose(m.root,m.minor);
      }else if(d.piano!==undefined || d.written!==undefined){
        stop();
        if(d.piano!==undefined){
          const pc=+d.piano;
          const {concert,written,shift}=pianoNotes([pc],4,horn());
          const quick=$('skQuick');
          quick.innerHTML=pianoCard(concert[0],written[0])+
            '<div><button id="skBuildChord">Build chord →</button><button id="skDismiss">Close</button></div>';
          quick.hidden=false;
          if(shift)quick.querySelector('span').textContent+=' · octave lower';
          quick.querySelector('[data-sax]').onclick=()=>sound(written[0]);
          $('skDismiss').onclick=()=>{quick.hidden=true;b.focus({preventScroll:true})};
          $('skBuildChord').onclick=()=>{octave=4;chord=true;selected=[pc];switchPage('piano');window.scrollTo(0,0)};
          sound(written[0]);
        }else sound(+d.written);
        b.classList.add('sk-playing');
        setTimeout(()=>b.classList.remove('sk-playing'),600);
      }
    });
    sectors.forEach(g=>g.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        choose(+g.dataset.root,!!+g.dataset.minor);
      }
    });
    $('skCompare').onclick=()=>{
      const other=relative(key);
      choose(other.root,other.minor);
      say('Does '+name(other)+' sound like home? Tap the first fingering to hear it.');
    };
    $('skReset').onclick=reset;
    $('skListen').onclick=()=>mode?stop():start(false);
    $('skRetry').onclick=()=>start(false);
    $('skDemo').onclick=()=>start(true);
    $('skPlay').onclick=play;
    $('skPractice').onclick=()=>openScale('practice');
    $('skPenta').onclick=()=>openScale('pentatonic');
    $('skOpen').onclick=()=>openScale('full');
    $('skSave').onclick=()=>{
      stop();
      $('skForm').hidden=!$('skForm').hidden;
      if(!$('skForm').hidden){$('skName').value='';$('skName').focus()}
    };
    $('skForm').onsubmit=e=>{
      e.preventDefault();
      const label=$('skName').value.trim();
      if(!label){message('Enter a song name.');return}
      if(store([{label,root:key.root,minor:key.minor},...songs])){
        message('Saved in this browser.');
        $('skForm').hidden=true;
      }else message('Could not save. Check available browser storage.');
    };
    current={stop,choose,suspend(){if(page==='melody')melody.suspend();else stop()},transpose(){
      if(page==='melody'){melody.stop();melody.render();return}
      if(mode==='mic')stop();
      else stopScale();
      if(page==='piano')drawPiano();
      if(page==='manual')finder($('skManual'));
      if(page==='saved')library();
      render();
    }};
    switchPage(location.hash==='#piano'?'piano':melody.restored?'melody':'listen');
    windows();render();say(liveHelp);
  }
  return {open,chordView,pitchWheel:()=>wheel(true),transposed,relative,close(){current?.stop();current=null},suspend(){current?.suspend()},transpose(){current?.transpose()},pick(root,minor){current.choose(root,minor)}};
})();
