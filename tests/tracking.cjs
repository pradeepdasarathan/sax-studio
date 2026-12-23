// Run with node tests/tracking.cjs. No microphone, browser or audio recordings.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
let now=0;
const values=new Map();
const button={classList:{toggle(_,v){button.live=v}},setAttribute(_,v){button.checked=v}};
const classes={trackPractice:button,horn:{value:'14'},trackingStatus:{}};
const env={
  performance:{now:()=>now},$:id=>classes[id],setTimeout(){},clearTimeout(){},
  document:{dispatchEvent(){}},Event:class {},
  localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},
  patterns:{Major:[0,2,4,5,7,9,11]},scaleRoot:r=>r===7?'G':'C'
};
const {t,d}=vm.runInNewContext(['tracking.js','dashboard.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n')+
  '\n({t:PracticeTracker,d:DailySummary})',env);
const date=new Date(2026,11,18,10,30);
const day=t.localDay(date);
const meta={horn:14,source:'Tuner'};
function play(s,m,start,end,target=null){
  for(let time=start;time<=end;time+=40){
    s.tick(time,false);
    s.pitchFrame(m,time,target);
  }
}
const short=t.session(meta,0,date);
play(short,67,0,14400);
assert.equal(short.finish(14999),null);
assert.equal(t.session(meta,0,date).finish(60000),null);
const session=t.session(meta,0,date);
play(session,66.84,0,1000);
play(session,66.84,1120,2000); // Short dropout
play(session,66.84,2300,2700); // Rearticulation
play(session,65,2800,2880); // Attack too short
play(session,67.02,3100,3500,67);
play(session,67.02,3540,4000,69); // Distinct target
play(session,30,4100,5000); // Outside sax range
session.tick(5100,true);
play(session,69,15100,16100);
const row=session.finish(25000);
assert.equal(row.ms,15000);
assert.equal(row.notes.length,5);
assert.deepEqual([...row.notes[0]],[67,-16,2000,0,null]);
assert.equal(row.notes[3][4],69);
assert.equal(row.day,day);
const scale={root:7,type:'Major'};
const before=new Date(2026,11,17,18,30);
const previous={...row,scale,day:t.localDay(before),at:before.getTime(),notes:[[67,0,400,2,67]]};
const listen={...row,source:'Key Finder',ms:30000,notes:[]};
const free={...row,notes:[[62,-1,310,1,null]]};
const data=d.summarize([free,{...row,scale},listen,previous],date);
assert.equal(data.week[5].ms,15000);
assert.equal(data.week[6].ms,30000);
assert.equal(data.sessions,2);
assert.equal(data.entries.length,3);
assert.equal(data.total,6);
assert.equal(data.scales[0].count,5);
assert.equal(data.scales[0].good,2);
assert.equal(data.scales[0].previous,100);
assert.equal(data.pitches[0].m,62);
assert.equal(data.pitches[1].cents,-7);
assert.equal(data.best,1000);
assert.equal(d.summarize([free,listen],date).scales.length,0);
const wrong={...free,scale,notes:[[66,0,300,3,null],[65,0,300,3,null]]};
assert.equal(d.summarize([wrong],date).scales[0].good,1);

t.init();
assert.equal(t.enabled,false);
t.connect({source:'Tuner'});
now=20000;
t.note(67,now);
assert.equal(button.live,false);
button.onclick(); // Opt in mid-session
assert.equal(button.live,true);
for(let i=0;i<400;i++) {
  now+=40;
  t.tick(now,false);
  t.note(67,now);
}
button.onclick();
assert.equal(t.history(14)[0].ms,16000);
assert.equal(t.history(14)[0].notes.length,1);
assert.equal(button.live,false);
now+=20000;
t.disconnect();
assert.equal(t.history(14).length,1);
button.onclick();
t.init();
assert.equal(t.enabled,true);
for(const horn of [14,2,9,21]) {
  classes.horn.value=String(horn);
  t.connect({source:'Key Finder'});
  t.match('E minor');
  now+=20000;
  t.disconnect();
  t.disconnect();
  const r=t.history(horn)[0];
  assert.equal(r.horn,horn);
  assert.equal(r.concert,'E minor');
  assert.equal(r.notes.length,0);
}
assert.equal(t.history(14).length,2);
assert.equal(t.history(2).length,1);
env.localStorage.setItem=()=>{throw Error('quota')};
t.connect({source:'Key Finder'});
now+=18000;
t.disconnect();
assert.match(classes.trackingStatus.textContent,/Could not save/);
console.log('Tracking thresholds, pitch events, scale scores, daily history, preference, instrument isolation and storage errors passed');

