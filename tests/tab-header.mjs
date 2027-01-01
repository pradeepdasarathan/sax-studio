// Verify the shared app bar across destinations, independently of each view's content.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
const sizes=[[834,1194],[1194,834],[1024,1366],[1366,1024],[768,1024],[1024,768],
  [820,1180],[1180,820],[744,1133],[1133,744],[912,620],[600,800],[320,568],
  [390,844],[844,390],[667,375],[915,412],[360,640],[430,932],[1440,900]];
const tabs=['Home','Fingerings','Skills','Key Finder','Tuner','Practice','Dashboard'];
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
    const context=await browser.newContext({isMobile:true,hasTouch:true,serviceWorkers:'block'});
    // Limit history.replaceState calls per document during rapid tab changes.
    for(let i=0;i<sizes.length;i+=8){
      const p=await context.newPage();
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(5000);
      await p.goto(base+'#home');
      for(const [width,height] of sizes.slice(i,i+8)){
        await p.setViewportSize({width,height});
        let expected;
        for(const name of tabs){
          const tab=p.locator('#nav button[aria-label="'+name+'"]');
          await tab.tap();
          assert.equal(await tab.getAttribute('aria-current'),'page');
          const frame=await p.evaluate(()=>{
            const box=sel=>{
              const {x,y,width,height}=document.querySelector(sel).getBoundingClientRect();
              return [x,y,width,height].map(n=>Math.round(n*10)/10);
            };
            return {bar:box('#topbar'),title:box('#topbar h1'),brand:box('#brand'),horn:box('#horn'),
              track:box('#trackPractice'),settings:box('#soundSettings'),awake:box('#keepAwake'),
              gap:getComputedStyle(document.querySelector('#topbar')).marginBottom,nav:box('#nav')};
          });
          expected??=frame;
          assert.deepEqual(frame,expected,engine.name()+' '+width+'×'+height+' '+name);
        }
      }
      assert.deepEqual(errors,[]);
      await p.close();
    }
    console.log(engine.name(),'header stable across seven tabs at',sizes.length,'sizes');
  }finally{await browser.close()}
}
