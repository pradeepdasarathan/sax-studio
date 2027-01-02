// Run with Playwright and a local server. Drive the real pitch detector with the
// expected concert tone and a deterministic clock. Never request the device mic.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#practice';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page.waitForSelector('#studio');
    await page.evaluate(()=>{
      const order=['hold','steps','scale','quiz','echo','tune','cross','g','melody'];
      const date=PracticeTracker.localDay(new Date());
      const tracks=[],frames=new Map();
      let now=0,id=0,reads=0;
      performance.now=()=>now;
      window.requestAnimationFrame=f=>{frames.set(++id,f);return id};
      window.cancelAnimationFrame=i=>frames.delete(i);
      window.sound=()=>{};
      function run(ms) {
        for(let i=0;i<ms;i+=50){
          now+=50;
          for(const [key,fn] of [...frames])if(frames.delete(key))fn(now);
        }
      }
      Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(){
        const track={readyState:'live',enabled:true,stop(){this.readyState='ended'}};
        tracks.push(track);
        return {getAudioTracks:()=>[track],getTracks:()=>[track]};
      }}});
      const node=()=>({connect(){},disconnect(){}});
      window.AudioContext=class {
        state='running';
        sampleRate=48000;
        async resume(){}
        async close(){this.state='closed'}
        createMediaStreamSource(){return node()}
        createGain(){return {...node(),gain:{}}}
        createAnalyser(){return {...node(),getFloatTimeDomainData(buffer){
          reads++;
          const tone=$('pcTarget').querySelector('em').textContent.slice(8);
          const m=range(30,100).find(i=>pitch(i)===tone);
          const step=2*Math.PI*440*2**((m-69)/12)/48000;
          for(let i=0;i<buffer.length;i++)buffer[i]=.14*Math.sin(i*step);
        }}}
      };
      $('trackPractice').click();
      window.probe={
        run,
        reset(minutes){
          localStorage.setItem('sax.practice.v1.14',JSON.stringify({minutes,mixes:{beginner0:{date,order,draw:0}}}));
          show('Practice');
          tracks.length=0;
        },
        end(){const t=tracks.at(-1);t.stop();t.onended()},
        state(){return {reads,tracks:tracks.map(t=>t.readyState),held:Listening.held,
          history:JSON.parse(localStorage.getItem('sax.practice.v1.14')).history||[],
          sessions:PracticeTracker.history(14),phase:$('pcPhase')?.textContent}}
      };
    });
    const click=key=>page.evaluate(key=>document.querySelector('#studio [data-do="'+key+'"]').click(),key);
    const state=()=>page.evaluate(()=>probe.state());
    const run=ms=>page.evaluate(ms=>{probe.run(ms);return probe.state()},ms);
    async function first(minutes=5,mode='wait'){
      await page.evaluate(m=>probe.reset(m),minutes);
      if(mode==='wait'){
        await click('start');
        assert.equal((await state()).phase,'Get ready');
      }else{
        await click('options');
        assert.deepEqual((await state()).tracks,[]);
        await click(mode);
        await click('begin');
      }
      return run(mode==='guide'?50000:35000);
    }
    const staffNote=()=>page.getAttribute('#pcTarget [data-midi], #pcScore [aria-current][data-midi]','data-midi');
    await page.evaluate(()=>probe.reset(5));
    assert.deepEqual((await state()).tracks,[]);
    await click('listen-steps');
    assert.equal((await state()).phase,'Get ready');
    assert.deepEqual((await state()).tracks,['live']);
    await click('stop');
    assert.deepEqual((await state()).tracks,['ended']);
    await click('back');
    await click('library');
    const lab=k=>page.evaluate(k=>document.querySelector('[data-lab="'+k+'"]').click(),k);
    await lab('start');
    assert.equal((await state()).phase,'Get ready');
    assert.deepEqual((await state()).tracks,['ended','live']);
    await click('back');
    assert.deepEqual((await state()).tracks,['ended','ended']);
    await click('today');
    await click('drill-steps');
    assert.deepEqual((await state()).tracks,['ended','ended']);
    assert.equal(await staffNote(),'71');
    assert.equal(await page.textContent('[data-do="staff"]'),'Hide staff');
    await click('note-1');
    assert.equal(await staffNote(),'69');
    assert.equal(await page.locator('#pcTarget p').count(),0);
    await click('staff');
    assert(await page.isHidden('#pcTarget [data-midi], #pcScore [aria-current][data-midi]'));
    assert.equal(await page.textContent('[data-do="staff"]'),'Show staff');
    await click('staff');
    assert.equal(await staffNote(),'69');
    const a=await first(10);
    assert.equal(await staffNote(),'67');
    assert.deepEqual(a.tracks,['live']);
    assert(a.held && a.history[0].complete);
    assert.equal(await page.locator('.pc-review #pcTarget p').count(),0);
    assert(await page.isVisible('.pc-review #pcTarget .pc-keys'));
    assert.equal(a.sessions.length,1);
    assert.equal((await run(60000)).reads,a.reads);
    assert(await page.isVisible('#pcHeld button'));
    await click('next');
    assert.equal((await state()).phase,'Get ready');
    assert.equal(await staffNote(),'71');
    await run(20000);
    await click('next');
    const b=await run(26000);
    assert.deepEqual(b.history.map(r=>r.id),['scale','steps','hold']);
    assert(b.history.every(r=>r.complete && r.good===r.count));
    assert.equal(b.sessions[0].title,b.history[0].title);
    assert(b.sessions.every(s=>s.ms<35000));
    assert.deepEqual(b.tracks,['live']);
    await click('next');
    assert(await page.isVisible('.pc-quiz'));
    for(let i=0;i<10;i++){
      assert(await page.isHidden('.pc-quiz [data-midi]'));
      await page.locator('.pc-answers button').first().evaluate(b=>b.click());
      assert(await page.isVisible('.pc-quiz [data-midi]'));
      if(i<9)await page.waitForSelector('.pc-answers button:enabled');
      else await page.waitForSelector('.pc-quiz-result');
    }
    assert.equal((await run(5000)).reads,b.reads);
    await click('next');
    const c=await run(30000);
    assert.deepEqual(c.tracks,['ended']);
    assert.deepEqual(c.history.map(r=>r.id),['echo','quiz','scale','steps','hold']);
    assert(!c.held && c.history.every(r=>r.complete));
    await click('today');
    const primary=()=>page.locator('.pc-hero button.on').getAttribute('data-do');
    assert.equal(await primary(),'advance');
    assert.equal(await page.textContent('.pc-launch [data-do="start"]'),'Repeat routine');
    await click('start');
    const replay=await run(35000);
    assert.deepEqual(replay.tracks,['ended','live']);
    assert.equal(replay.history.length,c.history.length+1);
    assert.equal(replay.history[0].id,'hold');
    await click('next');
    assert.equal(await staffNote(),'71');
    await click('back');
    assert.equal(await primary(),'advance');
    await click('history');
    await click('review-67');
    assert.equal(await staffNote(),'67');
    await click('back');
    await click('library');await lab('tab-2');await lab('browse');
    await click('drill-scale');
    assert.equal(await staffNote(),'60');
    await click('back');
    await click('today');
    await click('quick');
    assert.equal((await state()).phase,'Get ready');
    assert.equal(await staffNote(),'71');
    await page.setViewportSize({width:1024,height:1366});
    await first(5,'beat');
    await click('again');
    const repeated=await run(35000);
    assert.deepEqual(repeated.tracks,['live']);
    assert.equal(repeated.history.length,2);
    assert(repeated.sessions.slice(0,2).every(r=>r.mode==='beat' && r.responses.length===3));
    assert(repeated.sessions.slice(0,2).every(r=>r.responses.every(([m,ms])=>m===67 && ms>=55 && ms<200)));
    assert(!a.sessions[0].responses);
    await click('micOff');
    assert.deepEqual((await state()).tracks,['ended']);
    await click('next');
    assert(await page.isVisible('[data-do="begin"]'));
    await click('begin');
    await click('stop');
    assert.deepEqual((await state()).tracks,['ended','ended']);
    await first();
    await page.evaluate(()=>probe.end());
    assert.match(await page.textContent('#pcHeld'),/disconnected/);
    await click('next');
    await click('begin');
    await page.evaluate(()=>probe.end());
    assert(await page.isVisible('#pcRetry'));
    await page.evaluate(()=>$('pcRetry').click());
    const recovered=await run(20000);
    assert.deepEqual(recovered.tracks,['ended','ended','live']);
    assert.equal(recovered.history.length,2);
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    assert.deepEqual((await state()).tracks,['ended','ended','ended']);
    await first(10);
    await click('back');
    assert.equal(await page.textContent('[data-do="start"]'),'Start practicing');
    await click('start');
    assert.equal(await staffNote(),'71');
    await page.evaluate(()=>navigateToTab('Fingerings'));
    assert.deepEqual((await state()).tracks,['ended','ended']);
    const free=await first(5,'guide');
    assert.deepEqual(free.tracks,[]);
    assert.equal(free.history[0].kind,'guide');
    await click('again');
    assert.equal((await run(50000)).history.length,2);
    assert.deepEqual((await state()).tracks,[]);
    await click('back');
    await click('library');
    await lab('tab-1');await lab('start');
    assert.deepEqual((await run(60000)).tracks,['ended']);
    assert.equal(await page.textContent('[data-do="again"]'),'Repeat exercise');
    await click('again');
    assert.equal((await state()).phase,'Get ready');
    assert.deepEqual((await state()).tracks,['ended','live']);
    await click('stop');
    assert.deepEqual((await state()).tracks,['ended','ended']);
    // Two custom exercises share a stream and do not count as lesson credits.
    await page.evaluate(()=>probe.reset(5));
    await click('library');
    await lab('tab-3');await lab('options');await lab('add');await lab('tab-5');await lab('options');await lab('add');await lab('queue');await lab('run');
    await click('endEarly');
    const one=await run(20000);
    assert(one.held);
    assert.deepEqual(one.tracks,['live']);
    await click('next');
    const two=await run(20000);
    assert.deepEqual(two.tracks,['ended']);
    assert.equal(two.history.length,2);
    assert(two.history.every(r=>r.complete&&r.good===r.count&&r.level===null&&r.lesson===null));
    // The guided introduction runs once per step, independently of the daily plan.
    await page.evaluate(()=>probe.reset(15));
    await click('basics');
    const path=()=>page.evaluate(()=>Drills.pathState(14));
    assert.equal((await path()).finished,0);
    await lab('course');
    await run(5500);
    await click('stop');
    assert.equal((await path()).finished,0);
    await click('back');
    await lab('course');
    await run(30000);
    assert.equal((await path()).finished,1);
    await click('pauseAdvance');
    assert(await page.isHidden('#pcAdvance'));
    await click('back');
    assert.equal(await page.getAttribute('[data-lab="step-1"]','aria-pressed'),'true');
    await page.evaluate(()=>{
      const interval=window.setInterval;
      window.setInterval=(fn,ms,...rest)=>ms===1000?interval(fn,15,...rest):interval(fn,ms,...rest);
    });
    await lab('course');
    for(let index=1;index<=7;index++){
      await page.waitForFunction(()=>$('pcPhase')?.textContent==='Get ready',null,{polling:20});
      const round=await run(32000);
      assert.equal((await path()).finished,index+1);
      assert.deepEqual(round.tracks,['ended','ended',index===7?'ended':'live']);
      assert(round.history.every(r=>r.complete&&r.good===r.count&&r.level===null&&r.lesson===null));
    }
    assert.match(await page.textContent('.lab-feedback'),/12 of 12 in tune/);
    assert.equal(await page.evaluate(()=>Drills.pathState(9).finished),0);
    await click('lesson-0');
    assert.equal(await page.getAttribute('[data-do=lesson-0]','aria-pressed'),'true');
    await click('basics');
    assert.equal(await page.locator('.lab-steps [data-complete=true]').count(),8);
    await lab('silentCourse');
    await run(48000);
    assert.equal((await path()).results[7].kind,'live');
    assert.equal((await state()).history[0].kind,'guide');
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed one mic across five drills, scoring, review, quiz, repeat, Stop, Retry, leaving and play-along');
  }finally{await browser.close()}
}
