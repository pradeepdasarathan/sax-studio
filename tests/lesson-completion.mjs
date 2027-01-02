// Completed routines should have a single primary action at every lesson level.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#practice';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block'});
    p.setDefaultTimeout(4000);
    await p.goto(url);
    await p.waitForSelector('#studio');
    await p.evaluate(()=>{
      window.sound=()=>{};
      window.micStarts=0;
      Listening.start=ready=>{window.micStarts++;ready()};
    });
    const seed=(level,lesson)=>p.evaluate(({level,lesson})=>{
      const key='sax.practice.v1.14';
      const course=Practice.programs[level];
      const state={level,minutes:15,positions:{[level]:lesson},completed:{[level]:course.map((_,i)=>i<=lesson)}};
      localStorage[key]=JSON.stringify(state);
      state.history=Practice.snapshot(14).plan.map((x,i)=>({
        id:x.id,title:x.title,level,lesson,expanded:true,at:Date.now()-1000*(i+1),seconds:25,
        complete:true,kind:'live',count:5,good:5,phrase:x.phrase,studioConfig:x.studioConfig
      }));
      localStorage[key]=JSON.stringify(state);
      show('Practice');
      return JSON.stringify(state.history);
    },{level,lesson});
    const hero=p.locator('.pc-hero');
    const primary=()=>hero.locator('button.on').getAttribute('data-do');
    const history=()=>p.evaluate(()=>JSON.stringify(Practice.snapshot(14).history));
    for(const [width,height,level] of [[1024,1336,'beginner'],[390,844,'intermediate'],[1194,834,'advanced']]){
      await p.setViewportSize({width,height});
      const records=await seed(level,1);
      assert.equal(await primary(),'advance');
      const advance=hero.locator('[data-do="advance"]');
      const repeat=hero.locator('[data-do="start"]');
      assert.equal(await repeat.textContent(),'Repeat routine');
      assert((await advance.boundingBox()).y<(await repeat.boundingBox()).y);
      assert(await hero.evaluate(el=>el.scrollWidth<=el.clientWidth && document.documentElement.scrollWidth<=innerWidth));
      if(process.env.LESSON_PREVIEW && engine===webkit && level==='beginner'){
        await p.screenshot({path:process.env.LESSON_PREVIEW});
      }
      const starts=await p.evaluate(()=>window.micStarts);
      assert.equal(await advance.textContent(),'Start next lesson');
      await advance.tap();
      await p.waitForSelector('#pcRun');
      assert.equal(await p.textContent('#pcPhase'),'Get ready');
      assert.equal(await p.evaluate(()=>window.micStarts),starts+1);
      const target=await p.evaluate(()=>{
        const {lesson,plan,minutes}=Practice.snapshot(14);
        return {lesson,minutes,title:plan[0].title};
      });
      assert.equal(target.lesson,2);
      assert.equal(target.minutes,15);
      assert.equal(await p.textContent('.lab-title h3'),target.title);
      assert.equal(await history(),records);
      await p.tap('[data-do="back"]');
      await hero.locator('[data-do="lesson-1"]').tap();
      await hero.locator('[data-do="lesson-2"]').tap();
      assert.equal(await p.evaluate(()=>window.micStarts),starts+1);
      assert.equal(await hero.locator('[data-do="lesson-2"]').getAttribute('aria-pressed'),'true');
      assert.equal(await primary(),'start');
      assert.equal(await history(),records);
      const finalRecords=await seed(level,3);
      assert.equal(await advance.count(),0);
      assert.equal(await primary(),'start');
      assert.equal(await repeat.textContent(),'Repeat routine');
      await hero.locator('[data-do="options"]').tap();
      await p.waitForSelector('#pcSettings');
      assert.equal(await history(),finalRecords);
    }
    console.log(engine.name(),'passed lesson completion, one-tap count-in, silent preview, final repeat, and saved history');
  }finally{await browser.close()}
}
