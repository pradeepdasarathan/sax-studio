// Run with node tests/tuner.cjs from the root of the app.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {reading, wheelNote, tracker, pitchLabel} = runInNewContext(readFileSync('tuner.js','utf8')+'\nTuner');

for (const horn of [14,2,9,21]) {
  for (let m=58; m<=90; m++) {
    for(const a of [430,440,442,450]) {
      for (const cents of [-49,-20,-5,0,10,32,49]) {
        const hz=a*2**((m-horn-69+cents/100)/12);
        const r=reading(69+12*Math.log2(hz/440),horn,a);
        assert.equal(r.written,m);
        assert.equal(r.concert,m-horn);
        assert(r.cents===cents);
        assert(Math.abs(r.hz-hz)<.001);
      }
    }
    for(let pc=0;pc<12;pc++){
      const note=wheelNote(m,pc);
      assert(note>=58 && note<=90 && note%12===pc);
    }
  }
}
const track=tracker(10);
const g={written:67,cents:10};
let result;
for(let t=0;t<=2100;t+=35) result=track(g,t);
assert.equal(result.percent,100);
assert.equal(result.best,2100);
assert.equal(track({...g,written:68},2135).held,0);
assert.equal(track({...g,cents:-11},2170).held,0);
track(null,2205);
result=track(g,2240);
assert.equal(result.held,0);
assert(result.points.at(-1).move);
assert.equal(track(g,3300).held,0);
assert.equal(track(null,11500).points.length,0);
assert.equal(track(null,11501).best,2100);
const t=tracker(5);
t({written:67,cents:6},0);
t({written:67,cents:-5},50);
assert.equal(t({written:67,cents:4},100).percent,50);
console.log('Passed tuner calibration, transposition, reference wheel, holds, scoring and graph expiry');

// The coaching label should resist brief excursions but track sustained changes.
for(const limit of [5,10,20]){
  const label=pitchLabel();
  assert.equal(label(0,limit,0),'center');
  for(let time=40;time<=2000;time+=40)
    assert.equal(label(-limit+4*Math.sin(time/80),limit,time),'center');
  assert.equal(label(null),'center'); // A brief gap cancels the pending change.
  assert.equal(label(-limit-5,limit,2100),'center');
  assert.equal(label(-limit-5,limit,2400),'flat');
  assert.equal(label(limit+3,limit,2500),'flat');
  assert.equal(label(limit+3,limit,2799),'flat');
  assert.equal(label(limit+3,limit,2800),'sharp');
  assert.equal(label(0,limit,2900),'sharp');
  assert.equal(label(0,limit,3200),'center');
}
console.log('Passed pitch label stability at all tolerances');

// A perfectly tuned wrong note cannot replace the target or count as a match.
for(const horn of [14,2,9,21])for(const a of [430,440,442,450]){
  const target=67;
  const hold=tracker(10);
  for(const delta of [-1200,-100,-24,0,22,100,1200]){
    const result=reading(target-horn+12*Math.log2(a/440)+delta/100,horn,a,target);
    assert(result.cents===delta);
    assert.equal(result.written,target+Math.round(delta/100));
    const now=(delta+1200)*20;
    hold(result,now);
    assert.equal(hold(result,now+60).held,delta===0?60:0);
  }
}
const guide=pitchLabel();
assert.equal(guide(-1200,10,0),'below');
assert.equal(guide(1200,10,60),'below');
assert.equal(guide(1200,10,370),'above');
assert.equal(guide(0,10,380),'above');
assert.equal(guide(0,10,700),'center');
console.log('Passed fixed targets, wrong notes and octaves across all four instruments');
