// Run with Playwright and a local server. Render the real samples without speakers.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#scales';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const page=await browser.newPage({viewport:{width:834,height:1194},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.goto(url);
    for(const width of [320,390,768,834,1024,1194,1366,1440]){
      await page.setViewportSize({width,height:width<1100?1194:800});
      await page.click('#soundSettings');
      assert(await page.evaluate(()=>{
        const controls=[...document.querySelectorAll('#topbar>*')].filter(e=>e.offsetWidth&&getComputedStyle(e).position!=='fixed')
          .map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
        const panel=document.querySelector('#soundPanel');
        return controls.every((r,i)=>r.right<=innerWidth&&(!i||r.left>=controls[i-1].right-.5))&&
          panel.scrollWidth===panel.clientWidth&&document.querySelector('#soundProfile').offsetHeight>=44;
      }),engine.name()+' layout at '+width);
      await page.click('#soundDone');
    }
    await page.click('#soundSettings');
    assert.equal(await page.inputValue('#soundProfile'),'studio');
    assert.equal(await page.inputValue('#soundAmount'),'19');
    await page.selectOption('#soundProfile','resonance');
    await page.fill('#soundAmount','43');
    assert.equal(await page.innerText('#soundValue'),'43%');
    await page.click('#soundDone');
    await page.reload();
    await page.click('#soundSettings');
    assert.equal(await page.inputValue('#soundProfile'),'resonance');
    assert.equal(await page.inputValue('#soundAmount'),'43');
    await page.click('#soundReset');
    assert.equal(await page.inputValue('#soundProfile'),'studio');
    assert.equal(await page.inputValue('#soundAmount'),'19');
    await page.click('#soundDone');
    const renders=await page.evaluate(async()=>{
      async function render(profile,amount,view){
        navigateToTab(view);
        setTone(profile,amount);
        const sr=44100;
        ctx=new OfflineAudioContext(2,2*sr,sr);
        // Offline contexts have no live device clock to resume.
        ctx.resume=()=>Promise.resolve();
        Object.defineProperty(ctx,'state',{get:()=> 'running'});
        if(!await sound(69))throw Error(document.querySelector('#error').textContent);
        const buffer=await ctx.startRendering();
        const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
        let peak=0,tail=0,width=0;
        for(let i=0;i<left.length;i++){
          peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
          if(i>.7*sr)tail+=left[i]**2;
          width+=Math.abs(left[i]-right[i]);
        }
        return {peak,tail,width};
      }
      const measurements=[];
      for(const horn of [2,9,14,21]){
        document.querySelector('#horn').value=horn;
        measurements.push({
          tuner:await render('resonance',100,'Tuner'),
          dry:await render('studio',0,'Fingerings'),
          studio:await render('studio',19,'Scales'),
          hall:await render('hall',19,'Range'),
          ring:await render('resonance',19,'Practice'),
          ringOnly:await render('resonance',0,'Practice'),
          max:await render('resonance',100,'Key Finder')
        });
      }
      return measurements;
    });
    for(const {tuner,dry,studio,hall,ring,ringOnly,max} of renders){
      assert.deepEqual(tuner,dry);
      assert.equal(dry.tail+dry.width,0);
      for(const sample of [studio,hall,ring,max]){
        assert(sample.peak>0&&sample.peak<1);
        assert(sample.tail>0&&sample.width>0);
      }
      // A harmonic can cancel a room reflection in one channel. Isolate
      // the centered release with the room muted to measure it directly.
      assert(ringOnly.tail>0&&ringOnly.width===0);
      assert(hall.tail>studio.tail&&max.width>ring.width);
      assert(Math.abs(hall.tail-ring.tail)>.001);
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed header, profile persistence, reset and 28 sound renders');
  }finally{await browser.close()}
}
