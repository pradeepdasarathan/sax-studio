// Run with node tests/tuner.cjs from the root of the app.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {reading, wheelNote, tracker} = runInNewContext(readFileSync('tuner.js','utf8')+'\nTuner');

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
