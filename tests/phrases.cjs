// Exercise the actual phrase banks and written-key spelling with a fixed random stream.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const {patterns,fing,Practice}=vm.runInNewContext([
  html.slice(html.indexOf("'use strict';const $="),html.indexOf('\n',html.indexOf('function fing('))),
  html.slice(html.indexOf('function scaleRoot('),html.indexOf('function scaleControls(')),
  fs.readFileSync('practice.js','utf8'),
  '({patterns,fing,Practice})'
].join('\n'));
const {generate,validPhrase,phraseExercise,scaleExercise}=Practice;
let seed=23,combinations=0;
const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
for(const kind of ['melody','arpeggio'])for(const extended of [false,true]){
  const shapes=new Map();
  let prev;
  for(let turn=0;turn<1200;turn++){
    const p=generate(kind,0,'Major',extended,prev,random);
    assert(validPhrase(p));
    assert.notDeepEqual(p.degrees,prev?.degrees);
    assert.equal(p.rhythm.reduce((a,b)=>a+b),12);
    assert.equal(p.rhythm.slice(0,3).reduce((a,b)=>a+b),4);
    assert.equal(p.rhythm.at(-1),2);
    assert([0,7].includes(p.degrees.at(-1)));
    if(kind==='arpeggio'){
      assert.deepEqual([...new Set(p.degrees)].sort(),extended?[0,2,4,6,7]:[0,2,4,7]);
    }else{
      assert.equal(Math.max(...p.degrees)>4,extended);
      assert.equal(p.degrees.at(-2),p.degrees.at(-1)===0?1:6);
      assert(!p.degrees.every((n,i)=>n===i));
    }
    shapes.set(p.degrees.join(),p);
    prev=p;
  }
  assert(shapes.size>=12);
  for(const shape of shapes.values())for(const type of ['Major','Natural minor'])for(let root=0;root<12;root++){
    const saved=JSON.parse(JSON.stringify({...shape,root,type}));
    assert(validPhrase(saved));
    const exercise=phraseExercise(saved);
    const scale=scaleExercise(root,type,'up');
    exercise.notes.forEach((m,i)=>{
      assert.equal(m,scale.notes[saved.degrees[i]]);
      assert.equal(exercise.names[i],scale.names[saved.degrees[i]]);
      assert(m>=58 && m<=90 && Array.isArray(fing(m,false)));
      if(i){
        const leap=Math.abs(m-exercise.notes[i-1]);
        assert(leap>0 && leap<=(kind==='melody'?4:7));
      }
      for(const horn of [14,2,9,21]){
        const sample=3*Math.round((m-horn)/3);
        assert(fs.existsSync('audio/'+horn+'-'+sample+'.mp3'));
      }
    });
    combinations++;
  }
  console.log(kind,extended?'extended':'easy',shapes.size,'patterns');
}
const p=generate('melody');
for(const bad of [{degrees:[12]},{root:-1},{type:'wrong'},{rhythm:[-1]},{kind:'unknown'}])
  assert(!validPhrase({...p,...bad}));
console.log('Passed',combinations,'patterns in written keys, rhythm, shuffle, restoration and sax samples.');