// Timed response needs a sustained matching pitch. Reattacks within a single
// cue count once and a repeated target on a new beat has a separate response.
const timed=t.session({...meta,mode:'beat'},0,date);
for(const [m,begin,cue] of [[65,120,0],[67,420,0],[67,810,0],[67,1060,1000]]){
  for(let i=0;i<5;i++)timed.pitchFrame(m,begin+40*i,67,cue);
}
const measured=timed.finish(18000);
assert.deepEqual(measured.responses.map(r=>[...r]).flat().join(','),'67,420,67,60');
assert.equal(d.summarize([measured],date).pitches[1].response,240);
const steady={...row,scale,notes:[[67,-15,600,4,67],[67,-15,500,6,67],[67,20,400,5,67],[67,20,200,35,67],[69,36,400,2,69]]};
const late={...previous,at:previous.at+1000,notes:[[67,20,480,4,67]]};
const future={...previous,day:'2026-12-19',at:date.getTime()+86400000};
const summary=d.summarize([future,steady,late,previous,listen],date);
assert.equal(summary.scales[0].previous,50);
assert.equal(summary.scales[0].trend.length,2);
assert.equal(summary.pitches[0].spread,5);
assert.equal(summary.pitches[0].response,null);
assert.equal(summary.pitches[0].good,0);
assert.equal(summary.previousPitch,50);
assert.equal(d.focus(summary.pitches).m,67);
assert.equal(d.focus(summary.pitches).verb,'Repeat');
assert.equal(d.focus([{...summary.pitches[0],spread:9}]).verb,'Steady');
assert.equal(d.focus([{...summary.pitches[0],cents:14}]).verb,'Center');
console.log('Passed day comparisons, pitch consistency, cue timing and legacy data');

// Calendar periods pool notes, preserve silent days and keep partial weeks
// within the selected month. The local date stays stable across clock changes.
function sample(y,m,day,cents,spread=5,delay) {
  const at=new Date(y,m-1,day,9);
  return {...meta,at:+at,day:t.localDay(at),scale,ms:30000,
    notes:cents.map(c=>[67,c,500,spread,67]),responses:delay==null?undefined:[[67,delay]]};
}
const dates=[
  sample(2024,2,25,[0]),sample(2024,2,26,[14],9,320),sample(2024,2,26,[0,0,0],3),
  sample(2024,2,29,[-2],5,160),sample(2024,3,1,[15],6),sample(2024,3,4,[9]),
  {...sample(2024,2,26,[0]),source:'Key Finder'}
];
const leap=new Date(2024,1,29);
const week=d.summarize(dates,leap,'week');
assert.equal(week.sessions,4);
assert.equal(week.active,3);
assert.equal(week.entries.length,5);
assert.equal(week.buckets.length,7);
assert.equal(week.buckets[0].metrics.accuracy,75);
assert.equal(week.buckets[1].metrics.accuracy,null);
assert.equal(week.buckets[4].metrics.accuracy,0);
assert.equal(week.metrics.accuracy,67);
assert.equal(week.metrics.spread,4);
assert.equal(week.metrics.time,120000);
assert.equal(week.metrics.response,240);
assert.equal(week.previousPitch,100);
assert.equal(week.scales[0].previous,100);
assert.equal(week.scales[0].count,6);
assert.equal(week.scales[0].trend[0].pct,75);
assert.equal(week.scales[0].trend[1].pct,null);
const feb=d.summarize(dates,leap,'month');
assert.equal(feb.buckets.at(-1).tick,'26–29');
assert.equal(feb.metrics.accuracy,83);
assert.equal(feb.buckets.at(-1).metrics.accuracy,80);
assert.equal(feb.previousPitch,null);
const march=d.summarize(dates,new Date(2024,2,31),'month');
assert.equal(march.previousPitch,83);
assert.equal(march.scales[0].previous,83);
assert.equal(march.buckets[0].tick,'1–3');
assert.equal(march.metrics.response,null);
assert.equal(march.metrics.accuracy,50);
assert.equal(march.buckets.reduce((s,b)=>s+b.keys.size,0),31);
const partial=d.summarize(dates,leap,'week',new Date(2024,1,29,12));
assert.equal(partial.sessions,3);
assert.equal(partial.buckets[4].future,true);
assert.equal(partial.buckets[4].total,0);
const year=d.summarize([sample(2023,12,31,[0]),sample(2024,1,1,[30])],new Date(2024,0,1),'month');
assert.equal(year.previousPitch,100);
assert.equal(year.metrics.accuracy,0);
console.log('Passed week and month trends, gap handling, pooled results and calendar boundaries');
