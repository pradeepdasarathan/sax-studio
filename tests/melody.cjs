const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const code=['song-analysis.js','melody.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const M=vm.runInNewContext(code+'\nMelody',{
  pitch:m=>names[m%12]+(Math.floor(m/12)-1),
  patterns:{Major:[0,2,4,5,7,9,11],'Natural minor':[0,2,3,5,7,8,10]}
});
function hum(events,bpm){
  const frames=[];
  let time=0;
  for(const [m,n] of events){
    const end=time+n*30000/bpm;
    for(let t=time;t<end;t+=32){
      frames.push({time:t,midi:m===null?null:m+.36*Math.sin(t/45)});
    }
    time=end;
  }
  return M.transcribe(frames,bpm);
}
const phrase=[[48,2],[50,1],[52,1],[null,2],[55,4],[53,2],[50,2],[48,2]];
for(const bpm of [50,80,120,150]){
  const events=hum(phrase,bpm);
  assert.deepEqual(Array.from(events,e=>[e.m,e.n]),phrase);
  const key=M.suggestion(events,14);
  assert.equal(key.root,2);
  assert.equal(key.type,'Major');
  for(const offset of [2,9,14,21]){
    const {notes}=M.transpose(events,offset);
    assert(notes.every((m,i)=>m===null?events[i].m===null:
      m>=58&&m<=90&&(m-offset-events[i].m)%12===0));
    const bars=M.measures(events,notes);
    assert.equal(bars.length,2);
    assert(bars.every(bar=>bar.reduce((n,e)=>n+e.n,0)===8));
    assert(bars[0].at(-1).to && bars[1][0].from);
    const score=M.xml(bars,bpm,offset);
    for(const value of ['<rest/>','<tie type="start"/>','<tie type="stop"/>',
      '<chromatic>-'+offset%12+'</chromatic>','<per-minute>'+bpm+'</per-minute>'])assert(score.includes(value));
  }
}
assert.equal(hum([[null,8]],80).length,0);
assert.equal(M.transcribe([{time:0,midi:60},{time:32,midi:60}],100).length,0);
assert.equal(hum([[60,2],[null,1],[60,2]],100).length,3);
assert.equal(M.suggestion(hum([[60,3],[62,1]],80),2),null);
assert.equal(M.transpose([{m:40},{m:90}],14).folded,true);
assert.equal(M.transpose([{m:null}],14).shift,0);
assert.equal(M.measures([{n:1280}],[60]).length,160);
for(const file of ['melody.js','melody.css']){
  assert(html.includes(file)&&fs.readFileSync('sw.js','utf8').includes('./'+file));
}
console.log('Passed hum timing, silence, rests, ties, four transpositions, MusicXML, suggestions and offline manifest');
// A held note stays on the trail once. A new attack after silence repeats it.
const live=M.capture(80);
for(let t=0;t<=900;t+=30)live.add(t,48+.32*Math.sin(t/48));
assert.equal(live.stable.length,1);
for(let t=1080;t<=1450;t+=30)live.add(t,48);
for(let t=1500;t<=1950;t+=30)live.add(t,50);
assert.deepEqual(Array.from(live.stable,s=>s.m),[48,48,50]);
assert.deepEqual(Array.from(live.score().filter(e=>e.m!==null),e=>e.m),[48,48,50]);
const short=hum([[48,2],[50,2],[52,2],[55,2]],80);
for(const offset of [2,9,14,21]){
  const choices=M.matches(short,offset);
  assert(choices.length>=2&&choices.length<=3);
  for(const c of choices){
    assert.equal(c.root,(c.concert+offset)%12);
    assert.equal(c.count,4);
  }
}
assert.equal(M.matches(Array.from({length:12},(_,i)=>({m:48+i,n:1})),14).length,0);
console.log('Passed live trail, repeat articulation, scale alternatives and ambiguity checks');
