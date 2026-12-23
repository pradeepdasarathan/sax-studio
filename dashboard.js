// Daily microphone summaries are separate from the existing completed-round log.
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
  function summarize(rows,date) {
    const day=localDay(date), start=new Date(date).setHours(0,0,0,0);
    const entries=rows.filter(r=>r.day===day);
    const personal=entries.filter(r=>r.source!=='Key Finder');
    const earlier=rows.filter(r=>r.at<start && r.source!=='Key Finder' && r.notes.length).sort((a,b)=>b.at-a.at);
    const week=Array.from({length:7},(_,i)=>{
      const d=new Date(date);
      d.setDate(d.getDate()+i-6);
      const key=localDay(d);
      return {date:d,ms:sum(rows.filter(r=>r.day===key && r.source!=='Key Finder').map(r=>r.ms))};
    });
    // Compare whole practice days. Never mix unrelated scales or future results.
    const history=new Map(),byNote=new Map();
    let total=0,best=0,inTune=0;
    for(const r of [...personal,...earlier]){
      const name=label(r);
      if(name && r.notes.length){
        if(!history.has(name))history.set(name,new Map());
        const days=history.get(name);
        if(!days.has(r.day))days.set(r.day,{day:r.day,at:r.at,name,root:r.scale.root,type:r.scale.type,good:0,count:0});
        const group=days.get(r.day);
        group.count+=r.notes.length;
        group.good+=score(r);
      }
      if(r.day!==day)continue;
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
    const scales=[...history.values()].map(days=>{
      const recent=[...days.values()].slice(0,5);
      const trend=recent.map(r=>({at:r.at,pct:percent(r.good,r.count),count:r.count})).reverse();
      return {...recent[0],previous:trend.at(-2)?.pct??null,trend,current:days.has(day)};
    });
    const pitches=[...byNote.values()].map(({m,offsets,spreads,responses})=>({
      m,cents:median(offsets),n:offsets.length,good:offsets.filter(c=>Math.abs(c)<=10).length,
      spread:median(spreads),holds:spreads.length,response:median(responses),cues:responses.length
    })).sort((a,b)=>a.m-b.m);
    const previousDay=earlier[0]?.day;
    const previous=earlier.filter(r=>r.day===previousDay).flatMap(r=>r.notes);
    return {entries,week,total,inTune,best,pitches,scales,sessions:personal.length,lastPractice:earlier[0]?.at,
      previousPitch:previous.length?percent(previous.filter(([,c])=>Math.abs(c)<=10).length,previous.length):null};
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
  function scaleRow({name,good,count:n,previous,trend,at,current,root,type}) {
    const pct=percent(good,n);
    const days=trend.map(d=>'<span><b>'+d.pct+'%</b><i style="height:'+Math.max(2,d.pct*.45)+'px"></i>'+shortDate(d.at)+'</span>').join('');
    return `<div class="ds-scale">
      <div><strong>${esc(name)}</strong><span>${change(pct,previous)} <b>${pct}%</b></span></div>
      <div class="ds-gauge"><i style="width:${pct}%"></i>${previous===null?'':'<u style="left:'+previous+'%"></u>'}</div>
      <small>${current?'':shortDate(at)+' · '}${good} of ${n} on target · ${previous===null?'First day':'Was '+previous+'%'}</small>
      <details><summary>Practice history</summary>
        <div class="ds-trend">${days}</div>
        <button data-do="scale-${root}" data-type="${esc(type)}">Practice ${esc(name)} →</button>
      </details></div>`;
  }
  function noteRow({m,cents,n,good,spread,response,holds,cues}) {
    const name=pitch(m);
    return `<details class="ds-pitch">
      <summary class="ds-note ${Math.abs(cents)>10?'ds-out':''}">
        <b>${name}</b><div class="ds-lane" aria-hidden="true"><i style="left:${Math.min(100,Math.max(0,50+2*cents))}%"></i></div>
        <span>${signed(cents)}</span><em>${spread===null?'—':spread+'¢'}</em><em>${response===null?'—':response+' ms'}</em>
      </summary>
      <div class="ds-attempts"><p>${good} of ${n} in tune · ${count(holds,'hold')} · ${count(cues,'timed response')}</p>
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
        <p class="ds-rate"><strong>${pct}% in tune</strong> ${change(pct,data.previousPitch)} ${data.lastPractice?'vs '+shortDate(data.lastPractice):''}</p>
        <p>${data.inTune} of ${data.total} within 10 cents</p>
        <div class="ds-note ds-head"><b>Note</b><span>Intonation</span><em>Steadiness</em><em>Response</em></div>
        ${limited(data.pitches,6,noteRow,'notes')}
        <details class="ds-guide"><summary>How to read these numbers</summary>
          <p>Intonation shows the typical pitch of each written note. A minus sign means flat, a plus sign means sharp. The teal band spans ±10 cents. Tap a note for its attempt count and a drill.</p>
          <p>Steadiness shows how much pitch varies within holds of at least 0.4 seconds. Fewer cents means a steadier pitch.</p>
          <p>Response is the time from a beat to the first sustained matching pitch in new Live Coach “In time” rounds. It includes device delay. A dash means no measurement.</p>
          <p>Each column shows a median. The in-tune percentage counts individual attempts.</p>
        </details>
      </article>
      <article><h3>Scale progress</h3>
        ${data.scales.length ? '<p>Correct notes within 10 cents, compared with the previous day you played each scale.</p>'+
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
      <small>${time} · ${info}</small>${notes}</div><b>${duration(r.ms)}</b></div>`;
  }
  function render(horn,date,minutes) {
    let rows;
    try { rows=PracticeTracker.history(horn); }
    catch { return '<div class="pc-card" role="alert">Cannot read microphone sessions. Check browser storage.</div>'; }
    const data=summarize(rows,date);
    const today=localDay(date)===localDay(new Date());
    const enabled=PracticeTracker.enabled;
    const empty=enabled?'Start the microphone in Tuner or Live Coach. Play for at least 15 seconds, then stop to see your results.':
      'Turn on Track practice in the header to save microphone sessions of 15 seconds or longer on this device.';
    return `<div id="dailySummary">
      <div class="ds-date"><div><small>${date.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</small><h2>Dashboard</h2></div>
        <div><button data-do="date-prev" aria-label="Previous day">‹</button><button data-do="date-today">Today</button>
          <button data-do="date-next" aria-label="Next day" ${today?'disabled':''}>›</button></div></div>
      ${chart(data,minutes)}
      ${data.total?insights(data):'<article><h3>No tracked practice '+(today?'yet':'this day')+'</h3><p>'+empty+'</p>'+
        (data.lastPractice?'<button data-do="last" data-at="'+data.lastPractice+'">View '+shortDate(data.lastPractice)+' →</button>':'')+
        (today?'<button class="on" data-do="'+(enabled?'tuner':'enable')+'">'+(enabled?'Open Tuner →':'Turn on tracking')+'</button>':'')+'</article>'}
      ${data.entries.length?`<article class="ds-log"><details><summary>Session history · ${count(data.entries.length,'session')}</summary>
        ${data.best?'<p>Longest steady note in tune · '+(data.best/1000).toFixed(1)+' s</p>':''}
        ${limited(data.entries,4,log,'sessions')}<small>Key Finder listening is excluded from playing time and pitch scores.</small></details></article>`:''}
      <small>${enabled?'Tracking on':'Tracking off'} · Results stay in this browser. No audio is saved.</small>
    </div>`;
  }
  let date;
  function refresh() {
    const horn=Number($('horn').value);
    $('studio').innerHTML=render(horn,date,Practice.goal(horn));
  }
  function open(root) {
    date=new Date();
    root.innerHTML='<div id="studio"></div>';
    refresh();
    $('studio').onclick=event=>{
      const key=event.target.closest('[data-do]')?.dataset.do;
      if(!key)return;
      if(key.startsWith('date-')) {
        if(key==='date-today')date=new Date();
        else date.setDate(date.getDate()+(key==='date-prev'?-1:1));
        refresh();
        const button=$('studio').querySelector('[data-do="'+key+'"]');
        if(button && !button.disabled)button.focus({preventScroll:true});
        return;
      }
      if(key==='last'){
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
  return {open,refresh,summarize,focus};
})();
