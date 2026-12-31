// Eight-bar studies. Each bar starts with its diatonic chord, followed by
// written scale degree / beat count pairs. Each pair of bars is one breath.
const Coach=(()=>{
  const tunes=[
    {title:'Amber Window',root:5,type:'Major',feel:'Lyrical',bars:[
      '1 12 21 31','4 42 32','1 12 21 31','5 53 21',
      '6 32 51 61','4 52 42','5 31 21 12','1 14']},
    {title:'The Last Ferry',root:9,type:'Natural minor',feel:'Lyrical',bars:[
      '1 31 21 12','6 32 42','3 51 41 32','7 23 31',
      '4 41 51 62','1 52 32','7 41 31 22','1 14']},
    {title:'Kite Parade',root:0,type:'Major',feel:'Light',bars:[
      '1 11 31 51','2 42 21','1 11 31 51','5 22 51',
      '6 61 51 31','4 42 61','5 51 41 21','1 13']},
    {title:'Blue Lantern',root:2,type:'Natural minor',feel:'Lyrical',bars:[
      '1 52 31','4 42 21','1 52 31','7 23',
      '6 61 51 31','4 42 31','5 21 31 21','1 13']},
    {title:'Little Detour',root:7,type:'Major',feel:'Light',bars:[
      '1 31 51 32','6 21 12 31','4 41 61 42','5 22 51 41',
      '3 32 51 71','6 62 51 31','5 41 21 52','1 14']},
    {title:'Distant Fires',root:0,type:'Natural minor',feel:'Lyrical',bars:[
      '1 12 31 51','6 63 51','4 42 31 21','1 33 51',
      '3 71 61 52','4 62 41 31','7 22 41 21','1 14']},
    // Public-domain source: Beethoven, Symphony No. 9, IV, opening of the
    // Joy theme. Breitkopf und Härtel, Leipzig [1864], plate B.9.
    // Short sax study with our own harmony. Keep the tune intact at every level.
    {title:'Ode to Joy',root:2,type:'Major',feel:'Beethoven · Classical',theme:true,bars:[
      '1 31 31 41 51','5 51 41 31 21','1 11 11 21 31','5 31.5 20.5 22',
      '1 31 31 41 51','5 51 41 31 21','1 11 11 21 31','1 21.5 10.5 12']},
    {title:'Silk and Cedar',root:7,type:'Natural minor',feel:'Chamber waltz',bars:[
      '1 11 31 51','6 62 51','4 41 31 21','5 53',
      '3 71 51 31','6 62 41','7 21 41 21','1 13']},
    {title:'After Hours',root:2,type:'Dorian',feel:'Modal jazz',bars:[
      '1 31.5 50.5 72','4 61 42 21','1 31.5 50.5 72','1 53 31',
      '4 41 61 81.5 70.5','2 62 41 21','7 71 51 41 21','1 14']},
    {title:'Pocket Change',root:5,type:'Mixolydian',feel:'Jazz blues',bars:[
      '1 51 31 12','4 41.5 30.5 11 21','1 51 31 12','1 71 61 52',
      '4 61 41 12','4 41.5 50.5 61 41','5 52 31 21','1 14']},
    {title:'Soft Focus',root:4,type:'Natural minor',feel:'Contemporary soul',bars:[
      '1 32 21 51','6 63 31','3 32 21 51','7 42 22',
      '4 11 41 62','6 81.5 70.5 62','7 41 31 22','1 14']},
    {title:'Northern Sky',root:3,type:'Major',feel:'Cinematic',bars:[
      '1 52 31 21','6 13 31','4 42 61 51','1 34',
      '6 61 71 82','4 63 41','5 51 41 22','1 14']}
  ];
  const skills=['Steady sound','Connected fingers','Play by ear','Clean intervals','Rhythm and pulse','Shape a phrase','Chord targets','Register control','Expert · Change the ending'];
  const types=['Major','Natural minor','Dorian','Mixolydian'];
  function settings(s={}){
    return {cycle:typeof s?.cycle?.key==="string"&&Number.isFinite(s.cycle.at)?s.cycle:null,
      on:s?.on===true,auto:s?.auto!==false,step:[0,1,2].map(i=>[0,1,2].includes(s?.step?.[i])?s.step[i]:0),
      tune:tunes[s?.tune]&&Number.isInteger(s.tune)?s.tune:-1,
      root:Number.isInteger(s?.root)&&s.root>=0&&s.root<12?s.root:-1,type:types.includes(s?.type)?s.type:''};
  }
  function song(tune,scale,rank){
    const notes=[],names=[],rhythm=[],styles=[],bars=[],chords=[];
    const meter=tune.bars[0].split(' ').slice(1).reduce((s,a)=>s+Number(a.slice(1)),0);
    tune.bars.forEach((line,bar)=>{
      const [chord,...pairs]=line.split(' ');
      const start=notes.length;
      const add=(index,len)=>{
        notes.push(scale.notes[index]);names.push(scale.names[index]);rhythm.push(len);bars.push(bar+1);
        const peak=[.64,.7,.68,.58,.84,.76,.66,.54][bar];
        styles.push({level:peak,endLevel:peak+.04});
      };
      pairs.forEach((p,i)=>{
        const degree=Number(p[0])-1,beats=Number(p.slice(1));
        const next=Number(pairs[i+1]?.[0])-1;
        // Add a turn or a passing tone to the answering phrase as skills grow.
        if(!tune.theme && rank>=4 && bar>=2 && bar<7 && beats>=2 && Number.isFinite(next)){
          add(degree,beats-1);add(degree+(next>degree?1:-1),1);
        }else if(!tune.theme && rank>=6 && bar>=4 && beats===1 && i===0 && degree>0){
          add(degree-1,.5);add(degree,.5);
        }else add(degree,beats);
      });
      const root=Number(chord)-1;
      const third=(scale.notes[(root+2)%7]-scale.notes[root]+12)%12;
      const fifth=(scale.notes[(root+4)%7]-scale.notes[root]+12)%12;
      const label=scale.names[root].slice(0,-1)+(fifth===6?'°':third===3?'m':'');
      chords[start]={root,meter,bar,label};
      if(bar%2)Object.assign(styles.at(-1),{separate:true,gate:bar===7?.96:.83,endLevel:.38});
    });
    notes.forEach((n,i)=>{if(n===notes[i+1])Object.assign(styles[i],{separate:true,gate:.88})});
    return {id:'song',title:tune.title,hint:'Shape each two-bar phrase. Breathe at the ends and let the last note fade.',
      description:tune.feel+' · 8 bars · '+meter+'/4',icon:'music',notes,names,rhythm,styles,bars,chords,meter,
      beats:1,rest:0,scale,coach:true};
  }
  // Keep matching pitches and transition evidence distinct. Require repeats
  // across rounds, and ignore missed audio, untimed onsets and old sessions.
  function focus(history,scale,until){
    const groups=new Map();
    function add(kind,i,from,value,row){
      const key=[kind,i,from].join('/');
      if(!groups.has(key))groups.set(key,{kind,i,from,values:[],rounds:new Set()});
      const g=groups.get(key);
      if(g.values.length<12){g.values.push(value);g.rounds.add(row)}
    }
    const cutoff=new Date(until);cutoff.setDate(cutoff.getDate()-14);
    for(const r of history){
      if(!(r.at>=+cutoff && r.at<until) || r.kind!=='live'||!Array.isArray(r.notes))continue;
      r.notes.forEach((n,j)=>{
        if(!Array.isArray(n))return;
        const [m,heard,offset,spread,onset,drift,held]=n,i=scale.notes.indexOf(m);
        if(i<0||!Number.isInteger(heard))return;
        add('miss',i,null,heard===m?0:1,r);
        if(heard!==m)return;
        if(Number.isFinite(offset))add('tune',i,null,offset,r);
        if(held>=1200 && Number.isFinite(spread)&&Number.isFinite(drift))
          add('steady',i,null,Math.max(spread,Math.abs(drift)/2),r);
        const prev=r.notes[j-1],from=scale.notes.indexOf(prev?.[0]);
        if(from>=0 && from!==i && prev[0]===prev[1] && r.mode==='beat' && !r.separated && Number.isFinite(onset))
          add('change',i,from,onset,r);
      });
    }
    let best;
    for(const g of groups.values()){
      const {values:v,rounds,kind,i,from}=g;
      if(v.length<3||rounds.size<2)continue;
      const med=[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)],note=scale.names[i];
      const consistent=v.filter(x=>Math.sign(x)===Math.sign(med)&&Math.abs(x)>=12).length/v.length;
      const score=kind==='tune'?(consistent>=.6?Math.abs(med)/15:0):
        kind==='steady'?med/13:kind==='change'?med/270:v.reduce((a,b)=>a+b,0)/v.length*2;
      if(score<1 || best&&best.score>=score)continue;
      const reason=kind==='miss'?note+' was often missed. Approach it slowly.':
        kind==='tune'?note+' tended '+Math.abs(med)+'¢ '+(med>0?'sharp':'flat')+'. Match the pitch, then hold.':
        kind==='steady'?'Keep '+note+' steady through the end of the hold.':
        scale.names[from]+' → '+note+' took about '+Math.round(med)+' ms to settle. Slow the change down.';
      best={i,from,kind,score,reason,count:v.length};
    }
    return best;
  }
  function build(s,level,minutes,history,date=new Date()){
    const tier=['beginner','intermediate','advanced'].indexOf(level),rank=tier*3+s.step[tier];
    const midnight=new Date(date);midnight.setHours(0,0,0,0);
    const serial=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
    // Prefer a daily tune that lets the player apply the recurring difficulty.
    // An explicit tune, key or mode always wins over the recommendation.
    const candidates=s.tune<0?tunes.map((_,i)=>(serial+i)%tunes.length):[s.tune];
    const options=candidates.map(index=>{
      const tune=tunes[index],scale=Practice.scaleExercise(s.root<0?tune.root:s.root,s.type||tune.type,'up');
      const target=focus(history,scale,+midnight),piece=song(tune,scale,rank);
      const weight=target?target.score*(piece.notes.includes(scale.notes[target.i])?1.25:1):0;
      return {index,scale,target,piece,weight};
    });
    const {index,scale,target,piece}=options.sort((a,b)=>b.weight-a.weight)[0];
    const i=target?.i??scale.notes.indexOf(piece.notes[0]),j=target?.from??(i<4?i+1:i-1);
    const k=i<4?i+2:i-2;
    const bpm=[60,64,66,72,76,80,84,88,92][rank]-(target?6:0);
    const make=(id,title,hint,icon,degrees,beats=1,rest=0)=>({id,title,hint,icon,beats,rest,coach:true,
      notes:degrees.map(n=>scale.notes[n]),names:degrees.map(n=>scale.names[n])});
    const warm=make('breath','Settle the tone','Start softly. Keep the pitch centered as you release.','tone',[i,j,i],4,3);
    const shape=target?.kind==='change'?[j,i,j,i,k,j,i]:rank===0?[i,j,k,j,i]:rank<3?[i,j,k,j,i,j,i]:
      rank<6?[i,k,j,i,k,j,i]:[i,k,7,4,j,i,0];
    const steps=make('links','Smooth changes','Keep your air moving as the fingers change.','steps',shape,rank<2?2:1);
    if(rank===4){
      steps.rhythm=[1,1.5,.5,1,1.5,.5,2];
      steps.title='Offbeat changes';steps.hint='Count eighth notes. Keep the pulse through the shorter steps.';
    }
    if(rank===5){
      steps.title='Shape the line';steps.hint='Grow toward the fourth note, then come back to a whisper.';
      steps.styles=[.4,.58,.7,.86,.72,.55,.42].map(level=>({level}));
    }
    const degrees=piece.notes.map(m=>scale.notes.indexOf(m));
    // Rehearse the actual first two bars slowly before playing the whole song.
    const opening=piece.bars.indexOf(3);
    if(!target && rank<=3){
      steps.notes=piece.notes.slice(0,opening);
      steps.names=piece.names.slice(0,opening);
      steps.hint='Play the first two bars in even steps before adding the rhythm.';
      steps.description='Opening two bars, one note at a time';
    }
    const head=degrees.slice(0,rank<2?Math.min(opening,4):opening);
    const tongue=make('touch','Two ways to play','Connect the first pass. Lightly tongue the repeat. Judge the contrast by ear.','music',[...head,...head]);
    tongue.rhythm=[...head,...head].map((_,a)=>piece.rhythm[a%head.length]);
    tongue.styles=tongue.notes.map((_,a)=>a<head.length-1?{}:{separate:true,gate:a<head.length?.9:.68});
    const ear=make('recall','Echo the opening','Listen to the whole idea, then echo it from memory.','ear',head);
    ear.rhythm=piece.rhythm.slice(0,head.length);ear.memory=true;
    const land=make('resolve','Choose your ending','Improvise in '+scale.title+'. Only the landing note is checked.','music',rank<6?[0]:rank<8?[4,0]:[2,4,0],2,2);
    land.freeBeats=rank<3?4:8;
    const arc=make('arc','Chord outlines','Use one breath to trace the chord. Soften the return.','scale',rank<3?[0,2,4,2,0]:[0,2,4,6,7,4,2,0]);
    const ladder=make('ladder','Register balance','Match the tone on both sides of the octave key.','steps',rank<3?[0,1,2,3,4,3,2,1,0]:[0,4,7,6,4,2,0]);
    const quiz={...Practice.quizExercise(scale.root,scale.type),coach:true};
    const schedules={
      5:[[warm,1],[steps,2],[piece,2]],
      10:[[warm,2],[steps,2],[ear,2],[land,1],[piece,3]],
      15:[[warm,2],[steps,3],[tongue,2],[ear,2],[land,1],[piece,3],[quiz,2]],
      30:[[warm,3],[steps,4],[arc,4],[tongue,4],[ear,3],[land,3],[piece,7],[quiz,2]],
      45:[[warm,5],[steps,5],[arc,6],[ladder,4],[tongue,5],[ear,4],[land,5],[piece,9],[quiz,2]]
    };
    // Even the short routine should contain the selected milestone.
    const shortFocus=rank===2?ear:rank===6||rank===8?land:rank===7?ladder:steps;
    if(minutes===5 && !target)schedules[5][1][0]=shortFocus;
    const key=[rank,index,scale.root,scale.type].join('/');
    return {key,rank,index,scale,piece,target,bpm,skill:skills[rank],
      plan:schedules[minutes].map(([item,time])=>({...item,time}))};
  }
  // Schedule the accompaniment on the same audio clock as the sax. The bass
  // stays below the keys, which move to nearby inversions on chord changes.
  function backing(piece,horn,beat){
    const tonic=piece.scale.notes[0]-horn;
    const note=d=>piece.scale.notes[d%7]-horn+12*Math.floor(d/7);
    const fit=(n,base)=>base+((n-base)%12+12)%12;
    return (context,bus,at,i)=>{
      const chord=piece.chords[i];
      if(!chord)return;
      const {root,meter,bar}=chord,span=beat*meter;
      function key(m,start,length,level,bass=false){
        const env=context.createGain(),g=env.gain;
        env.connect(bus);
        g.setValueAtTime(0,start);
        g.linearRampToValueAtTime(level,start+(bass?.035:.018));
        g.exponentialRampToValueAtTime(level*.33,start+length*.56);
        g.exponentialRampToValueAtTime(.0001,start+length);
        const fundamental=Tuning.a*2**((m-69)/12);
        for(const [partial,weight] of [[1,1],[2,bass?.16:.23],[3,.07]]){
          const o=context.createOscillator(),gain=context.createGain();
          o.frequency.value=fundamental*partial;gain.gain.value=weight;
          o.connect(gain).connect(env);
          voices.push(o);o.onended=()=>{voices=voices.filter(v=>v!==o)};
          o.start(start);o.stop(start+length+.01);
        }
      }
      const bass=fit(note(root),Math.min(40,tonic-6));
      key(bass,at,span*.98,.066,true);
      const upper=[0,2,4].map(d=>fit(note(root+d),53)).sort((a,b)=>a-b);
      const rise=bar===4||bar===5?1.1:bar===7?.8:1;
      upper.forEach((m,j)=>key(m,at+j*.024,span*.94,.036*rise));
      if(bar!==7)key(upper[bar%3]+12,at+beat*(meter-1),beat*.94,.021);
    };
  }
  function progress(history,until){
    const songs=history.filter(r=>r.at<until && r.kind==='live' && r.id==='song' && r.coachKey && r.count>0 && r.complete);
    const latest=songs[0];
    if(!latest)return null;
    const matched=songs.filter(r=>r.coachKey===latest.coachKey&&r.bpm===latest.bpm&&r.mode===latest.mode);
    const distinct=new Set(),recent=[];
    for(const r of matched){
      const day=new Date(r.at).toDateString();
      if(distinct.has(day))continue;
      distinct.add(day);recent.push(r);
      if(recent.length===3)break;
    }
    return {latest,recent,ready:recent.length>=2 && recent.slice(0,2).every(r=>r.good/r.count>=.85)};
  }
  return {build,settings,focus,progress,backing,skills,tunes,types};
})();
