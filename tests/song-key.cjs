// Synthetic spectra cover major/minor keys, overtones, bass, transposition and expiry.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {SongAnalysis:S,SongKey:K}=vm.runInNewContext(['song-analysis.js','song-key.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+'\n;({SongAnalysis,SongKey})');
const major=[[0,4,7],[5,9,12],[7,11,14],[0,4,7],[9,12,16],[2,5,9],[7,11,14],[0,4,7]];
const minor=[[0,3,7],[5,8,12],[7,10,14],[0,3,7],[8,12,15],[5,8,12],[7,11,14],[0,3,7]];
function chord(intervals,root,rate=48000){
  const bins=new Float32Array(8192).fill(-110), spacing=rate/16384;
  const pitches=[intervals[0]-12,...intervals];
  pitches.forEach((offset,i)=>{
    const f=440*2**((48+root+offset-69)/12);
    for(let h=1;h<=5;h++){
      const center=f*h/spacing;
      for(let j=Math.floor(center)-2;j<=Math.ceil(center)+2;j++){
        bins[j]=Math.max(bins[j],-23-3*i-16*Math.log2(h)-5*(j-center)**2);
      }
    }
  });
  return S.spectrum(bins,spacing);
}
function feed(session,root,sequence,rate=48000,t=0){
  let out;
  for(const notes of sequence){
    const frame=chord(notes,root,rate);
    assert(frame);
    for(let i=0;i<10;i++)out=session(frame,t+=120);
  }
  return out;
}
for(const rate of [44100,48000])for(const root of Array.from({length:12},(_,i)=>i)){
  for(const m of [false,true]){
    const state=feed(S.session(20),root,m?minor:major,rate);
    const best=state.matches[0];
    assert(best && best.root===root && best.minor===m,JSON.stringify({root,m,rate,best}));
    assert(state.confidence>0 && state.confidence<100);
    assert.equal(K.relative(K.relative(best)).root,root);
    for(const horn of [14,9,2,21])assert.equal(K.transposed(best,horn).root,(root+horn)%12);
  }
}
assert.equal(S.spectrum(new Float32Array(8192).fill(-Infinity),3),null);
assert.equal(S.spectrum(new Float32Array(8192).fill(-28),3),null);
const mono=S.session(8);
for(let i=0;i<50;i++)assert.equal(mono(chord([0],0),i*120).matches.length,0);
const scan=S.session(8);
assert.equal(feed(scan,0,major).matches[0].root,0);
assert.equal(feed(scan,6,minor,48000,9600).matches[0].root,6);
assert.equal(scan(null,30000).matches.length,0);
const all=S.session(0);
feed(all,7,major);
assert.equal(all(null,999999).matches[0].root,7);
console.log('Passed 24 keys at two sample rates, four transpositions, single tones, silence, key changes and history windows');
