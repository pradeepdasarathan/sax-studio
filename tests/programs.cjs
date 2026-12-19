// Run from the project directory with node tests/programs.cjs.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const {Practice,fing}=vm.runInNewContext([
  html.slice(html.indexOf("'use strict';const $="),html.indexOf('\n',html.indexOf('function fing('))),
  html.slice(html.indexOf('function scaleRoot('),html.indexOf('function scaleControls(')),
  fs.readFileSync('practice.js','utf8'),
  '({Practice,fing})'
].join('\n'));
const {programs,dailyPlan}=Practice;
assert.deepEqual(Object.keys(programs),['beginner','intermediate','advanced']);
let count=0;
for(const [level,lessons] of Object.entries(programs)){
  assert.equal(lessons.length,4);
  for(const [lesson,unit] of lessons.entries()){
    assert(unit.bpm>=30&&unit.bpm<=180);
    if(lesson)assert(unit.bpm>=lessons[lesson-1].bpm);
    for(const minutes of [5,10,15,30,45]){
      const plan=dailyPlan(level,lesson,minutes,[],'today');
      assert.equal(plan.reduce((s,x)=>s+x.time,0),minutes);
      assert.equal(new Set(plan.map(x=>x.id)).size,plan.length);
      assert.equal(plan.length,({5:3,10:5,15:6,30:7,45:8})[minutes]);
      for(const d of plan){
        assert(d.title&&d.hint&&d.icon);
        if(d.id==='quiz')continue;
        assert(d.notes.length>0&&d.beats>=1);
        if(d.phrase)assert(Practice.validPhrase(d.phrase));
        if(d.names)assert.equal(d.names.length,d.notes.length);
        for(const m of d.notes){
          assert(m>=58&&m<=89&&Array.isArray(fing(m,false)));
          for(const horn of [2,9,14,21]){
            const base=Math.round((m-horn)/3)*3;
            assert(fs.existsSync('audio/'+horn+'-'+base+'.mp3'));
          }
        }
      }
      count++;
    }
  }
}
const take={at:1,kind:'live',level:'intermediate',lesson:0,id:'thirds',good:1,count:5};
const plan=(level,lesson,history)=>dailyPlan(level,lesson,5,history,'today');
assert.equal(plan('intermediate',0,[take])[0].id,'thirds');
assert.equal(plan('intermediate',1,[take])[0].review,false);
assert.equal(plan('advanced',0,[take])[0].review,false);
assert.equal(plan('intermediate',0,[{...take,good:5},take])[0].review,false);
assert.equal(plan('beginner',0,[{at:1,kind:'live',id:'scale',good:1,count:5}])[0].id,'scale');
assert.equal(plan('advanced',3,[])[2].id,'changes');
console.log('Passed',count,'program routines, written ranges, samples, review and lesson isolation');
