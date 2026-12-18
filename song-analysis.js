// Concert pitch classes, C = 0. Nothing here retains audio or depends on the DOM.
const SongAnalysis = (() => {
  const empty=()=>Array(12).fill(0);
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const normalize=a=>{const total=sum(a);return a.map(x=>total?x/total:0)};
  const midi=hz=>69+12*Math.log2(hz/440);

  // Keep resolved peaks, interpolate between FFT bins, and discount the
  // upper partials of stronger, lower tones. Use a separate bass estimate.
  function spectrum(db, spacing) {
    const peaks=[];
    for(let i=Math.max(1,Math.ceil(55/spacing));i<Math.min(db.length-1,1800/spacing);i++){
      const [a,b,c]=[db[i-1],db[i],db[i+1]];
      if(!(b>-96 && b>a && b>=c))continue;
      const delta=Number.isFinite(a+c) ? .5*(a-c)/(a-2*b+c) : 0;
      peaks.push({hz:(i+delta)*spacing,db:b});
    }
    peaks.sort((a,b)=>b.db-a.db);
    if(!peaks.length || peaks[0].db < -80)return null;
    const top=peaks[0].db;
    // Reject broad, noisy spectra with no peaks distinct from the noise floor.
    const floor=[];
    for(let i=Math.ceil(55/spacing);i<Math.min(db.length,1800/spacing);i+=5)floor.push(db[i]);
    floor.sort((a,b)=>a-b);
    const noise=floor[Math.floor(floor.length/2)];
    if(top-noise<13)return null;
    const notes=empty(), low=empty();
    const selected=peaks.slice(0,24).filter(p=>p.db>=Math.max(top-28,noise+9));
    // Estimate the common offset from A440 on a circular semitone scale.
    // Avoid forcing a correction onto percussion or poorly resolved pitches.
    let x=0,y=0,total=0;
    for(const p of selected){
      p.m=midi(p.hz);
      p.energy=10**((p.db-top)/26);
      x+=p.energy*Math.cos(2*Math.PI*p.m);
      y+=p.energy*Math.sin(2*Math.PI*p.m);
      total+=p.energy;
    }
    const shift=Math.hypot(x,y)>.55*total ? Math.atan2(y,x)/(2*Math.PI) : 0;
    for(const p of selected){
      const m=p.m-shift, n=Math.round(m), k=n%12;
      let weight=p.energy*(1-.9*Math.abs(m-n));
      // A weak fundamental can still explain a strong upper partial.
      // Require additional harmonic support before suppressing that peak.
      let support=0,discount=1;
      for(const q of selected){
        const ratio=q.hz/p.hz, h=Math.round(ratio);
        if(h>=2 && h<=6 && Math.abs(ratio/h-1)<.012)support+=q.energy/h;
        const inv=Math.round(1/ratio);
        if(inv<2 || inv>7 || Math.abs(ratio*inv-1)>.012)continue;
        if(q.db>=p.db-7)discount=.22;
        else if(q.db>=p.db-17 && selected.some(r=>r!==p && r!==q &&
          [2,3,4].some(j=>Math.abs(r.hz/(j*q.hz)-1)<.012)))discount=Math.min(discount,.38);
      }
      weight=(weight+.65*support)*discount;
      notes[k]=Math.max(notes[k],weight);
      if(p.hz<200)low[k]=Math.max(low[k],weight*Math.min(1,110/p.hz));
    }
    const shape=normalize(notes);
    if(Math.max(...shape)<.16)return null;
    return {notes:shape,bass:sum(low)>.24?normalize(low):empty(),loud:notes.indexOf(Math.max(...notes))};
  }

  // Weight scale membership, tonic and chord tones separately. Major and
  // relative minor share the same seven notes, so let the bass help decide.
  const profiles=[
    [1,-.76,.34,-.68,.68,.46,-.59,.79,-.6,.36,-.56,.32],
    [1,-.68,.35,.68,-.65,.45,-.62,.79,.47,-.57,.38,-.14]
  ];
  // A chord returning home from the fifth is stronger evidence than a
  // single note. Keep both major and minor alternatives when chords overlap.
  function triad({notes,bass}){
    let best=0, second=0, key=null;
    for(let root=0;root<12;root++){
      const r=notes[root], f=notes[(root+7)%12];
      for(let minor=0;minor<2;minor++){
        const t=notes[(root+(minor?3:4))%12];
        const score=r+t+f+Math.min(r,t,f)+.32*bass[root];
        if(score>best){second=best;best=score;key={root,minor}}
        else second=Math.max(second,score);
      }
    }
    return best>.75 && best-second>.08 ? key : null;
  }
  function rank(notes,bass,chords=[],returns=[]) {
    const levels=normalize(notes.map(x=>Math.sqrt(Math.max(0,x))));
    const weights=normalize(notes.map(x=>Math.max(0,x)));
    const bottom=normalize(bass.map(x=>Math.max(0,x)));
    const ranked=[];
    for(let root=0;root<12;root++)for(let minor=0;minor<2;minor++){
      let score=0;
      for(let i=0;i<12;i++){
        const k=(root+i)%12;
        score+=profiles[minor][i]*(.65*levels[k]+.35*weights[k]);
      }
      score+=.23*bottom[root]+.05*bottom[(root+7)%12]+.09*weights[root];
      const home=chords[root+12*minor]||0;
      const dominant=chords[(root+7)%12]||0;
      score+=.12*home+.08*dominant+.14*(returns[root+12*minor]||0);
      ranked.push({root,minor:!!minor,score});
    }
    ranked.sort((a,b)=>b.score-a.score);
    return ranked;
  }
  function session(seconds) {
    // Rolling windows store only short-lived numeric feature vectors.
    // Whole-song mode uses fixed-size counters and never queues frames.
    const chords=Array(24).fill(0),returns=Array(24).fill(0);
    let previous=null, candidate=null, lastTime=-Infinity;
    const notes=empty(), bass=empty(), queue=[];
    let count=0;
    function add(entry,sign) {
      const {frame,chord,resolve}=entry;
      if(chord!=null)chords[chord]+=sign;
      if(resolve)returns[chord]+=sign*resolve;
      if(!frame)return;
      count+=sign;
      for(let i=0;i<12;i++){
        notes[i]+=sign*frame.notes[i];
        bass[i]+=sign*frame.bass[i];
      }
    }
    return (frame,now)=>{
      const detected=frame && triad(frame);
      const chord=detected ? detected.root+12*detected.minor : null;
      // Require two consecutive readings before crediting a change.
      // A whole-step rise into minor is a weaker cue than V to I or i.
      let resolve=0;
      if(chord!=null && chord===candidate && now-lastTime<750){
        if(previous===(chord+7)%12)resolve=1;
        else if(chord>=12 && previous===(chord+10)%12)resolve=.55;
        previous=chord;
      }
      if(now-lastTime>=750)previous=null;
      candidate=chord;
      if(chord!=null)lastTime=now;
      const entry={frame,time:now,chord,resolve};
      if(seconds){
        while(queue.length && now-queue[0].time>=seconds*1000)add(queue.shift(),-1);
        if(frame)queue.push(entry);
      }
      add(entry,1);
      const heard=notes.flatMap((v,i)=>v>Math.max(.32,count*.036)?[i]:[]);
      const result={heard,loud:frame?.loud??null,matches:[],confidence:0};
      if(count<10 || heard.length<3)return result;
      const transitions=Math.max(2,sum(returns));
      const ranked=rank(notes,bass,chords.map(x=>x/count),returns.map(x=>x/transitions));
      const top=ranked[0].score;
      if(top<.34)return result;
      const margin=top-ranked[1].score;
      // A heuristic evidence indicator, not a probability of correctness.
      const strength=Math.min(1,count/36)*Math.min(1,heard.length/6);
      const ceiling=heard.length===3 ? .48 : margin<.075 ? .59 : heard.length===4 ? .65 : .95;
      result.confidence=Math.round(100*Math.min(ceiling,Math.max(0,top-.18)*.66+Math.min(.33,margin*1.8)+.23*strength));
      result.matches=ranked.slice(0,4).map(key=>({...key,fit:Math.round(100*Math.max(0,Math.min(1,key.score)))}));
      return result;
    };
  }
  return {spectrum,rank,session};
})();
