// No package install needed. Run with node tests/practice.cjs from the project root.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {detector, summarize} = vm.runInNewContext(
  fs.readFileSync('listening.js','utf8')+'\n'+fs.readFileSync('practice.js','utf8')+
  '\n;({detector:Listening.detector, summarize:Practice.summarize})'
);
for (const rate of [44100,48000,96000]) {
  const detect=detector(rate);
  const length=Math.ceil(rate*.075);
  assert.equal(detect(new Float32Array(length)),null);
  let seed=91;
  const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5);
  assert.equal(detect(Float32Array.from({length},noise)),null);
  for (let midi=37;midi<=88;midi++) {
    for(const offset of [0,.18,-.28]) {
      const hz=440*2**((midi+offset-69)/12);
      const signal=Float32Array.from({length},(_,i)=>{
        const t=2*Math.PI*hz*i/rate;
        return .18*Math.sin(t)+.28*Math.sin(2*t)+.04*Math.cos(3*t)+.005*noise();
      });
      const p=detect(signal);
      assert(p && Math.abs(p.midi-midi-offset)<.06,JSON.stringify({rate,hz,p}));
    }
  }
}
const line=(m,n)=>Array.from({length:n},(_,i)=>({t:i*35,m}));
const correct=summarize(67,line(67.18,28),1000);
assert.equal(correct.heard,67);
assert.equal(correct.offset,18);
assert.equal(correct.spread,0);
assert.equal(summarize(67,line(66,20),1000).heard,66);
assert.equal(summarize(67,[],1000).missing,true);
assert.equal(summarize(67,line(67,2),1000).missing,true);
assert.equal(summarize(67,[{t:0,m:67},{t:300,m:67},{t:600,m:67}],1000).missing,true);
assert(summarize(67,line(67,20).map((p,i)=>({...p,m:p.m-i*.018})),1000).drift < -20);
console.log('Passed pitch, silence, noise and note summaries');
