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
assert(plan('advanced',3,[]).some(d=>d.id==='changes'));

// Reloading should keep the exact music, even when changing duration.
// New days rotate the opening task unless a past result needs review.
const ids=rows=>rows.map(x=>x.id);
const today='2026-12-18',tomorrow='2026-12-19';
for(const [level,lessons] of Object.entries(programs))for(const [lesson,unit] of lessons.entries()){
  for(const horn of [2,9,14,21]){
    const long=dailyPlan(level,lesson,45,[],today,horn);
    const order=ids(long).concat(unit.ids.filter(id=>!ids(long).includes(id)));
    assert.notEqual(long[0].id,dailyPlan(level,lesson,45,[],tomorrow,horn)[0].id);
    for(const minutes of [5,10,15,30,45]){
      const rows=dailyPlan(level,lesson,minutes,[],today,horn);
      assert.deepEqual(rows,dailyPlan(level,lesson,minutes,[],today,horn));
      assert.deepEqual(ids(rows),ids(long).slice(0,rows.length));
      assert.deepEqual(rows.map(x=>x.phrase),long.slice(0,rows.length).map(x=>x.phrase));
      assert(unit.core.every(id=>ids(rows).slice(0,3).includes(id)));
      const finished=new Set([rows[1].id]);
      const next=Practice.shuffleRoutine(unit,order,rows.length,finished,()=>.99);
      assert.equal(next[1],order[1]);
      assert.notDeepEqual(next.slice(0,rows.length),ids(rows));
      assert.deepEqual(next.slice().sort(),order.slice().sort());
      assert(unit.core.every(id=>next.slice(0,3).includes(id)));
      const mix={date:today,order:next,draw:1};
      assert.deepEqual(ids(dailyPlan(level,lesson,minutes,[],today,horn,mix)),next.slice(0,rows.length));
      assert.deepEqual(dailyPlan(level,lesson,minutes,[],tomorrow,horn,mix),dailyPlan(level,lesson,minutes,[],tomorrow,horn));
      assert.equal(Practice.shuffleRoutine(unit,order,rows.length,new Set(ids(rows))),order);
    }
  }
}
const melody=dailyPlan('beginner',1,10,[],today).find(x=>x.id==='melody');
const result={level:'beginner',lesson:1,id:'melody',at:new Date(2026,11,18,12).getTime(),phrase:melody.phrase,complete:true};
const saved={date:today,draw:2,order:programs.beginner[1].ids};
assert.deepEqual(dailyPlan('beginner',1,10,[result],today,14,saved)[1].phrase,melody.phrase);
assert.deepEqual(dailyPlan('beginner',1,10,[],today,14,{...saved,order:['bad']}),dailyPlan('beginner',1,10,[],today));
console.log('Passed',count,'program routines, written ranges, samples, review and lesson isolation');
