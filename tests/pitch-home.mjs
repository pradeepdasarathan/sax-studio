import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:834,height:1194}});
    p.setDefaultTimeout(4500);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url+'#home');
    const values=()=>p.locator('.ch-reading small').allTextContents();
    const tap=key=>p.tap('[data-home="'+key+'"]');
    await p.evaluate(()=>{
      window.sound=()=>{};
      Listening.start=(ready,fn,fail,{meter})=>{meter.show();ready()};
      window.complete=(adaptive,all=false)=>{
        const now=Date.now(),key='sax.practice.v1.14';
        const state={minutes:15,coach:{on:adaptive,tune:1},completed:{beginner:[true,all,all,all]}};
        localStorage.setItem(key,JSON.stringify(state));
        const s=Practice.snapshot(14);
        state.history=s.plan.map((x,i)=>({title:x.title,level:'beginner',lesson:0,coachKey:s.daily?.key,
          id:x.id,complete:true,seconds:45,kind:i?'guide':'live',at:now-i,notes:i?[]:[[67,67,-12],[60,60,2],[63,null,null],[62,66,14]]}));
        localStorage.setItem(key,JSON.stringify(state));
        const row=(source,at,notes)=>({at,day:PracticeTracker.localDay(new Date(at)),source,ms:20000,notes});
        localStorage.setItem('sax.sessions.v1.14',JSON.stringify([
          row('Practice',now-9000,[[67,-12,640,1,67]]),
          row('Tuner',now-90000,[[66,15,680,3,null],[62,0,410,3,null]]),
          row('Practice',now-180000,[[67,8,620,2,67]]),
          row('Tuner',now-864000000,[[62,-25,420,4,null]])]));
        show('Home');
        return JSON.stringify(Object.entries(localStorage).sort());
      };
    });
    assert.match(await p.innerText('#chPlot'),/15 seconds/);
    const before=await p.evaluate(()=>window.complete(false));
    assert.deepEqual(await values(),['+8¢','+15¢','0¢','−12¢','+2¢']);
    await p.tap('[data-pitches=Tuner]');
    assert.deepEqual(await values(),['+15¢','0¢']);
    await p.tap('[data-pitches=Practice]');
    assert.deepEqual(await values(),['+8¢','−12¢','+2¢']);
    assert.equal(await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),before);
    assert.match(await p.innerText('[data-home=begin]'),/Your first phrases/);
    await tap('begin');
    assert.equal(await p.evaluate(()=>Practice.snapshot(14).lesson),1);
    for(const adaptive of [true,false]){
      await p.evaluate(on=>window.complete(on,true),adaptive);
      assert.match(await p.innerText('[data-home=begin]'),adaptive?/Play the song/:/Play in time/);
      for(const [width,height] of [[320,568],[844,390],[834,1194],[1366,1024]]){
        await p.setViewportSize({width,height});
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
          [...document.querySelectorAll('.ch-reading small')].every((n,i,a)=>!i||n.getBoundingClientRect().left>=a[i-1].getBoundingClientRect().right)));
      }
      if(!process.argv[2]&&adaptive)await p.screenshot({path:'/tmp/home-complete.png'});
      await tap('begin');
      assert(await p.isVisible('#pcRun'));
      if(adaptive)assert.match(await p.innerText('#studio'),/The Last Ferry/);
      assert.equal(await p.evaluate(()=>Practice.snapshot(14).level),'beginner');
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'pitch history, filters, storage, next lesson, timed round and song passed');
  }finally{await browser.close()}
}
