// Exercises are in written sax pitch. The shared player and listener handle concert pitch.
const Drills=(()=>{
  const sections=['Beginner basics','Warm-ups','Scales','Arpeggios','Improvisation','Short phrases','Rhythm'];
  const first=[
    ['Long tones','Hold gently for four beats. Rest for four.',[67,69,67],4,4],
    ['Three left-hand notes','Keep your fingers close as you move between G, A and B.',[67,69,71,69,67,71,69,67]],
    ['Your right hand','Keep the left hand down and add one right finger at a time.',[67,65,64,62,64,65,67]],
    ['Light attacks','Keep air flowing and lightly tongue each new note.',[67,67,69,69,71,71,69,67]],
    ['Octave key','Use the thumb to cross registers without squeezing.',[62,74,62,64,76,64,65,77,65],2],
    ['D major','Find both sharps on the way up and back.',[62,64,66,67,69,71,73,74,73,71,69,67,66,64,62]],
    ['Garden gate','Shape a question, then answer it more softly.',[67,69,71,69,67,64,65,69,67,65,64,62,67]],
    ['Playing check','Play one short line across both hands and the octave break. The mic measures pitch and intonation.',[67,69,71,69,67,65,64,62,66,69,73,74]]
  ];
  const checkIndex=first.length-1;
  const warm=['Long tones','Octave pairs','Articulation','Self-paced holds','Swell and release','Slur then tongue','Across the break','Low register'];
  const technique=['Scale run','Thirds','Fourths','Fifths','Ladder','Chromatic run','Sixths','Groups of three','Groups of four','Interval echo'];
  const chords={
    'Major triad':[0,4,7],'Minor triad':[0,3,7],'Diminished triad':[0,3,6],'Augmented triad':[0,4,8],
    'Major 7':[0,4,7,11],'Dominant 7':[0,4,7,10],'Minor 7':[0,3,7,10],
    'Half-diminished 7':[0,3,6,10],'Diminished 7':[0,3,6,9]
  };
  const scaleChords=['Scale triad','Scale seventh'];
  const chordScales=['Major','Natural minor','Harmonic minor','Melodic minor (ascending)','Dorian','Mixolydian','Lydian'];
  function chordSteps(c){
    const n=c.item-Object.keys(chords).length;
    if(n<0)return Object.values(chords)[c.item];
    const degrees=patterns[chordScales.includes(c.scale)?c.scale:'Major'];
    return [0,2,4,6].slice(0,3+n).map(j=>degrees[j]);
  }
  const improv=['Four-note cells','Answer in five notes','Triad pairs','Enclosures','Outside and back','Diminished approach','Land on the third'];
  const feels=['Lyrical','Swing','Soul','Cinematic'],levels=['Beginner','Intermediate','Advanced'];
  // Original two-bar lines, grouped by feel and difficulty. Digits index scale degrees.
  const phrases=[
    ['Porch light 13565321','Glass bay 32135653','Low tide 53653231','First snow 12353213'],
    ['Blue hills 35687532','Orchard 65342351','Woven light 13586753','Ribbon lake 56865321'],
    ['Crosswind 81753621','Westward 26875341','Night tide 37586421','White pines 85371651'],
    ['Side step 13543231','Easy turn 35653521','Red cap 53563213','Two stops 12365321'],
    ['Off duty 35786531','Old bridge 23564753','Corner booth 87356531','Shortcut 56347531'],
    ['Paper hat 38576431','Fast ferry 71368543','Half a block 24687531','Round trip 58736421'],
    ['Honey 13235653','Maple 65353231','Warm room 53212351','Late sun 35321231'],
    ['Slow dance 35685321','Sundown 86535653','Long way 23568531','Spice 56853213'],
    ['Afterglow 63857631','Alloy 35726853','Golden hour 85163751','Midtown 68235731'],
    ['North shore 15342321','Dawn glass 13254321','Open road 51235431','Rain shadow 13543251'],
    ['Far shore 15876531','Still sky 24654321','Hill mist 65314531','Long shadow 86345231'],
    ['Arc 18537621','Beacon 42865371','Star trails 51738231','Passing storm 63851721']
  ].map(group=>group.map(line=>[line.slice(0,-9),line.slice(-8)]));
  const rhythms=[
    [1.5,.5,1,1,1,.5,.5,2],[2/3,1/3,1,2/3,1/3,1,1,3],
    [.5,1,.5,2,.5,.5,1,2],[2,.5,.5,1,1.5,.5,1,1]
  ];
  const taps=['Steady pulse','Eighth notes','Offbeats','Swing pairs','Backbeat','Syncopated accents','Triplet pulse','Sixteenth pairs'];
  const masks=[[0,2,4,6],[0,2,3,4,6,7],[0,3,5,6],[0,4/3,2,10/3,4,6],[2,6],[0,1,3,4,7],[0,2/3,4/3,2,4,14/3,16/3,6],[0,.5,2,4,4.5,6]];
  const spans=['One octave','Two octaves','Full range'];
  function extend(notes,span){
    if(!span)return notes;
    const tones=notes.slice(0,-1).map(m=>m%12);
    const full=range(58,90).filter(m=>tones.includes(m%12));
    if(span===2)return full;
    const low=full.find(m=>m%12===notes[0]%12);
    // Some roots cannot fit two complete octaves on a standard sax.
    return full.filter(m=>m>=low&&m<=low+24);
  }
  const directions=['Up & down','Up','Down'];
  const inversions=['Root position','1st inversion','2nd inversion','3rd inversion'];
  const defaults={section:0,item:0,key:0,span:0,scale:'Major',inversion:0,direction:0,feel:0,level:0,minor:0,bpm:60,time:1};
  const choices=c=>[first.map(f=>f[0]),warm,technique,Object.keys(chords).concat(scaleChords),improv,phrases[c.feel*3+c.level].map(p=>p[0]),taps][c.section];
  const valid=(n,len)=>Number.isInteger(n)&&n>=0&&n<len;
  function clean(x){
    const c={...defaults};
    for(const [field,count] of Object.entries({section:7,key:12,span:3,direction:3,feel:4,level:3,minor:2})){
      if(valid(x?.[field],count))c[field]=x[field];
    }
    if(valid(x?.item,choices(c).length))c.item=x.item;
    if(Object.keys(patterns).includes(x?.scale))c.scale=x.scale;
    if(valid(x?.bpm,181)&&x.bpm>=30)c.bpm=x.bpm;
    if([1,2,3,5].includes(x?.time))c.time=x.time;
    if(c.section===3){
      if(c.item>=9&&!chordScales.includes(c.scale))c.scale='Major';
      if(valid(x.inversion,chordSteps(c).length))c.inversion=x.inversion;
    }
    return c;
  }
  const direct=(a,dir)=>dir===1?a:dir===2?[...a].reverse():a.concat(a.slice(0,-1).reverse());
  function build(config){
    const c=clean(config),{section:s,item:i,key:k,direction:dir}=c;
    const label=choices(c)[i],root=60+k;
    const type=s===3&&i>=9?c.scale:s===2?(i===5?'Chromatic':c.scale):s===4&&i<2?(c.minor?'Minor pentatonic':'Major pentatonic'):
      s===5?['Major','Mixolydian','Dorian','Natural minor'][c.feel]:s===3&&[1,2,6,7,8].includes(i)?'Natural minor':'Major';
    const steps=patterns[type],degree=j=>root+steps[j%steps.length]+12*Math.floor(j/steps.length);
    const scale=Practice.scaleExercise(k,type,'up'),up=scale.notes;
    let memory=false,wait=false,cues;
    let title=scaleRoot(k,type)+' · '+label,notes=[],rhythm,rest=0,beats=1,freeBeats,styles;
    let hint='Keep the air moving. Listen for even note changes.';
    if(s===0){
      [title,hint,notes,beats=1,rest=0]=first[i];
      if(i===checkIndex)rhythm=[2,1,1,1,1,1,1,2,1,1,2,2];
      if(i===6)rhythm=[1,1,2,1,1,2,1,1,1,1,1,1,2];
    }else if(s===1){
      if(i===0){
        notes=[root,degree(2),degree(4),degree(2),root];beats=4;rest=4;
        hint='Hold each note for four beats. Take four beats to breathe between notes.';
      }else if(i===1){
        notes=up.slice(0,5).flatMap(m=>[m,m+12]);beats=2;
        hint='Keep the lower and upper notes equally full.';
      }else if(i===2){
        notes=up.slice(0,4).flatMap(m=>[m,m,m,m]);
        hint='Keep a steady stream of air. Separate the four attacks on each note.';
      }else if(i===3){
        notes=[root,degree(1),degree(2),root];beats=3;wait=true;
        hint='Start when ready. Hold each pitch steadily for three beats. Take a breath between notes.';
      }else if(i===4){
        notes=[root,degree(2),degree(4),degree(2),root];beats=4;rest=2;
        styles=notes.map((_,j)=>({level:j%2?.95:.44,endLevel:j%2?.44:.95,separate:true}));
        cues=notes.map((_,j)=>j%2?'Ease back to soft.':'Grow from soft to full.');
        hint='Alternate growing louder and softer on each hold. Listen for a centered pitch.';
      }else if(i===5){
        const shape=[root,degree(1),degree(2),degree(1)];
        notes=shape.concat(shape);
        styles=notes.map((_,j)=>j<3?{}:{separate:true,gate:j===3?.9:.62});
        cues=notes.map((_,j)=>j<4?'Connect the notes.':'Lightly tongue each note.');
        hint='Slur the first four notes. Repeat the same shape with gentle tonguing.';
      }else if(i===6){
        notes=[71,72,74,72,71,73,74,73,72,74,72,71];
        title=label;hint='Move from written C5 to D5 with the thumb and fingers together.';
      }else{
        notes=[65,64,62,60,59,58,59,60];beats=2;rest=1;title=label;
        hint='Step down to low B-flat with relaxed air. Let each low note speak before moving on.';
      }
    }else if(s===2){
      title=scale.title+' · '+label;
      const series=extend(up,i===4||i===9?0:c.span);
      const a=dir===2?[...series].reverse():series;
      if(i===0||i===5)notes=direct(series,dir);
      else if(i===4){
        for(let n=2;n<=a.length;n++)notes.push(...direct(a.slice(0,n),dir===0?0:1));
        hint='Start with two notes. Add one more on each pass.';
      }else{
        const gap=i===6?5:i+1;
        const pattern=arr=>{
          if(i===9)return [0,2,0,4].map(j=>arr[j]);
          if(i>=7)return arr.slice(0,-(i-5)).flatMap((_,j)=>arr.slice(j,j+i-4));
          return arr.slice(0,-gap).flatMap((m,j)=>[m,arr[j+gap]]);
        };
        notes=pattern(a);
        if(!dir)notes.push(...pattern([...a].reverse()));
        if(i===9){
          memory=true;hint='Listen to the two jumps. Echo them from memory after the two-beat cue.';
        }else if(i>=7)hint='Play '+(i-4)+' adjacent notes, then move the starting note one step.';
        else{
          if(steps.length!==7)title=scale.title+' · '+gap+' steps apart';
          hint='Count '+gap+' scale steps between the notes in each pair.';
        }
      }
    }else if(s===3){
      if(i>=9)title=scale.title+' · '+label;
      const offsets=chordSteps(c),inv=c.span===2?0:c.inversion;
      const tones=offsets.slice(inv).concat(offsets.slice(0,inv).map(n=>n+12));
      notes=direct(extend([...tones,tones[0]+12].map(n=>n+root),c.span),dir);
      if(c.span!==2&&inv)title+=' · '+inversions[inv];
      hint='Play the notes of the chord one at a time, in one breath.';
    }else if(s===4){
      if(i<2){
        title=scale.title+' · '+label;
        if(!i){notes=[0,1,2,3,4].flatMap(j=>[0,1,3,2].map(n=>degree(j+n)));hint='Copy each four-note pattern. Then try your own ending.'}
        else{
          notes=[degree(2),degree(4),root];freeBeats=4;beats=2;
          hint='Improvise for four beats using '+scale.names.slice(0,5).join(', ')+'. Land on the target for two beats. Only landings are scored.';
        }
      }else if(i===2){
        notes=[0,4,7,2,6,9,4,7,12,6,9,14,7,12,16,9,14,18].map(n=>n+root);
        hint='Alternate two major triads a whole step apart, changing inversion each time.';
      }else if(i===3){
        notes=[2,4,5,2,0].flatMap(j=>[degree(j)+1,degree(j)-1,degree(j)]);
        hint='Approach each target from a semitone above and below.';
      }else if(i===4){
        notes=[0,4,7,9,1,5,8,10,9,7,4,0].map(n=>n+root);
        hint='Shift the first idea up a semitone for four beats, then come home.';
      }else if(i===5){
        notes=[0,3,6,9,11,8,5,2,1,4,7,0].map(n=>n+root);
        hint='Try the two diminished shapes. Let the last four notes settle into the home key.';
      }else{
        notes=[degree(2),degree(5),degree(6),degree(2)];freeBeats=4;beats=2;
        cues=['I','IV','V','I'].map(chord=>'Land on the third of '+chord);
        hint='Make up a four-beat idea over I, IV, V and I. Finish each idea on the highlighted chord third.';
      }
    }else if(s===5){
      const line=phrases[c.feel*3+c.level][i][1];
      notes=Array.from(line,n=>degree(Number(n)-1));
      rhythm=rhythms[c.feel];
      hint='Sing this short phrase (lick), then try a new ending.';
    }else throw new Error('Tap rhythm uses its own clock');
    if((s===3||s===2&&i!==4&&i!==9)&&c.span){
      const limited=c.span===1&&Math.max(...notes)-Math.min(...notes)<24;
      title+=' · '+(limited?'To range limit':spans[c.span]);
      if(limited)hint='Two full octaves exceed this sax’s range. Stop at the last playable note.';
    }
    if(Math.max(...notes)>90)notes=notes.map(m=>m-12);
    if((s===0&&i===3)||(s===1&&i===2))styles=notes.map(()=>({separate:true,gate:.65}));
    const names=notes.map(m=>{
      if(!s)return pitch(m);
      if(s===3){
        const idx=chordSteps(c).indexOf((m-root+24)%12);
        const letter=(letters.indexOf(scale.names[0][0])+idx*2)%7;
        const octave=Math.round((m-natural[letter])/12)-1;
        const delta=m-12*(octave+1)-natural[letter];
        if(Math.abs(delta)<=2)return letters[letter]+(delta>0?'♯':'♭').repeat(Math.abs(delta))+octave;
      }
      const j=up.findIndex(n=>n%12===m%12);
      if(j<0)return pitch(m);
      const name=scale.names[j];
      return name.slice(0,-1)+(Number(name.slice(-1))+(m-up[j])/12);
    });
    return {id:'studio-'+s+'-'+i,coach:true,studio:true,memory,wait,cues,title,notes,names,hint,styles,freeBeats,
      beats,rest,rhythm:rhythm||notes.map(()=>beats),icon:'steps',bpm:c.bpm,time:c.time};
  }

  // Untimed studies use open staves. Display swing pairs as written eighths.
  function sheet(d,small,preview=false){
    const capacity=small?4:8;
    const count=Math.ceil(d.notes.length/capacity);
    const columns=count===1?d.notes.length:capacity;
    const w=46+Math.max(columns,small?4:6)*46;
    let html=!preview&&d.rhythm?.includes(2/3)?'<small>Swing · long–short eighths</small>':'';
    for(let start=0;start<d.notes.length;start+=columns){
      let body='',last={},elapsed=0;
      for(let j=0;j<columns&&start+j<d.notes.length;j++){
        const i=start+j,written=d.names?.[i]||pitch(d.notes[i]),m=d.notes[i],key=written[0]+written.at(-1);
        const sign=written.slice(1,-1),cancel=!sign&&!!last[key];
        const beats=d.rhythm?.[i]??d.beats,n=beats===1/3||beats===2/3?1:beats*2;
        if(j&&Math.abs(elapsed%4)<.0001){
          body+='<path d="M'+(43+j*46)+' 32v40" stroke="#8193b4"/>';
          last={};
        }
        elapsed+=beats;
        last[key]=sign;
        if(preview){
          body+='<g transform="translate('+(66+j*46)+' 0)">'+Melody.glyph({m,n,written},cancel)+'</g>';
          continue;
        }
        body+='<g role="button" data-step="'+i+'" tabindex="0" data-midi="'+m+'" aria-label="'+written+'" transform="translate('+(66+j*46)+' 0)">'+
          '<rect class="pc-beam" x="-23" y="-6" width="44" height="117" rx="7"/>'+
          Melody.glyph({m,n,written},cancel)+
          '<text class="lab-name" text-anchor="middle" y="106" font-size="13">'+written.slice(0,-1)+'</text></g>';
      }
      if(preview)return '<svg aria-hidden="true" viewBox="0 -10 '+w+' 122"><path d="'+
        [32,42,52,62,72].map(y=>'M0 '+y+'H'+w).join('')+'" stroke="#849aba" stroke-width="1.2"/>'+
        '<text x="1" y="67" font-size="52" fill="#66decc" font-family="serif">𝄞</text>'+body+'</svg>';
      html+='<svg role="group" aria-label="From note '+(start+1)+'" viewBox="0 -10 '+w+' 126">'+
        '<path d="'+[32,42,52,62,72].map(y=>'M0 '+y+'H'+w).join('')+'" fill="none" stroke="#8193b4" stroke-width="1.2"/>'+
        '<text x="1" y="67" font-size="52" font-family="serif">𝄞</text>'+body+'</svg>';
    }
    return html;
  }
  function grade(expected,attempts,windowMs){
    const offsets=[];
    let j=0;
    for(const t of expected){
      while(j<attempts.length&&attempts[j]<t-windowMs)j++;
      if(j<attempts.length&&attempts[j]<=t+windowMs)offsets.push(attempts[j++]-t);
    }
    return {hits:offsets.length,score:Math.round(100*offsets.length/Math.max(expected.length,attempts.length)),
      drift:offsets.length?Math.round(offsets.reduce((a,b)=>a+b,0)/offsets.length):null};
  }
  // Keep the original per-sax key and scores when moving Basics into Beginner Lessons.
  const pathKey=horn=>'sax.gettingStarted.v1.'+horn;
  function pathState(horn){
    let stored;
    try{stored=JSON.parse(localStorage.getItem(pathKey(horn)))}catch{}
    const results=first.map(([, ,notes],i)=>{
      const r=stored?.[i];
      if(r?.kind==='guide')return {kind:'guide'};
      if(r?.kind==='live'&&r.count===notes.length&&valid(r.good,notes.length+1))
        return {kind:'live',good:r.good,count:r.count};
      return null;
    });
    const pending=results.findIndex(x=>!x);
    return {results,pending,finished:results.filter(Boolean).length};
  }
  function saveStep(horn,index,result){
    if(!result.complete||!valid(index,first.length))return true;
    const {results}=pathState(horn);
    if(result.kind==='guide'&&results[index]?.kind==='live')return true;
    results[index]={kind:result.kind,good:result.good,count:result.count};
    try{localStorage.setItem(pathKey(horn),JSON.stringify(results));return true}
    catch{return false}
  }
  // Entries are ordered by the first suggestion for each level. The library always
  // retains all variants, including the exact settings of previously saved sets.
  const suggested=[
    [[],[0,3,2],[0,4,7],[0,1],[1,0],[0,1,2,3],[0,1]],
    [[],[1,5,6,4],[1,2,3,8,9],[5,4,6,9],[0,2,6],[0,1,2,3],[2,3,4]],
    [[],[6,7,4,5],[6,8,5,9],[10,7,8,3],[6,3,4,5],[0,1,2,3],[5,6,7]]
  ];
  const pickOne=a=>a[Math.floor(Math.random()*a.length)];
  function recommendation(section,rank,unit,shuffle=false){
    const pool=suggested[rank][section];
    const item=shuffle?pickOne(pool):pool[0];
    const key=unit.root;
    const scale=unit.color||(unit.minor?'Natural minor':'Major');
    return clean({section,item,level:rank,bpm:unit.bpm,key,scale,minor:+!!unit.minor,
      feel:shuffle?pickOne([0,1,2,3]):rank===1?1:0,
      inversion:rank===2?1:0,direction:rank===0&&section===2?1:0});
  }
  function mount(host,horn,launch,picker,entry,rank,unit,stages){
    const store='sax.drills.v1.'+horn;
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(store))||{}}catch{}
    const list=a=>Array.isArray(a)?a.slice(0,16).map(clean).filter(x=>x.section!==6):[];
    let queue=list(saved.queue),presets=[0,1,2].map(j=>list(saved.presets?.[j]));
    const best=Array.from({length:taps.length},(_,i)=>valid(saved.best?.[i],101)?saved.best[i]:0);
    let managing=!!entry?.managing,playing=false,serial=0,timer,targets=[],tapped=[],pace,slot=entry?.slot??0;
    let options=!!entry?.options,browse=!!entry?.browse,pending='';
    const path=pathState(horn),intro=entry==='path';
    const resumeStep=path.pending<0?checkIndex:path.pending;
    const prior=clean(saved.config);
    const topic=entry?.section||prior.section||1;
    // An old independent lick difficulty cannot change the level selected in Today.
    let c=prior.section===topic&&prior.level===rank
      ?prior:recommendation(topic,rank,unit);
    if(intro)c=clean({section:0,item:resumeStep,bpm:saved.introTempo});
    if(entry==='rhythm')c=recommendation(6,rank,unit,true);
    const temporary=()=>!intro&&c.level!==rank;
    const btn=(id,title,on=false,attrs='')=>'<button data-lab="'+id+'" '+attrs+(on?' class="on"':'')+'>'+title+'</button>';
    const query=id=>host.querySelector('#lab'+id);
    const save=()=>{
      if(intro)saved.introTempo=c.bpm;
      else if(!temporary())saved.config=c;
      try{localStorage.setItem(store,JSON.stringify({config:saved.config,introTempo:saved.introTempo,queue,presets,best}))}
      catch{query('Msg').textContent='Storage full. Changes are temporary.'}
    };
    const field=(id,label,options,value=c[id])=>'<div class="lab-field"><small>'+label+'</small>'+
      picker('lab'+id,label,String(value),options.map((text,i)=>[String(id==='scale'?text:i),text]))+'</div>';
    const cycleBtn=()=>btn('cycle','Next key ↑4','', 'aria-label="Next key, up a fourth"');
    const summary=q=>q.map(item=>build(item).title).join(' / ');
    const transposable=x=>x.section>0&&x.section<6&&!(x.section===1&&x.item>=6);
    const durations=[1,2,3,5];
    function routine(){
      const next=transposable(c)&&queue.length<=4;
      return '<div class="lab-tools">'+btn('mix','Build a 5 min mix')+(queue.length?btn('reset','Clear list'):'')+'</div>'+
        (pending?'<div class="lab-confirm" role="alert"><b>'+({mix:'Replace this list with five new exercises?',reset:'Clear this list?',load:'Replace the current list with this set?',save:'Replace the saved set?'})[pending]+'</b>'+
          btn('cancel','Cancel')+btn('confirm','Confirm',true)+'</div>':'')+
        (queue.length?'<ol>'+queue.map((item,i)=>'<li><span><b>'+build(item).title+'</b><small>'+item.bpm+' bpm</small></span>'+
          picker('labtime'+i,'Minutes for exercise '+(i+1),item.time,durations.map(n=>[n,n+' min']))+
          btn('up-'+i,'↑',false,'aria-label="Move up '+(i+1)+'" '+(!i?'disabled':''))+
          btn('down-'+i,'↓',false,'aria-label="Move down '+(i+1)+'" '+(i===queue.length-1?'disabled':''))+
          btn('remove-'+i,'×',false,'aria-label="Remove '+(i+1)+'"')+'</li>').join('')+'</ol>'+
          '<p>Minutes are targets. Each round finishes before the six-second break.</p><div class="lab-tools">'+
          btn('run','Start routine · '+queue.reduce((a,b)=>a+b.time,0)+' min',true)+btn('guide','Play along · no mic')+'</div>':
          '<p>Build a mix at your practice level or choose an exercise and add it from Options.</p>')+
        (transposable(c)?'<div class="lab-tools"><span>'+build(c).title+'</span>'+btn('add','Add exercise',false,queue.length>=16?'disabled':'')+
          (next?btn('fourths','Add all 12 keys'):'')+'</div>':'')+
        '<div class="lab-tools">'+field('slot','Saved routines',presets.map((a,i)=>'Set '+(i+1)+' · '+(a.length?a.length+' exercises':'Empty')),slot)+
        (queue.length?btn('save',presets[slot].length?'Replace set':'Save set'):'')+(presets[slot].length?btn('load','Load set'):'')+'</div>'+
        (presets[slot].length?'<p>'+summary(presets[slot])+'</p>':'');
    }
    function course(tempo){
      const selected=c.item,d=build(c),finished=path.finished;
      const list=first.map(([title],i)=>{
        const result=path.results[i];
        const mark=result?(result.kind==='guide'?'Played':result.good+'/'+result.count+' in tune'):'';
        return btn('step-'+i,'<span class="lab-badge">'+(result?'✓':i+1)+'</span><b>'+title+'</b><small>'+mark+'</small>',false,
          'aria-pressed="'+(selected===i)+'" data-complete="'+!!result+'"');
      }).join('');
      const label=selected===checkIndex?'Start check':selected===resumeStep&&finished?'Continue':'Start practicing';
      return '<div class="pc-grid pc-today lab-course">'+
        '<div class="pc-card pc-hero lab-lesson"><div class="pc-caption">Beginner basics · Step '+(selected+1)+' of '+first.length+'</div>'+
        stages+'<h3>'+d.title+'</h3><p>'+d.hint+'</p>'+
        tempo+'<div class="lab-tools">'+btn('course',label,true)+btn('openCourse','Listen')+'</div>'+
        '<small>'+(selected===checkIndex?'Use the mic to check your pitch on all 12 notes.':'Mic on start · Six seconds between steps. Tap Pause for a longer break.')+'</small>'+
        '<div class="lab-extras">'+btn('silentCourse','Play along without mic')+btn('add','+ Add to routine',false,queue.length>=16?'disabled':'')+'</div></div>'+
        '<div class="pc-card pc-right lab-outline"><div class="lab-count"><h3>First steps</h3><em>'+finished+' of '+first.length+' done</em></div>'+
        '<progress max="'+first.length+'" value="'+finished+'" aria-label="Beginner basics progress"></progress>'+
        '<div class="lab-steps" role="group" aria-label="Choose a step">'+list+'</div></div></div>';
    }
    const extras={
      1:[['hold','Hold G'],['steps','Three-note warm-up'],['low','Low notes with rests'],['cross','Octave crossing']],
      2:[['scale','Scale practice'],['repeat','Scale echo'],['g','Scale walk']],
      3:[['dominant','G7 resolution'],['changes','ii–V–I in C']],
      4:[['blues','Blues phrase']],
      5:[['echo','Listen & repeat'],['tune','First melody']],6:[]
    };
    function alternatives(){
      const s=c.section;
      const pool=suggested[rank][s];
      const names=choices(c);
      const option=(i,r=rank)=>btn('pick-'+i+'-'+r,choices({...c,level:r})[i],false,
        'aria-pressed="'+(c.level===r&&c.item===i)+'"');
      const related=extras[s].map(([id,label])=>'<button data-do="drill-'+id+'">'+label+'</button>').join('');
      const random=s===3||s===5?'<button data-do="create-'+(s===3?'arpeggio':'melody')+'">'+
        (s===3?'Random arpeggio':'Random melody')+'</button>':'';
      const all=s===5?[0,1,2].filter(r=>r!==rank).map(r=>'<small>'+feels[c.feel]+' · '+levels[r]+'</small><div class="lab-picks">'+pool.map(j=>option(j,r)).join('')+'</div>').join(''):
        '<div class="lab-picks">'+names.map((_,j)=>pool.includes(j)?'':option(j)).join('')+'</div>';
      return '<div class="lab-more"><div class="lab-count"><h4>More '+sections[s].toLowerCase()+'</h4>'+
        btn('browse',browse?'Show less':'Browse all',false,'aria-expanded="'+browse+'"')+'</div>'+
        '<div class="lab-picks">'+pool.filter(j=>temporary()||j!==c.item).map(j=>option(j)).join('')+
        btn('surprise','Surprise me')+'</div>'+
        (browse?'<div class="lab-catalog"><small>Try another exercise without changing your level.</small>'+all+
         (random||related?'<small>Extra practice</small><div class="lab-picks">'+random+related+'</div>':'')+'</div>':'')+'</div>';
    }
    function panel(){
      const s=c.section,i=c.item;
      const tempo='<label class="lab-speed">Tempo <input id="labBpm" type="range" min="30" max="180" value="'+c.bpm+'"><b id="labRate">'+c.bpm+' bpm</b></label>';
      if(intro)return course(tempo);
      const fields=[];
      if(s===5)fields.push(field('feel','Style',feels));
      fields.push(field('item',s===3?'Chord':s===5?'Phrase':'Exercise',choices(c)));
      if(transposable(c))fields.push(field('key','Written key',N.map((n,i)=>i===1?'C♯ / D♭':i===8?'G♯ / A♭':n)));
      if(s===2&&i!==5)fields.push(field('scale','Scale',Object.keys(patterns)));
      if(s===3&&i>=9)fields.push(field('scale','Scale',chordScales));
      if(s===3&&c.span!==2)fields.push(field('inversion','Inversion',inversions.slice(0,chordSteps(c).length)));
      if(s===3||s===2&&i!==4&&i!==9)fields.push(field('span','Range',spans));
      if(s===3||s===2)fields.push(field('direction','Direction',directions));
      if(s===4&&i<2)fields.push(field('minor','Scale',['Major pentatonic','Minor pentatonic']));
      const controls='<div class="lab-fields">'+fields.join('')+'</div>';
      if(s===6)return controls+tempo+'<p>Listen for one bar. Count four clicks, then tap the pattern back. No mic needed.</p>'+
        '<div id="labBeats">'+Array.from({length:4},(_,i)=>'<b>'+(i+1)+'</b>').join('')+'</div>'+
        '<div class="lab-tools">'+btn('rhythm','Listen & tap',true)+btn('tap','Tap',false,'id="labPad" disabled')+'</div>';
      const d=build(c);
      const lead=temporary()?'Try once':s===5?feels[c.feel]:sections[s];
      const preview=d.memory?'':btn('open',sheet(d,false,true),false,'class="lab-staff" aria-label="View full score and fingering"');
      return '<div class="lab-example"><div aria-live="polite" aria-atomic="true"><div class="pc-caption">'+lead+
        ' · <span id="labPace">'+c.bpm+' bpm</span></div><h3>'+d.title+'</h3><p>'+d.hint+'</p></div>'+preview+'</div>'+
        '<div class="lab-launch">'+btn('start','Start practicing',true)+btn('hear','Listen')+
        btn('options','Options',false,'aria-expanded="'+options+'" aria-controls="labOptions"')+'</div>'+
        '<small class="lab-note">Start uses the mic · '+(d.wait||!rank&&!d.memory&&!d.freeBeats?'Waits for each note':'Four-beat count-in')+'</small>'+
        '<div id="labOptions"'+(options?'':' hidden')+'>'+controls+tempo+
        '<div class="lab-tools">'+btn('along','Play without mic')+(transposable(c)?cycleBtn():'')+
        btn('add','Add to routine',false,queue.length>=16?'disabled':'')+'</div></div>';
    }
    function render(message=''){
      close();
      const heading='<div class="pc-heading"><h3>Custom routine</h3>'+btn('queue','← Exercises')+'</div>';
      const tabs=picker('labtopic','Exercise topic',c.section,sections.slice(1).map((title,j)=>[j+1,title]))+
        '<div class="lab-tabs" role="group" aria-label="Exercise family">'+sections.slice(1).map((title,j)=>
          btn('tab-'+(j+1),title,false,'aria-pressed="'+(c.section===j+1)+'"')).join('')+'</div>';
      const tools='<div class="lab-footer"><button data-do="drill-quiz">Fingering quiz</button>'+
        btn('queue','Custom routine'+(queue.length?' · '+queue.length:''))+'</div>';
      host.innerHTML=(managing?heading+routine():(intro?'':tabs)+panel())+'<p id="labMsg" role="status"></p>'+
        (managing||intro?'':alternatives()+tools);
      query('Msg').textContent=message||(!managing&&c.section===6?'Best for this rhythm · '+(best[c.item]?best[c.item]+'%':'—'):'');
      save();
      if(managing)return;
      query('Bpm').oninput=e=>{
        close();c.bpm=+e.target.value;query('Rate').textContent=c.bpm+' bpm';
        if(query('Pace'))query('Pace').textContent=c.bpm+' bpm';
        save();
      };
      if(c.section===6){
        const pad=query('Pad');
        pad.onpointerdown=e=>{if(e.isPrimary&&e.button===0)tap()};
        pad.onclick=e=>{if(!e.detail)tap()};
      }
    }
    function change(id,value){
      const key=id.slice(3);
      pending='';
      if(key==='topic'){
        c=recommendation(+value,rank,unit);
        options=browse=false;
      }else if(key==='slot')slot=+value;
      else if(key.startsWith('time')){
        const index=Number(key.slice(4));
        queue[index]={...queue[index],time:+value};
      }else{
        c[key]=key==='scale'?value:+value;
        if(key==='item')c.inversion=0;
        if(key==='feel'){c.item=0;c.level=rank}
        c=clean(c);
      }
      render();
    }
    function close(){
      serial++;clearTimeout(timer);
      if(!playing)return;
      playing=false;
      query('Pad').disabled=true;
      host.querySelector('[data-lab="rhythm"]').textContent='Listen & tap';
      query('Beats').querySelectorAll('b').forEach(b=>b.classList.remove('lit'));
      query('Msg').textContent='Stopped';
    }
    function tap(){
      if(!playing||query('Pad').disabled)return;
      tapped.push(performance.now());
      query('Pad').textContent='Tap · '+tapped.length;
    }
    function rhythm(){
      if(playing)return close();
      halt();
      playing=true;pace=60000/c.bpm;tapped=[];
      const pattern=masks[c.item].map(t=>t/2);
      const tolerance=Math.min(160,pace*Math.min(.21,...pattern.slice(1).map((t,i)=>(t-pattern[i])*.47)));
      const generation=++serial;let start;

      const events=[...range(0,3),...pattern.map(t=>4+t),...range(8,16),16];
      host.querySelector('[data-lab="rhythm"]').textContent='Stop';
      const tick=()=>{
        const beat=events.shift(),when=start+beat*pace;
        timer=setTimeout(()=>{
          if(!playing)return;
          if(beat===16){
            const r=grade(targets,tapped,tolerance);
            close();
            best[c.item]=Math.max(best[c.item],r.score);save();
            query('Msg').textContent=r.hits+' of '+targets.length+' matched · '+r.score+'% · '+(r.drift===null?'Try a slower tempo':Math.abs(r.drift)<35?'Centered':Math.abs(r.drift)+' ms '+(r.drift<0?'early':'late'))+' · Best '+best[c.item]+'%';
            return;
          }
          const model=beat>=4&&beat<8;
          if(beat<12)sound(0,true,model||beat%4===0);
          query('Beats').querySelectorAll('b').forEach((b,j)=>b.classList.toggle('lit',j===Math.floor(beat)%4));
          query('Msg').textContent=beat<4?'Get ready':model?'Listen':beat<12?'Count in':'Your turn';
          if(beat===11){query('Pad').disabled=false;query('Pad').textContent='Tap'}
          tick();
        },Math.max(0,when-performance.now()));
      };
      resumeAudio().then(()=>{
        if(!playing||generation!==serial)return;
        start=performance.now()+200;
        targets=pattern.map(t=>start+(12+t)*pace);
        tick();
      }).catch(()=>{if(generation!==serial)return;close();query('Msg').textContent='Audio unavailable. Try again.'});
    }
    host.onclick=e=>{
      const b=e.target.closest('[data-lab]');
      if(!b)return;
      let [key,n,r]=b.dataset.lab.split('-');const j=+n;
      if(key==='tap')return;
      if(key==='rhythm')return rhythm();
      let message='';
      const confirmed=key==='confirm';
      if(confirmed)key=pending;
      pending='';
      if(!confirmed&&((queue.length&&['mix','load','reset'].includes(key))||(key==='save'&&presets[slot].length))){
        pending=key;render();host.querySelector('[data-lab="cancel"]').focus();return;
      }
      if(key==='tab'){
        if(c.section!==j||temporary())c=recommendation(j,rank,unit);
        options=browse=false;
      }
      if(key==='options')options=!options;
      if(key==='browse')browse=!browse;
      if(key==='pick'||key==='surprise'){
        const level=key==='pick'?+r:rank;
        const item=key==='pick'?j:pickOne(suggested[rank][c.section].filter(i=>i!==c.item));
        const base=key==='pick'?c:recommendation(c.section,rank,unit);
        c=clean({...base,level,item,inversion:0});
        options=browse=false;
      }
      if(key==='step')c.item=j;
      if(['course','silentCourse','openCourse'].includes(key)){
        const courseSteps=first.map((_,index)=>({...build({...c,item:index}),courseIndex:index,check:index===checkIndex}));
        close();
        return launch(courseSteps,key,c.item);
      }
      if(key==='queue')managing=!managing;
      if(key==='cycle')c.key=(c.key+5)%12;
      if(key==='add'||key==='fourths'){
        const count=key==='add'?1:12;
        for(let i=0;i<count;i++)queue.push({...c,key:(c.key+5*i)%12});
        message=count===1?'Added '+build(c).title:'Added all twelve keys in fourths.';
      }
      if(key==='mix'){
        queue=[1,2,3,4,5].map(section=>recommendation(section,rank,unit,true));
      }
      if(key==='reset')queue=[];
      if(key==='remove')queue.splice(j,1);
      if(key==='up'||key==='down'){
        const k=j+(key==='up'?-1:1);
        [queue[k],queue[j]]=[queue[j],queue[k]];
      }
      if(key==='save'){presets[slot]=queue.slice();message='Saved set '+(slot+1)}
      if(key==='load')queue=presets[slot].slice();
      if(['run','guide','open','start','hear','along'].includes(key)){
        close();return launch(key==='run'||key==='guide'?queue.map(build):[build(c)],key);
      }
      render(message);
      if(['options','browse','cycle','queue','add','fourths','mix','reset','load','save'].includes(key))
        host.querySelector('[data-lab="'+key+'"]')?.focus({preventScroll:true});
      if(key==='pick'||key==='surprise'){
        const target=host.querySelector('[data-lab="start"],[data-lab="rhythm"]');
        target.focus({preventScroll:true});
        if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'});
      }
      if(key==='queue')window.scrollTo(0,0);
      if(key==='tab')host.querySelector('.lab-tabs [aria-pressed=true]')?.focus({preventScroll:true});
      if(key==='step'){
        host.querySelector('.lab-steps [aria-pressed=true]').focus({preventScroll:true});
        if(matchMedia('(max-width:679px)').matches)host.querySelector('.lab-lesson').scrollIntoView({block:'start'});
      }
    };
    render();
    return {close,change,location:()=>({section:c.section,managing,options,browse,slot}),
      scale:()=>c.section===2&&!managing?{key:c.key,scale:c.item===5?'Chromatic':c.scale}:null};
  }
  const families=['starter','warmup','technique','chordwork','improvise','lick'];
  function rotation(level,unit,id,random){
    const rank=levels.indexOf(level[0].toUpperCase()+level.slice(1));
    const section=families.indexOf(id),pick=a=>a[Math.floor(random()*a.length)];
    const minor=unit.minor?1:0;
    const pool=[
      [0,1,2,3,4,5,6],rank?[0,1,2,4,5,6,7]:[0,1,2,4,5,6],
      [[0,1,4,5,7,9],[0,1,2,4,5,6,7,8,9],[0,1,2,3,4,5,6,7,8,9]][rank],
      [[minor,9],[minor,minor?6:4,5,9,10],[2,3,4,5,6,7,8,9,10]][rank],
      [[0,1],[0,1,2,3,6],[0,1,2,3,4,5,6]][rank],[0,1,2,3]
    ];
    const scale=pick([['Major','Major pentatonic','Minor pentatonic'],['Major','Major pentatonic','Minor pentatonic','Blues','Dorian','Mixolydian','Natural minor'],Object.keys(patterns)][rank]);
    const early=!rank&&unit===Practice.programs.beginner[0];
    const item=pick(early?[[0,1,2,3],[0,2],[0,4],[0],[1],[0,1,2,3]][section]:pool[section]);
    const config=clean({section,item,scale:early?'Major':scale,minor,key:unit.root,level:rank,bpm:unit.bpm,
      feel:pick([0,1,2,3]),inversion:rank?pick(rank===1?[0,1]:[0,1,2,3]):0,direction:rank?pick([0,1,2]):1});
    return config;
  }
  return {mount,build,grade,sheet,choices,clean,rotation,families,pathState,saveStep};
})();
