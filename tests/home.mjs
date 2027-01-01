// Exercise Home in disposable contexts, never the player's own browser storage.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:834,height:1194}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.stack));
    p.setDefaultTimeout(5000);
    await p.goto(base);
    const home=()=>p.click('#nav [aria-label="Home"]');
    const tap=k=>p.tap('[data-home="'+k+'"]');
    const read=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    assert(await p.isVisible('#coachHome'),errors.join('\n'));
    assert.equal(await p.locator('.ch-days .done').count(),0);
    const key='sax.practice.v1.14';
    const original=await p.evaluate(key=>{
      const now=Date.now(),s=Practice.snapshot(14);
      const history=s.plan.slice(0,2).map((x,i)=>({at:now-i,id:x.id,level:s.level,lesson:0,expanded:true,
        title:x.title,complete:true,kind:'live',seconds:60,good:2,count:4,
        notes:[[67,67,1],[67,67,-2],[70,70,19],[70,70,17]]}));
      localStorage.setItem(key,JSON.stringify({minutes:15,history}));
      localStorage.setItem('sax.sessions.v1.14',JSON.stringify([{at:now,source:'Practice',day:PracticeTracker.localDay(new Date(now)),
        ms:30000,notes:[[70,18,700,2,70]]}]));
      return s.plan[2].title;
    },key);
    const before=await read();
    await p.reload();
    assert.equal(await p.textContent('.ch-intro h3'),original);
    assert.equal(await p.textContent('[data-home="begin"]'),'Resume practice');
    assert.equal(await p.locator('.ch-steps .done').count(),2);
    assert.equal(await p.locator('.ch-days .done').count(),1);
    assert.equal(await p.textContent('.ch-focus b'),'B♭4');
    assert.equal(await p.textContent('.ch-insight:first-of-type b, .ch-insight:not(.ch-focus) b'),'G4');
    assert.equal(await p.evaluate(()=>CoachHome.model(14).strong.n),4);
    for(const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1440,960],[834,1194]]){
      await p.setViewportSize({width,height});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
        [...document.querySelectorAll('#coachHome button')].every(b=>b.scrollWidth<=b.clientWidth+2 &&
          b.getBoundingClientRect().height>=44)),engine.name()+' layout '+width);
    }
    if(!process.argv[2])await p.screenshot({path:'/tmp/sax-home-'+engine.name()+'.png'});
    for(const value of ['9','21','2','14']){
      await p.selectOption('#horn',value);
      assert.equal(await p.locator('.ch-steps .done').count(),value==='14'?2:0);
    }
    assert.equal(await read(),before);
    await p.click('#nav [aria-label="Skills"]');
    for(const id of ['walkMode','findMode','skillsScale']){
      await p.click('#'+id);
      assert.equal(await p.getAttribute('#'+id,'aria-pressed'),'true');
      assert.equal(await p.locator('#rangeBar [aria-pressed=true]').count(),1);
      assert.equal(await p.getAttribute('#nav [aria-current=page]','aria-label'),'Skills');
    }
    for(const hash of ['#range','#range-find','#scales','#skills']){
      await p.goto(base+hash);
      await p.waitForSelector('#'+(hash==='#range'?'walkMode':hash==='#range-find'?'findMode':'skillsScale')+'[aria-pressed=true]');
    }
    await home();
    await p.route('https://**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await tap('browse');
    await p.waitForSelector('#hmPicker');
    await home();
    const [file]=await Promise.all([p.waitForEvent('filechooser'),tap('import')]);
    assert(!file.isMultiple());
    await home();
    assert.equal(await read(),before);
    await p.evaluate(()=>{
      window.sound=()=>{};
      Listening.start=(ready,fn,fail,{meter})=>{meter.show();ready()};
    });
    await tap('begin');
    assert(await p.isVisible('#pcRun'));
    assert((await p.innerText('#studio')).includes(original));
    await home();
    assert.equal(await read(),before);
    await p.evaluate(key=>{
      const state=JSON.parse(localStorage.getItem(key));
      for(const r of state.history)r.lesson=2;
      localStorage.setItem(key,JSON.stringify(state));
      show('Home');
    },key);
    assert.equal(await p.textContent('[data-home=begin]'),'Practice B♭4');
    await tap('begin');
    assert(await p.isVisible('#pcRun'));
    assert((await p.innerText('#studio')).includes('Long tones · B♭4'));
    await home();
    const result=await p.evaluate(key=>{
      const now=new Date(),store=s=>localStorage.setItem(key,JSON.stringify(s));
      const history=[1,2,3].map(days=>({id:'hold',kind:'live',level:'beginner',lesson:0,seconds:12,
        at:new Date(now.getFullYear(),now.getMonth(),now.getDate()-days,12).getTime(),count:8,good:8,complete:true,mode:'wait',
        notes:[60,62,64,65,60,62,64,65].map(m=>[m,m,4])}));
      const state={history,completed:{beginner:[true,true,true,true]}};
      store(state);
      const slow=CoachHome.model(14);
      for(const r of history)r.mode='beat';
      store(state);show('Home');
      return [slow.offer,CoachHome.model(14).offer?.level,JSON.parse(localStorage.getItem(key)).level||'beginner'];
    },key);
    assert.deepEqual(result,[null,'intermediate','beginner']);
    await tap('lesson');
    assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).level,key),'intermediate');
    await p.evaluate(key=>{
      const state={coach:{on:true,tune:0},minutes:15};
      localStorage.setItem(key,JSON.stringify(state));
      const s=Practice.snapshot(14);
      state.history=s.plan.slice(0,-1).map(x=>({id:x.id,coachKey:s.daily.key,at:Date.now(),kind:'guide',seconds:40,complete:true}));
      localStorage.setItem(key,JSON.stringify(state));
      show('Home');
    },key);
    assert.equal(await p.textContent('[data-home=begin]'),'Start quiz');
    assert.equal(await p.locator('.ch-keys').count(),0);
    await tap('begin');
    assert(await p.isVisible('#studio'));
    await home();
    await p.evaluate(key=>{
      const now=new Date(),state={coach:{on:true,tune:0},minutes:15};
      localStorage.setItem(key,JSON.stringify(state));
      const s=Practice.snapshot(14);
      state.history=[1,2].map(n=>({id:'song',coachKey:s.daily.key,mode:'beat',bpm:60,
        at:new Date(now.getFullYear(),now.getMonth(),now.getDate()-n,12).getTime(),
        kind:'live',seconds:32,complete:true,count:20,good:18}));
      localStorage.setItem(key,JSON.stringify(state));
      show('Home');
    },key);
    assert.equal(await p.textContent('[data-home=lesson]'),'Try Connected fingers');
    await tap('lesson');
    assert.equal(await p.evaluate(()=>Practice.snapshot(14).daily.rank),1);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'Home passed, storage intact, progress, review, advancement, adaptive quiz, song shortcuts, Skills and seven sizes');
  }finally{await browser.close()}
}
