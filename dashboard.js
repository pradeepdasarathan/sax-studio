// Microphone summaries are separate from the existing completed-round log.
const DailySummary = (() => {
  const {localDay,duration} = PracticeTracker;
  const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const count = (n,label) => n+' '+label+(n===1?'':'s');
  const sum = values => values.reduce((a,b)=>a+b,0);
  const percent = (good,total) => Math.round(100*good/total);
  const signed = cents => (cents>0?'+':cents<0?'−':'')+Math.abs(cents)+'¢';
  const label = r => {
    const s=r.scale;
    if (!s || !Object.hasOwn(patterns,s.type) || !Number.isInteger(s.root) || s.root<0 || s.root>11) return '';
    const name = ['Dorian','Mixolydian'].includes(s.type) ? s.type : s.type.toLowerCase();
    return scaleRoot(s.root,s.type)+' '+name;
  };
  function score(r) {
    return r.notes.filter(([m,c,,,target])=>{
      const matches = target===null ? patterns[r.scale.type].includes((m-r.scale.root)%12) : target===m;
      return matches && Math.abs(c)<=10;
    }).length;
  }
  function median(values) {
    if(!values.length)return null;
    const sorted=[...values].sort((a,b)=>a-b), n=sorted.length;
    return Math.round((sorted[n>>1]+sorted[(n-1)>>1])/2);
  }
  // Use local calendar dates so a clock change never shifts a session to a
  // different bar. Weeks start on Monday. Month bars stop at the month edges.
  function shift(date,n) {
    return new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12);
  }
  function startOf(date,unit) {
    if(unit==='month')return shift(date,1-date.getDate());
    return shift(date,unit==='week'?-(date.getDay()+6)%7:0);
  }
  function step(date,unit,n) {
    if(unit==='month')return new Date(date.getFullYear(),date.getMonth()+n,1,12);
    return shift(date,(unit==='week'?7:1)*n);
  }
  function span(date,unit) {
    const start=startOf(date,unit),end=step(start,unit,1),keys=new Set();
    for(let d=start;d<end;d=shift(d,1))keys.add(localDay(d));
    return {start,end,keys};
  }
  function addScale(group,r,name) {
    group??={name,root:r.scale.root,type:r.scale.type,day:r.day,at:r.at,good:0,count:0};
    group.count+=r.notes.length;
    group.good+=score(r);
    return group;
  }
  // Pool individual attempts, so a short session has the same weight per
  // note as a long one. Keep absent timing and steadiness readings separate.
  function measure(rows) {
    const scales=new Map(),byNote=new Map();
    let total=0,best=0,inTune=0;
    for(const r of rows){
      const name=label(r);
      if(name && r.notes.length)scales.set(name,addScale(scales.get(name),r,name));
      for(const [m,c,ms,spread] of r.notes){
        total++;
        if(Math.abs(c)<=10){
          inTune++;
          if(spread<=5)best=Math.max(best,ms);
        }
        if(!byNote.has(m))byNote.set(m,{m,offsets:[],spreads:[],responses:[]});
        const group=byNote.get(m);
        group.offsets.push(c);
        if(ms>=400)group.spreads.push(spread);
      }
      if(Array.isArray(r.responses))for(const pair of r.responses){
        if(!Array.isArray(pair))continue;
        const [m,delay]=pair;
        if(Number.isFinite(delay)&&delay>=0)byNote.get(m)?.responses.push(delay);
      }
    }
    const notes=[...byNote.values()];
    const pitches=notes.map(({m,offsets,spreads,responses})=>({
      m,cents:median(offsets),n:offsets.length,good:offsets.filter(c=>Math.abs(c)<=10).length,
      spread:median(spreads),holds:spreads.length,response:median(responses),cues:responses.length
    })).sort((a,b)=>a.m-b.m);
    const metrics={accuracy:total?percent(inTune,total):null,spread:median(notes.flatMap(n=>n.spreads)),
      response:median(notes.flatMap(n=>n.responses)),time:rows.length?sum(rows.map(r=>r.ms)):null};
    return {pitches,scales,total,best,inTune,metrics,sessions:rows.length,active:new Set(rows.map(r=>r.day)).size};
  }
  const scaleRate=s=>s?percent(s.good,s.count):null;
  function dailyScales(rows,day) {
    const history=new Map();
    for(const r of rows){
      const name=label(r);
      if(!name||!r.notes.length)continue;
      if(!history.has(name))history.set(name,new Map());
      const days=history.get(name);
      days.set(r.day,addScale(days.get(r.day),r,name));
    }
    return [...history.values()].map(days=>{
      const recent=[...days.values()].slice(0,5);
      const trend=recent.map(r=>({at:r.at,pct:scaleRate(r),count:r.count})).reverse();
      return {...recent[0],previous:trend.at(-2)?.pct??null,trend,current:days.has(day)};
    });
  }
  function summarize(rows,date,unit='day',now=new Date()) {
    const {start,end,keys}=span(date,unit);
    const midnight=new Date(start).setHours(0,0,0,0);
    const entries=rows.filter(r=>keys.has(r.day)&&r.at<=+now).sort((a,b)=>b.at-a.at);
    const personal=entries.filter(r=>r.source!=='Key Finder');
    const earlier=rows.filter(r=>r.at<midnight && r.at<=+now &&
      r.source!=='Key Finder' && r.notes.length).sort((a,b)=>b.at-a.at);
    const data={...measure(personal),entries,unit,start,lastPractice:earlier[0]?.at};
    if(unit==='day'){
      const week=Array.from({length:7},(_,i)=>{
        const d=shift(date,i-6),key=localDay(d);
        return {date:d,ms:sum(rows.filter(r=>r.day===key&&r.source!=='Key Finder').map(r=>r.ms))};
      });
      const previous=earlier.filter(r=>r.day===earlier[0]?.day).flatMap(r=>r.notes);
      return {...data,week,scales:dailyScales([...personal,...earlier],localDay(date)),
        previousPitch:previous.length?percent(previous.filter(([,c])=>Math.abs(c)<=10).length,previous.length):null};
    }
    const prior=span(step(start,unit,-1),unit);
    const previous=measure(earlier.filter(r=>prior.keys.has(r.day)));
    const buckets=[];
    for(let d=start;d<end;d=shift(d,1)){
      if(unit==='week'||d.getDay()===1||!buckets.length)buckets.push({first:d,keys:new Set()});
      const bucket=buckets.at(-1);
      bucket.keys.add(localDay(d));
      bucket.last=d;
    }
    for(const bucket of buckets){
      const {first,last}=bucket;
      bucket.tick=unit==='week'?first.toLocaleDateString(undefined,{weekday:'short'}):
        first.getDate()+(first===last?'':'–'+last.getDate());
      bucket.future=first>shift(now,0);
      Object.assign(bucket,measure(personal.filter(r=>bucket.keys.has(r.day))));
    }
    const scales=[...data.scales.values()].map(s=>({...s,current:true,unit,previous:scaleRate(previous.scales.get(s.name)),
      trend:buckets.map(b=>({tick:b.tick,pct:scaleRate(b.scales.get(s.name))}))}));
    return {...data,buckets,scales,previousPitch:previous.metrics.accuracy,previous:previous.metrics};
  }
  function chart(data,goal) {
    const ms=data.week[6].ms, remaining=goal*60000-ms;
    const peak=Math.max(1,...data.week.map(d=>d.ms));
    const bars=data.week.map(({date,ms})=>{
      const title=date.toLocaleDateString(undefined,{weekday:'long'})+' · '+duration(ms);
      return `<div title="${title}" aria-label="${title}"><i style="height:${ms?Math.max(3,104*ms/peak):0}px"></i>${date.toLocaleDateString(undefined,{weekday:'narrow'})}</div>`;
    }).join('');
    return `<article class="ds-hero">
      <div class="ds-ring"><svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="88" fill="none" stroke="#303e5d" stroke-width="13"/>
        <circle cx="100" cy="100" r="88" fill="none" stroke="#f5c56b" stroke-linecap="round" stroke-width="13" pathLength="100" stroke-dasharray="${Math.min(100,ms/(600*goal))} 100" transform="rotate(-90 100 100)"/></svg>
        <div><strong>${duration(ms)}</strong>of ${goal} min</div></div>
      <div class="ds-stats"><h3>Mic practice</h3>${count(data.sessions,'session')} · ${count(data.total,'note')}
        <b>${remaining>0?duration(Math.ceil(remaining/1000)*1000)+' to your goal':'Daily goal reached'}</b></div>
      <div class="ds-chart"><div>Last 7 days <b>${duration(sum(data.week.map(d=>d.ms)))}</b></div>
        <div class="ds-bars">${bars}</div></div>
    </article>`;
  }
  const shortDate=at=>new Date(at).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  function change(pct,previous) {
    if(previous===null)return '';
    const diff=pct-previous;
    return '<span class="ds-delta '+(diff<0?'ds-down':'')+'">'+(diff===0?'Even':(diff>0?'+':'−')+Math.abs(diff)+' pts')+'</span>';
  }
  const metricNames={accuracy:'In tune',spread:'Steadiness',response:'Response',time:'Time'};
  const metricHelp={
    accuracy:'Notes within 10 cents of center. Higher is better.',
    spread:'Pitch variation during holds of at least 0.4 seconds. Lower is steadier.',
    response:'Time from the beat to a sustained match in Live Coach “In time”, including device delay.',
    time:'Tracked playing time excludes Key Finder listening.'
  };
  function reading(key,value) {
    if(value===null)return '—';
    if(key==='time'){
      const minutes=Math.floor(value/60000);
      return minutes<60?duration(value):Math.floor(minutes/60)+'h '+minutes%60+'m';
    }
    return value+({accuracy:'%',spread:'¢',response:' ms'})[key];
  }
  function periodChart(data) {
    const {unit,buckets,metrics,previous}=data;
    const interval=unit==='week'?'day':'week';
    const peak=metric==='accuracy'?100:Math.max(1,...buckets.map(b=>b.metrics[metric]??0));
    const choices=Object.entries(metricNames).map(([key,name])=>
      `<button data-do="metric-${key}" aria-pressed="${key===metric}">${name}<b>${reading(key,metrics[key])}</b></button>`).join('');
    const bars=buckets.map(({first,last,tick,metrics,future})=>{
      const value=metrics[metric],v=reading(metric,value);
      const title=shortDate(first)+(first===last?'':' – '+shortDate(last))+' · '+(value===null?'No data':v);
      return `<button data-do="bucket" data-at="${+first}" aria-label="${title}" title="${title}" ${future?'disabled':''}>
        <span>${future?'':v}</span><i style="height:${value===null?0:Math.max(2,94*value/peak)}px"></i><span>${tick}</span></button>`;
    }).join('');
    const comparison=previous[metric]===null?'':`<span>Previous ${unit} <b>${reading(metric,previous[metric])}</b></span>`;
    return `<article class="ds-period">
      <div class="ds-period-title"><h3>Practice trends</h3><span>${count(data.active,'day')} played · ${count(data.sessions,'session')} · ${count(data.total,'note')}</span></div>
      <div class="ds-metrics" role="group" aria-label="Trend metric">${choices}</div>
      <div class="ds-context"><b>${metricNames[metric]} by ${interval}</b>${comparison}</div>
      <div class="ds-columns" role="group" aria-label="${metricNames[metric]} trend">${bars}</div>
      <p>${metricHelp[metric]} ${unit==='month'?'Weeks include only days in this month. ':''}Tap a bar to open that ${interval}.</p>
    </article>`;
  }
  function trendBars(trend,key='accuracy') {
    const max=key==='accuracy'?100:Math.max(1,...trend.map(d=>d.value??0));
    return '<div class="ds-trend">'+trend.map(({pct,value=pct,at,tick})=>
      `<span><b>${reading(key,value)}</b><i style="height:${value===null?0:Math.max(2,value*45/max)}px"></i>${tick||shortDate(at)}</span>`
    ).join('')+'</div>';
  }
  function scaleRow({name,good,count:n,previous,trend,at,current,root,type,unit='day'}) {
    const pct=percent(good,n);
    return `<div class="ds-scale">
      <div><strong>${esc(name)}</strong><span>${change(pct,previous)} <b>${pct}%</b></span></div>
      <div class="ds-gauge"><i style="width:${pct}%"></i>${previous===null?'':'<u style="left:'+previous+'%"></u>'}</div>
      <small>${current?'':shortDate(at)+' · '}${good} of ${n} on target · ${previous===null?(unit==='day'?'First day':'No prior '+unit+' data'):'Was '+previous+'%'}</small>
      <details><summary>Practice history</summary>
        ${trendBars(trend)}
        <button data-do="scale-${root}" data-type="${esc(type)}">Practice ${esc(name)} →</button>
      </details></div>`;
  }
  function noteRow({m,cents,n,good,spread,response,holds,cues},buckets) {
    const name=pitch(m),key=metric==='time'?'accuracy':metric;
    return `<details class="ds-pitch">
      <summary class="ds-note ${Math.abs(cents)>10?'ds-out':''}">
        <b>${name}</b><div class="ds-lane" aria-hidden="true"><i style="left:${Math.min(100,Math.max(0,50+2*cents))}%"></i></div>
        <span>${signed(cents)}</span><em>${spread===null?'—':spread+'¢'}</em><em>${response===null?'—':response+' ms'}</em>
      </summary>
      <div class="ds-attempts"><p>${good} of ${n} in tune · ${count(holds,'hold')} · ${count(cues,'timed response')}</p>
        ${buckets?'<small>'+metricNames[key]+'</small>'+trendBars(buckets.map(b=>{
          const note=b.pitches.find(p=>p.m===m);
          const value=note && key==='accuracy'?percent(note.good,note.n):note?.[key]??null;
          return {tick:b.tick,value};
        }),key):''}
        <button data-do="review-${m}">Practice ${name} →</button></div>
    </details>`;
  }
  function limited(list,max,render,noun) {
    return list.slice(0,max).map(render).join('')+(list.length>max?
      '<details><summary>Show '+(list.length-max)+' more '+noun+'</summary>'+list.slice(max).map(render).join('')+'</details>':'');
  }
  function focus(pitches) {
    const repeated=pitches.filter(p=>p.n>=3);
    const worst=(items,metric)=>items.reduce((a,b)=>metric(a)>=metric(b)?a:b);
    const pitchIssue=repeated.length && worst(repeated,p=>Math.abs(p.cents));
    const inconsistent=repeated.length && worst(repeated,p=>1-p.good/p.n);
    const sustained=pitches.filter(p=>p.holds>=3);
    const unstable=sustained.length && worst(sustained,p=>p.spread);
    const timed=pitches.filter(p=>p.cues>=3);
    const slow=timed.length && worst(timed,p=>p.response);
    if(pitchIssue && Math.abs(pitchIssue.cents)>10){
      const {m,cents,n}=pitchIssue;
      return {m,verb:'Center',hint:'Typically '+Math.abs(cents)+' cents '+(cents<0?'flat':'sharp')+' across '+n+' attempts. Match the reference, then hold for four beats.'};
    }
    if(unstable && unstable.spread>5)
      return {m:unstable.m,verb:'Steady',hint:'Pitch varied by about '+unstable.spread+' cents during holds. Sustain one even tone through all four beats.'};
    if(inconsistent && inconsistent.good/inconsistent.n<.8)
      return {m:inconsistent.m,verb:'Repeat',hint:inconsistent.good+' of '+inconsistent.n+' attempts were in tune. Aim for three centered notes in a row.'};
    if(timed.length>1 && slow.response>median(timed.map(p=>p.response))+80)
      return {m:slow.m,verb:'Time',hint:'Your typical response was '+slow.response+' ms after the cue. Choose In time and prepare your breath before the beat.'};
    const p=worst(pitches,p=>-p.n);
    return {m:p.m,verb:'Hold',hint:'Try three long tones, each for four beats. Keep the pitch within 10 cents of center.'};
  }
  function insights(data) {
    const {m,verb,hint}=focus(data.pitches),name=pitch(m);
    const pct=percent(data.inTune,data.total);
    return `<div class="ds-cols">
      <article class="ds-pitches"><h3>Pitch by note</h3>
        <p class="ds-rate"><strong>${pct}% in tune</strong> ${change(pct,data.previousPitch)} ${data.previousPitch===null?'':'vs '+(data.unit==='day'?shortDate(data.lastPractice):'previous '+data.unit)}</p>
        <p>${data.inTune} of ${data.total} within 10 cents</p>
        <div class="ds-note ds-head"><b>Note</b><span>Intonation</span><em>Steadiness</em><em>Response</em></div>
        ${limited(data.pitches,6,p=>noteRow(p,data.buckets),'notes')}
        <details class="ds-guide"><summary>How to read these numbers</summary>
          <p>Intonation shows the typical pitch of each written note. A minus sign means flat, a plus sign means sharp. The teal band spans ±10 cents. Tap a note for its attempt count and a drill.</p>
          <p>Steadiness shows how much pitch varies within holds of at least 0.4 seconds. Fewer cents means a steadier pitch.</p>
          <p>Response is the time from a beat to the first sustained matching pitch in new Live Coach “In time” rounds. It includes device delay. A dash means no measurement.</p>
          <p>Each column shows a median. The in-tune percentage counts individual attempts.</p>
        </details>
      </article>
      <article><h3>Scale progress</h3>
        ${data.scales.length ? '<p>Correct notes within 10 cents, compared with the previous '+(data.unit==='day'?'day you played each scale':data.unit)+'.</p>'+
          limited(data.scales,3,scaleRow,'scales') :
          '<p>Choose a written scale in Tuner or play one with Live Coach to compare days.</p><button data-do="drill-scale">Practice a scale →</button>'}
      </article></div>
      <article class="ds-tip"><svg viewBox="0 0 220 410" aria-label="${name} fingering">${diagram(fing(m,false))}</svg>
        <div><small>NEXT PRACTICE</small><h3>${verb} your ${name}</h3>
        <p>${hint}</p></div>
        <button class="on" data-do="review-${m}">Practice ${name} →</button></article>`;
  }
  function log(r) {
    const time=new Date(r.at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    const title=r.source==='Key Finder' ? (r.concert?'Concert '+r.concert:'No confirmed key') :
      r.title || label(r) || 'Free play';
    const tuned=r.notes.filter(([,c])=>Math.abs(c)<=10).length;
    const info=r.source==='Key Finder'?'Listening only':count(r.notes.length,'note')+(r.notes.length?' · '+percent(tuned,r.notes.length)+'% in tune':'')+(r.bpm?' · '+Number(r.bpm)+' bpm':'');
    const notes=r.notes.length ? `<details><summary>Notes played</summary>
      <div class="ds-events" tabindex="0" aria-label="Written notes in playing order">
      ${r.notes.map(([m,c,ms])=>pitch(m)+' ('+signed(c)+', '+(ms/1000).toFixed(1)+' s)').join(' · ')}</div></details>` : '';
    return `<div class="pc-log"><div><strong>${r.source} · ${esc(title)}</strong>
      <small>${unit==='day'?'':shortDate(r.at)+' · '}${time} · ${info}</small>${notes}</div><b>${duration(r.ms)}</b></div>`;
  }
  const dateValue=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  function heading(date,unit) {
    const now=new Date(),start=startOf(date,unit),current=+start===+startOf(now,unit);
    const text=unit==='day'?date.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):
      unit==='week'?shortDate(start)+' – '+shortDate(shift(start,6)):
      date.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    const controls=['day','week','month'].map(u=>
      `<button data-do="unit-${u}" aria-pressed="${u===unit}">${u[0].toUpperCase()+u.slice(1)}</button>`).join('');
    return `<div class="ds-date">
      <div><small>${text}</small><h2>Dashboard</h2></div>
      <div class="pc-switch ds-units" role="group" aria-label="Time period">${controls}</div>
      <div class="ds-navigation"><button data-do="date-prev" aria-label="Previous ${unit}">‹</button>
        <button data-do="date-today">${unit==='day'?'Today':'This '+unit}</button>
        <button data-do="date-next" aria-label="Next ${unit}" ${current?'disabled':''}>›</button>
        <label class="ds-calendar" title="Go to date"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10H21M8 2V8M16 2V8"/></svg>
        <input type="date" aria-label="Go to date" value="${dateValue(date)}" max="${dateValue(now)}"></label>
      </div></div>`;
  }
  // Quiz answers are written-note recognition, independent of mic tracking.
  function quizStats(rows,date,unit,data) {
    const {start,keys}=span(date,unit);
    const dated=rows.map(r=>({...r,day:localDay(new Date(r.at))}));
    const selected=dated.filter(r=>keys.has(r.day)).sort((a,b)=>b.at-a.at);
    const previousKeys=span(step(start,unit,-1),unit).keys;
    const earlier=dated.filter(r=>previousKeys.has(r.day));
    const rate=list=>list.length?percent(sum(list.map(r=>r.good)),sum(list.map(r=>r.count))):null;
    const buckets=unit==='day'?data.week.map(({date})=>({keys:new Set([localDay(date)]),
      tick:date.toLocaleDateString(undefined,{weekday:'short'})})):data.buckets;
    const trend=buckets.map(b=>({tick:b.tick,pct:rate(dated.filter(r=>b.keys.has(r.day)))}));
    const misses=new Map();
    for(const r of selected){
      if(!Array.isArray(r.attempts))continue;
      const scale=r.quizScale&&Practice.quizExercise(r.quizScale.root,r.quizScale.type).quizScale;
      for(const pair of r.attempts){
        if(!Array.isArray(pair))continue;
        const [m,choice]=pair;
        if(Number.isInteger(m)&&m>=58&&m<=90&&Number.isInteger(choice)&&choice>=0&&choice<12&&m%12!==choice){
          const written=scale?.names[scale.notes.indexOf(m)]||pitch(m);
          misses.set(written,(misses.get(written)||0)+1);
        }
      }
    }
    const review=[...misses].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([written,n])=>written+' × '+n);
    const latestScale=selected[0]?.quizScale;
    const scale=latestScale&&Practice.quizExercise(latestScale.root,latestScale.type).quizScale;
    return {scale,rounds:selected.length,latest:selected[0]?.good,good:sum(selected.map(r=>r.good)),
      total:sum(selected.map(r=>r.count)),accuracy:rate(selected),previous:rate(earlier),trend,review};
  }
  function quizCard(q,unit) {
    if(!q.rounds&&!q.trend.some(b=>b.pct!==null))return '';
    const score=q.rounds?`<div class="ds-rate"><strong>${q.accuracy}% correct</strong>
      ${q.previous===null?'':change(q.accuracy,q.previous)+' vs previous '+unit}</div>
      <p>${q.good} of ${q.total} correct · ${count(q.rounds,'quiz round')} · Latest ${q.latest}/10${q.scale?' · '+esc(q.scale.title):''}</p>`:
      '<p>No quizzes on this day.</p>';
    return `<article class="ds-quiz"><div><h3>Fingering quiz</h3>${score}
      ${q.review.length?'<p>Missed notes · '+q.review.join(' · ')+'</p>':''}</div>
      <div><small>${unit==='day'?'Last 7 days':unit==='week'?'Daily accuracy':'Weekly accuracy'}</small>${trendBars(q.trend)}</div>
      <button data-do="quiz" ${q.scale?'data-root="'+q.scale.root+'" data-type="'+esc(q.scale.type)+'"':''}>Take quiz →</button></article>`;
  }
  function coachCard(horn){
    const summary=Practice.coachSummary(horn);
    if(!summary)return '';
    const {next,progress}=summary;
    const scores=progress?.recent.map(r=>Math.round(100*r.good/r.count)+'%').reverse();
    return `<article class="ds-coach"><h3>Adaptive coach</h3>
      ${progress?`<p>${esc(progress.latest.title)} · ${esc(progress.latest.scaleName)} · ${progress.latest.bpm} bpm</p>
      <strong>${scores.join(' → ')} in tune</strong>
      <small>Last completed take per practice day at this key, tempo, focus and mode.</small>
      ${progress.ready?'<p>Two days at 85% or higher. Try the next focus or a faster tempo.</p>':''}`:''}
      <p>Tomorrow · ${esc(next.piece.title)} · ${esc(next.scale.title)}</p>
      ${next.target?`<small>${esc(next.target.reason)}</small>`:''}
      <button data-do="coachHome">Open today’s coach →</button></article>`;
  }
  function render(horn,date,minutes) {
    let rows;
    try { rows=PracticeTracker.history(horn); }
    catch { return '<div class="pc-card" role="alert">Cannot read microphone sessions. Check browser storage.</div>'; }
    const data=summarize(rows,date,unit);
    const quizzes=quizStats(Practice.quizHistory(horn),date,unit,data);
    const today=+data.start===+startOf(new Date(),unit);
    const enabled=PracticeTracker.enabled;
    const empty=enabled?'Start the microphone in Tuner or Live Coach. Play for at least 15 seconds, then stop to see your results.':
      'Turn on Track practice in the header to save microphone sessions of 15 seconds or longer on this device.';
    return `<div id="dailySummary">
      ${heading(date,unit)}
      ${!data.total?quizCard(quizzes,unit):''}
      ${unit==='day'?chart(data,minutes):periodChart(data)}
      ${data.total?quizCard(quizzes,unit):''}
      ${data.total?insights(data):'<article><h3>No mic practice '+(today?'yet':'this '+unit)+'</h3><p>'+empty+'</p>'+
        (data.lastPractice?'<button data-do="last" data-at="'+data.lastPractice+'">View '+shortDate(data.lastPractice)+' →</button>':'')+
        (today?'<button class="on" data-do="'+(enabled?'tuner':'enable')+'">'+(enabled?'Open Tuner →':'Turn on tracking')+'</button>':'')+'</article>'}
      ${today?coachCard(horn):''}
      ${data.entries.length?`<article class="ds-log"><details><summary>Session history · ${count(data.entries.length,'session')}</summary>
        ${data.best?'<p>Longest steady note in tune · '+(data.best/1000).toFixed(1)+' s</p>':''}
        ${limited(data.entries,4,log,'sessions')}<small>Key Finder listening is excluded from playing time and pitch scores.</small></details></article>`:''}
      <small>${enabled?'Tracking on':'Tracking off'} · Results stay in this browser. No audio is saved.</small>
    </div>`;
  }
  let date,unit='day',metric='accuracy';
  function refresh() {
    const horn=Number($('horn').value);
    $('studio').innerHTML=render(horn,date,Practice.goal(horn));
  }
  function open(root) {
    date=new Date();
    unit='day';
    metric='accuracy';
    root.innerHTML='<div id="studio"></div>';
    refresh();
    $('studio').onchange=event=>{
      if(!event.target.matches('.ds-calendar input')||!event.target.value||!event.target.validity.valid)return;
      date=new Date(event.target.value+'T12:00:00');
      refresh();
    };
    $('studio').onclick=event=>{
      const key=event.target.closest('[data-do]')?.dataset.do;
      if(!key)return;
      if(key==='coachHome')return navigateToTab('Practice',{coachHome:true});
      if(key==='quiz'){
        const {root,type}=event.target.closest('[data-do]').dataset;
        return navigateToTab('Practice',Practice.quizExercise(Number(root),type));
      }
      if(key==='bucket'){
        date=new Date(Number(event.target.closest('[data-at]').dataset.at));
        unit=unit==='month'?'week':'day';
        refresh();
        $('studio').querySelector('.ds-units [aria-pressed=true]').focus();
        return;
      }
      if(key.startsWith('date-')||key.startsWith('unit-')||key.startsWith('metric-')) {
        if(key.startsWith('unit-'))unit=key.slice(5);
        else if(key.startsWith('metric-'))metric=key.slice(7);
        else if(key==='date-today')date=new Date();
        else {
          const next=step(startOf(date,unit),unit,key==='date-prev'?-1:1);
          date=+next===+startOf(new Date(),unit)?new Date():next;
        }
        refresh();
        const button=$('studio').querySelector('[data-do="'+key+'"]');
        if(button && !button.disabled)button.focus({preventScroll:true});
        return;
      }
      if(key==='last'){
        unit='day';
        date=new Date(Number(event.target.closest('[data-at]').dataset.at));
        return refresh();
      }
      if(key.startsWith('scale-')){
        const type=event.target.closest('[data-type]').dataset.type;
        return navigateToTab('Practice',Practice.scaleExercise(Number(key.slice(6)),type,'up','scale'));
      }
      if(key==='enable')return $('trackPractice').click();
      if(key==='tuner')navigateToTab('Tuner');
      if(key==='drill-scale')navigateToTab('Practice',Practice.scaleExercise(0,'Major','up','scale'));
      if(key.startsWith('review-'))navigateToTab('Practice',Practice.review(Number(key.slice(7))));
    };
    window.scrollTo(0,0);
  }
  return {open,refresh,summarize,measure,focus,quizStats};
})();
