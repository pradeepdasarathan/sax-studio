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
    dominant: ['G7 resolution','Play G, B, D and F. Resolve the final B to C.',[67,71,74,77,74,71,72],1,0,'music'],
    changes: ['ii–V–I in C','Play four notes per chord. Dm7 rises, G7 turns down and C major 7 brings you home.',[62,65,69,72,71,67,65,62,64,67,71,72],1,0,'music'],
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
  // Work in scale degrees so a phrase keeps its shape and rhythm in a new key.
  // Each melody answers a three-note motif, then comes home in two notes.
  function melodyShapes(extended) {
    const shapes=[];
    const limit=extended?7:4;
    for(const start of [0,2,4]) {
      for(const [a,b] of [[1,1],[1,-1],[2,-1],[2,1],[1,2],[-1,-1],[-1,1],[-2,1]]) {
        const motif=[start,start+a,start+a+b];
        for(let reply=0;reply<=limit;reply++) {
          for(const sign of [1,-1]) {
            const answer=[reply,reply+sign*a,reply+sign*(a+b)];
            for(const home of extended?[0,7]:[0]) {
              const shape=[...motif,...answer,home===0?1:6,home];
              if(shape.some((n,i)=>n<0 || n>limit ||
                (i && (n===shape[i-1] || Math.abs(n-shape[i-1])>2))))continue;
              if(new Set(shape).size<4 || (extended && Math.max(...shape)<5))continue;
              if(shape.every((n,i)=>n===i))continue;
              if(!shape.includes(2) || !shape.includes(4))continue;
              shapes.push(shape);
            }
          }
        }
      }
    }
    return shapes;
  }
  // Two broken-chord figures with a turn or inversion, then a tonic ending.
  function arpeggioShapes(seventh) {
    const tones=seventh?[0,2,4,6,7]:[0,2,4,7];
    const figures=[];
    for(const start of [0,1,2]) {
      for(const offsets of [[0,1,2],[0,2,1],[0,1,0],[0,-1,0],[0,-1,1],[0,-1,-2]]) {
        const figure=offsets.map(i=>tones[start+i]);
        if(figure.every(n=>n!==undefined))figures.push(figure);
      }
    }
    const shapes=[];
    for(const a of figures)for(const b of figures)for(const home of [0,7]){
      const shape=[...a,...b,home===0?2:seventh?6:4,home];
      if(shape.some((n,i)=>i && (n===shape[i-1] || Math.abs(n-shape[i-1])>4)))continue;
      if(!tones.every(n=>shape.includes(n)))continue;
      if(shape.some((n,i)=>i>=4 && n===shape[i-2] && n===shape[i-4] && shape[i-1]===shape[i-3]))continue;
      shapes.push(shape);
    }
    return shapes;
  }
  const phraseBanks=new Map();
  function bank(kind,extended) {
    const key=kind+extended;
    if(!phraseBanks.has(key))phraseBanks.set(key,kind==='melody'?melodyShapes(extended):arpeggioShapes(extended));
    return phraseBanks.get(key);
  }
  const rhythms=[[1,1,2],[2,1,1],[1,2,1]];
  function generate(kind,root=0,type='Major',extended=false,previous=null,random=Math.random) {
    const pick=list=>list[Math.floor(random()*list.length)];
    const choices=bank(kind,extended).filter(s=>s.join()!==previous?.degrees.join());
    const motif=pick(rhythms);
    const reply=random()<.65?motif:pick(rhythms);
    return {kind,root,type,extended,degrees:pick(choices),rhythm:[...motif,...reply,2,2]};
  }
  function validPhrase(p) {
    return p && ['melody','arpeggio'].includes(p.kind) && typeof p.extended==='boolean' &&
      Number.isInteger(p.root) && p.root>=0 && p.root<12 && ['Major','Natural minor'].includes(p.type) &&
      Array.isArray(p.degrees) && p.degrees.length===8 && bank(p.kind,p.extended).some(s=>s.every((n,i)=>n===p.degrees[i])) &&
      Array.isArray(p.rhythm) && p.rhythm.length===8 && p.rhythm.every(n=>n===1 || n===2);
  }
  function phraseExercise(phrase) {
    const {kind,root,type,extended,degrees,rhythm}=phrase;
    const scale=scaleExercise(root,type,'up');
    const melody=kind==='melody';
    const title=scaleRoot(root,type)+(type==='Major'?' major':' minor')+
      (melody?' melody':extended?' 7th arpeggio':' arpeggio');
    return {id:kind,title,phrase,root,type,icon:melody?'music':'scale',beats:1,rest:0,rhythm,
      notes:degrees.map(n=>scale.notes[n]),names:degrees.map(n=>scale.names[n]),
      hint:melody?(extended?'Reach for higher notes within one octave.':'Stay within the first five notes of the scale.')+
        ' Listen for the first three notes and how the next three answer them.':
        'An arpeggio plays a chord one note at a time. Listen for '+(extended?'the seventh just below the octave.':'the root, third and fifth.')};
  }
  const noteBeats=(exercise,i)=>exercise.rhythm?.[i]??exercise.beats;
  const lengths = {5:[2,2,1],10:[2,2,2,2,2],15:[3,3,3,2,2,2],30:[5,5,5,4,4,3,4],45:[7,7,6,5,6,4,5,5]};
  const drill = id => {
    const [title,hint,notes,beats,rest,icon] = drills[id];
    if(['scale','repeat','g'].includes(id)){
      const preset=scaleExercise(id==='g'?7:0,'Major',id==='scale'?'up':'both',id);
      return {...preset, label:title, description:hint};
    }
    return {id,title,hint,notes,beats,rest,icon};
  };
  function quizExercise(root,type) {
    const base=drill('quiz');
    if(!Number.isInteger(root)||root<0||root>11||!Object.hasOwn(patterns,type))return base;
    const scale=scaleExercise(root,type,'up');
    return {...base,title:'Fingering quiz · '+scale.title,label:base.title,
      description:'Name the written notes in '+scale.title+'.',quizScale:scale};
  }
  // Keep the lesson goal in the opening three exercises, even at five minutes.
  const programs={
    beginner:[
      {title:'Steady sound',goal:'Hold G steady. Connect B, A and G without breaking the sound.',bpm:60,root:0,
        core:['hold','steps'],ids:['hold','steps','echo','scale','tune','quiz','cross','g','melody']},
      {title:'Your first phrases',goal:'Listen for a short idea in C major. Play it back and let the final C settle.',bpm:60,root:0,
        core:['melody'],ids:['steps','melody','tune','scale','arpeggio','echo','hold','quiz']},
      {title:'Across the octave',goal:'Move from C to D smoothly. Listen for F♯ as you climb through G major.',bpm:64,root:7,
        core:['cross','scale'],ids:['cross','scale','melody','arpeggio','echo','tune','repeat','quiz']},
      {title:'Build a chord',goal:'Play F, A and C separately. Hear how those three notes fit into F major.',bpm:68,root:5,
        core:['arpeggio'],ids:['scale','arpeggio','melody','repeat','cross','hold','tune','quiz']}
    ],
    intermediate:[
      {title:'Wider melodies',goal:'Connect a full octave in D major. Keep the air moving through the jumps.',bpm:72,root:2,
        core:['melody'],ids:['cross','melody','arpeggio','scale','thirds','repeat','low','quiz']},
      {title:'A minor by ear',goal:'Echo the A minor scale. Listen for C, the note that gives the chord its minor sound.',bpm:76,root:9,minor:true,
        core:['repeat'],ids:['repeat','arpeggio','melody','thirds','scale','low','cross','quiz']},
      {title:'Moving in thirds',goal:'Skip one scale note at a time in B♭ major. Keep every pair even.',bpm:80,root:10,
        core:['thirds'],ids:['scale','thirds','melody','arpeggio','repeat','cross','low','quiz']},
      {title:'Minor pentatonic',goal:'Compare the five notes of G minor pentatonic with the full minor scale.',bpm:84,root:7,minor:true,color:'Minor pentatonic',
        core:['color','scale'],ids:['color','scale','melody','arpeggio','thirds','repeat','low','quiz']}
    ],
    advanced:[
      {title:'Major sevenths',goal:'Outline E♭ major 7. Keep D steady as it leads back to E♭.',bpm:88,root:3,
        core:['arpeggio'],ids:['thirds','arpeggio','melody','scale','repeat','low','cross','quiz']},
      {title:'Minor colors',goal:'Compare D natural minor with Dorian. Listen for B♭ changing to B natural.',bpm:92,root:2,minor:true,color:'Dorian',
        core:['scale','color'],ids:['scale','color','arpeggio','thirds','melody','repeat','low','quiz']},
      {title:'Dominant sound',goal:'Compare G major with G Mixolydian. Use F natural to outline G7 and resolve to C.',bpm:96,root:7,color:'Mixolydian',
        core:['color','dominant'],ids:['scale','color','dominant','thirds','melody','repeat','cross','quiz']},
      {title:'Chord changes',goal:'Play Dm7, G7 and C major 7 in one line. Land on C without rushing the last beat.',bpm:104,root:0,
        core:['changes'],ids:['arpeggio','dominant','changes','melody','thirds','scale','repeat','quiz']}
    ]
  };
  const levels=Object.keys(programs);
  if(typeof Drills!=='undefined')for(const [level,units] of Object.entries(programs)){
    for(const unit of units){
      unit.original=unit.ids;
      unit.ids=unit.ids.concat(Drills.families.slice(level==='beginner'?0:1));
    }
  }
  const levelName=level=>level[0].toUpperCase()+level.slice(1);
  function lessonDrill(level,lesson,id,random) {
    const {root,minor,color}=programs[level][lesson];
    const type=minor?'Natural minor':'Major';
    if(id==='quiz')return quizExercise(root,color||type);
    if(id==='melody'||id==='arpeggio'){
      const wide=id==='melody'?level!=='beginner':level==='advanced';
      const d=phraseExercise(generate(id,root,type,wide,null,random));
      d.description=id==='melody'?(wide?'Answer a short idea within one octave.':'Use the first five notes of the scale.'):
        wide?'Connect the root, third, fifth and seventh.':'Connect the root, third and fifth.';
      return d;
    }
    if(id==='thirds'){
      const base=scaleExercise(root,type,'up');
      const steps=[0,2,1,3,2,4,3,5,4,6,5,7];
      return {id,title:base.title+' in thirds',icon:'steps',beats:1,rest:0,
        hint:'Skip one note, then step back. Play each pair evenly.',
        notes:steps.map(i=>base.notes[i]),names:steps.map(i=>base.names[i])};
    }
    if(id==='color'||id==='repeat'||id==='scale'){
      const direction=level==='beginner'&&id==='scale'?'up':'both';
      const d=scaleExercise(root,id==='color'?color:type,direction,id);
      if(level!=='beginner')d.beats=1;
      d.description=id==='repeat'?'Listen, then echo each note.':direction==='up'?'Climb one octave, two beats per note.':'Climb one octave and return to the root.';
      return d;
    }
    return drill(id);
  }
  // Local date and instrument give every lesson a repeatable daily draw.
  // Separate streams keep the notes stable when the time budget changes.
  function dailyRandom(key) {
    let state=1;
    for(const c of key)state=(state*31+c.charCodeAt(0))%2147483647;
    return ()=>((state=(state||1)*16807%2147483647)-1)/2147483646;
  }
  function shuffled(items,random) {
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function dailyOrder(unit,focus,today,group) {
    const random=dailyRandom(today+'/'+group);
    const pool=shuffled(unit.ids,random);
    // Rotate the opener in a shuffled cycle so consecutive days feel different.
    const warmups=unit.ids.filter(id=>['hold','steps','cross','echo','scale','low','arpeggio'].includes(id));
    const [year,month,date]=today.split('-').map(Number);
    const ordinal=Date.UTC(year,month-1,date)/86400000 || 0;
    const first=focus||shuffled(warmups,dailyRandom(group))[ordinal%warmups.length];
    const order=[...new Set([first,...shuffled(unit.core,random)])];
    // Leave the quiz and the extra scale walk for longer sessions.
    const rest=pool.filter(id=>!order.includes(id));
    for(const id of rest){
      if(order.length>=3)break;
      if(id!=='quiz'&&id!=='g')order.push(id);
    }
    const slots=order.concat(rest.filter(id=>!order.includes(id)));
    if(unit.original&&unit.ids.length>unit.original.length){
      // Keep room for the lesson scale and quiz in longer routines.
      for(const [id,index] of [['scale',6],['quiz',7]]){
        const pos=slots.indexOf(id);
        if(pos>index)[slots[index],slots[pos]]=[id,slots[index]];
      }
    }
    return slots;
  }
  function routineDraw(level,lesson,history,today,horn,mix) {
    const unit=programs[level][lesson], {ids}=unit;
    const previous=history.filter(r=>day(new Date(r.at))!==today && r.kind==='live' &&
      sameLesson(r,level,lesson) && ids.includes(r.id)).slice(0,8);
    const latest=previous.filter((r,i)=>previous.findIndex(x=>x.id===r.id)===i);
    const focus=latest.filter(r=>r.good/r.count<.8).sort((a,b)=>a.good/a.count-b.good/b.count)[0];
    const group=[horn,level,lesson].join('/');
    // Honor routines that were started before the exercise library expanded.
    const original=unit.original;
    if(original&&(!mix||mix.date!==today||mix.order?.length===original.length)){
      const started=history.filter(r=>day(new Date(r.at))===today&&sameLesson(r,level,lesson));
      const legacy=mix?.date===today&&Array.isArray(mix.order)&&mix.order.length===original.length&&original.every(id=>mix.order.includes(id));
      if(legacy||started.length&&started.every(r=>!r.expanded&&original.includes(r.id))){
        const before=legacy?mix.order:dailyOrder({...unit,ids:original},focus?.id,today,group);
        return {order:before.concat(ids.slice(original.length)),draw:legacy?mix.draw:0,review:focus?.id};
      }
    }
    const saved=mix?.date===today && Array.isArray(mix.order) && mix.order.length===ids.length &&
      ids.every(id=>mix.order.includes(id)) && Number.isSafeInteger(mix.draw);
    const order=saved?mix.order:dailyOrder(unit,focus?.id,today,group);
    // Keep the first lesson within the opening hand positions before introducing wider jumps.
    if(!saved&&unit.original&&level==='beginner'&&lesson===0&&!focus){
      const opening=['hold','steps',...order.filter(id=>['starter','echo','tune','melody','warmup','technique'].includes(id)).slice(0,4),'scale','quiz'];
      order.splice(0,order.length,...opening,...order.filter(id=>!opening.includes(id)));
    }
    return {order,draw:saved?mix.draw:0,review:focus?.id};
  }
  function dailyPlan(level,lesson,minutes,history,today,horn=14,mix) {
    const {order,draw,review}=routineDraw(level,lesson,history,today,horn,mix);
    return planExercises(level,lesson,minutes,history,today,horn,{order,draw,review});
  }
  function planExercises(level,lesson,minutes,history,today,horn,{order,draw,review}) {
    return lengths[minutes].map((time,i)=>{
      const id=order[i],random=dailyRandom([today,horn,level,lesson,draw,id].join('/'));
      if(typeof Drills!=='undefined'&&Drills.families.includes(id)){
        const prior=history.find(r=>r.complete&&r.id===id&&sameLesson(r,level,lesson)&&day(new Date(r.at))===today);
        const unit=programs[level][lesson];
        const config=prior?.studioConfig?.section===Drills.families.indexOf(id)?Drills.clean(prior.studioConfig):Drills.rotation(level,unit,id,random);
        return {...Drills.build(config),studioConfig:config,id,time,review:i===0&&review===id};
      }
      const exercise=lessonDrill(level,lesson,id,random);
      if(exercise.phrase){
        const completed=history.find(r=>r.complete && r.id===id && sameLesson(r,level,lesson) && day(new Date(r.at))===today);
        if(validPhrase(completed?.phrase) && completed.phrase.kind===id)
          Object.assign(exercise,phraseExercise(completed.phrase));
      }
      return {...exercise,time,review:i===0&&review===id};
    });
  }
  // Keep checked rows in their original time slots. Prefer swapping in a
  // different exercise over merely changing the order of the visible list.
  function shuffleRoutine(unit,order,size,finished,random=Math.random) {
    const free=order.map((id,i)=>i).filter(i=>!finished.has(order[i]));
    const visible=free.filter(i=>i<size);
    if(visible.length<2)return order;
    const open=visible.filter(i=>!unit.core.includes(order[i]));
    const skip=unit.original&&unit===programs.beginner[0]?['quiz','g','cross']:['quiz','g'];
    const unused=free.filter(i=>i>=size && !skip.includes(order[i]));
    const next=order.slice();
    const swap=(a,b)=>{[next[a],next[b]]=[next[b],next[a]]};
    const pick=list=>list[Math.floor(random()*list.length)];
    if(open.length && unused.length)swap(pick(open),pick(unused));
    // Core drills stay in the short routine when a longer one is shuffled.
    for(const group of [visible.filter(i=>i<3),visible.filter(i=>i>=3)]){
      const values=shuffled(group.map(i=>next[i]),random);
      group.forEach((slot,i)=>next[slot]=values[i]);
    }
    if(visible.every(i=>next[i]===order[i])){
      const a=visible[0], b=visible[1];
      if(a<3 && b>=3 && (unit.core.includes(order[a]) || ['quiz','g'].includes(order[b]))){
        if(visible.length<3)return order;
        swap(b,visible[2]);
      }else swap(a,b);
    }
    return next;
  }
  // Keep original daily-routine results on the introductory lesson after upgrade.
  const sameLesson=(r,level,lesson)=>r.level===level && r.lesson===lesson ||
    r.level===undefined && level==='beginner' && lesson===0;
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
    shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
    arrow:'M9 5l7 7-7 7',done:'M4 12l5 5L20 6', play:'M6 4v16l13-8z'
  };
  const icon = k => '<svg class="pc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
  const action = (key,label,style='') => '<button class="'+style+'" data-do="'+key+'">'+label+'</button>';
  const buttonGroup = (items,selected) => '<div class="pc-switch">'+items.map(([k,v])=>'<button data-do="'+k+'" aria-pressed="'+(k===selected)+'">'+v+'</button>').join('')+'</div>';
  const row = (id,time,done=false,d=drill(id)) => {
    const title=d.label||d.title;
    const details='<span class="pc-symbol">'+icon(done?'done':d.icon)+'</span><span><strong>'+title+'</strong><small>'+(d.description||d.hint)+'</small></span><em>'+(done?'Done':time)+'</em>';
    const micLabel=esc('Start '+title+' with mic');
    return '<div class="pc-row'+(done?' pc-done':'')+'">'+action('drill-'+id,details+(id==='quiz'?icon('arrow'):''),'pc-open')+
      (id==='quiz'?'':'<button class="pc-listen" data-do="listen-'+id+'" aria-label="'+micLabel+'" title="'+micLabel+'">'+icon('mic')+'</button>')+'</div>';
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
      const level=levels.includes(state.level)?state.level:'beginner';
      const positions={},completed={};
      for(const name of levels){
        const index=state.positions?.[name];
        // Leave unchosen lessons unset so new players can start with Basics.
        if(Number.isInteger(index)&&programs[name][index])positions[name]=index;
        completed[name]=programs[name].map((_,i)=>state.completed?.[name]?.[i]===true);
      }
      const mixes={};
      for(const name of levels)programs[name].forEach((_,i)=>{
        const key=name+i, mix=state.mixes?.[key];
        if(mix?.date===day(new Date()))mixes[key]=mix;
      });
      return {minutes,history:state.history,saved:true,level,positions,completed,mixes,coach:state.coach};
    } catch { return {minutes:15,saved:false}; }
  }
  const validHistory=rows=>Array.isArray(rows)?rows.filter(r=>r && Number.isFinite(r.at) &&
    Number.isFinite(r.seconds) && typeof r.id==='string'):[];
  function routineRows(rows,level,lesson,daily,coach){
    return rows.filter(r=>daily ? r.coachKey===daily.key && (coach.cycle?.key!==daily.key || r.at>=coach.cycle.at)
      : !r.coachKey && sameLesson(r,level,lesson));
  }
  // Basics is optional. Preserve explicit lesson choices and pre-existing routines.
  function suggestBasics(horn,level,positions,completed,mixes,history){
    if(level!=='beginner'||positions?.beginner!=null||completed?.beginner?.some(Boolean)||
       mixes?.beginner0||history.some(x=>!/^studio-0-\d+-\d+$/.test(x.id)))return false;
    return Drills.pathState(horn).pending>=0;
  }
  // A read-only view of the same plan and completion rules as Today.
  function snapshot(horn,now=new Date()){
    const state=readState(horn),level=state.level||'beginner',lesson=state.positions?.[level]??0;
    const coach=Coach.settings(state.coach),history=validHistory(state.history),today=day(now);
    const daily=coach.on?Coach.build(coach,level,state.minutes,history,now):null;
    const plan=daily?.plan||dailyPlan(level,lesson,state.minutes,history,today,horn,state.mixes?.[level+lesson]);
    const rows=routineRows(history.filter(r=>day(new Date(r.at))===today),level,lesson,daily,coach);
    const checks=plan.map(x=>rows.some(r=>r.complete && r.id===x.id));
    const basics=!daily&&suggestBasics(horn,level,state.positions,state.completed,state.mixes,history);
    return {history,level,lesson,daily,plan,checks,basics,unit:programs[level][lesson],minutes:state.minutes,
      completed:state.completed?.[level]||programs[level].map(()=>false)};
  }
  function coachSummary(horn){
    const state=readState(horn),history=Array.isArray(state.history)?state.history.filter(r=>r&&Number.isFinite(r.at)):[];
    const coach=Coach.settings(state.coach);
    if(!coach.on&&!history.some(r=>r.coachKey))return null;
    const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
    const next=Coach.build(coach,state.level||'beginner',state.minutes,history,tomorrow);
    const progress=Coach.progress(history,Date.now()+1);
    return {next,progress};
  }
  function quizHistory(horn) {
    const {history}=readState(horn);
    return Array.isArray(history)?history.filter(r=>r?.kind==='quiz' && Number.isFinite(r.at) &&
      r.count===10 && Number.isInteger(r.good) && r.good>=0 && r.good<=r.count):[];
  }
  let dispose = () => {};
  function open(root, custom) {
    dispose();
    const horn = Number($('horn').value), storeKey = 'sax.practice.v1.'+horn;
    let {minutes,saved,history,level='beginner',positions={},completed={},mixes={},coach}=readState(horn);
    coach=Coach.settings(coach);
    if(custom?.coachHome)coach.on=true;
    let onPath=false,libraryReturn,autoRun=false,daily,advanceTimer,studioUI,studioRun,lessonOrder;
    function rememberLibrary(selector){
      if(view==='library'&&studioUI)libraryReturn={selector,state:studioUI.location(),top:window.scrollY};
    }
    function launchStudio(items,source,position=0){
      rememberLibrary('[data-lab="'+source+'"]');
      studioUI=null;
      if(['open','start','hear','along'].includes(source)){
        const item=items[0];
        const selfPaced=item.wait||(!tier()&&!item.memory&&!item.freeBeats);
        choose(item,false,item.bpm,source==='along'?'guide':selfPaced?'wait':'beat');
        if(source==='start'||source==='along')startRound();
        if(source==='hear'){positionControls();demo()}
        return;
      }
      plan=items.map((item,i)=>({...item,id:item.id+'-'+i}));
      studioRun={at:Date.now(),index:position,course:items[0].courseIndex!=null};
      autoRun=true;
      mode=source==='guide'||source==='silentCourse'?'guide':'beat';
      startDrill(plan[position],source);
    }
    const tier=()=>levels.indexOf(level);
    let lesson=positions[level]??0;
    const current=()=>programs[level][lesson];
    // A repeat starts fresh for Next and mic continuity, without clearing today's checks.
    let repeatSince=null;
    const routine=()=>{
      const rows=routineRows(todays(),level,lesson,daily,coach);
      return repeatSince===null?rows:rows.filter(r=>r.at>=repeatSince);
    };
    let view='today', d, guided=false, selectedQuiz, libraryQuiz, returnToScale;
    let mode='wait', bpm=60, notation=true, active=false, cancel=()=>{}, results=[], selected=0;
    let today = day(new Date()), plan, answerQuiz, nextMix, loop=false;
    const targetSeconds=()=>guided ? plan.find(x=>x.id===d.id).time*60 : 0;
    const drillSeconds=()=>(studioRun?history.filter(r=>r.at>=studioRun.at):routine()).filter(r=>r.id===d.id).reduce((s,r)=>s+r.seconds,0);
    history=validHistory(history);
    function save() {
      try { localStorage.setItem(storeKey, JSON.stringify({minutes,history,level,positions,completed,mixes,coach})); saved=true; }
      catch { saved=false; }
    }
    const todays = () => history.filter(r=>day(new Date(r.at))===today);
    const done = id => studioRun?plan.findIndex(x=>x.id===id)<studioRun.index:routine().some(r=>r.id===id && r.complete);
    function selectLesson(name,index,focus){
      selectedQuiz=null;
      level=name;lesson=index;positions[level]=lesson;
      save();
      dashboard('today',false);
      if(focus)root.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
    }
    function shuffleToday(){
      if(today===day(new Date()) && nextMix){
        mixes[level+lesson]=nextMix;
        save();
      }
      dashboard('today',false);
      root.querySelector('[data-do="mix"]')?.focus({preventScroll:true});
    }
    function selectQuiz(exercise){
      libraryQuiz=quizExercise(exercise.root,exercise.type);
      if(!guided)return;
      selectedQuiz=libraryQuiz;
      plan=plan.map(x=>x.id==='quiz'?{...x,...selectedQuiz}:x);
    }
    function launchRoutine(key){
      if(key!=='next' && plan.every(x=>done(x.id))){
        if(daily){
          coach.cycle={key:daily.key,at:Date.now()};
          save();
        }else repeatSince=Date.now();
      }
      const next=plan.find(x=>!done(x.id)&&(key!=='next'||x.id!==d.id))||plan[0];
      return startDrill(next,key);
    }
    function startDrill(exercise,source){
      if(studioRun){
        studioRun.index=plan.indexOf(exercise);
        const nextMode=mode==='guide'?'guide':exercise.wait?'wait':studioRun.course?mode:'beat';
        const tempo=studioRun.course&&source==='next'?bpm:exercise.bpm;
        choose(exercise,true,tempo,nextMode,Listening.held);
        if(source==='openCourse'){positionControls();demo()}else startRound();
        return;
      }
      const continueMode=source==='next';
      if(!continueMode)autoRun=!!exercise.coach && !exercise.studio && coach.auto && ['start','options'].includes(source);
      const resume=continueMode && Listening.held;
      const nextMode=continueMode&&mode==='guide'?'guide':
        exercise.wait?'wait':exercise.freeBeats||exercise.memory?'beat':
        continueMode?mode:exercise.studio&&!tier()?'wait':exercise.coach||level==='advanced'?'beat':'wait';
      choose(exercise,true,resume?bpm:daily?.bpm||current().bpm,nextMode,resume);
      if(exercise.id!=='quiz' && (resume || (continueMode && autoRun && mode==='guide') || source==='start' || source==='listen'))startRound();
    }
    function record(data) {
      today=day(new Date());
      if(guided&&!daily&&!studioRun&&lessonOrder?.date===today)mixes[level+lesson]=lessonOrder;
      history.unshift({at:Date.now(),id:d.id,title:d.title,phrase:d.phrase,level:guided&&!studioRun?level:null,lesson:guided&&!daily&&!studioRun?lesson:null,
        expanded:!!(guided&&!daily&&!studioRun),studioConfig:d.studioConfig,
        ...(guided&&daily?{coachKey:daily.key,skill:daily.skill,scaleName:daily.scale.title}:{}),...data});
      history=history.slice(0,300);
      if(guided && !daily && !studioRun && plan.every(x=>done(x.id))){
        completed[level]??=[];
        completed[level][lesson]=true;
      }
      save();
      if(studioRun?.course&&!Drills.saveStep(horn,d.courseIndex,data))saved=false;
    }
    function previewState(playing) {
      const button=root.querySelector('[data-do="demo"]');
      if(!button)return;
      button.setAttribute('aria-pressed',String(playing));
      if(d?.chords){
        for(const id of ['demo','backing']){
          const btn=root.querySelector('[data-do="'+id+'"]');
          const on=id===playing;
          btn.setAttribute('aria-pressed',String(on));
          btn.textContent=on?'■ Stop':id==='demo'?'Hear song':'Backing only';
        }
        return;
      }
      button.textContent=playing?'■ Stop':d.phrase?'▶ Hear phrase':d.type?'▶ Hear scale':'Hear phrase';
    }
    function stopPreview(){
      halt();
      if(d?.chords && root.querySelector('.pc-rhythm'))root.querySelector('.pc-rhythm').textContent='Each dot is one beat. Tap a note to hear it.';
      previewState(false);
    }
    function pauseAdvance(){
      clearInterval(advanceTimer);advanceTimer=null;
      $('pcAdvance')?.remove();
    }
    function stop(keepMic=false) {
      studioUI?.close();
      pauseAdvance();
      cancel(); cancel=()=>{};
      active=false;
      if(!keepMic)Listening.stop();
      stopPreview();
    }
    function micOff(message) {
      autoRun=false;pauseAdvance();
      Listening.stop();
      const indicator=$('pcHeld');
      if(indicator)indicator.textContent=message;
    }
    function finishExercise() {
      const more=guided && mode!=='guide' && plan.some(x=>x.id!==d.id && x.id!=='quiz' && !done(x.id));
      if(more)Listening.hold(()=>micOff('Mic disconnected'));
      stop(more);
    }
    function suspend() {
      studioUI?.close();
      pauseAdvance();
      if (active) { stop(); setup('Paused. Start again when you’re ready.'); }
      else {
        if(Listening.held)micOff('Mic off');
        stopPreview();
      }
    }
    const hidden = () => {
      if(document.hidden)suspend();
      else if(view==='today' && today!==day(new Date()))dashboard('today',false);
    };
    const narrowScore=matchMedia('(max-width:659px)');
    const hasSheet=()=>d&&!d.chords&&!d.memory&&d.id!=='quiz';
    let labels=true,fingers=true;
    function resizeSong(){
      if(!$('pcScore'))return;
      if(hasSheet()){
        if($('pcScore').dataset.small!==String(narrowScore.matches))drawSong();
        else markSong(selected);
        if(active)positionControls(true);
        return;
      }
      if(notation && $('pcScore').childElementCount!==(narrowScore.matches?4:2))drawSong();
      else markSong(selected);
      if(active || $('pcPreview').querySelector('[aria-pressed=true]')){
        positionControls(true);
        const sheet=$('pcScore');
        requestAnimationFrame(()=>{if(sheet===$('pcScore'))positionControls(true)});
      }
    }
    narrowScore.addEventListener('change',resizeSong);
    window.addEventListener('resize',resizeSong);
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',suspend);
    dispose=()=>{
      stop();
      narrowScore.removeEventListener('change',resizeSong);
      window.removeEventListener('resize',resizeSong);
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',suspend);
      root.removeEventListener('pointerdown',pickerPointer);
      root.removeEventListener('keydown',pickerKey);
      root.removeEventListener('input',pickerEvent);
      root.removeEventListener('change',pickerEvent);
      root.onclick=null; answerQuiz=null;
      dispose=()=>{};
    };
    function display(body,screen,scroll=true) {
      const home=['today','library','history'].includes(screen);
      view=screen;
      root.innerHTML='<div id="studio"><div class="pc-top">'+(home?
        '<h2>Practice</h2>'+buttonGroup([['today','Today'],['library','Exercises'],['history','Progress']],screen):
        action('back','‹ '+(returnToScale?'Practice':onPath||guided&&!studioRun?'Today':'Exercises'),'pc-link')+
        (Listening.held?'<span id="pcHeld" role="status">'+action('micOff','Mic on · Stop')+'</span>':'<span class="pc-caption">'+
          (studioRun?.course?'Beginner basics · '+(studioRun.index+1)+' of '+plan.length:
            guided?(studioRun?'Exercise '+(studioRun.index+1)+' of '+plan.length:levelName(level))+' · '+plan.find(x=>x.id===d.id).time+' min target':'Practice studio')+'</span>'))+
        '</div>'+(saved?'':'<p role="alert">Browser storage unavailable. Progress may be lost when you leave Practice.</p>')+body+'</div>';
      if (scroll) window.scrollTo(0,0);
    }
    function picker(id,label,value,items){
      const chosen=items.some(([key])=>String(key)===String(value));
      return '<select class="pc-picker" id="'+id+'" aria-label="'+esc(label)+'" data-chosen="'+chosen+'">'+
        (chosen?'':'<option value="" disabled selected>'+esc(label)+'</option>')+
        items.map(([key,text,detail])=>'<option value="'+esc(key)+'"'+(String(key)===String(value)?' selected':'')+'>'+
          esc(detail?text+' · '+detail:text)+'</option>').join('')+'</select>';
    }
    // Keep native touch handling. A new field must not take focus as the OS picker closes.
    function pickerPointer(event){
      if(event.target.matches('select.pc-picker')){
        event.target.dataset.pointer='true';
        if(event.target.id.startsWith('lab'))studioUI?.close();
      }
    }
    function pickerKey(event){
      if(event.target.matches('select.pc-picker'))delete event.target.dataset.pointer;
    }
    function applyPicker(field){
      if(!root.contains(field)||!field.selectedOptions.length||field.selectedOptions[0].defaultSelected)return;
      const {id,value:v}=field;
      const keyboard=document.activeElement===field&&!field.dataset.pointer&&field.matches(':focus-visible');
      if(id.startsWith('lab'))studioUI.change(id,v);
      else if(id==='pcOther')changeScale(d.root,v,d.direction);
      else{
        const expanded=$('pcChoices')?.open;
        if(id==='pcLevel'){
          selectedQuiz=libraryQuiz=null;
          if(view==='library'){
            const {section,managing,slot}=studioUI.location();
            level=v;lesson=positions[v]??0;save();
            dashboard(view,false,{section,managing,slot});
          }else selectLesson(v,positions[v]??0);
        }
        else {
          if(id==='pcSkill')coach.step[tier()]=Number(v);
          if(id==='pcRoot')coach.root=Number(v);
          if(id==='pcSong')coach.tune=Number(v);
          if(id==='pcType')coach.type=v;
          save();
          dashboard('today',false);
        }
        if(expanded)$('pcChoices').open=true;
      }
      if(keyboard)$(id)?.focus({preventScroll:true});
    }
    function pickerEvent(event){
      const field=event.target;
      if(!field.matches('select.pc-picker'))return;
      // Let change commit first. An input-only fallback skips stale controls after a redraw.
      if(event.type==='input')setTimeout(()=>applyPicker(field),0);
      else applyPicker(field);
    }
    root.addEventListener('pointerdown',pickerPointer);
    root.addEventListener('keydown',pickerKey);
    root.addEventListener('input',pickerEvent);
    root.addEventListener('change',pickerEvent);
    function routineLaunch(next,secondary=false) {
      const quiz=(next||plan[0]).id==='quiz';
      const label=quiz?'Start quiz':!next?'Repeat routine':'Start practicing';
      return '<div class="pc-launch">'+action('start',icon(quiz?'quiz':'mic')+label,secondary?'pc-repeat':'on pc-primary')+
        (quiz?'':action('options','Options'))+'</div>'+
        (quiz?'':'<small>'+(secondary?'Repeat starts':'Starts')+' with mic · Four-beat count-in</small>');
    }
    function lessonStages(){
      const stages=programs[level].map((item,i)=>{
        const complete=completed[level]?.[i];
        const label='Lesson '+(i+1)+' · '+item.title+(complete?' · Completed':'');
        return '<button data-do="lesson-'+i+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(!onPath&&i===lesson)+'">'+
          (complete?icon('done'):'')+(i+1)+'</button>';
      }).join('');
      const path=level==='beginner'?Drills.pathState(horn):null;
      const basics=path?'<button data-do="basics" aria-label="Beginner basics, '+path.finished+' of '+path.results.length+' complete" aria-pressed="'+onPath+'">'+
        (path.pending<0?icon('done'):'')+'Basics</button>':'';
      return '<div class="pc-stages" role="group" aria-label="'+levelName(level)+' lessons">'+basics+stages+'</div>';
    }
    function dashboard(screen='today',scroll=true,entry){
      const restore=screen==='library'&&entry===undefined?libraryReturn:null;
      if(restore)entry=restore.state;
      libraryReturn=null;
      stop();
      studioRun=studioUI=null;returnToScale=null;daily=null;autoRun=false;repeatSince=null;
      today=day(new Date());
      onPath=screen==='today'&&level==='beginner'&&!coach.on&&
        (entry==='path'||(entry===undefined&&suggestBasics(horn,level,positions,completed,mixes,history)));
      if(screen==='history')return showHistory(scroll);
      const library=screen==='library';
      const modes=[['lessons','Lessons'],['adaptive','Adaptive coach']];
      const tabs='<div class="pc-program"><div>'+(library?
        '<h3>Exercises</h3>':buttonGroup(modes,coach.on?'adaptive':'lessons'))+
        '</div>'+picker('pcLevel','Practice level',level,levels.map(name=>[name,levelName(name)]))+'</div>';
      if(library||onPath){
        display(tabs+'<div id="pcDrills"'+(library?' class="pc-card"':'')+'></div>',screen,scroll);
        studioUI=Drills.mount($('pcDrills'),horn,launchStudio,picker,onPath?'path':entry,tier(),current(),onPath?lessonStages():'');
        if(restore){
          window.scrollTo(0,restore.top);
          const target=root.querySelector(restore.selector);
          if(target?.getClientRects().length)target.focus({preventScroll:true});
        }
        return;
      }
      if(coach.on)return showCoach(tabs,scroll);
      const course=programs[level],unit=current(),mix=mixes[level+lesson];
      const selection=routineDraw(level,lesson,history,today,horn,mix);
      const {order,draw}=selection;
      lessonOrder={date:today,order,draw};
      plan=planExercises(level,lesson,minutes,history,today,horn,selection);
      if(selectedQuiz)plan=plan.map(x=>x.id==='quiz'?{...x,...selectedQuiz}:x);
      const fixed=new Set(unit.ids.filter(done));
      if(!tier()&&!lesson&&order[0]==='hold')fixed.add('hold');
      const shuffledOrder=shuffleRoutine(unit,order,plan.length,fixed);
      nextMix=shuffledOrder===order?null:{date:today,order:shuffledOrder,draw:draw+1};
      const count=plan.filter(x=>done(x.id)).length;
      const sum=todays().reduce((s,x)=>s+x.seconds,0);
      const next=plan.find(x=>!done(x.id));
      const nextLesson=!next&&course[lesson+1];
      const line=!next?'You finished today’s routine.':
        count?'Next up · '+next.title:plan[0].review?'Revisit '+plan[0].title+' first. '+unit.goal:unit.goal;
      display(tabs+
        '<div class="pc-grid pc-today"><div class="pc-card pc-hero"><div class="pc-caption">Lesson '+(lesson+1)+' of '+course.length+' · '+unit.bpm+' bpm</div>'+
        lessonStages()+
        '<h3>'+unit.title+'</h3><p>'+line+'</p>'+
        (nextLesson?'<div class="pc-upcoming">Next up · '+nextLesson.title+'</div>'+
          action('advance',icon('mic')+'Start next lesson','on pc-primary'):'')+
        '<div class="pc-caption pc-length">'+(nextLesson?'Practice again':'Routine')+' · '+minutes+' minutes</div>'+
        '<div role="group" aria-label="Routine length in minutes">'+buttonGroup(Object.keys(lengths).map(n=>['time-'+n,n]),'time-'+minutes)+'</div>'+
        routineLaunch(next,!!nextLesson)+'</div>'+
        '<div class="pc-card pc-plan"><div class="pc-heading"><div><h3>Today’s routine</h3><em>'+count+' of '+plan.length+' done</em></div>'+
        (nextMix?action('mix',icon('shuffle')+'Shuffle','pc-mix'):'')+'</div>'+
        plan.map(x=>row(x.id,x.time+' min',done(x.id),x)).join('')+'</div></div>'+
        '<div class="pc-summary">'+icon('mic')+'<div><strong>Live Coach</strong><small>Tap a mic to start an exercise. Use Next to keep the mic connected. Audio is never saved.</small></div>'+action('quick','Try with mic')+'</div>'+
        rhythmBonus()+(sum?'<p>Today · '+formatTime(sum)+' in completed rounds, including guided play-alongs.</p>':''),screen,scroll);
    }
    function rhythmBonus(){
      return '<div class="pc-summary">'+icon('steps')+'<div><strong>Daily rhythm</strong><small>Listen and tap back · No sax or mic needed</small></div>'+action('taps','Try rhythm')+'</div>';
    }
    function showCoach(tabs,scroll){
      daily=Coach.build(coach,level,minutes,history);
      const {scale,piece,target,bpm:pace,skill}=daily;
      plan=daily.plan;
      libraryQuiz=quizExercise(scale.root,scale.type);
      const count=plan.filter(x=>done(x.id)).length;
      const next=plan.find(x=>!done(x.id));
      const field=(id,label,value,items)=>'<div><small>'+label+'</small>'+picker(id,label,value,items)+'</div>';
      const settings=field('pcSong','Song',coach.tune,[[-1,'Daily pick',coach.tune<0?piece.title:'Choose for me'],...Coach.tunes.map((t,i)=>[i,t.title,t.feel])])+
        field('pcRoot','Written key',coach.root,[[-1,'Song key',scaleRoot(Coach.tunes[daily.index].root,scale.type)],...N.map((_,i)=>[i,scaleRoot(i,scale.type)])])+
        field('pcType','Scale',coach.type,[['','Song scale'],...Coach.types.map(t=>[t,t])])+
        field('pcSkill','Focus',coach.step[tier()],Coach.skills.slice(tier()*3,tier()*3+3).map((a,i)=>[i,a]));
      const hints={breath:'Long tones in '+scale.title,links:'Connect notes in '+scale.title,
        touch:'Slur, then tongue the opening',recall:'Play the opening from memory',
        resolve:'Improvise in '+scale.title,song:'Play all eight bars',quiz:'Name the notes in '+scale.title,
        arc:'Follow the chord tones',ladder:'Cross the octave smoothly'};
      display(tabs+'<div class="pc-grid pc-today"><div class="pc-card pc-hero pc-coach">'+
        '<div class="pc-caption">Today’s song · '+pace+' bpm</div><h3>'+piece.title+'</h3>'+
        '<em>'+scale.title+' · '+piece.meter+'/4 · Concert '+scaleRoot((scale.root+24-horn)%12,scale.type)+'</em>'+
        '<div class="pc-actions pc-audition">'+action('listenSong',icon('play')+' Hear song')+action('backing','Backing only')+'</div>'+
        action('listen-song',icon('mic')+' Practice song','pc-song-start')+
        '<details id="pcChoices"><summary>Change song, key or focus</summary><div>'+settings+'</div></details>'+
        '<div class="pc-length"><h4>Full routine</h4><em>'+minutes+' min</em></div>'+
        '<div role="group" aria-label="Routine length in minutes">'+buttonGroup(Object.keys(lengths).map(n=>['time-'+n,n]),'time-'+minutes)+'</div>'+
        '<small class="pc-next">'+(next?(count?'Next · ':'First · ')+next.title:'All steps complete')+'</small>'+
        routineLaunch(next)+
        '<label class="pc-loop"><input type="checkbox" id="pcAuto" '+(coach.auto?'checked':'')+'> Hands-free next exercise</label></div>'+
        '<div class="pc-card pc-plan"><div class="pc-heading"><div><h3>Steps to '+piece.title+'</h3><em>'+count+' of '+plan.length+' done · '+skill+'</em></div></div>'+
        (target?'<div class="pc-focus"><strong>From '+target.count+' recent attempts</strong><p>'+target.reason+'</p></div>':'')+
        plan.map(x=>row(x.id,x.time+' min',done(x.id),{...x,description:x.id==='links'&&x.description||hints[x.id]})).join('')+
        '<small>Tap a step for options or its mic to begin immediately.</small></div></div>'+rhythmBonus(),'today',scroll);
      $('pcAuto').onchange=e=>{coach.auto=e.target.checked;save()};
    }
    function nextBreak(){
      const next=plan.find(x=>!done(x.id)&&x.id!==d.id);
      if(!autoRun||!next||!saved||(!Listening.held && mode!=='guide' && next.id!=='quiz'))return;
      let remaining=6;
      const label=()=> 'Next in '+remaining+'s · '+next.title;
      root.querySelector('.pc-top').insertAdjacentHTML('afterend','<div id="pcAdvance"><strong>'+label()+'</strong>'+action('pauseAdvance','Pause')+'</div>');
      advanceTimer=setInterval(()=>{
        if(--remaining>0)$('pcAdvance').querySelector('strong').textContent=label();
        else {pauseAdvance();startDrill(next,'next')}
      },1000);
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
      const entries=history.map((r,i)=>'<div class="pc-log"><div><strong>'+esc(r.title)+'</strong><small>'+
        (r.coachKey?esc(r.skill)+' · ':levels.includes(r.level)&&programs[r.level][r.lesson]?levelName(r.level)+' · Lesson '+(r.lesson+1)+' · ':'')+new Date(r.at).toLocaleString()+' · '+formatTime(r.seconds)+'</small></div><span>'+
        (r.kind==='guide'?'Play along · ungraded':r.kind==='quiz'?r.good+'/10 correct':r.good+'/'+r.count+' in tune · '+r.bpm+' bpm')+'</span>'+
          (validPhrase(r.phrase)?action('replay-'+i,'Play again'):'')+'</div>').join('');
      display('<div class="pc-heading"><h3>Exercise progress</h3>'+action('dashboard','Dashboard →','pc-link')+'</div>'+
        '<div class="pc-card"><h3>'+$('horn').selectedOptions[0].textContent+' · Recent practice</h3><div class="pc-stats">'+
        stat(formatTime(total),'Practice time')+stat(live.length,'Mic rounds')+stat(accuracy(live),'Notes in tune')+stat(accuracy(quizzes),'Quiz accuracy')+
        '</div><p>Your last 300 rounds are saved here for this sax. Only mic rounds count toward tuning. To check off a lesson, start it from Today.</p></div>'+
        noteTrends(live)+'<div class="pc-card"><h3>History</h3>'+(entries||'<p>Your first finished exercise will appear here.</p>'+action('today','Continue with Today','on'))+'</div>','history',scroll);
    }
    function choose(exercise,inPlan=false,pace=60,coachMode='wait',keepMic=false) {
      stop(keepMic);
      d=exercise; guided=inPlan; bpm=pace;
      mode=coachMode; results=[];loop=guided && autoRun && !studioRun?.course;
      setup();
    }
    function strip(report=false) {
      return '<div class="pc-strip" id="pcStrip">'+d.notes.map((m,i)=>{
        const result=results[i];
        const beats=d.rhythm?.[i];
        const pulse=beats%1>0&&!report?'<small>'+(beats>1?'1½ beats':beats===2/3?'⅔ beat':beats===1/3?'⅓ beat':'½ beat')+'</small>':beats && !report?'<span class="pc-pulse" aria-hidden="true">'+'<i></i>'.repeat(beats)+'</span>':'';
        return '<button data-do="note-'+i+'" aria-label="'+name(d,i)+(beats?' · '+beats+(beats===1?' beat':' beats'):'')+(report?' '+status(result):'')+'" aria-pressed="'+(i===selected)+'"><strong>'+name(d,i)+'</strong>'+
          (report?'<small class="'+(close(result)?'pc-good':'pc-alert')+'">'+status(result)+'</small>':chart(m))+pulse+'</button>';
      }).join('')+'</div>';
    }
    function drawSong(){
      const sheet=$('pcScore');
      if(!sheet)return;
      sheet.hidden=!notation;
      sheet.innerHTML=notation?(hasSheet()?Drills.sheet(d,narrowScore.matches):Melody.coachStaff(d,narrowScore.matches?2:4)):'';
      sheet.dataset.small=String(narrowScore.matches);
      if(active)sheet.querySelectorAll('[data-step]').forEach(n=>n.setAttribute('tabindex','-1'));
      sheet.onkeydown=e=>{
        if(!active && e.target.dataset.step!=null && ['Enter',' '].includes(e.key)){
          e.preventDefault();
          e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
        }
      };
      markSong(selected);
    }
    function markSong(i){
      const sheet=$('pcScore');
      if(!sheet || sheet.hidden)return;
      sheet.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const note=sheet.querySelector('[data-step="'+i+'"]');
      if(!note)return;
      note.setAttribute('aria-current','step');
      const line=note.ownerSVGElement;
      if(sheet.scrollHeight>sheet.clientHeight){
        const offset=line.getBoundingClientRect().top-sheet.getBoundingClientRect().top;
        if(offset<0||offset+line.getBoundingClientRect().height>sheet.clientHeight)
          sheet.scrollTop+=offset-6;
      }
    }
    function focusNote(i) {
      selected=i;
      if($('pcScore'))markSong(i);
      const strip=$('pcStrip');
      Array.from(strip.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      const btn=strip.children[i];
      strip.scrollLeft=btn.offsetLeft-(strip.clientWidth-btn.clientWidth)/2;
      const m=d.notes[i];
      const role=d.phrase?.kind==='arpeggio'?{0:'Root',2:'3rd',4:'5th',6:'7th',7:'Octave'}[d.phrase.degrees[i]]:'';
      $('pcTarget').innerHTML=chart(m)+'<div><small>WRITTEN'+(role?' · '+role:'')+'</small><b>'+name(d,i)+'</b><em>Concert '+pitch(m-horn)+'</em>'+
        (notation&&!$('pcScore')?staff([m],m,name(d,i)):'')+'</div>';
    }
    function scalePicker(){
      const more=Object.keys(patterns).filter(t=>t!=='Major' && t!=='Natural minor');
      const concert=scaleRoot((d.root+24-horn)%12,d.type);
      const variant=d.phrase?.kind==='melody'?[['simple','First five notes'],['extended','Up to one octave']]:
        [['simple','Triad'],['extended','7th']];
      return '<div id="pcScale"><div class="pc-heading"><span class="pc-caption">Written key</span><em>Concert '+concert+'</em>'+action('scaleQuiz','Quiz','pc-link')+'</div>'+
        '<div class="pc-roots" role="group" aria-label="Written key">'+N.map((_,i)=>
          '<button data-do="root-'+i+'" aria-pressed="'+(i===d.root)+'">'+scaleRoot(i,d.type)+'</button>').join('')+'</div>'+
        '<div class="pc-quality">'+buttonGroup([['major','Major'],['minor','Minor']],d.type==='Major'?'major':d.type==='Natural minor'?'minor':'')+
        (d.phrase?'<div class="pc-variant"><small>'+(d.phrase.kind==='melody'?'Range':'Chord')+'</small>'+buttonGroup(variant,d.phrase.extended?'extended':'simple')+'</div>':
        picker('pcOther','More scales',d.type,more.map(t=>[t,t==='Melodic minor (ascending)'?'Melodic minor ↑':t])))+'</div></div>';
    }
    function changeScale(rootNote,type,direction,focus){
      stopPreview();
      const beats=d.beats;
      d=d.phrase ? phraseExercise({...d.phrase,root:rootNote,type}) :
        {...scaleExercise(rootNote,type,direction,d.id),source:d.source};
      d.beats=beats;
      if(d.phrase)selectQuiz(d);
      results=[];
      setup('',true);
      if(focus)root.querySelector(focus)?.focus({preventScroll:true});
    }
    function newPhrase(extended,focus) {
      const {kind,root:key,type}=d.phrase;
      d=phraseExercise(generate(kind,key,type,extended,d.phrase));
      results=[];
      setup('',view==='setup');
      if(focus)root.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
    }
    function setup(message='',keepPosition=false) {
      if (d.id==='quiz') return quiz();
      if(d.type && !d.phrase)selectQuiz(d);
      selected=0;
      const help=d.chords&&mode==='guide'?'Play the melody over the backing after a one-bar count-in. No mic or score.':mode==='wait'?'Play each note at your own pace. The coach waits for a steady match.':
        mode==='beat' && d.chords?'Follow the highlighted notes after four clicks.':
        mode==='beat' && hasSheet() && notation?'Start after four clicks. Follow the gold note.':
        mode==='beat' && d.rhythm?'Start after four clicks. Each dot under a note lasts one beat.':
        mode==='beat'?'Follow the beat after four clicks. Play each note for '+d.beats+' beat'+(d.beats===1?'':'s')+'.':'Listen to each note, then play it back. The microphone stays off.';
      display('<div class="pc-heading lab-title"><h3>'+d.title+'</h3>'+
        (hasSheet()?'<div class="lab-controls"><button data-do="names" aria-pressed="'+labels+'">Names</button><button data-do="fingers" aria-pressed="'+fingers+'">Fingering</button></div>':'')+action('staff',notation?'Hide staff':'Show staff','pc-link')+'</div>'+
        (d.chords?'<div id="pcScore" role="group" aria-label="Full song · written '+d.scale.title+'"></div>':'')+
        (d.type?scalePicker():'')+
        '<div class="pc-work'+(hasSheet()?' lab-work':'')+'" data-names="'+labels+'" data-fingers="'+fingers+'"><div class="pc-card pc-left"><div class="pc-target" id="pcTarget"></div>'+
        (hasSheet()?'<div id="pcScore" role="group" aria-label="Written exercise"></div>':'')+strip()+
        (d.rhythm&&!d.studio?'<div class="pc-rhythm">Each dot is one beat. Tap a note to hear it.</div>':'')+
        '<div class="pc-actions" id="pcPreview">'+(d.chords?action('demo','Hear song')+action('backing','Backing only'):
          (d.phrase?action('shuffle','New phrase'):action('hear','Hear note'))+action('demo','Hear phrase'))+'</div></div>'+
        '<div class="pc-card pc-right"><div class="pc-caption">'+icon('mic')+' Live Coach</div>'+
        '<div id="pcSettings">'+buttonGroup([['wait','Wait for me'],['beat','In time'],['guide','Play along']],mode)+
        '<p>'+help+'</p><label class="pc-tempo"><span>Tempo <b id="pcBpm">'+bpm+' bpm</b></span><input type="range" min="30" max="180" value="'+bpm+'" id="pcSpeed"></label>'+
        (d.type&&!d.phrase?buttonGroup([['dir-up','Up'],['dir-down','Down'],['dir-both','Up & down']],'dir-'+d.direction):'')+
        '<p>'+d.hint+'</p>'+
        (guided && !studioRun?.course && drillSeconds()<targetSeconds()?'<label class="pc-loop"><input type="checkbox" id="pcLoop" '+(loop?'checked':'')+'> Repeat rounds for '+formatTime(targetSeconds()-drillSeconds())+'</label>':'')+
        '<div id="pcMessage"  role="status">'+esc(message)+'</div>'+
        action('begin',mode==='guide'?'Start play-along':icon('mic')+' Start practicing','on pc-primary')+
        '<small>'+(mode==='guide'?'Ungraded practice':guided?'The mic stays on between exercises. Audio is never saved.':'Pitch estimates only. Audio stays on this device and is never saved.')+'</small></div>'+
        '<div hidden id="pcRun"><h3 id="pcPhase" role="status"></h3><div id="pcDots"></div><div id="pcRead"></div><div id="pcPlot"></div>'+
        '<p id="pcCue"></p><div class="mic-input" id="pcInput" hidden></div>'+
        '<div class="pc-actions">'+(d.coach?'<button hidden data-do="endEarly">Last round</button>':'')+action('skip','Skip note')+'<button id="pcRetry" hidden>Retry mic</button>'+action('stop','Stop','on')+'</div></div></div></div>','setup',!keepPosition);
      if($('pcScore'))drawSong();
      previewState(false);
      root.querySelector('[data-do="staff"]').setAttribute('aria-expanded',String(notation));
      if($('pcLoop'))$('pcLoop').onchange=e=>{loop=e.target.checked};
      if(message && !wide.matches)$('pcMessage').scrollIntoView({block:'center'});
      $('pcSpeed').oninput=e=>{if($('pcScore'))stopPreview();bpm=Number(e.target.value);$('pcBpm').textContent=bpm+' bpm'};
      focusNote(0);
      if(d.chords&&!keepPosition&&!message){
        positionControls();
        const preview=$('pcPreview');
        requestAnimationFrame(()=>{if(preview===$('pcPreview')&&!active)positionControls()});
      }
    }
    function positionControls(restoreScore=false){
      const panel=active?root.querySelector('[data-do="stop"]'):$('pcPreview');
      if(!panel || !panel.getClientRects().length)return;
      const nav=$('nav').getBoundingClientRect();
      const extra=panel.getBoundingClientRect().bottom+12-(nav.top>0?nav.top:innerHeight);
      const header=$('topbar');
      const inset=getComputedStyle(header).position==='sticky'?header.offsetHeight:0;
      const top=restoreScore&&notation?$('pcScore').getBoundingClientRect().top-inset-8:0;
      const delta=Math.max(extra,Math.min(0,top));
      if(delta)window.scrollBy({top:Math.ceil(delta),behavior:'instant'});
    }
    function audition(key){
      const id=key==='backing'?'backing':'demo';
      if(view==='today')choose(daily.plan.find(x=>x.id==='song'),true,daily.bpm,'beat');
      if(!d?.chords||active)return;
      const playing=root.querySelector('[data-do="'+id+'"]').getAttribute('aria-pressed')==='true';
      stopPreview();autoRun=false;
      if(playing)return;
      previewState(id);
      positionControls();
      const message=root.querySelector('.pc-rhythm');
      message.textContent='Preparing · '+bpm+' bpm';
      playSong(id==='backing',text=>message.textContent=text,ok=>{
        previewState(false);
        message.textContent=ok===false?'Playback interrupted. Tap to retry.':'Each dot is one beat. Tap a note to hear it.';
      });
    }
    function playSong(withoutLead,show,done){
      const beat=60/bpm,backing=Coach.backing(d,horn,beat);
      const count=withoutLead?d.meter:0;
      const notes=count?Array(count+d.notes.length).fill(null):d.notes;
      const chords=d.chords.filter(Boolean);
      playPhrase(notes,i=>beat*(i<count?1:d.rhythm[i-count]),i=>{
        if(i<count){show('Get ready · '+(count-i));return}
        focusNote(i-count);
        const bar=d.bars[i-count];
        show('Bar '+bar+' / 8 · '+chords[bar-1].label+' · '+(count?'Backing only':'Sax + backing'));
      },done,count?[]:d.styles,(ctx,input,at,i)=>{
        if(i>=count)return backing(ctx,input,at,i-count);
        const tick=ctx.createOscillator(),g=ctx.createGain();
        tick.frequency.value=i?620:880;g.gain.setValueAtTime(.08,at);
        g.gain.exponentialRampToValueAtTime(.001,at+.07);tick.connect(g).connect(input);
        tick.start(at);tick.stop(at+.08);
      });
    }
    function demo() {
      if(d.chords)return audition('demo');
      previewState(true);
      if(d.type || d.rhythm || d.source==='Range'){
        playPhrase(d.notes,i=>(d.rhythm?.[i]??1)*60/bpm,focusNote,()=>previewState(false),d.styles);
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
      const reuse=guided && mode!=='guide' && Listening.held;
      stop(reuse);
      $('pcHeld')?.remove();
      active=true;results=[];focusNote(0);
      if($('pcScale'))$('pcScale').hidden=true;
      $('pcSettings').hidden=$('pcPreview').hidden=true;
      $('pcRun').hidden=false;
      if(d.memory){
        $('pcStrip').hidden=true;
        $('pcTarget').innerHTML='<div class="pc-by-ear">'+icon('ear')+'<b>By ear</b><small>Echo from memory. Notes appear in review.</small></div>';
      }
      if(d.coach && loop){
        const end=root.querySelector('[data-do="endEarly"]');
        end.hidden=false;
        end.onclick=()=>{loop=false;end.hidden=true;cue.textContent='Last round before review.'};
      }
      $('pcStrip').querySelectorAll('button').forEach(b=>b.disabled=true);
      root.querySelector('[data-do="staff"]').hidden=true;
      const skip=root.querySelector('[data-do="skip"]');
      skip.hidden=true;
      const phase=$('pcPhase'), cue=$('pcCue'), reading=$('pcRead'), graph=$('pcPlot');
      phase.textContent='Waiting for microphone…';
      if($('pcScore') && notation){
        $('pcScore').querySelectorAll('[data-step]').forEach(n=>n.setAttribute('tabindex','-1'));
        $('pcScore').scrollIntoView({block:'start'});
      }
      else if(!wide.matches)$('pcTarget').scrollIntoView({block:'start'});
      let index=0, state, deadline, since, frame, lastBeat, points, matchStart, lastMatch, elapsed=0;
      const budget=loop && guided ? Math.max(0,targetSeconds()-drillSeconds()) : 0;
      let rounds=0, used=0;
      let beats,duration,lastPulse;
      const beat=60000/bpm, echo=d.icon==='ear', free=mode==='guide';
      const nextPhase=()=>d.freeBeats?'improv':d.memory?'play':free||echo?'listen':'play';
      const retry=$('pcRetry');
      const meter=free?null:Listening.levelMeter('pc');
      cancel=()=>{cancelAnimationFrame(frame);skip.onclick=retry.onclick=null};
      function enter(key,now) {
        state=key;
        lastBeat=-1;
        since=now;
        beats=key==='count'?4:key==='rest'?d.rest:key==='improv'?d.freeBeats:key==='reply'?2:noteBeats(d,index);
        duration=beats*beat;
        deadline=now+duration;
        if(key==='count')lastPulse=null;
        if(key==='play' && mode==='wait') deadline=Infinity;
        skip.hidden=key!=='play'||mode!=='wait';
        reading.textContent='';
        graph.innerHTML='';
        if(!d.memory && (key==='listen'||key==='play'||key==='improv')) focusNote(index);
        if(key==='listen') {
          sound(d.notes[index],false,false,Math.min(4.5,duration*.76/1000));
        }
        if(key==='play') {
          points=[];matchStart=lastMatch=null;
          if(!free) graph.innerHTML=plot([],duration);
        }
        if(key==='reply'){phase.textContent='Your turn';cue.textContent='Echo after two beats.';return}
        if(key==='improv'){phase.textContent='Improvise';cue.textContent=(d.cues?.[index]||'Land on '+name(d,index))+' after '+beats+' beats.';return}
        if(d.memory && (key==='listen'||key==='play')){
          phase.textContent=key==='listen'?'Listen':'Echo';
          cue.textContent=(index+1)+' of '+d.notes.length;
          return;
        }
        phase.textContent=key==='count'?(rounds?'Round '+(rounds+1):'Get ready'):key==='rest'?'Rest':(key==='listen'?'Listen · ':'Play · ')+name(d,index);
        cue.textContent=key==='count'?(d.coach?d.hint:'Start after four beats.'):key==='rest'?'Take a breath.':
          (index+1)+' of '+d.notes.length+(key==='play'&&mode==='wait'?' · Hold for '+beats+(beats===1?' beat':' beats'):'');
        if(key==='play'&&d.id==='touch')cue.textContent=index<d.notes.length/2?'Connect the notes.':'Lightly tongue each note.';
        if(key==='play'&&d.cues)cue.textContent=d.cues[index];
        if(key==='play'&&d.bars)cue.textContent='Bar '+d.bars[index]+' / 8 · '+beats+(beats===1?' beat':' beats');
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
            mode,separated:!!d.rest||echo||!!d.freeBeats,
            notes:results.map(r=>[r.target,r.heard??null,r.offset??null,r.spread??null,
              mode==='beat'?r.onset??null:null,r.drift??null,r.held??null])});
        }
        used+=seconds;
        rounds++;
        if(loop && used<budget && (free || measured.length===results.length)) {
          // Stay in the same microphone session. Stop exits without losing finished rounds.
          results=[];index=0;elapsed=0;
          if(!d.memory)focusNote(0);
          enter('count',now);
          cue.textContent=formatTime(budget-used)+' left · Start after four beats.';
          return;
        }
        finishExercise();
        if(free) display('<div class="pc-card"><h3>'+d.title+' · Finished</h3><p>Play along · '+formatTime(used)+' · Microphone off. No pitch score.</p>'+after()+'</div>','finished');
        else report(rounds);
        if(free||measured.length===results.length)nextBreak();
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
          if(state==='count') enter(d.memory?'listen':nextPhase(),edge);
          else if(state==='reply'||state==='improv'){elapsed+=edge-since;enter('play',edge)}
          else if(state==='listen'&&d.memory){
            elapsed+=edge-since;
            if(++index===d.notes.length){index=0;enter('reply',edge)}
            else enter('listen',edge);
          }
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
        // Coach rhythms can cross a beat. Click on the pulse, not every attack.
        if(d.coach && mode==='beat' && state==='play' && !d.memory){
          const pulse=Math.floor((elapsed+t)/beat);
          if(pulse!==lastPulse){sound(0,true,pulse===0);lastPulse=pulse}
        }
        const pos=Math.floor(t/beat);
        if(pos!==lastBeat) {
          lastBeat=pos;
          if(state==='count'||state==='reply'||state==='improv'||(mode==='beat' && state!=='listen' && !d.coach)) sound(0,true,pos===0);
          if(state!=='play'||mode!=='wait') dots(beats,pos);
        }
        if(state!=='play'||free) return;
        // Ignore the previous sound at the boundary of a listening or click cue.
        const valid=sample && sample.confidence>=.81 && t>=55;
        const m=d.notes[index], written=valid?sample.midi-Tuning.offset+horn:null;
        const matched=valid && Math.round(written)===m;
        if(valid) {
          PracticeTracker.note(written,now,m,mode==='beat'?since:undefined);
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
      const ready=()=>{
        enter('count',performance.now());
        if(d.coach||hasSheet())positionControls();
      };
      if(d.coach||hasSheet()){
        // Meter, cue and orientation changes can shift Stop after the count-in.
        const observer=new ResizeObserver(()=>{if(active)positionControls()});
        observer.observe($('pcRun'));
        observer.observe($('pcTarget'));
        const release=cancel;
        cancel=()=>{observer.disconnect();release()};
      }
      if(free && d.chords){
        const play=()=>{
          phase.textContent='Play along';
          playSong(true,text=>cue.textContent=text,ok=>{
            if(ok===false){stop();setup('Playback interrupted. Start again to retry.');return}
            const seconds=Math.round(8*d.meter*beat/1000);
            record({kind:'guide',seconds,bpm,complete:true});
            used+=seconds;
            if(loop&&used<budget)return play();
            finishExercise();
            display('<div class="pc-card"><h3>'+d.title+' · Finished</h3><p>Backing only · '+formatTime(used)+' · Ungraded</p>'+after()+'</div>','finished');
            nextBreak();
          });
        };
        play();
      } else if(free) {
        ready();
        const loop=now=>{tick(null,now); if(active) frame=requestAnimationFrame(loop)};
        frame=requestAnimationFrame(loop);
        sound(0,true,true);lastBeat=0;dots(4,0);
      } else {
        // Repeat only the current target. Completed notes and rounds stay intact.
        function connect(continueMic=false) {
          const resting=state==='rest';
          if(d.memory&&state){index=0;results=[];elapsed=0}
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
          },{reuse:continueMic,meter,session:{source:d.source||'Practice',title:d.title,
            scale:d.type&&!d.phrase?{root:d.root,type:d.type}:null,bpm,mode}});
        }
        retry.onclick=()=>connect();
        connect(reuse);
      }
    }
    function after() {
      const next=guided && plan.find(x=>!done(x.id)&&x.id!==d.id);
      if(studioRun?.course){
        const {finished,pending}=Drills.pathState(horn);
        let feedback=finished+' of '+plan.length+' steps complete';
        if(d.check&&mode==='guide')feedback+=' · Try the check with the mic for a pitch score.';
        else if(d.check&&results.every(r=>!r.missing)){
          const problems=results.filter(r=>!close(r));
          feedback+=' · '+(results.length-problems.length)+' of '+results.length+' in tune. ';
          if(problems.length){
            const m=problems[0].target;
            const revisit=m>=73?4:m===66?5:m<=65?2:1;
            feedback+='Try '+plan[revisit].title+' again for '+pitch(m)+'.';
          }else feedback+='All notes centered.';
        }
        if(d.check&&pending>=0)feedback+=' Next unfinished step · '+plan[pending].title+'.';
        return '<div class="lab-feedback">'+feedback+'</div><div class="pc-actions">'+action('again','Repeat')+
          (next?action('next','Next · '+next.title,'on'):pending>=0?action('basics','Review basics','on'):
            action('lesson-'+lesson,'Continue to lesson '+(lesson+1),'on'))+'</div>';
      }
      if(d.studio&&(!guided||studioRun))return '<div class="pc-actions">'+action('again','Repeat exercise')+
        (next?action('next','Next · '+next.title,'on'):action('library','Back to exercises','on'))+'</div>';
      const budget=targetSeconds();
      const summary=guided?'<p>'+d.title+' today · '+formatTime(drillSeconds())+' of '+formatTime(budget)+' suggested</p>':'';
      const extra=d.type && next?.id!=='quiz'?action('scaleQuiz','Quiz this scale','pc-link'):'';
      return summary+'<div class="pc-actions">'+action('again',d.id==='quiz'?'Repeat quiz':mode==='guide'?'Repeat play-along':'Repeat exercise')+
        (d.phrase&&!guided?action('shuffle','New phrase','on'):next?action('next','Next · '+next.title,'on'):action('today','Today’s practice','on'))+'</div>'+extra;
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
      const start=Date.now(), attempts=[];
      const scale=d.quizScale;
      // Share the scale spelling with the staff. Both octaves of the tonic
      // have the same answer button but use their own written fingering.
      const choices=scale?scale.notes.slice(0,-1).map(n=>n%12):N.map((_,i)=>i);
      const labels=scale?scale.names.slice(0,-1).map(n=>n.slice(0,-1)):N;
      const written=n=>scale?scale.names[scale.notes.indexOf(n)]:pitch(n);
      let correct=0, m, answered=false, timer, pool=[];
      // Practice calls stop on Back, a tab change or a new instrument.
      cancel=()=>clearTimeout(timer);
      display('<div class="pc-card pc-quiz"><div class="pc-quiz-keys"></div><div>'+
        '<div class="pc-quiz-head"><span class="pc-caption" id="pcQuestion"></span><b id="pcPoints">0 points</b></div>'+
        '<div class="pc-quiz-track" aria-hidden="true">'+'<i></i>'.repeat(10)+'</div>'+
        '<h3>'+(scale?scale.title:'Name this fingering')+'</h3><div class="pc-answers">'+choices.map((pc,i)=>action('answer-'+pc,labels[i])).join('')+
        '</div><p id="pcAnswer" role="status"></p></div></div>','quiz');
      const keys=root.querySelector('.pc-quiz-keys'), buttons=root.querySelectorAll('.pc-answers button');
      const marks=root.querySelector('.pc-quiz-track');
      function question() {
        answered=false;
        const last=m;
        if(scale){
          if(!pool.length){
            pool=shuffled(scale.notes,Math.random);
            if(pool.at(-1)===last)pool.unshift(pool.pop());
          }
          m=pool.pop();
        }else{
          do {m=62+Math.floor(Math.random()*10)} while(m===last);
        }
        keys.innerHTML=chart(m).replace(pitch(m)+' fingering','Mystery fingering');
        $('pcQuestion').textContent='Question '+(attempts.length+1)+' / 10';
        $('pcAnswer').className='';
        $('pcAnswer').textContent='Tap the written note';
        buttons.forEach(b=>{b.disabled=false;b.classList.remove('pc-hit','pc-miss')});
      }
      function finish() {
        const missed=[...new Set(attempts.filter(([note,choice])=>note%12!==choice).map(([note])=>written(note)))];
        display('<div class="pc-card pc-quiz-result"><div class="pc-caption">'+d.title+' · Complete</div>'+
          '<h3 tabindex="-1">'+correct+' / 10 correct</h3>'+marks.outerHTML+
          '<p>'+(missed.length?'Review these fingerings · '+missed.join(' · '):'Every fingering correct!')+'</p>'+
          after()+(saved?action('dashboard','View progress →','pc-link'):'<p>Storage unavailable. This result may be lost.</p>')+'</div>','finished');
        root.querySelector('.pc-quiz-result h3').focus({preventScroll:true});
      }
      question();
      // Scroll only on entry, leaving the answer grid still between taps.
      const nav=$('nav').getBoundingClientRect();
      const bottom=nav.top>0 ? nav.top : innerHeight;
      const overlap=$('pcAnswer').getBoundingClientRect().bottom+10-bottom;
      if(overlap>0)window.scrollBy(0,overlap);
      answerQuiz=choice=>{
        if(answered)return;
        answered=true;
        const ok=choice===m%12, feedback=ok?'pc-hit':'pc-miss';
        marks.children[attempts.length].className=feedback;
        attempts.push([m,choice]);
        if(ok)correct++;
        $('pcPoints').textContent=correct+(correct===1?' point':' points');
        $('pcAnswer').className=ok?'pc-good':'pc-alert';
        $('pcAnswer').textContent=ok?'+1 · Correct · '+written(m):'You chose '+labels[choices.indexOf(choice)]+' · Answer '+written(m);
        buttons.forEach((b,i)=>{
          b.disabled=true;
          if(choices[i]===m%12)b.classList.add('pc-hit');
          else if(choices[i]===choice)b.classList.add('pc-miss');
        });
        if(notation)keys.insertAdjacentHTML('beforeend',staff([m],m,written(m)));
        sound(m);
        const complete=attempts.length===10;
        if(complete)record({kind:'quiz',seconds:Math.max(1,Math.round((Date.now()-start)/1000)),good:correct,count:10,attempts,quizScale:scale&&{root:scale.root,type:scale.type},complete:true});
        timer=setTimeout(complete?finish:question,ok?850:1550);
      };
    }
    root.onclick=event=>{
      const step=event.target.closest('.lab-work [data-step]')?.dataset.step;
      const key=step!=null?'note-'+step:event.target.closest('[data-do]')?.dataset.do;
      if(!key) return;
      const [what,n]=key.split('-');
      if(key==='basics'&&level==='beginner')return dashboard('today',true,'path');
      if(key==='adaptive'||key==='lessons'){
        coach.on=key==='adaptive';selectedQuiz=libraryQuiz=null;save();return dashboard('today',false);
      }
      if(key&&studioUI)studioUI.close();
      if(key==='pauseAdvance'){autoRun=false;pauseAdvance();return}
      if(key==='listenSong'||key==='backing')return audition(key);
      if(advanceTimer && key){autoRun=false;pauseAdvance()}
      if(key==='dashboard')return navigateToTab('Dashboard');
      if(['today','library','history'].includes(key)) return dashboard(key);
      if(key==='scaleQuiz' && d.type && !active){
        selectQuiz(d);
        if(guided && plan.some(x=>x.id==='quiz'))return startDrill(selectedQuiz,'next');
        returnToScale={exercise:d,guided,bpm,mode};
        return choose(libraryQuiz);
      }
      if(key==='back' && returnToScale){
        const previous=returnToScale;
        returnToScale=null;
        return choose(previous.exercise,previous.guided,previous.bpm,previous.mode);
      }
      if(key==='back'){
        if(onPath)return dashboard('today',true,'path');
        if(studioRun)return dashboard('library',true,libraryReturn?undefined:{managing:true});
        return dashboard(guided?'today':'library');
      }
      if(key==='taps')return dashboard('library',true,'rhythm');
      if(key==='mix')return shuffleToday();
      if(what==='time') {minutes=Number(n); save();return dashboard('today',false)}
      if(what==='review') return choose(review(+n));
      if(what==='lesson')return selectLesson(level,Number(n),key);
      if(key==='advance'){
        selectLesson(level,lesson+1);
        return launchRoutine('start');
      }
      if(what==='drill'||what==='create')rememberLibrary('[data-do="'+key+'"]');
      if(what==='drill'&&n==='quiz'&&view==='library'){
        const scale=studioUI.scale();
        if(scale)libraryQuiz=quizExercise(scale.key,scale.scale);
      }
      if(what==='drill'||what==='listen'){
        if(view==='today'&&!onPath)return startDrill(plan.find(x=>x.id===n),what);
        choose(n==='quiz' && libraryQuiz?libraryQuiz:drill(n));
        if(what==='listen')startRound();
        return;
      }
      if(what==='create'){
        const unit=current();
        return choose(phraseExercise(generate(n,unit.root,unit.minor?'Natural minor':'Major',
          n==='melody'?tier()>0:tier()===2)),false,unit.bpm);
      }
      if(what==='replay'){
        const entry=history[+n];
        if(validPhrase(entry?.phrase))choose(phraseExercise(entry.phrase),false,entry.bpm);
        return;
      }
      if(key==='quick'){
        choose(drill('steps'));
        return startRound();
      }
      if(key==='start'||key==='options'||key==='next')return launchRoutine(key);
      if(key==='micOff')return micOff('Mic off');
      if(key==='stop') {autoRun=false;loop=false;stop();return setup('Stopped. Only finished rounds count toward your routine.')}
      // Display toggles stay available without interrupting playback or mic input.
      if(key==='names'||key==='fingers'){
        const work=root.querySelector('.lab-work');
        if(key==='names')labels=!labels;else fingers=!fingers;
        const value=key==='names'?labels:fingers;
        work.dataset[key]=value;
        event.target.closest('button').setAttribute('aria-pressed',String(value));
        markSong(selected);
        if(active)positionControls(true);
        return;
      }
      if(active) return;
      if(what==='answer') {halt();return answerQuiz(+n)}
      if(key==='demo' && d?.chords)return audition('demo');
      const wasPlaying=key==='demo' && event.target.closest('button').getAttribute('aria-pressed')==='true';
      if(d?.type && (what==='root'||what==='dir'||key==='major'||key==='minor')){
        const type=key==='major'?'Major':key==='minor'?'Natural minor':d.type;
        return changeScale(what==='root'?Number(n):d.root,type,what==='dir'?n:d.direction,'[data-do="'+key+'"]');
      }
      stopPreview();
      if(wasPlaying)return;
      if(d?.phrase && ['shuffle','simple','extended'].includes(key)){
        const extended=key==='shuffle'?d.phrase.extended:key==='extended';
        if(key==='shuffle'||extended!==d.phrase.extended)newPhrase(extended,key);
        return;
      }
      if(['wait','beat','guide'].includes(key)) {mode=key;return setup('',true)}
      if(key==='staff'){
        notation=!notation;
        const button=event.target.closest('[data-do="staff"]');
        button.textContent=notation?'Hide staff':'Show staff';
        button.setAttribute('aria-expanded',String(notation));
        if($('pcScore'))drawSong();
        return focusNote(selected);
      }
      if(key==='again') {
        setup();
        if(d.id!=='quiz')startRound();
        return;
      }
      if(what==='note'){
        if(view==='report')return detail(+n);
        focusNote(+n);
        sound(d.notes[selected]);
        return;
      }
      if(key==='hear') return sound(d.notes[selected]);
      if(key==='demo') return demo();
      if(key==='begin') return startRound();
      if(key==='retry') {
        const a=Math.max(0,selected-1), b=selected+2;
        const subset=d.notes.slice(a,b);
        studioRun=null;autoRun=false;
        choose({...d,id:'retry',type:null,phrase:null,bars:null,chords:null,styles:d.styles?.slice(a,b),rhythm:d.rhythm?.slice(a,b),title:'Focused practice · '+name(d,selected),hint:'Play the tricky part slowly.',notes:subset,
          names:d.names?.slice(a,b),icon:'steps'},false,Math.max(30,bpm-10));
      }
    };
    if(custom?.basics){
      dashboard('today',true,'path');
      if(onPath&&custom.start)root.querySelector('[data-lab=course]').click();
    }
    else if(custom?.exercises)dashboard('library');
    else if(custom?.homeAction==='start'){
      dashboard('today',false,'routine');
      launchRoutine('start');
    } else if(custom?.homeAction==='timed'){
      dashboard('today',false);
      const timed=plan.find(x=>x.id===custom.id);
      if(timed){
        choose(timed,true,daily?.bpm||current().bpm,'beat');
        startRound();
      }
    } else if(custom?.homeAction==='review'){
      choose(review(custom.m));
      startRound();
    } else if(custom?.homeAction==='skill'){
      coach.on=true;
      coach.step[levels.indexOf(custom.level)]=custom.rank%3;
      selectLesson(custom.level,positions[custom.level]??0,'start');
    } else if(custom?.homeAction==='lesson'){
      coach.on=false;
      selectLesson(custom.level,custom.lesson,'start');
    } else if(custom?.coachHome)dashboard();
    else if(custom?.progress) dashboard('history');
    else if(custom) choose(custom,false,custom.bpm);
    else dashboard();
  }
  return {snapshot,programs,dailyPlan,shuffleRoutine,coachSummary,quizHistory,quizExercise,open, close:()=>dispose(), summarize, scaleExercise, generate, phraseExercise, validPhrase, review, goal:horn=>readState(horn).minutes};
})();
