// No external scores or sound files required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const {Coach,Practice}=vm.runInNewContext([
  html.slice(html.indexOf("'use strict';const $="),html.indexOf('\n',html.indexOf('function fing('))),
  html.slice(html.indexOf('function scaleRoot('),html.indexOf('function scaleControls(')),
  fs.readFileSync('practice.js','utf8'),fs.readFileSync('coach.js','utf8'),'({Coach,Practice})'
].join('\n'));
const now=new Date(2026,11,30),at=+now-60000;
const options=Coach.settings({tune:0});
const build=rows=>Coach.build(options,'beginner',15,rows,now);
const old={kind:'live',at,notes:[[70,70,27],[70,70,23],[70,70,18]]};
assert(!build([old]).target);
assert(!build([{...old,at:+now},old]).target);
const tuned=build([old,{...old}]);
assert.equal(tuned.target.kind,'tune');
assert.equal(tuned.plan[0].notes[0],70);
assert.equal(tuned.plan.at(-1).quizScale.names[3],'B♭4');
for(const [kind,notes] of [
  ['miss',[[70,69,1]]],['steady',[[70,70,3,17,null,33,2200]]],['change',[[72,72,0],[74,74,3,3,303,0,500]]]
]){
  const rows=[0,1,2].map(i=>({at:at-i*500,notes,mode:'beat',kind:'live'}));
  assert.equal(build(rows).target.kind,kind);
  if(kind==='change'){
    assert.deepEqual(Array.from(build(rows).plan[1].notes.slice(0,2)),[72,74]);
    assert(!build(rows.map(r=>({...r,mode:'wait'}))).target);
  }
}
const take={id:'song',kind:'live',at,complete:true,coachKey:'0/1',mode:'beat',bpm:60,good:9,count:10};
const previous={...take,at:at-86400000};
assert(Coach.progress([take,previous],+now).ready);
for(const other of [take,{...previous,bpm:78},{...previous,mode:'wait'},{...previous,coachKey:'1/1'}])
  assert(!Coach.progress([take,other],+now).ready);
let count=0;
for(let rank=0;rank<9;rank++)for(const [tune] of Coach.tunes.entries())for(const type of Coach.types)for(let root=0;root<12;root++){
  const minutes=[5,10,15,30,45][count%5],level=Object.keys(Practice.programs)[Math.floor(rank/3)];
  const {piece:p,plan,scale}=Coach.build(Coach.settings({tune,root,type,step:Array(3).fill(rank%3)}),level,minutes,[],now);
  assert.equal(plan.reduce((a,d)=>a+d.time,0),minutes);
  assert.equal(p.chords.filter(Boolean).length,8);
  assert.equal(p.notes.at(-1),scale.notes[0]);
  for(let bar=1;bar<=8;bar++)assert.equal(p.rhythm.reduce((s,n,i)=>s+(p.bars[i]===bar?n:0),0),p.meter);
  for(const d of plan){
    assert(d.notes.every(n=>scale.notes.includes(n)&&n>=58&&n<=90),d.title);
    if(d.rhythm)assert.equal(d.rhythm.length,d.notes.length);
    if(d.names)assert.equal(d.names.length,d.notes.length);
  }
  count++;
}
console.log(count,'tune / key / mode / focus combinations, adaptation and progress passed');
