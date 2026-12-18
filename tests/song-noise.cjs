// Deterministic FFT fixtures. Exercise the live path without recording audio.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=vm.runInNewContext(fs.readFileSync('song-analysis.js','utf8')+'\nSongAnalysis');
let seed=122;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const spacing=48000/16384;
function add(a,midi,db){
  const peak=440*2**((midi-69)/12)/spacing;
  for(let i=Math.floor(peak)-2;i<=Math.ceil(peak)+2;i++)a[i]=Math.max(a[i],db-5*(i-peak)**2);
}
for(const kind of ['rumble','transient','noise','hum','drift','fan','fan2','hiss']){
  const scan=S.stream(8);let guesses=0,lit=0,max=0;
  for(let n=0;n<240;n++){
    const db=Float32Array.from({length:640},(_,i)=>-88+random()*19-(kind==='rumble'?16*Math.log10(Math.max(1,i/30)):0));
    if(kind==='transient' && n%3===0)add(db,42+Math.floor(random()*33),-38);
    if(kind==='hum')add(db,35,-55);
    if(kind==='noise')for(let i=0;i<12;i++)db[20+Math.floor(random()*550)]=-66+random()*12;
    if(kind==='drift')for(let i=0;i<12;i++)add(db,44+50*random(),-66+random()*12);
    if(kind.startsWith('fan'))for(let h=1;h<9;h++)add(db,69+12*Math.log2((kind==='fan'?60:50)*h/440),-38-h*3+random()*3);
    if(kind==='hiss')for(let i=0;i<9;i++)add(db,48+42*random(),-66+random()*7);
    let result=scan(db,n*120,spacing);
    if(result.matches.length)guesses++;
    if(result.heard.length>1)lit++;
    max=Math.max(max,result.heard.length);
  }
  assert.equal(guesses,0,kind+' produced a key');
  assert(max<=1,kind+' lit multiple notes');
  console.log(kind,{guesses,lit,max});
}
for(let minor of [false,true]){
  let correct=0,homes=0;
  for(let root=0;root<12;root++){
    const scan=S.stream(8);let t=0,r;
    for(let j=0;j<3;j++){
      const melody=minor?[3,5,8,10,7,2,0]:[9,11,5,2,4,7,0];
      for(let note of melody)for(let n=0;n<(note===0?6:4);n++){
        const db=new Float32Array(640).fill(-94);
        add(db,60+root+note,-68);r=scan(db,t+=120,spacing);
      }
      for(let i=0;i<4;i++)r=scan(new Float32Array(640).fill(-100),t+=120,spacing);
    }
    if(r.home===root)homes++;
    if(r.matches[0]?.root===root&&r.matches[0].minor===minor)correct++;
  }
  assert.equal(correct,12,'Quiet melodies');
  assert.equal(homes,12,'Repeated resolutions');
  console.log({minor,correct,homes});
}

// Identical note counts and durations, with either C or A at each rest.
for(const root of [0,9]){
  const scan=S.session(0);
  let time=0,r;
  for(let pass=0;pass<3;pass++){
    const notes=[0,2,4,5,7,9,11].filter(pc=>pc!==root);
    for(const pc of [...notes,root]){
      const frame={notes:Array(12).fill(0),bass:Array(12).fill(0),loud:pc};
      frame.notes[pc]=1;
      for(let j=0;j<4;j++)r=scan(frame,time+=120);
    }
    for(let j=0;j<4;j++)r=scan(null,time+=120);
  }
  assert.equal(r.home,root);
  assert.equal(r.matches[0]?.root,root);
  assert.equal(r.matches[0]?.minor,root===9);
  assert.equal(r.matches[1]?.root,root===9?0:9);
  assert(r.confidence<65,'Relative keys should remain tentative');
}
