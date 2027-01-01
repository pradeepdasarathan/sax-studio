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
    for(const mode of ['lessons','adaptive']){
      await click(mode);
      if(mode==='lessons')await click('lesson-0');
      assert.equal(await p.textContent('[data-do=start]'),'Start practicing');
      assert.equal(await p.textContent('[data-do=options]'),'Options');
      await click('options');
      assert(await p.isVisible('#pcSpeed'));
      assert(await p.isVisible('[data-do=guide]'));
      assert(await p.isHidden('#pcRun'));
      await click('back');
    }
    const selected=id=>p.locator('#'+id+' option:checked').innerText();
    const pick=async(id,value)=>{
      const field=p.locator('select#'+id);
      await field.selectOption(String(value));
      assert.equal(await field.inputValue(),String(value));
      assert(await p.isVisible('#pcChoices[open]'));
    };
    await p.tap('#pcChoices summary');
    for(let i=0;i<12;i++){
      await pick('pcSong',i);
      const song=(await selected('pcSong')).split(' · ')[0];
      assert.equal(await p.textContent('.pc-coach > h3'),song);
      assert.equal(await p.textContent('.pc-plan h3'),'Steps to '+song);
    }
    await pick('pcRoot',3);
    await pick('pcType','Natural minor');
    await pick('pcSkill',1);
    assert.match(await p.innerText('.pc-plan'),/Connected fingers/);
    assert.match(await p.textContent('.pc-coach > em'),/E♭ natural minor/);
    await p.reload();
    await p.tap('#pcChoices summary');
    assert.match(await selected('pcSong'),/^Northern Sky · Cinematic/);
    assert.equal(await selected('pcRoot'),'E♭');
    assert.equal(await selected('pcType'),'Natural minor');
    assert.equal(await selected('pcSkill'),'Connected fingers');
    await pick('pcSkill',0);
    await pick('pcRoot',-1);
    await pick('pcType','');
    await pick('pcSong',0);
    for(const [width,height] of [[320,568],[390,844],[844,390],[834,1194],[1024,1366],[1194,834],[1440,900]]){
      await p.setViewportSize({width,height});
      const song=p.locator('select#pcSong');
      await song.scrollIntoViewIfNeeded();
      const tapAreas=await p.locator('#studio select.pc-picker').evaluateAll(fields=>fields.map(field=>{
        const {x,width,height}=field.getBoundingClientRect();
        return height>=44 && x>=0 && x+width<=innerWidth+1 && parseFloat(getComputedStyle(field).fontSize)>=16;
      }));
      assert.equal(tapAreas.length,5);
      assert(tapAreas.every(Boolean),engine.name()+' picker size '+width);
      await song.tap();
      await p.keyboard.press('Escape');
      assert.equal(await p.locator('#studio dialog').count(),0);
      assert.equal(await song.inputValue(),'0');
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),engine.name()+' horizontal overflow '+width);
    }
    await pick('pcLevel','advanced');
    await pick('pcSkill',2);
    assert.match(await p.innerText('.pc-plan'),/Change the ending/i);
    await pick('pcLevel','beginner');
    await p.setViewportSize({width:834,height:1194});
    await p.tap('[data-do=drill-touch]');
    assert.equal(await p.locator('#pcTarget p').count(),0);
    assert(await p.isVisible('#pcScore [aria-current][data-midi]'));
    await click('back');
    // Exercise both melody and accompaniment callbacks, including the count-in.
    await p.evaluate(()=>{
      window.sound=()=>{};
      window.originalPhrase=window.playPhrase;
      window.playPhrase=(notes,time,on,done)=>{window.preview={notes,time,on,done}};
    });
    await click('listenSong');
    assert.equal(await p.locator('#pcScore .pc-measure').count(),8);
    assert.equal(await p.locator('#pcScore svg').count(),2);
    assert.equal(await p.locator('#pcTarget p').count(),0);
    assert.equal(await p.locator('#pcScore [data-step]').count(),await p.locator('#pcStrip button').count());
    for(const [width,height] of [[834,1194],[1194,834],[390,844],[844,390],[320,568]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(140);
      const result=await p.evaluate(()=>{
        const current=()=>document.querySelector('#pcScore [aria-current]');
        let ok=true;
        preview.notes.forEach((m,i)=>{
          preview.on(i);
          const note=current();
          if(+note.dataset.midi!==m||+note.dataset.step!==i||!note.getAttribute('aria-label').includes($('pcTarget').querySelector('b').textContent))ok=false;
        });
        const nav=$('nav').getBoundingClientRect().top,box=current().querySelector('ellipse').getBoundingClientRect();
        const score=$('pcScore').getBoundingClientRect();
        return {ok,visible:box.top>=Math.max(0,score.top)&&box.bottom<=score.bottom+1,
          lines:$('pcScore').childElementCount,stop:document.querySelector('[data-do=demo]').getBoundingClientRect().bottom<=(nav>0?nav:innerHeight)};
      });
      assert.deepEqual(result,{ok:true,visible:true,lines:width<=659?4:2,stop:true},engine.name()+' song '+width+' '+JSON.stringify(result));
    }
    await p.evaluate(()=>preview.done());
    await p.setViewportSize({width:834,height:1194});
    await p.waitForTimeout(100);
    await p.locator('#pcScore [data-step="3"]').press('Enter');
    assert.equal(await p.getAttribute('#pcScore [aria-current]','data-step'),'3');
    await click('staff');assert(await p.isHidden('#pcScore'));
    await click('staff');assert(await p.isVisible('#pcScore'));
    await click('backing');
    await p.evaluate(()=>preview.on(5));
    assert.equal(await p.getAttribute('#pcScore [aria-current]','data-step'),'1');
    await click('backing');
    await click('back');
    await p.evaluate(()=>{window.playPhrase=window.originalPhrase});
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
      if(id==='song'){
        assert(await p.isVisible('#pcScore'));
        assert.equal(await p.locator('#pcTarget p').count(),0);
      }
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
    assert.equal(await p.textContent('[data-do=start]'),'Start quiz');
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
