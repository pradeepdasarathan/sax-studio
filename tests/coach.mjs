// Simulate the pitches and a hands-free routine without using hardware.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#practice';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:834,height:1194}});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5500);
    await p.goto(url);
    await p.waitForSelector('[data-do="adaptive"]');
    const click=key=>p.evaluate(k=>document.querySelector('#studio [data-do="'+k+'"]').click(),key);
    await click('adaptive');
    await p.click("#pcChoices summary");
    await p.selectOption('#pcSong','0');
    for(const [width,height] of [[320,568],[390,844],[844,390],[834,1194],[1024,1366],[1194,834],[1440,900]]){
      await p.setViewportSize({width,height});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),engine.name()+' horizontal overflow '+width);
    }
    await click('program-advanced');
    await p.click("#pcChoices summary");
    await p.selectOption('#pcSkill','2');
    assert.match(await p.innerText('.pc-coach'),/Expert/i);
    await click('program-beginner');
    await p.setViewportSize({width:834,height:1194});
    await p.evaluate(()=>{
      window.sound=()=>{};
      const opts=Coach.settings({tune:0,on:true});
      const plan=Coach.build(opts,'beginner',15,[]).plan;
      let now=0,advance,callback,held=false,starts=0,step=0,lost;
      performance.now=()=>now;
      const create=window.setInterval,clear=window.clearInterval;
      window.setInterval=(f,n)=>{if(document.querySelector('#pcAdvance')&&n===1000){advance=f;return -1}return create(f,n)};
      window.clearInterval=k=>{if(k===-1)advance=null;else clear(k)};
      Object.defineProperty(Listening,'held',{get(){return held}});
      Listening.start=(ready,fn,fail,{reuse,meter})=>{
        if(!reuse||!held)starts++;
        callback=fn;held=false;lost=fail;meter.show();ready();
      };
      Listening.stop=()=>{held=false;callback=null};
      Listening.hold=fn=>{held=true;callback=null;lost=fn};
      window.coachTest={
        get starts(){return starts},
        disconnect(){Listening.stop();lost('Disconnected')},
        next(){for(let j=0;j<6;j++)advance?.();step++},
        run(index){
          const drill=plan[index];
          for(let j=0;j<7000 && callback;j++){
            const i=drill.memory?parseInt($("pcCue").textContent)-1:Array.from($('pcStrip').children).findIndex(b=>b.getAttribute('aria-pressed')==='true');
            now+=50;callback({confidence:1,midi:drill.notes[i]-14},now);
          }
          const state=JSON.parse(localStorage.getItem('sax.practice.v1.14'));
          return {r:state.history[0],starts,held,advance:!!advance};
        }
      };
    });
    await click('start');
    assert.equal(await p.textContent('#pcPhase'),'Get ready');
    const stages=['breath','links','touch','recall','resolve','song'];
    for(const [i,id] of stages.entries()){
      if(id==='recall')assert(await p.isHidden('#pcStrip'));
      const {r,starts,held,advance}=await p.evaluate(i=>coachTest.run(i),i);
      assert.equal(r.id,id);
      assert.equal(r.good,r.count);
      if(id==='resolve')assert.equal(r.count,1);
      assert.equal(starts,1);
      assert.equal(held,i<5);
      assert(advance);
      await p.evaluate(()=>coachTest.next());
    }
    assert.equal(await p.textContent('.pc-quiz h3'),'F major');
    await click('back');
    await click('start');
    await click('back');
    await click('time-5');
    await click('start');
    await p.evaluate(()=>coachTest.run(0));
    await click('pauseAdvance');
    assert.equal(await p.locator('#pcAdvance').count(),0);
    await p.evaluate(()=>coachTest.next());
    assert(await p.isVisible('[data-do=again]'));
    await click('micOff');
    await click('back');
    await click('start');
    await p.evaluate(()=>coachTest.run(1));
    await p.evaluate(()=>coachTest.disconnect());
    assert.equal(await p.locator('#pcAdvance').count(),0);
    await p.evaluate(()=>navigateToTab('Dashboard'));
    assert.match(await p.innerText('.ds-coach'),/Amber Window/);
    await click('coachHome');
    assert(await p.isVisible('.pc-coach'));
    for(const [width,height] of [[320,568],[390,844],[844,390],[834,1194],[1024,1366]]){
      await p.setViewportSize({width,height});
      await click('start');
      await p.waitForTimeout(120);
      const bounds=await p.evaluate(()=>[$('nav').getBoundingClientRect().top,document.querySelector('[data-do="stop"]').getBoundingClientRect().bottom]);
      assert(bounds[1]<=bounds[0],engine.name()+' stop '+width+' '+bounds);
      await click('back');
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed adaptive routine, mic reuse, pause, disconnect, quiz and dashboard');
  }finally{await browser.close()}
}
