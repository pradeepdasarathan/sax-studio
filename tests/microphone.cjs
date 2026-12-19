// Run with node tests/microphone.cjs. No device permissions or dependencies.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

let frame, request, amplitude=0, output;
const track=()=>({readyState:'live',stop(){this.readyState='ended'}});
const stream=t=>({getAudioTracks:()=>[t],getTracks:()=>[t]});
const retry={hidden:true}, label={}, bar={firstElementChild:{style:{}},setAttribute(_,n){this.value=n}};
const row={querySelector:s=>s==='strong'?label:bar};
const node=()=>({connect(){},disconnect(){}});
class AudioContext {
  state='running';
  sampleRate=48000;
  async resume(){}
  async close(){this.state='closed'}
  createMediaStreamSource(){return node()}
  createGain(){return output={...node(),gain:{value:1}}}
  createAnalyser(){return {
    ...node(),
    get frequencyBinCount(){return this.fftSize/2},
    getFloatTimeDomainData(x){
      for(let i=0;i<x.length;i++)x[i]=amplitude*Math.sin(2*Math.PI*220*i/48000);
    },
    getFloatFrequencyData(x){x.fill(-90)}
  }}
}
const env={
  ctx:null,window:{AudioContext},performance:{now:()=>0},
  navigator:{mediaDevices:{getUserMedia:options=>request(options)}},
  document:{getElementById:id=>id==='testRetry'?retry:row},
  requestAnimationFrame:f=>{frame=f},cancelAnimationFrame:()=>{frame=null}
};
const mic=runInNewContext(readFileSync('listening.js','utf8')+'\nListening',env);
const meter=mic.levelMeter('test');

(async()=>{
  const first=track(),second=track(),late=track();
  let value,error;
  const start=options=>mic.start(meter.show,x=>value=x,msg=>error=msg,{meter,...options});
  request=({audio})=>{
    assert.equal(audio,true);
    return stream(first);
  };
  await start();
  frame(100);
  assert.equal(meter.state,'Checking');
  frame(1600);
  assert.equal(meter.state,'No signal');
  assert(retry.hidden);
  assert.equal(bar.value,0);
  amplitude=.003;
  frame(1800);
  assert.equal(meter.state,'Quiet');
  assert(retry.hidden);
  assert(bar.value>0);
  assert.equal(value,null);
  amplitude=.1;
  frame(2000);
  assert.equal(meter.state,'Active');
  assert(Math.abs(value.hz-220)<1);
  first.muted=true;
  frame(2200);
  assert.equal(meter.state,'Paused');
  assert.equal(value,null);
  assert(!retry.hidden);
  first.muted=false;
  frame(2300);
  assert(retry.hidden);
  const original=env.ctx;
  request=({audio})=>{
    assert.equal(audio,true);
    return stream(second);
  };
  await start({spectrum:true});
  assert.equal(first.readyState,'ended');
  assert.equal(original.state,'closed');
  assert.notEqual(original,env.ctx);
  assert.equal(output.gain.value,0);
  frame(2500);
  assert.equal(meter.state,'Active');
  assert.equal(value[0],-90);
  env.ctx.state='interrupted';
  frame(2800);
  assert.equal(meter.state,'Paused');
  assert.equal(value[0],-Infinity);
  assert(!retry.hidden);
  assert.equal(error,undefined);
  second.onended();
  assert.match(error,/disconnected/);
  assert.equal(frame,null);
  // Returning from Key Finder to Live Coach should also open a fresh input.
  const prior=env.ctx,coach=track();
  request=({audio})=>{
    assert.equal(audio,true);
    return stream(coach);
  };
  await start();
  assert.equal(prior.state,'closed');
  assert.notEqual(env.ctx,prior);
  assert(retry.hidden);
  frame(3200);
  assert(Math.abs(value.hz-220)<1);
  mic.stop();
  assert.equal(coach.readyState,'ended');
  // Don't analyze or track the reference. Stop while it plays must win.
  for(const cancel of [false,true]){
    const cueTrack=track();
    request=()=>stream(cueTrack);
    let finishCue,connected=false;
    env.PracticeTracker={connect(){connected=true},disconnect(){connected=false},tick(){}};
    const cue=start({session:{source:'Tuner'},beforeListen:()=>new Promise(resolve=>finishCue=resolve)});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(frame,null);
    assert.equal(connected,false);
    if(cancel)mic.stop();
    finishCue(true);
    await cue;
    assert.equal(typeof frame==='function',!cancel);
    assert.equal(connected,!cancel);
    mic.stop();
    assert.equal(cueTrack.readyState,'ended');
  }
  let grant;
  request=()=>new Promise(resolve=>grant=resolve);
  const pending=start();
  mic.stop();
  grant(stream(late));
  await pending;
  assert.equal(late.readyState,'ended');
  assert.equal(frame,null);
  request=()=>{throw Object.assign(new Error(),{name:'NotAllowedError'})};
  await start();
  assert.match(error,/access is off/);
  console.log('Microphone input levels, interruptions, retry, spectrum and cleanup passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
