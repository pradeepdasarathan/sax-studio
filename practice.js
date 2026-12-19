// Exercise definitions use written MIDI numbers. Transpose only at the audio boundary.
const Practice = (() => {
  const drills = {
    hold: ['Long tones','Hold G4 for four beats, then rest for four.',[67,67,67],4,4,'tone'],
    steps: ['Three-note warm-up','Add one finger at a time. Keep the sound connected.',[71,69,67,69,71],2,0,'steps'],
    echo: ['Listen & repeat','Listen to your selected horn, then echo each note.',[67,69,71,69,67],2,0,'ear'],
    scale: ['Scale practice','Choose a written key and scale. Hear it, then play it.',[],2,0,'scale'],
    tune: ['First melody','Play a short answer to the opening three notes.',[71,69,67,69,71,72,71,67],1,0,'music'],
    quiz: ['Fingering quiz','Name ten fingerings. You can play without a microphone.',[],0,0,'quiz'],
    low: ['Low register','Play gently down to low B♭. Rest after every note.',[62,60,59,58],4,4,'tone'],
    cross: ['Octave crossing','Keep the change from middle C to D smooth.',[71,72,74,76,74,72,71],2,0,'steps'],
    g: ['Scale walk','Start in G major and play up and down, one note per beat.',[],1,0,'scale'],
    blues: ['Blues phrase','Play the half step from B♭ to B natural.',[65,68,70,71,72,75,72,68,65],1,0,'music'],
    repeat: ['Scale echo','Choose a scale and copy each note as you go.',[],1,0,'ear']
  };
  // Shared by the exercise library and the Scales / Key Finder handoff.
  // Spell first, then reorder, so descending scales retain their written names.
  function scaleExercise(root,type,direction,id='custom') {
    const up=[...patterns[type],12].map(n=>60+root+n);
    const spelling=spellScale(up,type);
    const order=up.map((_,i)=>i);
    if(direction==='down')order.reverse();
    if(direction==='both')order.push(...order.slice(0,-1).reverse());
    const quality=['Dorian','Mixolydian'].includes(type)?type:type.toLowerCase();
    const title=scaleRoot(root,type)+' '+quality+(id==='repeat'?' echo':'');
    return {id,title,root,type,direction,icon:id==='repeat'?'ear':'scale',
      beats:id==='scale'?2:1,rest:0,
      hint:id==='repeat'?'Listen to each note, then echo it.':'Look ahead to the next fingering as you play.',
      notes:order.map(i=>up[i]),names:order.map(i=>spelling[i])};
  }
  const lengths = {5:[2,2,1],10:[2,2,2,2,2],15:[3,3,3,2,2,2],30:[5,5,5,4,4,3,4],45:[7,7,6,5,6,4,5,5]};
  const order = ['hold','steps','echo','scale','tune','quiz','cross','g'];
  const drill = id => {
    const [title,hint,notes,beats,rest,icon] = drills[id];
    if(['scale','repeat','g'].includes(id)){
      const preset=scaleExercise(id==='g'?7:0,'Major',id==='scale'?'up':'both',id);
      return {...preset, label:title, description:hint};
    }
    return {id,title,hint,notes,beats,rest,icon};
  };
  const day = date => [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');
  const avg = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
  const median = xs => [...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  const percent = n => Math.round(100*n)+'%';
  const signed = n => (n>0?'+':'')+n;
  const name = (d,i) => d.names?.[i] || pitch(d.notes[i]);
  const chart = m => '<svg class="pc-keys" aria-label="'+pitch(m)+' fingering" viewBox="0 0 220 410">'+diagram(fing(m,false))+'</svg>';
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const paths = {
    tone:'M2 10v4m4-8v12m4-15v18m4-15v12m4-10v8m4-6v4',
    steps:'M2 19h6v-5h5V9h5V4h4',
    scale:'M2 7h20M2 12h20M2 17h20M9 16V5l9-2v10M9 16a3 2 0 1 1-6 0 3 2 0 1 1 6 0M18 13a3 2 0 1 1-6 0 3 2 0 1 1 6 0',
    ear:'M5 17a3 3 0 0 1-2-3v-2a9 9 0 0 1 18 0v2a3 3 0 0 1-2 3M5 12h3v7H5zM16 12h3v7h-3z',
    music:'M10 17V5l10-2v12M10 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
    quiz:'M5 4h14v16H5zM10 9c0-3 5-3 5 0 0 2-3 2-3 4m0 3v.1',
    mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10v1a7 7 0 1 0 14 0v-1M12 18v4M9 22h6',
    arrow:'M9 5l7 7-7 7',done:'M4 12l5 5L20 6', play:'M6 4v16l13-8z'
  };
  const icon = k => '<svg class="pc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
  const action = (key,label,style='') => '<button class="'+style+'" data-do="'+key+'">'+label+'</button>';
  const buttonGroup = (items,selected) => '<div class="pc-switch">'+items.map(([k,v])=>'<button data-do="'+k+'" aria-pressed="'+(k===selected)+'">'+v+'</button>').join('')+'</div>';
  const row = (id,time,done=false) => {
    const d = drill(id);
    return action('drill-'+id,'<span class="pc-symbol">'+icon(done?'done':d.icon)+'</span><span><strong>'+(d.label||d.title)+'</strong><small>'+(d.description||d.hint)+'</small></span><em>'+(done?'Done':time)+'</em>'+icon('arrow'),'pc-row'+(done?' pc-done':''));
  };
  // The time axis is in ms. Require consecutive observations before counting
  // a pitch, and keep drift, onset and the length of the hold independent.
  function summarize(m, points, duration) {
    let best = [], run = [];
    for (const p of points) {
      if (run.length && (p.t-run.at(-1).t>100 || Math.abs(p.m-midiCenter(run))>.65)) run = [];
      run.push(p);
      if (run.length > best.length) best = run;
    }
    if (best.length<3 || best.at(-1).t-best[0].t<60) return {target:m, missing:true};
    const heard = Math.round(median(best.map(p=>p.m)));
    const cents = best.map(p=>Math.round((p.m-heard)*100));
    const offset = median(cents), n = Math.max(1,Math.floor(best.length/3));
    const held = Math.min(duration,best.at(-1).t-best[0].t+35);
    return {target:m, heard, offset, held, duration, onset:Math.round(best[0].t),
      drift:Math.round(avg(cents.slice(-n))-avg(cents.slice(0,n))),
      spread:Math.round(Math.sqrt(avg(cents.map(x=>(x-offset)**2)))),
      trace:best.filter((p,i)=>i%Math.ceil(best.length/48)===0).map(p=>[Math.round(p.t),Math.round((p.m-heard)*100)])};
  }
  const midiCenter = run => run[Math.floor(run.length/2)].m;
  const hit = r => r.heard===r.target;
  const close = r => hit(r) && Math.abs(r.offset)<=20;
  const priority = r => r.missing?4:!hit(r)?3:!close(r)?2:r.held/r.duration<.7?1:0;
  const status = r => r.missing?'Unclear':!hit(r)?'Heard '+pitch(r.heard):close(r)?'In tune':r.offset<0?'Flat':'Sharp';
  function plot(points,duration) {
    const xy=points.map(([t,c])=>[Math.min(300,Math.max(0,300*t/duration)),50-Math.max(-49,Math.min(49,c))].join(',')).join(' ');
    return '<svg class="pc-graph" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Pitch over time. Middle band within 20 cents."><rect y="30" width="300" height="40" fill="#53cdb5" opacity=".1"/><path d="M0 50H300" stroke="#629393" stroke-dasharray="4 4"/><polyline fill="none" stroke="#60dfcc" stroke-width="2.5" vector-effect="non-scaling-stroke" points="'+xy+'"/></svg>';
  }

  const review = m => ({...drill('hold'),id:'review',title:'Long tones · '+pitch(m),
    hint:'Hold for four beats and rest for four.',notes:[m,m,m]});
  function readState(horn) {
    try {
      const state=JSON.parse(localStorage.getItem('sax.practice.v1.'+horn)||'{}');
      const minutes=Object.hasOwn(lengths,state.minutes)?Number(state.minutes):15;
      return {minutes,history:state.history,saved:true};
    } catch { return {minutes:15,saved:false}; }
  }
  let dispose = () => {};
  function open(root, custom) {
    dispose();
    const horn = Number($('horn').value), storeKey = 'sax.practice.v1.'+horn;
    let {minutes,saved,history}=readState(horn);
    let view='today', d, guided=false;
    let mode='wait', bpm=60, notation=false, active=false, cancel=()=>{}, results=[], selected=0;
    let today = day(new Date()), plan, answerQuiz, loop=false;
    const targetSeconds=()=>guided ? plan.find(x=>x.id===d.id).time*60 : 0;
    const drillSeconds=()=>todays().filter(r=>r.id===d.id).reduce((s,r)=>s+r.seconds,0);
    history=Array.isArray(history)?history.filter(r=>r && Number.isFinite(r.at) && Number.isFinite(r.seconds) && typeof r.id==='string'):[];
    function save() {
      try { localStorage.setItem(storeKey, JSON.stringify({minutes,history})); saved=true; }
      catch { saved=false; }
    }
    const todays = () => history.filter(r=>day(new Date(r.at))===today);
    const done = id => todays().some(r=>r.id===id && r.complete);
    function buildPlan() {
      today=day(new Date());
      const previous = history.filter(r=>day(new Date(r.at))!==today && r.kind==='live' && order.includes(r.id)).slice(0,8);
      const latest = previous.filter((r,i)=>previous.findIndex(x=>x.id===r.id)===i);
      const focus = latest.filter(r=>r.good/r.count<.8).sort((a,b)=>a.good/a.count-b.good/b.count)[0];
      const ids = focus ? [focus.id,...order.filter(x=>x!==focus.id)] : order;
      plan=lengths[minutes].map((time,i)=>({id:ids[i],time}));
      return focus;
    }
    function record(data) {
      today=day(new Date());
      history.unshift({at:Date.now(),id:d.id,title:d.title,...data});
      history=history.slice(0,300);
      save();
    }
    function previewState(playing) {
      const button=root.querySelector('[data-do="demo"]');
      if(!button)return;
      button.setAttribute('aria-pressed',String(playing));
      button.textContent=playing?'■ Stop':d.type?'▶ Hear scale':'Hear phrase';
    }
    function stopPreview(){
      halt();
      previewState(false);
    }
    function stop() {
      cancel(); cancel=()=>{};
      active=false;
      Listening.stop();
      stopPreview();
    }
    function suspend() {
      if (active) { stop(); setup('Paused. Start again when you’re ready.'); }
      else stopPreview();
    }
    const hidden = () => {if (document.hidden) suspend()};
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',suspend);
    dispose=()=>{
      stop();
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',suspend);
      root.onclick=null; answerQuiz=null;
      dispose=()=>{};
    };
    function display(body,screen,scroll=true) {
      const home=['today','library','history'].includes(screen);
      view=screen;
      root.innerHTML='<div id="studio"><div class="pc-top">'+(home?
        '<h2>Practice</h2>'+buttonGroup([['today','Today'],['library','Exercises'],['history','Progress']],screen):
        action('back','‹ '+(guided?'Today':'Exercises'),'pc-link')+'<span class="pc-caption">'+(guided?'Daily routine · '+plan.find(x=>x.id===d.id).time+' min target':'Practice studio')+'</span>')+
        '</div>'+(saved?'':'<p role="alert">Browser storage unavailable. Progress may be lost when you leave Practice.</p>')+body+'</div>';
      if (scroll) window.scrollTo(0,0);
    }
    function dashboard(screen='today',scroll=true) {
      stop();
      const focus=buildPlan();
      if(screen==='library') {
        const group=(title,ids)=>'<div class="pc-card"><h3>'+title+'</h3>'+ids.map(id=>row(id,id==='quiz'?'10 turns':id==='scale'?'12 keys':drill(id).notes.length+' notes')).join('')+'</div>';
        display('<div class="pc-grid"><div>'+group('Start here',['hold','steps','echo','tune','quiz'])+'</div><div>'+
          group('Scales & patterns',['scale','repeat','g','blues'])+group('Register changes',['low','cross'])+'</div></div>',screen);
        return;
      }
      if(screen==='history') return showHistory();
      const count=plan.filter(x=>done(x.id)).length;
      const sum=todays().reduce((s,x)=>s+x.seconds,0);
      const startLabel=count===plan.length?'Practice again':count?'Continue routine':'Start routine';
      const line=count===plan.length?'You finished every exercise on today’s list. Replay a favorite or try a new one.':count?'Pick up where you left off. Your next exercise is '+drill(plan.find(x=>!done(x.id)).id).title+'.':focus?'Start with '+drill(focus.id).title+' to revisit notes from a previous session.':'Start with a steady G, then connect notes and play a short phrase.';
      display('<div class="pc-grid"><div class="pc-card pc-hero"><div class="pc-caption">'+new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})+'</div>'+
        '<h3>Today’s practice</h3><p>'+line+'</p>'+
        '<div class="pc-clock"><svg viewBox="0 0 340 140" aria-hidden="true">'+
        Array.from({length:56},(_,i)=>{const h=8+Math.pow(Math.sin(i*.27),2)*45+Math.sin(i*1.32)*7;return '<path stroke="'+(i<28?'#e9b865':'#5bcebd')+'" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round" d="M'+(5+6*i)+' '+(70-h/2)+'v'+h+'"/>'}).join('')+
        '<circle fill="#101932" stroke="#354264" stroke-width="5" cx="170" cy="70" r="65"/><circle fill="none" stroke="#efbd61" stroke-width="5" cx="170" cy="70" r="65" transform="rotate(-90 170 70)" pathLength="100" stroke-dasharray="'+100*count/plan.length+' 100"/></svg><div><b>'+minutes+'</b>minutes</div></div>'+
        buttonGroup(Object.keys(lengths).map(n=>['time-'+n,n]),'time-'+minutes)+
        action('start',icon('play')+startLabel,'on pc-primary')+
        '<small>Times are suggestions. Play a round of each exercise and repeat as time allows.</small></div>'+
        '<div class="pc-card pc-plan"><div class="pc-heading"><h3>Your routine</h3><em>'+count+' of '+plan.length+' done</em></div>'+
        plan.map(x=>row(x.id,x.time+' min',done(x.id))).join('')+'</div></div>'+
        '<div class="pc-summary">'+icon('mic')+'<div><strong>Live Coach</strong><small>See each note as you play. Only results stay on this device. You can also play along without a mic.</small></div>'+action('quick','Try Live Coach')+'</div>'+
        (sum?'<p>Today · '+formatTime(sum)+' in completed rounds, including guided play-alongs.</p>':''),screen,scroll);
    }
    function formatTime(s) {return Math.floor(s/60)+'m '+s%60+'s'}
    function noteTrends(rounds) {
      const totals=new Map();
      for(const r of rounds.slice(0,20)) {
        if(!Array.isArray(r.notes))continue;
        for(const item of r.notes) {
          if(!Array.isArray(item))continue;
          const [target,heard,offset]=item;
          if(!Number.isInteger(target)||target<58||target>90||heard===null)continue;
          if(!totals.has(target))totals.set(target,{count:0,good:0});
          const v=totals.get(target);
          v.count++;
          if(target===heard && Math.abs(offset)<=20)v.good++;
        }
      }
      const rows=[...totals.entries()].sort(([a],[b])=>a-b);
      if(!rows.length)return '';
      return '<div class="pc-card"><h3>Notes to revisit</h3><p>In-tune counts from up to 20 recent microphone rounds. Tap a note to practice it.</p><div class="pc-strip">'+
        rows.map(([m,v])=>action('review-'+m,pitch(m)+'<small class="'+(v.good===v.count?'pc-good':'pc-alert')+'">'+v.good+' / '+v.count+'</small>')).join('')+'</div></div>';
    }
    function showHistory(scroll=true) {
      const live=history.filter(r=>r.kind==='live'), quizzes=history.filter(r=>r.kind==='quiz');
      const total=history.reduce((s,r)=>s+r.seconds,0);
      const stat=(a,b)=>'<div><b>'+a+'</b><small>'+b+'</small></div>';
      const accuracy=arr=>arr.length?percent(arr.reduce((s,x)=>s+x.good,0)/arr.reduce((s,x)=>s+x.count,0)):'—';
      const entries=history.map(r=>'<div class="pc-log"><div><strong>'+esc(r.title)+'</strong><small>'+new Date(r.at).toLocaleString()+' · '+formatTime(r.seconds)+'</small></div><span>'+
        (r.kind==='guide'?'Play along · ungraded':r.kind==='quiz'?r.good+'/10 correct':r.good+'/'+r.count+' in tune · '+r.bpm+' bpm')+'</span></div>').join('');
      display('<div class="pc-heading"><h3>Exercise progress</h3>'+action('dashboard','Dashboard →','pc-link')+'</div>'+
        '<div class="pc-card"><h3>'+$('horn').selectedOptions[0].textContent+' · Recent practice</h3><div class="pc-stats">'+
        stat(formatTime(total),'Practice time')+stat(live.length,'Mic rounds')+stat(accuracy(live),'Notes in tune')+stat(accuracy(quizzes),'Quiz accuracy')+
        '</div><p>Saved in this browser for each instrument. The last 300 rounds include play-alongs. Only microphone rounds count toward tuning.</p></div>'+
        noteTrends(live)+'<div class="pc-card"><h3>History</h3>'+(entries||'<p>Your first finished exercise will appear here.</p>'+action('library','Choose an exercise','on'))+'</div>','history',scroll);
    }
    function choose(exercise,inPlan=false,pace=60) {
      stop();
      d=exercise; guided=inPlan; bpm=pace;
      mode='wait'; results=[];loop=false;
      setup();
    }
    function strip(report=false) {
      return '<div class="pc-strip" id="pcStrip">'+d.notes.map((m,i)=>{
        const result=results[i];
        return '<button data-do="note-'+i+'" aria-label="'+name(d,i)+(report?' '+status(result):'')+'" aria-pressed="'+(i===selected)+'"><strong>'+name(d,i)+'</strong>'+
          (report?'<small class="'+(close(result)?'pc-good':'pc-alert')+'">'+status(result)+'</small>':chart(m))+'</button>';
      }).join('')+'</div>';
    }
    function focusNote(i) {
      selected=i;
      const strip=$('pcStrip');
      Array.from(strip.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      const btn=strip.children[i];
      strip.scrollLeft=btn.offsetLeft-(strip.clientWidth-btn.clientWidth)/2;
      const m=d.notes[i], keys=fing(m,false);
      const previous=i?fing(d.notes[i-1],false):keys;
      const change=defs.filter(([k])=>previous.includes(k)!==keys.includes(k)).map(([k,x,y,label,finger])=>(keys.includes(k)?'Press ':'Lift ')+label+' ('+finger.toLowerCase()+')');
      $('pcTarget').innerHTML=chart(m)+'<div><small>WRITTEN</small><b>'+name(d,i)+'</b><em>Concert '+pitch(m-horn)+'</em>'+
        (notation?staff([m],m,name(d,i)):'')+'<p>'+(change.length?change.join(' · '):keys.map(k=>defs.find(x=>x[0]===k)[3]).join(' · ')||'All keys open')+'</p></div>';
    }
    function scalePicker(){
      const more=Object.keys(patterns).filter(t=>t!=='Major' && t!=='Natural minor');
      const concert=scaleRoot((d.root+24-horn)%12,d.type);
      return '<div id="pcScale"><div class="pc-heading"><span class="pc-caption">Written key</span><em>Concert '+concert+'</em></div>'+
        '<div class="pc-roots" role="group" aria-label="Written key">'+N.map((_,i)=>
          '<button data-do="root-'+i+'" aria-pressed="'+(i===d.root)+'">'+scaleRoot(i,d.type)+'</button>').join('')+'</div>'+
        '<div class="pc-quality">'+buttonGroup([['major','Major'],['minor','Minor']],d.type==='Major'?'major':d.type==='Natural minor'?'minor':'')+
        '<select id="pcOther" aria-label="More scales"><option disabled value="">More scales</option>'+
        more.map(t=>'<option '+(t===d.type?'selected ':'')+'value="'+t+'">'+(t==='Melodic minor (ascending)'?'Melodic minor ↑':t)+'</option>').join('')+
        '</select></div></div>';
    }
    function changeScale(rootNote,type,direction,focus){
      stopPreview();
      d={...scaleExercise(rootNote,type,direction,d.id),source:d.source};
      results=[];
      setup('',true);
      root.querySelector(focus)?.focus({preventScroll:true});
    }
    function setup(message='',keepPosition=false) {
      if (d.id==='quiz') return quiz();
      selected=0;
      const help=mode==='wait'?'Play each note at your own pace. The coach waits for a steady match.':
        mode==='beat'?'Follow the beat after four clicks. Play each note for '+d.beats+' beat'+(d.beats===1?'':'s')+'.':'Listen to each note, then play it back. The microphone stays off.';
      display('<div class="pc-heading"><h3>'+d.title+'</h3>'+action('staff',notation?'Hide staff':'Show staff','pc-link')+'</div>'+
        (d.type?scalePicker():'')+
        '<div class="pc-work"><div class="pc-card pc-left"><div class="pc-target" id="pcTarget"></div>'+strip()+
        '<div class="pc-actions" id="pcPreview">'+action('hear','Hear note')+action('demo','Hear phrase')+'</div></div>'+
        '<div class="pc-card pc-right"><div class="pc-caption">'+icon('mic')+' Live Coach</div>'+
        '<div id="pcSettings">'+buttonGroup([['wait','Wait for me'],['beat','In time'],['guide','Play along']],mode)+
        '<p>'+help+'</p><label class="pc-tempo"><span>Tempo <b id="pcBpm">'+bpm+' bpm</b></span><input type="range" min="30" max="180" value="'+bpm+'" id="pcSpeed"></label>'+
        (d.type?buttonGroup([['dir-up','Up'],['dir-down','Down'],['dir-both','Up & down']],'dir-'+d.direction):'')+
        '<p>'+d.hint+'</p>'+
        (guided && drillSeconds()<targetSeconds()?'<label class="pc-loop"><input type="checkbox" id="pcLoop" '+(loop?'checked':'')+'> Repeat rounds for '+formatTime(targetSeconds()-drillSeconds())+'</label>':'')+
        '<div id="pcMessage"  role="status">'+esc(message)+'</div>'+
        action('begin',mode==='guide'?'Start play-along':'Start microphone','on pc-primary')+
        '<small>'+(mode==='guide'?'Ungraded practice':'Pitch estimates only. Audio stays on this device and is never saved.')+'</small></div>'+
        '<div hidden id="pcRun"><h3 id="pcPhase" role="status"></h3><div id="pcDots"></div><div id="pcRead"></div><div id="pcPlot"></div>'+
        '<p id="pcCue"></p><div class="mic-input" id="pcInput" hidden></div>'+
        '<div class="pc-actions">'+action('skip','Skip note')+'<button id="pcRetry" hidden>Retry mic</button>'+action('stop','Stop','on')+'</div></div></div></div>','setup',!keepPosition);
      previewState(false);
      root.querySelector('[data-do="staff"]').setAttribute('aria-expanded',String(notation));
      if(d.type){
        const other=$('pcOther');
        other.value=['Major','Natural minor'].includes(d.type)?'':d.type;
        other.onchange=()=>changeScale(d.root,other.value,d.direction,'#pcOther');
      }
      if($('pcLoop'))$('pcLoop').onchange=e=>{loop=e.target.checked};
      if(message && !wide.matches)$('pcMessage').scrollIntoView({block:'center'});
      $('pcSpeed').oninput=e=>{bpm=Number(e.target.value);$('pcBpm').textContent=bpm+' bpm'};
      focusNote(0);
    }
    function demo() {
      previewState(true);
      if(d.type || d.source==='Range'){
        playPhrase(d.notes,()=>60/bpm,focusNote,()=>previewState(false));
        return;
      }
      let i=0;
      function play() {
        focusNote(i);
        const duration=Math.min(.95,54/bpm);
        sound(d.notes[i++],false,false,duration);
        if(i<d.notes.length)timer=setTimeout(play,60000/bpm);
        else timer=setTimeout(()=>{timer=null;previewState(false)},duration*1000);
      }
      play();
    }
    function startRound() {
      stop();
      active=true;results=[];focusNote(0);
      if($('pcScale'))$('pcScale').hidden=true;
      $('pcSettings').hidden=$('pcPreview').hidden=true;
      $('pcRun').hidden=false;
      $('pcStrip').querySelectorAll('button').forEach(b=>b.disabled=true);
      root.querySelector('[data-do="staff"]').hidden=true;
      const skip=root.querySelector('[data-do="skip"]');
      skip.hidden=true;
      const phase=$('pcPhase'), cue=$('pcCue'), reading=$('pcRead'), graph=$('pcPlot');
      phase.textContent='Waiting for microphone…';
      if(!wide.matches) $('pcTarget').scrollIntoView({block:'start'});
      let index=0, state, deadline, since, frame, lastBeat, points, matchStart, lastMatch, elapsed=0;
      const budget=loop && guided ? Math.max(0,targetSeconds()-drillSeconds()) : 0;
      let rounds=0, used=0;
      const beat=60000/bpm, duration=d.beats*beat, echo=d.icon==='ear', free=mode==='guide';
      const nextPhase=()=>free||echo?'listen':'play';
      const retry=$('pcRetry');
      const meter=free?null:Listening.levelMeter('pc');
      cancel=()=>{cancelAnimationFrame(frame);skip.onclick=retry.onclick=null};
      function enter(key,now) {
        state=key;
        lastBeat=-1;
        since=now;
        deadline=now+beat*({count:4,listen:d.beats,play:d.beats,rest:d.rest})[key];
        if(key==='play' && mode==='wait') deadline=Infinity;
        skip.hidden=key!=='play'||mode!=='wait';
        reading.textContent='';
        graph.innerHTML='';
        if(key==='listen'||key==='play') focusNote(index);
        if(key==='listen') {
          sound(d.notes[index],false,false,Math.min(4.5,duration*.76/1000));
        }
        if(key==='play') {
          points=[];matchStart=lastMatch=null;
          if(!free) graph.innerHTML=plot([],duration);
        }
        phase.textContent=key==='count'?(rounds?'Round '+(rounds+1):'Get ready'):key==='rest'?'Rest':(key==='listen'?'Listen · ':'Play · ')+name(d,index);
        cue.textContent=key==='count'?'Start after four beats.':key==='rest'?'Take a breath.':
          (index+1)+' of '+d.notes.length+(key==='play'&&mode==='wait'?' · Hold for '+d.beats+' beats':'');
      }
      function finish(now) {
        const measured=results.filter(r=>!r.missing);
        if(!free && !measured.length) {
          stop();
          setup('No clear notes detected. Try a quieter room, check your microphone or choose Play along. Nothing saved.');
          return;
        }
        const seconds=Math.max(1,Math.round(elapsed/1000));
        if(free) {
          record({kind:'guide',seconds,bpm,complete:true});

        } else {
          const complete=measured.length===results.length;
          record({kind:'live',seconds,bpm,complete,good:measured.filter(close).length,count:measured.length,
            notes:results.map(r=>[r.target,r.heard??null,r.offset??null])});
        }
        used+=seconds;
        rounds++;
        if(used<budget && (free || measured.length===results.length)) {
          // Stay in the same microphone session. Stop exits without losing finished rounds.
          results=[];index=0;elapsed=0;
          focusNote(0);
          enter('count',now);
          cue.textContent=formatTime(budget-used)+' left · Start after four beats.';
          return;
        }
        stop();
        if(free) display('<div class="pc-card"><h3>'+d.title+' · Finished</h3><p>Play along · '+formatTime(used)+' · Microphone off. No pitch score.</p>'+after()+'</div>','finished');
        else report(rounds);
      }
      function advance(now,skipNote=false) {
        elapsed+=Math.min(now-since,duration);
        if(!free) results.push(summarize(d.notes[index],skipNote?[]:points,duration));
        if(d.rest) enter('rest',now);
        else if(++index===d.notes.length) finish(now);
        else enter(nextPhase(),now);
      }
      skip.onclick=()=>advance(performance.now(),true);
      function tick(sample,now) {
        if(!active || now<since) return;
        if(now>=deadline) {
          // Anchor timed steps to the previous deadline to avoid cumulative drift.
          const edge=deadline;
          if(state==='count') enter(nextPhase(),edge);
          else if(state==='play') advance(edge);
          else {
            elapsed+=edge-since;
            if(state==='listen') enter('play',edge);
            else if(++index===d.notes.length) finish(edge);
            else enter(nextPhase(),edge);
          }
          if(!active) return;
        }
        const t=now-since;
        const beats=state==='count'?4:state==='rest'?d.rest:d.beats;
        const pos=Math.floor(t/beat);
        if(pos!==lastBeat) {
          lastBeat=pos;
          if(state==='count'||(mode==='beat' && state!=='listen')) sound(0,true,pos===0);
          if(state!=='play'||mode!=='wait') dots(beats,pos);
        }
        if(state!=='play'||free) return;
        // Ignore the previous sound at the boundary of a listening or click cue.
        const valid=sample && sample.confidence>=.81 && t>=55;
        const m=d.notes[index], written=valid?sample.midi+horn:null;
        const matched=valid && Math.round(written)===m;
        if(valid) {
          PracticeTracker.note(written,now,m);
          points.push({t,m:written});
          const cents=Math.round((written-m)*100);
          reading.textContent=pitch(Math.round(written))+' · '+(matched?(Math.abs(cents)<=20?'In tune':cents<0?'Flat':'Sharp')+' '+signed(cents)+'¢':'Aim for '+name(d,index));
          reading.className=matched&&Math.abs(cents)<=20?'pc-good':'pc-alert';
        } else {
          reading.textContent=meter.state==='Paused'?'Mic paused':meter.state==='No signal'?'No sound received':
            meter.state==='Quiet'?'Move closer to the mic':'Listening…';
          reading.className='';
        }
        if(mode==='wait') {
          if(lastMatch!==null && now-lastMatch>110) {
            lastMatch=matchStart=null;
            points=[];
          }
          if(matched) {
            if(matchStart===null) { matchStart=now;points=[{t,m:written}]; }
            lastMatch=now;
          }
          if(matchStart===null) points=[];
          const progress=matchStart===null?0:now-matchStart;
          dots(beats,Math.floor(progress/beat));
          if(matched && progress>=duration) {
            points=points.map(p=>({...p,t:p.t-(matchStart-since)}));
            advance(now);
            return;
          }
        }
        const base=mode==='wait' && matchStart!==null?matchStart-since:0;
        const xy=points.map(p=>[Math.max(0,Math.min(300,300*(p.t-base)/duration)),50-Math.max(-49,Math.min(49,(p.m-m)*100))].join(','));
        graph.querySelector('polyline').setAttribute('points',xy.join(' '));
      }
      function dots(n,current) {
        const key=n+'-'+current;
        if($('pcDots').dataset.key===key) return;
        $('pcDots').dataset.key=key;
        $('pcDots').innerHTML=Array.from({length:n},(_,i)=>'<i class="'+(i<=current?'lit':'')+'"></i>').join('');
      }
      const ready=()=>enter('count',performance.now());
      if(free) {
        ready();
        const loop=now=>{tick(null,now); if(active) frame=requestAnimationFrame(loop)};
        frame=requestAnimationFrame(loop);
        sound(0,true,true);lastBeat=0;dots(4,0);
      } else {
        // Repeat only the current target. Completed notes and rounds stay intact.
        function connect() {
          const resting=state==='rest';
          if(state || !retry.hidden) {
            halt();
            meter.hide();
            skip.hidden=true;
            phase.textContent='Reconnecting…';
            reading.textContent=cue.textContent=graph.textContent='';
            $('pcDots').replaceChildren();
            delete $('pcDots').dataset.key;
          }
          Listening.start(()=>{
            meter.show();
            // A note is already scored when its rest begins. Never score it twice.
            if(resting)enter('rest',performance.now());
            else ready();
          },tick,message=>{
            // Keep the round available while the player reconnects or fixes permissions.
            halt();
            meter.hide();
            skip.hidden=true;
            retry.hidden=false;
            phase.textContent='Mic unavailable';
            cue.textContent=message;
            reading.textContent=graph.textContent='';
            $('pcDots').replaceChildren();
            delete $('pcDots').dataset.key;
          },{meter,session:{source:d.source||'Practice',title:d.title,
            scale:d.type?{root:d.root,type:d.type}:null,bpm,mode}});
        }
        retry.onclick=connect;
        connect();
      }
    }
    function after() {
      const next=guided && plan.find(x=>!done(x.id)&&x.id!==d.id);
      const budget=targetSeconds();
      const summary=guided?'<p>'+d.title+' today · '+formatTime(drillSeconds())+' of '+formatTime(budget)+' suggested</p>':'';
      return summary+'<div class="pc-actions">'+action('again','Repeat round')+
        (next?action('next','Next · '+drill(next.id).title,'on'):action('today','Today’s practice','on'))+'</div>';
    }
    function report(rounds) {
      const valid=results.filter(r=>!r.missing), right=valid.filter(hit);
      selected=results.reduce((a,r,i)=>priority(r)>priority(results[a])?i:a,0);
      const part=(x,y)=>'<div><b>'+x+'</b><small>'+y+'</small></div>';
      const score=(f)=>right.length?f(right):'—';
      const counts=right.filter(close).length;
      display('<div class="pc-card"><div class="pc-heading"><h3>'+d.title+'</h3><em>'+bpm+' bpm</em></div>'+
        (rounds>1?'<p>Round '+rounds+' · Each round is saved separately.</p>':'')+
        '<div class="pc-stats">'+part(right.length+'/'+valid.length,mode==='wait'?'Targets held':'Correct notes')+
        part(counts+'/'+valid.length,'In tune · ±20¢')+
        part(score(a=>percent(avg(a.map(r=>r.held/r.duration)))),'Average hold')+
        part(score(a=>Math.round(avg(a.map(r=>r.spread)))+'¢'),'Pitch variation')+
        (mode==='beat'?part(score(a=>Math.round(avg(a.map(r=>r.onset)))+' ms'),'First pitch after beat'):'')+'</div>'+
        (valid.length<results.length?'<p>Unclear or skipped notes are excluded. Try all notes to finish this exercise.</p>':'')+
        (mode==='wait'?'<p>Wait for me measures the final hold for each note. Try In time to check your first attempts.</p>':'<p>Timing is an estimate from the first steady pitch after each beat, including microphone delay.</p>')+
        '<h4>Note by note</h4>'+strip(true)+'</div><div class="pc-card"><div class="pc-review"><div id="pcTarget" class="pc-target"></div><div id="pcDetail"></div></div>'+after()+'</div>','report');
      detail(selected);
    }
    function detail(i) {
      focusNote(i);
      const r=results[i], label=name(d,i);
      let note=r.missing?'No clear pitch. Listen once, then try this note on its own.':
        !hit(r)?'Heard '+pitch(r.heard)+'. Check the keys for '+label+' and play the change slowly.':
        Math.abs(r.drift)>12?'The pitch moved '+(r.drift>0?'up':'down')+' by about '+Math.abs(r.drift)+' cents during the hold. Try a shorter, steady note.':
        !close(r)?label+' sounded '+Math.abs(r.offset)+' cents '+(r.offset<0?'flat':'sharp')+'. Hear the reference, then match it.':
        r.held/r.duration<.7?'Pitch was centered. Try holding through the last beat.':'You held this note close to the target. Try the same phrase again.';
      $('pcDetail').innerHTML='<h4>'+label+' · '+status(r)+'</h4>'+
        (r.missing?'':plot(r.trace,r.duration)+'<small>Relative to '+pitch(r.heard)+' · '+signed(r.offset)+'¢ · '+(r.held/1000).toFixed(1)+' s held</small>')+
        '<p>'+note+'</p><div class="pc-actions">'+action('hear','Hear '+label)+action('retry','Practice this part','on')+'</div>';
    }
    function quiz() {
      let answered=false, count=0, correct=0, m, start=Date.now();
      function question() {
        answered=false;
        const last=m;
        do {m=62+Math.floor(Math.random()*10)} while(m===last);
        display('<div class="pc-card pc-quiz"><div>'+chart(m).replace(pitch(m)+' fingering','Mystery fingering')+'</div><div><span class="pc-caption">Question '+(count+1)+' / 10</span><h3>Name this fingering</h3>'+
          '<div class="pc-answers">'+N.map((n,i)=>action('answer-'+i,n)).join('')+'</div><p id="pcAnswer" role="status">'+correct+' of '+count+' correct</p><div id="pcNext"></div></div></div>','quiz');
      }
      question();
      answerQuiz=key=>{
        if(key==='question') return question();
        if(answered) return;
        answered=true;
        const ok=Number(key.split('-')[1])===m%12;
        if(ok) correct++;
        count++;
        sound(m);
        $('pcAnswer').textContent=(ok?'Correct · ':'That was ')+pitch(m)+' · '+correct+'/'+count;
        root.querySelectorAll('.pc-answers button').forEach((b,i)=>{
          b.disabled=true;b.classList.toggle('on',i===m%12);
        });
        if(count===10) {
          record({kind:'quiz',seconds:Math.max(1,Math.round((Date.now()-start)/1000)),good:correct,count,complete:true});
          $('pcNext').innerHTML=after()+(saved?'':'<p>Storage unavailable. This result may be lost.</p>');
        } else $('pcNext').innerHTML=action('question','Next question','on');
      };
    }
    root.onclick=event=>{
      const key=event.target.closest('[data-do]')?.dataset.do;
      if(!key) return;
      const [what,n]=key.split('-');
      if(key==='dashboard')return navigateToTab('Dashboard');
      if(['today','library','history'].includes(key)) return dashboard(key);
      if(key==='back') return dashboard(guided?'today':'library');
      if(what==='time') {minutes=Number(n); save();return dashboard('today',false)}
      if(what==='review') return choose(review(+n));
      if(what==='drill') return choose(drill(n),view==='today');
      if(key==='quick') return choose(drill('steps'));
      if(key==='start'||key==='next') {
        const next=plan.find(x=>!done(x.id)&&(key==='start'||x.id!==d.id))||plan[0];
        return choose(drill(next.id),true);
      }
      if(key==='stop') {stop();return setup('Stopped. Only finished rounds count toward your routine.')}
      if(active) return;
      if(what==='answer'||key==='question') {halt();return answerQuiz(key)}
      const wasPlaying=key==='demo' && event.target.closest('button').getAttribute('aria-pressed')==='true';
      if(d?.type && (what==='root'||what==='dir'||key==='major'||key==='minor')){
        const type=key==='major'?'Major':key==='minor'?'Natural minor':d.type;
        return changeScale(what==='root'?Number(n):d.root,type,what==='dir'?n:d.direction,'[data-do="'+key+'"]');
      }
      stopPreview();
      if(wasPlaying)return;
      if(['wait','beat','guide'].includes(key)) {mode=key;return setup('',true)}
      if(key==='staff') {notation=!notation;return setup()}
      if(key==='again') return setup();
      if(what==='note'){
        if(view==='report')return detail(+n);
        focusNote(+n);
        if(d.type)sound(d.notes[selected]);
        return;
      }
      if(key==='hear') return sound(d.notes[selected]);
      if(key==='demo') return demo();
      if(key==='begin') return startRound();
      if(key==='retry') {
        const a=Math.max(0,selected-1), b=selected+2;
        const subset=d.notes.slice(a,b);
        choose({...d,id:'retry',type:null,title:'Focused practice · '+name(d,selected),hint:'Play the tricky part slowly.',notes:subset,
          names:d.names?.slice(a,b),icon:'steps'},false,Math.max(30,bpm-10));
      }
    };
    if(custom?.progress) dashboard('history');
    else if(custom) choose(custom,false,custom.bpm);
    else dashboard();
  }
  return {open, close:()=>dispose(), summarize, scaleExercise, review, goal:horn=>readState(horn).minutes};
})();
