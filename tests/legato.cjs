// Exercise the production player with a deterministic audio clock. All sample
// paths must resolve on disk. No microphone or physical sound output is used.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const code=html.slice(html.indexOf('const samples=new Map();'),html.indexOf('const rootSelect='));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
function setup(horn,bpm,direction,seq,delay=false,rhythm=null){
  let timer,decode,playing=false;
  const nodes=[], cues=[], fetched=new Set(), rooms=[], convolvers=[];
  const controls={horn:{value:horn},bpm:{value:bpm},direction:{value:direction},error:{}};
  const ctx={
    currentTime:0,sampleRate:1000,destination:{},
    createBuffer(channels,n){
      const data=Array.from({length:channels},()=>new Float32Array(n));
      rooms.push(data);
      return {getChannelData:i=>data[i]};
    },
    createConvolver(){
      const room={connect(node){return node}};
      convolvers.push(room);
      return room;
    },
    createBiquadFilter:()=>({frequency:{},connect(node){return node}}),
    resume:async()=>{},
    decodeAudioData:async data=>({path:data,duration:data.includes('vcsl')?49:25.5,sampleRate:1000,getChannelData:()=>new Float32Array(49000)}),
    createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){}},outputs:[],connect(node){this.outputs.push(node);return node}}),
    createBufferSource(){
      const v={playbackRate:{},connect(node){this.level=node;return node},start(at,offset){nodes.push({at,offset,v})},stop(t){this.end=t}};
      return v;
    }
  };
  const env={seq,ctx,range,tab:'Scales',idx:0,timer:null,$:id=>controls[id],
    render:()=>cues.push([env.idx,ctx.currentTime]),scalePlaying:v=>playing=v,
    setTimeout(fn,ms){timer={fn,ms};return 1},clearTimeout(){timer=null},
    async fetch(url){
      assert(fs.existsSync(url),url);
      assert(!fetched.has(url));fetched.add(url);
      return {ok:true,arrayBuffer:()=>delay?new Promise(resolve=>decode=resolve):url};
    }
  };
  const {offsets,tuning}=vm.runInNewContext(code+'\n;({offsets:sampleOffsets,tuning:Tuning})',env);
  if(rhythm){
    playing=true;
    env.playPhrase(seq,i=>rhythm[i]*60/bpm,i=>cues.push([i,ctx.currentTime]),()=>{playing=false});
  }else env.walk();
  function tick(){
    const {fn,ms}=timer;
    ctx.currentTime+=ms/1000;
    timer=null;fn();
  }
  return {env,cues,nodes,ctx,controls,tick,offsets,tuning,rooms,convolvers,done:()=>!timer&&!playing,load:()=>decode('audio')};
}
(async()=>{
  // At this simulated sample rate each frame is one millisecond.
  const phrase=setup(14,60,'up',[69]);
  await flush();
  const [left,right]=phrase.rooms[0];
  assert.notDeepEqual(left,right);
  for(const channel of [left,right]){
    assert.equal(channel.findIndex(v=>v!==0),21);
    assert(Math.abs(Math.hypot(...channel)-.19)<1e-6);
    assert(Math.hypot(...channel.slice(600))<.003);
  }
  while(!phrase.done())phrase.tick();
  assert(Math.abs(phrase.ctx.currentTime-1.035)<.006);
  const input=phrase.nodes[0].v.level.outputs[0];
  assert(input.outputs.includes(phrase.convolvers[0]));
  assert.equal((await phrase.env.sound(69)).level.outputs[0],input);
  assert.equal(phrase.convolvers.length,1);
  phrase.env.halt();
  for(const tab of ['Fingerings','Scales','Range','Key Finder','Practice','Tuner']){
    phrase.env.tab=tab;
    const count=phrase.convolvers.length;
    const source=await phrase.env.sound(69);
    if(tab==='Tuner'){
      assert.equal(source.level.outputs[0],phrase.ctx.destination);
      assert.equal(phrase.convolvers.length,count);
    }else{
      assert(source.level.outputs[0].outputs.includes(phrase.convolvers[count]));
    }
    phrase.env.halt();
  }
  assert.equal(phrase.rooms.length,1);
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
      if(horn===14){
        const anchors=[46,48,50,52,54,58,60,62,64,66,70,72,74,76];
        const slot=Math.floor(offset/3.5),concert=notes[indices[i]]-horn;
        assert.equal(v.buffer.path,'audio/vcsl-tenor-vibrato.mp3');
        assert(Math.abs(anchors[slot]-concert)<=2);
        assert(Math.abs(v.playbackRate.value-2**((concert-anchors[slot])/12))<1e-6);
        assert(v.loop&&v.loopStart>slot*3.5&&v.loopEnd<slot*3.5+3.3);
        return;
      }
      const anchor=2*Math.round(notes[indices[i]]/2);
      assert.equal(offset,(anchor-58)*.75+(i?.15:0));
      assert(v.loop&&v.loopEnd<=(anchor-58)*.75+1.4);
      assert.equal(v.buffer.path,'audio/mtg-'+horn+'-p.mp3');
      assert(Math.abs(v.playbackRate.value-2**((notes[indices[i]]-anchor)/12))<1e-6);
    });
    assert(Math.abs(s.nodes.at(-1).v.end-(.035+indices.length*60/bpm))<1e-6);
  }
  for(const horn of [2,9,14,21])for(const bpm of [30,60,180]){
    const rhythm=[1,2,1,1,1,2,2,2];
    const s=setup(horn,bpm,'up',[60,62,64,67,65,64,62,60],false,rhythm);
    await flush();
    for(let n=0;!s.done()&&n<500;n++)s.tick();
    assert(s.done());
    assert.equal(s.nodes.length,rhythm.length);
    let expected=.035;
    s.nodes.forEach(({at},i)=>{
      assert.equal(s.cues[i][0],i);
      assert(Math.abs(s.cues[i][1]-expected)<.006);
      assert(Math.abs(at-expected+(i?.022:0))<1e-6);
      if(i)assert(Math.abs(s.nodes[i-1].v.end-at-.044)<1e-6);
      expected+=rhythm[i]*60/bpm;
    });
    assert(Math.abs(s.nodes.at(-1).v.end-(.035+12*60/bpm))<1e-6);
  }
  // Check every sampled anchor, including alto 81 retained for compatibility.
  const settings=setup(14,60,'up',[67]);
  await flush();
  const {env,tuning,offsets}=settings;
  assert.equal(tuning.a,440);
  assert.equal(offsets[14].cents[3],3.46);
  assert.equal(offsets[21].cents[0],22.89);
  const files=fs.readdirSync('audio').filter(f=>/^\d+.*\.mp3$/.test(f));
  assert.equal(files.length,46);
  for(const file of files){
    const [h,base]=file.slice(0,-4).split('-').map(Number);
    const {first,cents}=offsets[h];
    assert(Number.isFinite(cents[(base-first)/3]));
  }
  for(const horn of [2,9,14,21])for(const m of range(58,90)){
    settings.controls.horn.value=horn;
    tuning.a=440;
    const original=await env.sampleFor(m);
    for(const a of [430,442,450]){
      tuning.a=a;
      const sample=await env.sampleFor(m);
      assert.equal(sample.buffer,original.buffer);
      assert.equal(sample.buffer.path,'audio/mtg-'+horn+'-p.mp3');
      assert(Math.abs(sample.rate/original.rate-a/440)<1e-9);
      assert(Math.abs(tuning.offset-12*Math.log2(a/440))<1e-9);
    }
  }
  for(const horn of [2,9,14,21]){
    settings.controls.horn.value=horn;
    const strong=await env.sampleFor(70,true);
    assert.equal(strong.buffer.path,'audio/mtg-'+horn+'-f.mp3');
    const old=await env.legacySample(70,horn);
    assert(old.buffer.path.startsWith('audio/'+horn+'-'));
  }
  settings.controls.horn.value=14;
  // Gnossienne No. 1 goes from a quiet written A4 to a forte A4 after
  // a rest. Keep the pitch and player across dynamics and articulations.
  const quiet=await env.phraseSample(69,{level:.417});
  assert.equal(quiet.buffer.path,'audio/vcsl-tenor-vibrato.mp3');
  for(const style of [{level:1.067,strong:true},{gate:.5},{gate:.91,strong:true},undefined]){
    const sample=await env.phraseSample(69,style);
    assert.equal(sample.buffer,quiet.buffer);
    assert.equal(sample.start,quiet.start);
    assert.equal(sample.rate,quiet.rate);
  }
  for(const horn of [2,9,21]){
    settings.controls.horn.value=horn;
    assert.equal((await env.phraseSample(69,{strong:true})).buffer.path,'audio/mtg-'+horn+'-f.mp3');
  }
  const fallback=setup(14,60,'up',[69]);
  await flush();
  fallback.nodes[0].v.buffer.duration=10; // incomplete vibrato bank
  for(const strong of [false,true])
    assert.equal((await fallback.env.phraseSample(69,{strong})).buffer.path,'audio/mtg-14-p.mp3');
  assert(fs.readFileSync('sw.js','utf8').includes('audio/vcsl-tenor-vibrato.mp3'));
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
