// Exercise both eight-note layouts during a round without opening the device mic.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage({viewport:{width:1024,height:1366},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.goto(base+'#practice');
    await p.waitForSelector('#studio');
    const tap=key=>p.tap('[data-do="'+key+'"]');
    for(const kind of ['melody','arpeggio']){
      await p.evaluate(kind=>{
        window.sound=()=>{};
        Listening.start=(ready,fn,fail,{meter})=>{meter.show();ready()};
        show('Practice',Practice.phraseExercise(Practice.generate(kind)));
      },kind);
      assert.equal(await p.locator('#pcScore [data-step]').count(),8);
      await tap('staff');
      assert(await p.isVisible('#pcStrip'));
      assert.equal(await p.locator('#pcStrip button').count(),8);
      await tap('note-2');
      await tap('staff');
      assert(await p.isHidden('#pcStrip'));
      assert.equal(await p.getAttribute('#pcScore [aria-current]','data-step'),'2');
      await tap('begin');
      await p.waitForSelector('#pcRun');
      for(const [width,height] of [[1024,1366],[834,1194],[768,1024],[1180,820],[1024,768],[390,844],[844,390],[1024,1366]]){
        await p.setViewportSize({width,height});
        await p.waitForTimeout(100);
        if(process.env.CAPTURE && engine===webkit && kind==='melody')
          await p.screenshot({path:'/tmp/'+process.env.CAPTURE+'-'+width+'x'+height+'.png'});
        const result=await p.evaluate(()=>{
          const rect=id=>document.getElementById(id).getBoundingClientRect();
          const score=rect('pcScore'),target=rect('pcTarget'),nav=rect('nav');
          const stop=document.querySelector('[data-do=stop]').getBoundingClientRect();
          return {
            strip:rect('pcStrip').height,
            centered:innerWidth<660||Math.abs(score.top+score.bottom-target.top-target.bottom)<3,
            controls:stop.bottom<=(nav.top>0?nav.top:innerHeight)+1,
            fits:document.documentElement.scrollWidth<=innerWidth,
            aligned:innerWidth<660?target.bottom<=score.top:target.right<=score.left
          };
        });
        assert.deepEqual(result,{strip:0,centered:true,controls:true,fits:true,aligned:true},engine.name()+' '+kind+' '+width+'x'+height+' '+JSON.stringify(result));
      }
      await tap('names');
      assert(await p.isHidden('.lab-name'));
      await tap('names');
      assert(await p.isVisible('.lab-name'));
      await tap('fingers');
      assert(await p.isHidden('#pcTarget')&&await p.isHidden('#pcStrip'));
      await tap('fingers');
      assert(await p.isVisible('#pcTarget'));
      await tap('stop');
      await tap('staff');
      await tap('begin');
      await p.waitForSelector('#pcRun');
      assert(await p.isHidden('#pcScore')&&await p.isVisible('#pcStrip'));
      await tap('stop');
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'melody and arpeggio alignment, staff, fingering, rotation and Stop passed');
  }finally{await browser.close()}
}
