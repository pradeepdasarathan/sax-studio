// Concert pitch classes, C = 0. Nothing here retains audio or depends on the DOM.
const SongAnalysis = (() => {
  const empty=()=>Array(12).fill(0);
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const normalize=a=>{const total=sum(a);return a.map(x=>total?x/total:0)};
  const midi=(hz,a)=>69+12*Math.log2(hz/a);

  // Keep resolved peaks, interpolate between FFT bins, and discount the
  // upper partials of stronger, lower tones. Use a separate bass estimate.
  function spectrum(db, spacing, live=false, concertA=440) {
    const peaks=[];
    for(let i=Math.max(1,Math.ceil(55/spacing));i<Math.min(db.length-1,1800/spacing);i++){
      const [a,b,c]=[db[i-1],db[i],db[i+1]];
      if(!(b>-96 && b>a && b>=c))continue;
      const delta=Number.isFinite(a+c) ? .5*(a-c)/(a-2*b+c) : 0;
      peaks.push({hz:(i+delta)*spacing,db:b,bin:i});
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
    // A fan or room rumble can sit well above the global floor. Measure
    // prominence against both flanks of each peak, excluding its main lobe.
    let selected=[];
    for(const p of peaks.slice(0,24)){
      if(p.db<Math.max(top-28,noise+9))break;
      const sides=[];
      for(let j=4;j<=13;j++){
        if(p.bin>=j)sides.push(db[p.bin-j]);
        if(p.bin+j<db.length)sides.push(db[p.bin+j]);
      }
      sides.sort((a,b)=>a-b);
      p.prominence=p.db-sides[Math.floor(sides.length/2)];
      selected.push(p);
    }
    if(!selected.length || !selected.some(p=>p.prominence>=15 && p.db>=top-12))return null;
    let frequencies;
    if(live){
      // A resolved tone in the windowed FFT has energy in adjacent bins.
      // Disregard isolated, one-bin spikes and weak noise under a lone hum.
      const resolved=selected.filter(p=>p.db>=noise+12 &&
        Math.max(db[p.bin-1],db[p.bin+1])>=p.db-8);
      // Mains hum can include several strong overtones, even when the
      // fundamental is below range. Only block a coherent harmonic stack
      // with no other strong tones, so a nearby bass note still works.
      const strong=resolved.filter(p=>p.db>=top-18);
      if(strong.length>=3 && [50,60].some(base=>strong.every(p=>{
        const h=Math.round(p.hz/base);
        return h>=1 && Math.abs(p.hz-base*h)<Math.max(1.2,p.hz*.005);
      })))return null;
      if(!resolved.length)return null;
      frequencies=resolved.slice(0,6).map(p=>p.hz);
      if(resolved.length===1)selected=resolved;
    }
    // Estimate the common offset from concert A on a circular semitone scale.
    // Avoid forcing a correction onto percussion or poorly resolved pitches.
    let x=0,y=0,total=0;
    for(const p of selected){
      p.m=midi(p.hz,concertA);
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
    return {frequencies,contrast:top-noise,notes:shape,bass:sum(low)>.24?normalize(low):empty(),loud:notes.indexOf(Math.max(...notes))};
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
  function rank(notes,bass,chords=[],returns=[],homeNotes=[]) {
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
      score+=(homeNotes[root]||0)+.12*home+.08*dominant+.14*(returns[root+12*minor]||0);
      ranked.push({root,minor:!!minor,score});
    }
    ranked.sort((a,b)=>b.score-a.score);
    return ranked;
  }
  // Two consecutive FFTs must support a pitch. A single strong transient
  // remains silent. Use the geometric mean so isolated peaks fade quickly.
  function stream(seconds,concertA=440){
    const scan=session(seconds);
    let last=null,time=-Infinity,active=-Infinity,stable=[];
    return (db,now,spacing)=>{
      const raw=spectrum(db,spacing,true,concertA);
      let frame=null;
      if(raw && last && now-time<400){
        const shared=raw.notes.map((n,i)=>Math.sqrt(n*last.notes[i]));
        const total=sum(shared);
        const notes=normalize(shared.map(n=>n>.035?n:0));
        const loud=notes.indexOf(Math.max(...notes));
        if(total>=.48 && notes[loud]>=.19){
          const bass=raw.bass.map((n,i)=>notes[i]?Math.sqrt(n*last.bass[i]):0);
          frame={notes,bass:sum(bass)>.3?normalize(bass):empty(),loud};
        }
      }
      // Require the same physical frequency across multiple readings
      // on entry, and keep checking when contrast is low. A pitch class
      // alone may accidentally recur in a different octave.
      const weak=raw && raw.contrast<25;
      if(now-active>600 || weak){
        const near=(hz,prev)=>Math.abs(prev-hz)<Math.max(.8,hz*(weak ? .008 : .014));
        stable=frame?raw.frequencies.filter(hz=>last.frequencies.some(prev=>near(hz,prev)))
          .map(hz=>({hz,run:1+Math.max(0,...stable.filter(p=>near(hz,p.hz)).map(p=>p.run))})):[];
        // For weak, diffuse sounds wait one extra interval before opening.
        const diffuse=frame && frame.notes[frame.loud]<.5;
        const required=now-active<=600 ? 1 : (weak && diffuse ? 3 : 2);
        if(!stable.some(p=>p.run>=required))frame=null;
      }
      if(frame){active=now;stable=[]}
      time=now;last=raw;
      return scan(frame,now);
    };
  }
  function session(seconds) {
    // Rolling windows store only short-lived numeric feature vectors.
    // Whole-song mode uses fixed-size counters and never queues frames.
    const chords=Array(24).fill(0),returns=Array(24).fill(0);
    let previous=null, candidate=null, lastTime=-Infinity;
    const notes=empty(), bass=empty(), queue=[];
    // Keep a bounded trail of sustained melody notes, independent of
    // duration-weighted chord evidence. A pause marks a potential resolution.
    const melody=[];
    let count=0, tone=null, runs=0, lastTone=-Infinity, lastFrame=-Infinity;
    function track(frame,now){
      if(seconds)while(melody.length && now-melody[0].time>=seconds*1000)melody.shift();
      const recent=melody.at(-1);
      const silence=now-lastFrame;
      if(!frame && recent && recent.time===lastFrame && recent.hold>=3 && silence>300 && silence<750)
        recent.pause=true;
      const lead=frame?.loud;
      if(lead==null || frame.notes[lead]<.62){
        tone=null;runs=0;return;
      }
      runs=lead===tone && now-lastTone<360?runs+1:1;
      tone=lead;lastTone=now;
      if(runs<2)return;
      if(!recent || lead!==recent.pc || now-recent.time>480){
        melody.push({pc:lead,time:now,hold:2});
        if(melody.length>64)melody.shift();
      }else{
        recent.hold++;recent.time=now;
      }
    }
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
      if(frame)lastFrame=now;
      track(frame,now);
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
      const result={heard,loud:frame?.loud??null,matches:[],confidence:0,
        home:null,signal:now-lastFrame<900};
      const weights=normalize(notes.map(x=>Math.max(0,x)));
      // A nearly flat chromagram has no usable key, even after many frames.
      // Don't populate the piano with all twelve notes in this situation.
      if(heard.length>=10 && (count<10 || Math.max(...weights)<.122)){
        result.heard=[];result.loud=null;result.signal=false;
        return result;
      }
      const emphasis=empty();
      for(const event of melody){
        emphasis[event.pc]+=Math.min(event.hold,7)*.003+(event.pause ? .065 : 0);
      }
      const totalEmphasis=Math.max(.35,sum(emphasis));
      const homeNotes=emphasis.map(x=>.13*x/totalEmphasis);
      const strongest=Math.max(...homeNotes);
      if(melody.length>=4 && strongest>=.042 && homeNotes.filter(x=>x>strongest*.72).length===1)
        result.home=homeNotes.indexOf(strongest);
      if(count<10 || heard.length<3)return result;
      const transitions=Math.max(2,sum(returns));
      const ranked=rank(notes,bass,chords.map(x=>x/count),returns.map(x=>x/transitions),homeNotes);
      const top=ranked[0].score;
      if(top<.34){
        if(heard.length>=10){result.heard=[];result.signal=false;result.loud=null}
        return result;
      }
      const margin=top-ranked[1].score;
      // A heuristic evidence indicator, not a probability of correctness.
      const strength=Math.min(1,count/36)*Math.min(1,heard.length/6);
      const ceiling=heard.length>=10 ? .54 : heard.length===3 ? .48 : margin<.12 ? .59 : heard.length===4 ? .65 : .95;
      result.confidence=Math.round(100*Math.min(ceiling,Math.max(0,top-.18)*.66+Math.min(.33,margin*1.8)+.23*strength));
      result.matches=ranked.slice(0,4).map(key=>({...key,fit:Math.round(100*Math.max(0,Math.min(1,key.score)))}));
      return result;
    };
  }
  return {spectrum,rank,session,stream};
})();
