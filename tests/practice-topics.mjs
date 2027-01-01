// Disposable contexts only. These checks exercise the same per-sax storage as Practice.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage({viewport:{width:834,height:1194},hasTouch:true,isMobile:true});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const tap=k=>p.tap('[data-lab="'+k+'"]');
    const go=k=>p.tap('[data-do="'+k+'"]');
    const read=(area='drills')=>p.evaluate(area=>JSON.parse(localStorage['sax.'+area+'.v1.14']),area);
    const pick=async level=>{
      await p.selectOption('#pcLevel',level);
      await p.waitForFunction(v=>JSON.parse(localStorage['sax.practice.v1.14']).level===v,level);
    };
    // New learners see the first step under Lessons. The two higher levels
    // must never display it, even when following an old bookmark.
    await p.goto(base);
    assert.equal(await p.textContent('[data-home=begin]'),'Start basics');
    await p.tap('[data-home=routine]');
    assert.deepEqual(await p.locator('.pc-program button').allTextContents(),['Lessons','Adaptive coach']);
    assert.equal(await p.getAttribute('[data-do=lessons]','aria-pressed'),'true');
    assert.equal(await p.getAttribute('[data-do=basics]','aria-pressed'),'true');
    assert.equal(await p.locator('.lab-steps button').count(),8);
    await p.evaluate(()=>Drills.saveStep(14,0,{complete:true,kind:'live',good:2,count:3}));
    await p.tap('#nav [aria-label=Home]');
    assert.equal(await p.textContent('[data-home=begin]'),'Continue basics');
    assert.equal(await p.textContent('.ch-intro h3'),'Three left-hand notes');
    await p.tap('[data-home=routine]');
    assert.equal(await p.getAttribute('[data-lab=step-1]','aria-pressed'),'true');
    for(const name of ['intermediate','advanced']){
      await pick(name);
      await p.goto(base+'#getting-started');
      assert.equal(await p.inputValue('#pcLevel'),name);
      assert.equal(await p.locator('[data-do=basics],.lab-course').count(),0);
      assert.equal(await p.locator('.pc-stages button').count(),4);
      await p.tap('#nav [aria-label=Home]');
      assert(!/basics/i.test(await p.innerText('#coachHome')));
      await p.tap('#nav [aria-label=Practice]');
    }
    await pick('beginner');
    await go('basics');
    assert.equal(await p.getAttribute('[data-lab=step-1]','aria-pressed'),'true');
    await go('lesson-2');
    await p.reload();
    assert.equal(await p.getAttribute('[data-do=lesson-2]','aria-pressed'),'true');
    await p.goto(base+'#exercises');
    await p.waitForSelector('#pcDrills');
    const original=await p.evaluate(()=>{
      const row={at:Date.now(),level:'beginner',lesson:0,id:'hold',seconds:20,kind:'live',complete:true};
      const order=Practice.programs.beginner[0].original;
      const mix={date:PracticeTracker.localDay(new Date()),draw:1,order};
      localStorage['sax.practice.v1.14']=JSON.stringify({history:[row],positions:{intermediate:2},mixes:{beginner0:mix}});
      const list=JSON.parse(localStorage['sax.drills.v1.14']);
      list.config={section:5,level:2,item:2};
      localStorage['sax.drills.v1.14']=JSON.stringify(list);
      return {row,mix};
    });
    await p.reload();
    assert.equal(await p.inputValue('#pcLevel'),'beginner');
    assert.equal(await p.locator('.lab-tabs button').count(),6);
    assert.equal((await read()).config.level,0);
    const first=await p.innerText('.lab-example h3');
    await tap('browse');await tap('pick-2-2');
    assert.match(await p.innerText('.lab-example'),/Try once/i);
    assert.equal((await read()).config.level,0);
    await tap('queue');await tap('mix');
    const mix=(await read()).queue;
    assert.equal(mix.length,5);
    assert(mix.every(x=>x.time===1&&x.level===0));
    await tap('save');
    await p.selectOption('#labtime0','3');
    assert.equal((await read()).queue[0].time,3);
    assert.deepEqual((await read()).presets[0],mix);
    await pick('advanced');
    assert.equal((await read()).queue[0].time,3);
    await tap('mix');await tap('cancel');
    assert.equal((await read()).queue[0].time,3);
    await tap('mix');await tap('confirm');
    assert((await read()).queue.every(x=>x.level===2));
    assert.deepEqual((await read()).presets[0],mix);
    await tap('queue');await tap('tab-6');
    assert((await read()).config.item>=5);
    await go('today');
    assert.equal(await p.inputValue('#pcLevel'),'advanced');
    await pick('intermediate');
    assert.equal(await p.getAttribute('[data-do=lesson-2]','aria-pressed'),'true');
    await go('library');
    assert.equal(await p.inputValue('#pcLevel'),'intermediate');
    assert([2,3,4].includes((await read()).config.item));
    await pick('beginner');await tap('tab-5');
    assert.equal(await p.innerText('.lab-example h3'),first);
    await tap('browse');await go('create-melody');await go('back');
    assert.equal(await p.getAttribute('[data-lab=browse]','aria-expanded'),'true');
    assert(await p.locator('[data-do=create-melody]').evaluate(el=>el===document.activeElement));
    await tap('tab-1');
    for(const [width,height] of [[320,568],[375,667],[390,844],[667,375],[844,390],[834,1194],[1024,1366]]){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>window.scrollTo(0,0));
      await p.waitForTimeout(100);
      const fits=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector("#pcLevel").offsetWidth>=130&&
        document.querySelector('[data-lab=start]').getBoundingClientRect().bottom<=document.querySelector('#nav').getBoundingClientRect().top);
      assert(fits,'first action in view at '+width);
      if(width===320){
        await p.selectOption('#labtopic','2');
        assert.match(await p.innerText('.lab-example h3'),/Scale run/);
        await p.selectOption('#labtopic','1');
      }
    }
    await go('today');
    assert.deepEqual(await p.evaluate(()=>Practice.snapshot(14).plan.map(x=>x.id)),original.mix.order.slice(0,6));
    const state=await read('practice');
    assert.deepEqual(state.history,[original.row]);
    assert.deepEqual(state.mixes.beginner0,original.mix);
    if(engine===chromium){
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:15000});
      await p.context().setOffline(true);
      await p.reload();
      await p.waitForSelector('#studio');
      assert.deepEqual(await read('practice'),state);
      assert.deepEqual((await read()).presets[0],mix);
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'shared level, one-off phrase, mix, saved list, layout, return and legacy progress passed');
  }finally{await browser.close()}
}
