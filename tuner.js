// The live chart is transient. The detector and sampled instruments are shared with Practice.
const Tuner = (() => {
  let dispose = () => {};
  let tolerance = 10, reference = 67;
  const hzFor = (midi, a) => a * 2 ** ((midi-69)/12);
  function reading(midi, horn, a, target=null) {
    const adjusted = midi - 12*Math.log2(a/440);
    const concert = Math.round(adjusted);
    return {concert, written:concert+horn, cents:Math.round((adjusted-(target===null?concert:target-horn))*100), hz:hzFor(midi,440)};
  }
  function wheelNote(selected, pc) {
    const m = selected - selected%12 + pc;
    return m<58 ? m+12 : m>90 ? m-12 : m;
  }
  // Stabilize coaching separately from the unfiltered needle and hold statistics.
  function pitchLabel() {
    let shown=null, pending=null, since=0;
    return (cents,limit,now)=>{
      if(cents==null){pending=null;return shown}
      const next=cents < -50?'below':cents > 50?'above':
        Math.abs(cents)<=limit?'center':cents<0?'flat':'sharp';
      if(next!==pending){pending=next;since=now}
      if(!shown || now-since>=300)shown=next;
      return shown;
    };
  }
  function tracker(limit) {
    let points=[], last=null, held=0, best=0, total=0, good=0;
    return (r, time) => {
      const dt = last && r ? time-last.time : 0;
      const continuous = dt>0 && dt<160 && r.written===last.note;
      const inTune = !!r && Math.abs(r.cents)<=limit;
      held = continuous && inTune && last.good ? held+dt : 0;
      best = Math.max(best,held);
      if (last && dt>0 && dt<160) {
        total+=dt;
        if(last.good)good+=dt;
      }
      last = r ? {note:r.written,cents:r.cents,time,good:inTune,move:!continuous} : null;
      if (last) points.push(last);
      while(points.length && points[0].time<time-8000) points.shift();
      return {points,held,best,percent:total ? Math.round(100*good/total) : null};
    };
  }
  const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
  const micIcon = icon('<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>');
  const speaker = icon('<path d="M3 9v6h4l5 4V5L7 9H3zm13 0q3 3 0 6m3-9q6 6 0 12"/>');
  function wheel() {
    // Separate sectors keep the entire arc tappable, including on small phones.
    return N.map((name,i)=>`<g transform="rotate(${i*30} 180 180)" role="button" tabindex="0" data-tone-index="${i}">
      <path d="M136.7 11.5 A174 174 0 0 1 223.3 11.5 L210.5 60.9 A123 123 0 0 0 149.5 60.9Z"/>
      <text x="180" y="38" text-anchor="middle" transform="rotate(${-i*30} 180 32)">${name}</text></g>`).join('');
  }
  // Beat has its own clock, independent of tuner and exercise sessions.
  let stopBeat=()=>{};
  function setupBeat() {
    let timer=null, taps=[], pulse=0, next=0;
    const dots=$('beatDots'), bpm=$('beatTempo');
    const speed=()=>Math.max(30,Math.min(240,Number(bpm.value)||60));
    function drawDots(){
      dots.innerHTML='<i></i>'.repeat(Number($('beatCount').value));
    }
    function tick(){
      const division=+$('beatSub').value;
      const step=pulse%division;
      const beat=Math.floor(pulse/division)%dots.children.length;
      for(const [i,dot] of Array.from(dots.children).entries())dot.classList.toggle('active',i===beat);
      $('beatNumber').textContent=(beat+1)+(step?' · '+(step+1):'');
      if($('beatClicks').checked)sound(60,true,beat===0&&step===0);
      pulse++;
      next+=60000/speed()/division;
      const now=performance.now();
      if(next<now)next=now+60000/speed()/division;
      timer=setTimeout(tick,next-now);
    }
    stopBeat=()=>{
      clearTimeout(timer);
      timer=null;
      $('beatNumber').textContent='';
      $('beatStart').textContent='Start beat';
      $('beatStart').setAttribute('aria-pressed','false');
      drawDots();
    };
    function run(){
      stopBeat();
      bpm.value=speed();
      $('beatStart').textContent='Stop beat';
      $('beatStart').setAttribute('aria-pressed','true');
      pulse=0;
      next=performance.now();
      tick();
    }
    $('beatStart').onclick=()=>timer===null?run():stopBeat();
    $('beatTap').onclick=()=>{
      const now=performance.now();
      if(now-taps.at(-1)>2400)taps=[];
      taps=[...taps.slice(-4),now];
      if(taps.length>1){
        bpm.value=Math.round(60000*(taps.length-1)/(now-taps[0]));
        bpm.value=speed();
        if(timer!==null)run();
      }
    };
    for(const el of [bpm,$('beatCount'),$('beatSub')])el.onchange=()=>{
      bpm.value=speed();
      if(timer!==null)run();else drawDots();
    };
    $('beatTools').ontoggle=()=>{
      if($('beatTools')?.open)$('beatTools').scrollIntoView({block:'nearest'});
    };
    drawDots();
  }
  function open(root) {
    const horn = Number($('horn').value);
    root.innerHTML = `<div id="tunerRoom" data-mode="idle" data-pitch="idle">
      <div class="tu-head"><h2>Tuner</h2><span id="tuStatus">Mic off</span>
        <div class="tu-a"><button id="tuLower" aria-label="Lower concert A by one hertz">−</button>
        <span id="tuHz"></span><button id="tuRaise" aria-label="Raise concert A by one hertz">+</button></div>
      </div>
      <div id="tuTracking" hidden>
        <select id="tuScale" aria-label="Written scale to track"><option value="">Free play</option></select>
        <span id="tuTracked"></span>
      </div>
      <div class="tu-layout">
        <section class="tu-main" aria-label="Live pitch">
          <div class="tu-wheel">
            <svg class="tu-ring" viewBox="0 0 360 360" role="group" aria-label="Written note wheel">${wheel()}
              <circle cx="180" cy="180" r="115" stroke="#32476a" fill="none"/>
              <circle id="tuHold" cx="180" cy="180" r="115" stroke-width="4" pathLength="100" stroke-dasharray="0 100" fill="none" transform="rotate(-90 180 180)"/>
            </svg>
            <div class="tu-center">
              <svg class="tu-face" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="29" fill="currentColor"/>
                <g fill="#0c1930"><circle cx="22" cy="26" r="3.4"/><circle cx="42" cy="26" r="3.4"/></g>
                <path id="tuMouth" d="M22 41H42" stroke="#0c1930" stroke-width="4" stroke-linecap="round" fill="none"/>
              </svg>
              <span id="tuKind">Reference</span><strong id="tuned"></strong>
              <span id="tuConcert"></span><span id="tuFrequency"></span>
            </div>
          </div>
          <div class="tu-meter">
            <div class="tu-scale"><span>Flat</span><strong id="cents">— cents</strong><span>Sharp</span></div>
            <div class="tu-track" aria-hidden="true"><i></i><b id="tuMarker" hidden></b></div>
            <div class="tu-ticks" aria-hidden="true"><span>−50</span><span>−25</span><span>0</span><span>+25</span><span>+50</span></div>
            <div class="mic-input" id="tuInput" hidden></div>
          </div>
          <div id="tuHint" role="status"></div>
          <div class="tu-actions">
            <button id="mic" class="on" aria-label="Start microphone">${micIcon}<span>Start mic<span class="tu-long">rophone</span></span></button>
            <button id="micstop" class="on" hidden>■ &nbsp; Stop</button>
            <button id="tuRetry" hidden>Retry mic</button>
            <button id="tuMatch">Match my pitch</button>
          </div>
          <details id="beatTools">
            <summary><span>Beat</span><span id="beatDots" aria-hidden="true"></span><span id="beatNumber"></span></summary>
            <div class="bt-fields">
              <label>BPM<input type="number" inputmode="numeric" min="30" max="240" id="beatTempo" value="60"></label>
              <label>Beats<select id="beatCount">${opts([2,3,4,5,6,7])}</select></label>
              <label>Subdivision<select id="beatSub">${opts([1,2,3,4])}</select></label>
            </div>
            <div class="bt-actions"><button id="beatTap">Tap tempo</button><button class="on" aria-pressed="false" id="beatStart">Start beat</button></div>
            <label class="bt-sound"><input type="checkbox" id="beatClicks">Clicks</label>
          </details>
        </section>
        <section class="tu-history">
          <div class="tu-row"><h3>Pitch history</h3><small>Last 8 seconds</small></div>
          <div class="tu-plot">
            <div aria-hidden="true"><span>+50</span><span>0 ¢</span><span>−50</span></div>
            <svg viewBox="0 0 400 104" preserveAspectRatio="none" role="img" aria-label="Pitch deviation in cents over the last eight seconds">
              <rect id="tuBand" width="400" fill="#54e4bf" fill-opacity=".12"/>
              <path d="M0 52h400" stroke="#58cdb7" stroke-dasharray="4 4"/>
              <path id="tuTrace" fill="none" stroke="#f4c56d" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
            </svg>
          </div>
          <div class="tu-stats"><div>Time in tune<strong id="tuPercent">—</strong></div><div>Best hold<strong id="tuBest">—</strong></div></div>
          <div class="tu-row tu-accuracy"><span>Target</span><div role="group" aria-label="In-tune range in cents">
            ${[20,10,5].map(n=>`<button data-limit="${n}" aria-label="Within ${n} cents">±${n}¢</button>`).join('')}
          </div></div>
        </section>
        <section class="tu-ref">
          <svg id="tuDiagram" viewBox="0 0 220 410" role="img"></svg>
          <div><h3 id="tuRefTitle">Reference note</h3>
            <div class="tu-step"><button id="tuPrev" aria-label="Previous semitone">−</button><strong id="tuNote"></strong><button id="tuNext" aria-label="Next semitone">+</button></div>
            <button id="tuListen">${speaker}<span></span></button>
            <p id="tuHelp"></p>
          </div>
        </section>
      </div>
      <p class="tu-foot">The written note matches your sax. Concert pitch is what a piano plays. The ring fills after two seconds in tune. Audio stays on this device. <button id="tuDemo">Try demo</button></p>
    </div>`;
    PracticeTracker.tunerOptions();
    const room=$('tunerRoom'), buttons=[...room.querySelectorAll('[data-tone-index]')];
    let retryMatch=false;
    let mode='idle', frame, samples=[], track, displayed, lastChart, lastPlot=-Infinity;
    const set=(id,value)=>{if($(id).textContent!==value) $(id).textContent=value};
    function chart(m) {
      if (m===lastChart) return;
      lastChart=m;
      const valid=m>=58 && m<=90;
      const keys=valid ? fing(m,false) : [];
      $('tuDiagram').innerHTML=valid ? diagram(keys) : '';
      $('tuDiagram').setAttribute('aria-label',valid ?
        pitch(m)+' fingering. '+(defs.filter(([key])=>keys.includes(key)).map(d=>d[3]).join(', ')||'All keys open') : 'Outside the standard range');
      set('tuNote',pitch(m));
      $('tuPrev').disabled=!valid || m<=58;
      $('tuNext').disabled=!valid || m>=90;
      $('tuListen').disabled=!valid;
      $('tuListen').querySelector('span').textContent='Hear '+pitch(m);
      set('tuHelp',mode==='match'?'Hear it again, then match the note.':!valid?'Outside the standard sax range.':mode==='idle'?'Tap the wheel to hear another note.':'Hearing a reference stops the tuner.');
      for (const [i,b] of buttons.entries()) {
        b.setAttribute('aria-label','Hear written '+pitch(wheelNote(reference,i)));
        b.setAttribute('aria-pressed',String(i===m%12));
      }
    }
    function feedback(state, message, held=0) {
      const ok=state==='center';
      if (state!==room.dataset.pitch) {
        room.dataset.pitch=state;
        $('tuMouth').setAttribute('d',ok?'M18 37 Q32 56 46 37':'M22 41H42');
      }
      $('tuHold').setAttribute('stroke-dasharray',Math.min(100,held/20)+' 100');
      set('tuHint',message);
    }
    let label=pitchLabel(), lastReading=-Infinity;
    function standby(message) {
      label=pitchLabel();
      lastReading=-Infinity;
      displayed=null;
      const showTarget=mode==='idle'||mode==='match';
      set('tuKind',mode==='match'?'Target':mode==='idle'?'Reference':'Written');
      set('tuned',showTarget?pitch(reference):'—');
      set('tuConcert',showTarget?'Concert '+pitch(reference-horn):'Concert —');
      set('tuFrequency',showTarget?hzFor(reference-horn,Tuning.a).toFixed(1)+' Hz':'— Hz');
      set('cents','— cents');
      $('tuMarker').hidden=true;
      feedback('idle',message);
      chart(reference);
      if(!showTarget) {
        buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
        lastChart=null;
      }
    }
    function resetHistory() {
      track=tracker(tolerance);
      samples=[];
      lastPlot=-Infinity;
      $('tuTrace').setAttribute('d','');
      set('tuPercent','—');
      set('tuBest','—');
      $('tuBand').setAttribute('y',52-tolerance);
      $('tuBand').setAttribute('height',tolerance*2);
      room.style.setProperty('--target',tolerance*2+'%');
      for(const b of room.querySelectorAll('[data-limit]')) b.setAttribute('aria-pressed',String(+b.dataset.limit===tolerance));
    }
    function plot(stats,now) {
      if(now-lastPlot<66)return;
      lastPlot=now;
      $('tuTrace').setAttribute('d',stats.points.map((p,i)=>
        (i===0 || p.move?'M':'L')+(400-(now-p.time)/20).toFixed(1)+' '+(52-p.cents)).join(' '));
      if(stats.percent!==null) {
        set('tuBest',(stats.best/1000).toFixed(1)+' s');
        set('tuPercent',stats.percent+'%');
      }
    }
    function update(sample,now) {
      if(!sample) {
        // A breath or one dropped pitch sample shouldn't clear the whole display.
        label(null);
        const paused=meter.state==='Paused' && mode!=='demo';
        if(paused || now-lastReading>=400) {
          const hint=paused?'Mic paused':mode==='match'?'Play '+pitch(reference):'Listening…';
          if(displayed!==null)standby(hint);
          else set('tuHint',hint);
        }
        samples=[];
        plot(track(null,now),now);
        return;
      }
      samples.push(sample.midi);
      if(samples.length>5)samples.shift();
      if(samples.length<3)return;
      const median=[...samples].sort((a,b)=>a-b)[Math.floor(samples.length/2)];
      const matching=mode==='match';
      const r=reading(median,horn,Tuning.a,matching?reference:null);
      if(mode==='live'||matching)PracticeTracker.note(median-Tuning.offset+horn,now,matching?reference:null);
      const stats=track(r,now);
      displayed=r.written;
      if(matching)set('tuKind','Target '+pitch(reference));
      else {
        if(displayed>=58 && displayed<=90)reference=displayed;
        chart(displayed);
      }
      set('tuned',pitch(displayed));
      set('tuConcert','Concert '+pitch(r.concert));
      set('tuFrequency',r.hz.toFixed(1)+' Hz');
      set('cents',(r.cents>0?'+':'')+r.cents+(Math.abs(r.cents)===1?' cent':' cents'));
      $('tuMarker').hidden=false;
      $('tuMarker').style.left=Math.max(0,Math.min(100,50+r.cents))+'%';
      lastReading=now;
      const state=label(r.cents,tolerance,now);
      if(state==='below'||state==='above'){
        const low=state==='below';
        feedback(low?'flat':'sharp',(low?'Play higher':'Play lower')+' · Aim for '+pitch(reference));
      }else feedback(state,state==='center'?'In tune':state==='flat'?'Flat':'Sharp',stats.held);
      plot(stats,now);
    }
    const meter=Listening.levelMeter('tu',$('micstop'));
    function changeMode(next,message) {
      halt();
      Listening.stop();
      cancelAnimationFrame(frame);
      const previous=mode;
      mode=room.dataset.mode=next;
      const idle=mode==='idle';
      lastChart=null;
      samples=[];
      $('mic').hidden=!idle;
      $('micstop').hidden=idle;
      $('tuDemo').hidden=!idle;
      $('tuMatch').hidden=!idle;
      meter.hide();
      $('tuLower').disabled=!idle || Tuning.a<=430;
      $('tuRaise').disabled=!idle || Tuning.a>=450;
      set('tuHz','A4 = '+Tuning.a+' Hz');
      set('tuRefTitle',mode==='match'?'Target fingering':idle?'Reference note':'Fingering');
      set('tuStatus',idle?'Mic off':mode==='demo'?'Demo · Mic off':'Starting…');
      if(!idle || previous==='demo')resetHistory();
      standby(message);
    }
    function stopTuner(message='Stopped · Start again to tune another note') {
      changeMode('idle',message);
    }
    $('micstop').onclick=()=>stopTuner();
    async function playTarget() {
      set('tuStatus','Mic on');
      set('tuHint','Listen to '+pitch(reference)+'…');
      const source=await sound(reference,false,false,1.4);
      if(!source)return false;
      // Use the audio completion event so decoding time cannot cut the cue short.
      return new Promise(resolve=>{
        const timeout=setTimeout(()=>resolve(false),5000);
        source.addEventListener('ended',()=>{
          clearTimeout(timeout);
          setTimeout(()=>resolve(true),250);
        },{once:true});
      });
    }
    function startMic(retry,matching=false) {
      retryMatch=matching;
      if(matching)stopBeat();
      changeMode(matching?'match':'live',retry?'Reconnecting…':'Starting mic…');
      Listening.start(()=>{
        meter.show();
        set('tuStatus','Mic on');
        standby(matching?'Play '+pitch(reference):'Listening…');
      },update,message=>{
        stopTuner(message);
        $('mic').hidden=true;
        $('tuRetry').hidden=false;
      },{meter,session:PracticeTracker.tunerMeta(),beforeListen:matching?playTarget:null});
    }
    $('mic').onclick=()=>startMic(false);
    $('tuMatch').onclick=()=>startMic(false,true);
    $('tuRetry').onclick=()=>startMic(true,retryMatch||mode==='match');
    $('tuDemo').onclick=()=>{
      changeMode('demo','Listening…');
      const origin=performance.now(), midi=reference-horn+Tuning.offset;
      // A silent example with a flat attack, centered hold, sharp drift and recovery.
      function animate(now) {
        const t=((now-origin)/1000)%12;
        const c=t<2.5 ? -33+13*t : t<5.5 ? 0 : t<8.5 ? 29*Math.sin((t-5.5)*Math.PI/3) :
          t<10 ? 0 : -33*(t-10)/2;
        update({midi:midi+(c+2*Math.sin(t*8))/100},now);
        frame=requestAnimationFrame(animate);
      }
      frame=requestAnimationFrame(animate);
    };
    function select(m,play) {
      if(m<58||m>90)return;
      reference=m;
      retryMatch=false;
      changeMode('idle','Choose a note or play freely');
      if(play) sound(reference,false,false,1.4);
    }
    buttons.forEach((b,i)=>{
      b.onclick=()=>select(wheelNote(reference,i),true);
      b.onkeydown=event=>{
        if(['Enter',' '].includes(event.key)){event.preventDefault();if(!event.repeat)b.onclick()}
        if(['ArrowRight','ArrowLeft'].includes(event.key)){event.preventDefault();buttons[(i+(event.key==='ArrowRight'?1:11))%12].focus()}
      };
    });
    $('tuPrev').onclick=()=>select(reference-1,false);
    $('tuNext').onclick=()=>select(reference+1,false);
    $('tuListen').onclick=()=>mode==='match'?startMic(false,true):select(reference,true);
    for(const b of room.querySelectorAll('[data-limit]')) b.onclick=()=>{
      if(tolerance===+b.dataset.limit)return;
      tolerance=+b.dataset.limit;
      resetHistory();
      if(mode!=='idle')standby(mode==='match'?'Play '+pitch(reference):'Listening…');
    };
    function calibrate(delta) {
      Tuning.a=Math.min(450,Math.max(430,Tuning.a+delta));
      resetHistory();
      select(reference,false);
    }
    $('tuLower').onclick=()=>calibrate(-1);
    $('tuRaise').onclick=()=>calibrate(1);
    $('beatCount').value=4;
    setupBeat();
    dispose=()=>{stopBeat();stopBeat=()=>{};cancelAnimationFrame(frame);dispose=()=>{}};
    resetHistory();
    changeMode('idle','Choose a note or play freely');
  }
  return {open, suspend:()=>{stopBeat();$('micstop').click()}, close:()=>dispose(), reading, wheelNote, tracker, pitchLabel};
})();
