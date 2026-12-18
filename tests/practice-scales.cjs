// Check the shared written scales and the reference sample for each instrument.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const {patterns,make,fing}=vm.runInNewContext([
  html.slice(html.indexOf("'use strict';const $="),html.indexOf('\n',html.indexOf('function fing('))),
  html.slice(html.indexOf('function scaleRoot('),html.indexOf('function scaleControls(')),
  fs.readFileSync('practice.js','utf8'),
  '({patterns,make:Practice.scaleExercise,fing})'
].join('\n'));

for(let root=0;root<12;root++)for(const type of Object.keys(patterns)){
  const up=make(root,type,'up'),down=make(root,type,'down'),both=make(root,type,'both');
  assert.equal(up.notes[0],60+root);
  assert.equal(up.notes.at(-1),72+root);
  assert.deepEqual(down.notes,up.notes.slice().reverse());
  assert.deepEqual(down.names,up.names.slice().reverse());
  assert.deepEqual(both.notes,up.notes.concat(down.notes.slice(1)));
  assert.deepEqual(both.names,up.names.concat(down.names.slice(1)));
  up.notes.forEach((m,i)=>{
    const [,letter,signs,octave]=up.names[i].match(/^([A-G])([♯♭]*)(\d)$/);
    const offset=[0,2,4,5,7,9,11]['CDEFGAB'.indexOf(letter)];
    const alteration=signs.length*(signs.includes('♯')?1:-1);
    assert.equal(12*(1+Number(octave))+offset+alteration,m);
    assert(Array.isArray(fing(m,false)));
    for(const horn of [2,9,14,21]){
      const base=3*Math.round((m-horn)/3);
      assert(fs.existsSync('audio/'+horn+'-'+base+'.mp3'));
    }
  });
}
assert.equal(make(6,'Natural minor','up').names.join(' '),'F♯4 G♯4 A4 B4 C♯5 D5 E5 F♯5');
assert.equal(make(0,'Major','up','scale').beats,2);
assert.equal(make(9,'Natural minor','both','repeat').icon,'ear');
console.log('Passed all 12 written roots, '+Object.keys(patterns).length+' scale types, three directions and four sample libraries');
