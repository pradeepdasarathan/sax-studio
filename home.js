// Home only reads the existing per-instrument stores. Practice owns all progress.
const CoachHome = (() => {
  const {localDay} = PracticeTracker;
  const dateOf = r => localDay(new Date(r.at));
  const title = s => s[0].toUpperCase()+s.slice(1);
  const playable = m => Number.isInteger(m) && m>=58 && m<=90;
  const dayAt = (now,n) => new Date(now.getFullYear(),now.getMonth(),now.getDate()+n);
  const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

  function soundProfile(rounds,sessions) {
    // A continuous mic session may include several scored exercises. Use one
    // source per Practice day so the same performance never votes twice.
    const rows=rounds.filter(r=>r.kind==='live' && Array.isArray(r.notes)).map(r=>({
      day:dateOf(r),notes:r.notes.filter(n=>Array.isArray(n) && playable(n[0]) &&
        n[0]===n[1] && Number.isFinite(n[2])).map(([m,,c,spread,,,held])=>
        [m,c,Number.isFinite(spread)&&Number.isFinite(held)?held:0,spread,m])
    })).filter(r=>r.notes.length);
    const scoredDays=new Set(rows.map(r=>r.day));
    for(const s of sessions){
      if(s.source==='Practice' && scoredDays.has(s.day))continue;
      rows.push({day:s.day,notes:s.notes.filter(([m,,,,target])=>target===null||m===target)});
    }
    const counts=new Map();
    for(const r of rows)for(const m of new Set(r.notes.map(n=>n[0])))counts.set(m,(counts.get(m)||0)+1);
    const pitches=DailySummary.measure(rows).pitches.filter(p=>p.n>=3 && counts.get(p.m)>=2);
    const advice=pitches.length?DailySummary.focus(pitches):null;
    const focus=advice?.verb==='Hold'?null:advice;
    const strong=pitches.filter(p=>p.m!==focus?.m && p.good/p.n>=.8 && (p.holds<3||p.spread<=5))
      .sort((a,b)=>b.good/b.n-a.good/a.n || b.n-a.n)[0];
    return {strong,focus};
  }

  function nextLesson(state,now){
    const {level,lesson,completed,history,daily}=state;
    const course=Practice.programs[level];
    if(daily){
      const rank=daily.rank+1;
      if(!Coach.skills[rank])return null;
      const matched=history.filter(r=>r.coachKey===daily.key && r.mode==='beat' &&
        r.at>=dayAt(now,-27) && Number.isInteger(r.good) && r.good>=0 && r.good<=r.count);
      const progress=Coach.progress(matched,+now+1);
      if(!progress?.ready)return null;
      const nextLevel=Object.keys(Practice.programs)[Math.floor(rank/3)];
      return {rank,level:nextLevel,label:'Try '+(level===nextLevel?Coach.skills[rank]:title(nextLevel)),
        why:'You matched at least 85% of the timed notes in '+daily.piece.title+' at the same tempo on two days.'};
    }
    if(!completed[lesson])return null;
    const remaining=completed.findIndex(v=>!v);
    if(remaining>=0)return {level,lesson:remaining,label:'Try '+course[remaining].title,
      why:'You finished '+course[lesson].title+'. Here’s another lesson to explore.'};
    const levels=Object.keys(Practice.programs),higher=levels[levels.indexOf(level)+1];
    if(!higher)return null;
    const timed=history.filter(r=>r.kind==='live' && r.level===level && r.complete && r.mode==='beat' &&
      r.at>=dayAt(now,-27) && r.at<=now && r.count>0 && Number.isInteger(r.count) &&
      Number.isInteger(r.good) && r.good>=0 && r.good<=r.count);
    const n=timed.reduce((a,r)=>a+r.count,0),hits=timed.reduce((a,r)=>a+r.good,0);
    const days=new Set(timed.map(dateOf)).size;
    const range=new Set(timed.flatMap(r=>Array.isArray(r.notes)?r.notes.map(n=>n?.[0]).filter(playable):[]));
    if(days<3||n<24||range.size<4||hits/n<.85)return null;
    return {level:higher,lesson:0,label:'Try '+title(higher),
      why:'All lessons complete. You matched '+Math.round(hits/n*100)+'% of timed targets within 20 cents across '+days+' days.'};
  }

  function model(horn,now=new Date()){
    const state=Practice.snapshot(horn,now);
    const {history,checks,daily,unit,plan}=state;
    const recent=r=>r.at>=dayAt(now,-6) && r.at<=now;
    const rounds=history.filter(recent);
    let sessions=[];
    try {sessions=PracticeTracker.history(horn).filter(r=>recent(r)&&r.source!=='Key Finder')}catch{}
    const active=new Set([...rounds,...sessions].map(dateOf));
    const week=Array.from({length:7},(_,i)=>{
      const date=dayAt(now,i-6);
      return {date,played:active.has(localDay(date))};
    });
    const {strong,focus}=soundProfile(rounds,sessions);
    const done=checks.filter(Boolean).length,finished=done===plan.length;
    const partial=done>0&&!finished;
    const exercise=plan[checks.indexOf(false)]||plan[0];
    const review=focus && !partial && !rounds.some(r=>r.id==='review' && dateOf(r)===localDay(now));
    const next=review?Practice.review(focus.m):exercise;
    const quiz=next.id==='quiz';
    const m=quiz||next.memory||next.icon==='ear'?null:next.notes?.[0];
    const note=playable(m)?next.names?.[0]||pitch(m):null;
    const path=daily?.piece.title||unit.title;
    const reason=review?focus.hint:partial?'You’ve finished '+done+' of '+plan.length+' exercises in '+path+'. '+next.hint:
      finished?'You finished '+path+' today. Play another round whenever you’re ready.':
      daily?'Build toward '+path+' in '+daily.scale.title+'. '+next.hint:
      !rounds.length&&!sessions.length?'One short round is a great start. '+next.hint:
      strong?pitch(strong.m)+' is sounding centered. '+next.hint:next.hint;
    const action=review?'Practice '+note:quiz?'Start quiz':partial?'Resume practice':finished?'Repeat routine':'Start practicing';
    return {...state,week,done,finished,strong,focus,next,m,note,path,reason,action,quiz,
      offer:partial?null:nextLesson(state,now),review:!!review};
  }

  const symbol = path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  const check=symbol('M5 12l5 5L20 7');
  const play=symbol('M7 4l12 8-12 8Z');
  const arrow=symbol('M5 12h14m-6-6 6 6-6 6');
  const wave=symbol('M3 10v4m4-7v10m5-14v18m5-15v12m4-8v4');
  function preview(s){
    if(!s.note)return '<div class="ch-mystery">'+(s.quiz?'?':wave)+'<span>'+(s.quiz?'10 questions':'Listen first')+'</span></div>';
    return '<button class="ch-note" data-home="hear" aria-label="Hear written '+esc(s.note)+'">'+
      '<svg class="ch-keys" aria-hidden="true" viewBox="0 0 220 410">'+diagram(fing(s.m,false))+'</svg>'+
      '<span><small>'+(s.next.freeBeats?'Landing note':'First note')+'</small><b>'+esc(s.note)+'</b>'+
      staff([s.m],s.m,s.note)+'<em>'+wave+' Hear note</em></span></button>';
  }
  function pathCard(s){
    const {daily,checks,plan,level,lesson,completed,offer}=s;
    const progress=checks.map((v,i)=>'<i class="'+(v?'done':i===checks.indexOf(false)?'current':'')+
      '" aria-label="'+esc(plan[i].title)+(v?' complete':'')+'" title="'+esc(plan[i].title)+'">'+(v?check:i+1)+'</i>').join('');
    return '<div class="ch-card"><div class="ch-row"><h3>Your path</h3><span class="ch-level">'+title(level)+'</span></div>'+
      '<p>'+(daily?'Adaptive coach · '+esc(daily.skill):'Lesson '+(lesson+1)+' of '+completed.length)+'</p>'+
      '<h4>'+esc(s.path)+'</h4><div class="ch-steps">'+progress+'</div>'+
      '<div class="ch-row ch-caption"><span>'+(s.finished?'Routine complete':s.done+' of '+plan.length+' exercises complete')+
      '</span><span>'+s.minutes+' min plan</span></div>'+
      (offer?'<p>'+esc(offer.why)+'</p><button data-home="lesson">'+esc(offer.label)+arrow+'</button>':'')+'</div>';
  }
  function feedback(s){
    const {strong,focus}=s;
    return '<div class="ch-card"><div class="ch-row"><h3>Your sound</h3><span>Last 7 days</span></div>'+
      (strong?'<div class="ch-insight"><b>'+pitch(strong.m)+'</b><div><strong>Right on pitch</strong><p>'+strong.good+' of '+strong.n+' within 10 cents.</p></div></div>':'')+
      (focus?'<div class="ch-insight ch-focus"><b>'+pitch(focus.m)+'</b><div><strong>Next focus</strong><p>'+
        esc(s.review?'Listen to the reference, then match it with a relaxed breath.':focus.hint)+'</p></div></div>':'')+
      (!strong&&!focus?'<div class="ch-empty">'+wave+'<div><strong>Find your steady notes</strong><p>Play the same note a few times across two mic rounds. You’ll see which notes are settling in.</p></div></div>':'')+'</div>';
  }
  function activity(s){
    const count=s.week.filter(d=>d.played).length;
    const days=s.week.map(({date,played},i)=>'<span class="'+(played?'done ':'')+(i===6?'today':'')+
      '" aria-label="'+date.toDateString()+(played?', practiced':'')+'"><small>'+date.toLocaleDateString('en',{weekday:'short'})+
      '</small><i>'+(played?check:date.getDate())+'</i></span>').join('');
    return '<div class="ch-card ch-week"><div><h3>Last 7 days</h3><p>'+(count?count+' practice day'+(count===1?'':'s'):'A little playing counts.')+
      '</p></div><div class="ch-days">'+days+'</div><button data-home="dashboard">Dashboard '+arrow+'</button></div>';
  }
  function songs(){
    return '<div class="ch-card ch-songs">'+symbol('M9 17V5l11-3v13M9 9l11-3M9 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M20 15a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0')+
      '<div><h3>Explore songs</h3><p>Find a score or bring a favorite from Files.</p></div>'+
      '<button data-home="browse">Browse scores</button><button data-home="import">Import MusicXML</button></div>';
  }
  function open(root){
    const now=new Date(),s=model(Number($('horn').value),now);
    const kicker=s.review?'Tone check':s.finished?'Routine complete':s.done?'Up next':'Start here';
    const date=now.toLocaleDateString('en',{weekday:'long',month:'short',day:'numeric'});
    root.innerHTML='<div id="coachHome"><div class="ch-row ch-heading"><h2>Today</h2><span>'+date+'</span></div>'+
      '<div class="ch-hero"><div class="ch-intro"><div class="ch-kicker">'+kicker+' · '+(s.review?'3 long tones':s.next.time+' min')+'</div>'+
      '<h3>'+esc(s.next.title)+'</h3><p>'+esc(s.reason)+'</p></div>'+preview(s)+
      '<div class="ch-actions"><button data-home="begin" class="on">'+play+esc(s.action)+'</button>'+
      '<button data-home="routine">View routine</button><small>'+(s.quiz?'Tap to answer · No mic':'Mic on start · Four-beat count-in')+'</small></div></div>'+
      '<div class="ch-grid">'+pathCard(s)+feedback(s)+'</div>'+activity(s)+songs()+'</div>';
    $('coachHome').onclick=e=>{
      const key=e.target.closest('[data-home]')?.dataset.home;
      if(key==='hear'){halt();sound(s.m)}
      if(key==='browse'||key==='import'){
        navigateToTab('Key Finder');
        root.querySelector('[data-page="melody"]').click();
        root.querySelector('[data-hm="'+key+'"]').click();
        return;
      }
      if(key==='routine')navigateToTab('Practice');
      if(key==='dashboard')navigateToTab('Dashboard');
      if(key==='begin')navigateToTab('Practice',{homeAction:s.review?'review':'start',m:s.m});
      if(key==='lesson'&&s.offer)navigateToTab('Practice',{homeAction:s.daily?'skill':'lesson',...s.offer});
    };
  }
  // Standalone apps can be left open between days or while another tab practices.
  function refresh(){
    if(!document.hidden && $('coachHome'))open($('extra'));
  }
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('storage',e=>{
    if(e.key?.startsWith('sax.practice.')||e.key?.startsWith('sax.sessions.'))refresh();
  });
  return {model,open};
})();
