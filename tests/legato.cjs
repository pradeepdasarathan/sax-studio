// Exercise the production player with a deterministic audio clock. All sample
// paths must resolve on disk. No microphone or physical sound output is used.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const code=html.slice(html.indexOf('const samples=new Map();'),html.indexOf('const rootSelect='));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
function setup(horn,bpm,direction,seq,delay=false){
  let timer,decode,playing=false;
  const nodes=[], cues=[], fetched=new Set();
  const controls={horn:{value:horn},bpm:{value:bpm},direction:{value:direction},error:{}};
  const ctx={
    currentTime:0,
    resume:async()=>{},
    decodeAudioData:async data=>data,
    createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}),
    createBufferSource(){
      const v={playbackRate:{},connect(node){return node},start(at,offset){nodes.push({at,offset,v})},stop(t){this.end=t}};
      return v;
    }
  };
  const env={seq,ctx,range,idx:0,timer:null,$:id=>controls[id],
    render:()=>cues.push([env.idx,ctx.currentTime]),scalePlaying:v=>playing=v,
    setTimeout(fn,ms){timer={fn,ms};return 1},clearTimeout(){timer=null},
    async fetch(url){
      assert(fs.existsSync(url),url);
      assert(!fetched.has(url));fetched.add(url);
      return {ok:true,arrayBuffer:()=>delay?new Promise(resolve=>decode=resolve):url};
    }
  };
  vm.runInNewContext(code,env);
  env.walk();
  function tick(){
    const {fn,ms}=timer;
    ctx.currentTime+=ms/1000;
    timer=null;fn();
  }
  return {env,cues,nodes,ctx,controls,tick,done:()=>!timer&&!playing,load:()=>decode('audio')};
}
(async()=>{
  for(const horn of [2,9,14,21])for(const bpm of [30,60,240])for(const dir of ['up','down','both']){
    const notes=range(58,90),s=setup(horn,bpm,dir,notes);
    await flush();
    let ticks=0;
    while(!s.done()&&ticks++<4000)s.tick();
    assert(s.done());
    assert.equal(s.controls.error.textContent,undefined);
    const indices=range(0,32);
    if(dir==='down')indices.reverse();
    if(dir==='both')indices.push(...indices.slice(0,-1).reverse());
    assert.deepEqual(s.cues.map(c=>c[0]),indices);
    assert.equal(s.nodes.length,indices.length);
    s.nodes.forEach(({at,offset,v},i)=>{
      const expected=.035+i*60/bpm;
      assert(Math.abs(s.cues[i][1]-expected)<.006);
      assert(Math.abs(at-expected+(i?.022:0))<1e-6);
      if(i)assert(Math.abs(s.nodes[i-1].v.end-at-.044)<1e-6);
      assert.equal(offset,i?.15:0);
      const pitch=notes[indices[i]]-horn;
      assert.equal(v.buffer,'audio/'+horn+'-'+Math.round(pitch/3)*3+'.mp3');
      assert(Math.abs(12*Math.log2(v.playbackRate.value)+3*Math.round(pitch/3)-pitch)<1e-6);
    });
    assert(Math.abs(s.nodes.at(-1).v.end-(.035+indices.length*60/bpm))<1e-6);
  }
  const pending=setup(14,60,'up',[60],true);
  await flush();pending.env.halt();pending.load();await flush();
  assert.equal(pending.nodes.length,0);
  const running=setup(14,60,'both',[65,67,69]);
  await flush();
  while(running.nodes.length<2)running.tick();
  running.env.halt();
  assert(running.nodes.every(n=>n.v.end<=running.ctx.currentTime+.015));
  assert(running.done());
  console.log('Passed all four horns, 30/60/240 BPM, three directions, ordered cues, phrase endings and Stop during loading or playback');
})().catch(e=>{console.error(e);process.exitCode=1});
