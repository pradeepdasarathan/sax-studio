// Deterministic stress tests. These are synthetic chord sequences, not a field accuracy estimate.
const assert=require('node:assert/strict');
const S=require('node:vm').runInNewContext(require('node:fs').readFileSync('song-analysis.js','utf8')+'\nSongAnalysis');
const inversions=process.argv.includes('--inversions');
const stream=process.argv.includes('--stream');
const spacing=48000/16384;
const session=()=>stream?S.stream(20):S.session(20);
const input=bins=>stream?bins:S.spectrum(bins,spacing);
let seed=inversions?1049:18257;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const chords=[
  {I:[0,4,7],ii:[2,5,9],IV:[5,9,12],V:[7,11,14],vi:[9,12,16]},
  {i:[0,3,7],III:[3,7,10],iv:[5,8,12],V:[7,11,14],v:[7,10,14],VI:[8,12,15],VII:[10,14,17]}
];
const progressions=inversions?[
  ['IV I V vi IV ii V I','vi V IV I ii IV V I','vi IV I V vi IV I V'],
  ['iv i v VI VII iv V i','III iv VII VI iv i v i','VI VII i i VI VII i i']
]:[
  ['I V vi IV I ii V I','I IV vi V I IV V I','I vi IV V I vi IV V'],
  ['i VI III VII i iv V i','i VII VI v i iv V i','i VI III VII i VI III VII']
];
function simulate(offsets,root,{detune=0,bright=false,noise=false}){
  const bins=new Float32Array(640);
  for(let i=0;i<bins.length;i++)bins[i]=(noise?-67:-100)+random()*16;
  const pitches=[offsets[inversions && random()<.35?2:0]-12,...offsets,offsets[Math.floor(3*random())]+12];
  const partials=bright?[-13,-2,0,-9,-6,-16]:[0,-7,-10,-16,-20,-24];
  pitches.forEach((offset,index)=>{
    const note=48+root+offset+(detune+14*random()-7)/100;
    const db=-27-9*random()-(index===4?3:0);
    partials.forEach((gain,i)=>{
      const bin=440*2**((note-69)/12)*(i+1)/spacing;
      for(let j=Math.floor(bin)-2;j<=Math.ceil(bin)+2;j++){
        if(j<bins.length)bins[j]=Math.max(bins[j],db+gain-5*(j-bin)**2);
      }
    });
  });
  if(noise)for(let i=0;i<6;i++)bins[Math.floor(random()*610)]=-55+24*random();
  return input(bins);
}
const cases={clean:{},flat:{detune:-39},sharp:{detune:40},bright:{bright:true},noisy:{noise:true},mixed:{noise:true,bright:true,detune:32}};
let right=0,top3=0,strongMiss=0,total=0;
for(const [name,options] of Object.entries(cases)){
  let hits=0,misses=[0,0,0];
  for(let root=0;root<12;root++)for(let minor=0;minor<2;minor++){
    progressions[minor].forEach((sequence,pattern)=>{
      const listen=session();
      let time=0,result;
      for(const chord of sequence.split(' ')){
        for(let frame=0;frame<5;frame++)result=listen(simulate(chords[minor][chord],root,options),time+=160,spacing);
      }
      const rank=result.matches.findIndex(key=>key.root===root&&+key.minor===minor);
      if(rank===0){hits++;right++}
      else {misses[pattern]++;if(result.confidence>=65)strongMiss++}
      if(rank>=0&&rank<3)top3++;
      total++;
    });
  }
  console.log(name,hits,'/ 72, misses per pair of progressions',misses);
}
console.log({right,top3,strongMiss,total});
assert(right>=(inversions?360:395),'Regression on synthetic chord sequences');
assert(top3>=425,'Expected key missing from alternatives');
assert.equal(strongMiss,0,'Overconfident result on an ambiguous loop');
const silence=session();
for(let i=0;i<160;i++){
  const bins=Float32Array.from({length:640},()=>-66+random()*22);
  const response=silence(input(bins),i*115,spacing);
  assert.equal(response.matches.length,0,'Random broadband noise should not identify a key');
}
