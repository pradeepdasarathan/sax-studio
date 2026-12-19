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
  function summarize(rows,date) {
    const day = localDay(date);
    const entries = rows.filter(r=>r.day===day);
    const personal = entries.filter(r=>r.source!=='Key Finder');
    const week = Array.from({length:7},(_,i)=>{
      const d=new Date(date);
      d.setDate(d.getDate()+i-6);
      const key=localDay(d);
      return {date:d,ms:sum(rows.filter(r=>r.day===key && r.source!=='Key Finder').map(r=>r.ms))};
    });
    const start = new Date(date).setHours(0,0,0,0);
    const scales=new Map(), byNote=new Map();
    let total=0, best=0;
    for (const r of personal) {
      const name=label(r);
      if (name && r.notes.length) {
        if (!scales.has(name)) {
          const prev=rows.find(p=>p.at<start && p.source!=='Key Finder' && p.notes.length && label(p)===name);
          scales.set(name,{name,good:0,count:0,previous:prev?percent(score(prev),prev.notes.length):null});
        }
        const group=scales.get(name);
        group.count+=r.notes.length;
        group.good+=score(r);
      }
      for (const [m,c,ms,spread] of r.notes) {
        total++;
        if (spread<=5 && Math.abs(c)<=10) best=Math.max(best,ms);
        if (!byNote.has(m)) byNote.set(m,[]);
        byNote.get(m).push(c);
      }
    }
    const pitches = [...byNote].map(([m,offsets])=>{
      offsets.sort((a,b)=>a-b);
      const n=offsets.length;
      const cents=Math.round((offsets[n>>1]+offsets[(n-1)>>1])/2);
      return {m,cents,n};
    }).sort((a,b)=>a.m-b.m);
    return {entries,week,total,best,pitches,scales:[...scales.values()],sessions:personal.length};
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
  function scaleRow({name,good,count:n,previous}) {
    const pct=percent(good,n), first=previous===null;
    return `<div class="ds-scale">
      <div><strong>${esc(name)}</strong><span>${first?'First day':previous+'% →'} <b>${pct}%</b></span></div>
      <div class="ds-gauge" title="${good} of ${n} notes"><i style="width:${pct}%;${!first&&pct<previous?'background:#f5c56b':''}"></i>
        ${first?'':'<u style="left:'+previous+'%"></u>'}</div></div>`;
  }
  function noteRow({m,cents,n}) {
    return `<div class="ds-note ${Math.abs(cents)>10?'ds-out':''}" title="${count(n,'note')}">
      <b>${pitch(m)}</b><div class="ds-lane"><i style="left:${Math.min(100,Math.max(0,50+2*cents))}%"></i></div>
      <span>${signed(cents)}</span></div>`;
  }
  function limited(list,max,render,noun) {
    return list.slice(0,max).map(render).join('')+(list.length>max?
      '<details><summary>Show '+(list.length-max)+' more '+noun+'</summary>'+list.slice(max).map(render).join('')+'</details>':'');
  }
  function insights(data,today) {
    const issue=data.pitches.reduce((a,b)=>Math.abs(a.cents)>=Math.abs(b.cents)?a:b);
    const {m,cents}=issue, name=pitch(m), off=Math.abs(cents)>10;
    const hint=off ? 'Your '+name+' was about '+Math.abs(cents)+' cents '+(cents<0?'flat':'sharp')+'.' :
      'Each note’s typical pitch was within 10 cents.';
    return `<div class="ds-cols">
      <article><h3>Scale progress</h3>
        ${data.scales.length ? '<p>Notes on target within 10 cents</p><small>Previous session → '+(today?'Today':'Selected day')+'</small>'+
          limited(data.scales,3,scaleRow,'scales') :
          '<p>Free play counts toward pitch and time. Choose a written scale in Tuner or play one with Live Coach to compare sessions.</p><button data-do="drill-scale">Practice a scale →</button>'}
      </article>
      <article><h3>Pitch by note</h3><p>Typical pitch for each written note</p>
        <div class="ds-markers"><span>Flat</span><span>In tune</span><span>Sharp</span></div>
        ${limited(data.pitches,6,noteRow,'notes')}
      </article></div>
      <article class="ds-tip"><svg viewBox="0 0 220 410" aria-label="${name} fingering">${diagram(fing(m,false))}</svg>
        <div><small>NEXT PRACTICE</small><h3>${off?'Tune':'Hold'} your ${name}</h3>
        <p>${hint}<br>Hold it for four beats and aim for the center.</p></div>
        <button class="on" data-do="review-${m}">Practice ${name} →</button></article>`;
  }
  function log(r) {
    const time=new Date(r.at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    const title=r.source==='Key Finder' ? (r.concert?'Concert '+r.concert:'No confirmed key') :
      r.title || label(r) || 'Free play';
    const info=r.source==='Key Finder'?'Listening only':count(r.notes.length,'note')+(r.bpm?' · '+Number(r.bpm)+' bpm':'');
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
      ${data.total?insights(data,today):'<article><h3>No tracked practice '+(today?'yet':'this day')+'</h3><p>'+empty+'</p>'+
        (today?'<button class="on" data-do="'+(enabled?'tuner':'enable')+'">'+(enabled?'Open Tuner →':'Turn on tracking')+'</button>':'')+'</article>'}
      ${data.entries.length?`<article class="ds-log"><h3>Microphone sessions</h3>
        ${data.best?'<p>Longest steady note in tune · '+(data.best/1000).toFixed(1)+' s</p>':''}
        ${limited(data.entries,4,log,'sessions')}<small>Key Finder listening is excluded from playing time and pitch scores.</small></article>`:''}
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
      if(key==='enable')return $('trackPractice').click();
      if(key==='tuner')navigateToTab('Tuner');
      if(key==='drill-scale')navigateToTab('Practice',Practice.scaleExercise(0,'Major','up','scale'));
      if(key.startsWith('review-'))navigateToTab('Practice',Practice.review(Number(key.slice(7))));
    };
    window.scrollTo(0,0);
  }
  return {open,refresh,summarize};
})();
