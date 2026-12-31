// Verify stable tap targets across all Skills modes, including after rotation.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
const sizes=[[834,1194],[1194,834],[820,1180],[1180,820],[768,1024],[1024,768],
  [1024,1366],[1366,1024],[390,844],[844,390],[320,568],[667,375],[744,1133],
  [1133,744],[600,800],[1440,900],[915,412],[912,620]];
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'#skills');
    p.setDefaultTimeout(5000);
    await p.waitForSelector('#skillsScale');
    const sizesOfIcons=await p.evaluate(async()=>{
      const manifest=await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
      const apple=document.querySelector('link[rel=apple-touch-icon]');
      const assets=[{src:apple.href,sizes:apple.sizes.value},...manifest.icons];
      return Promise.all(assets.map(async({src,sizes})=>{
        const img=new Image();
        img.src=src;
        await img.decode();
        return [sizes,img.naturalWidth,img.naturalHeight];
      }));
    });
    assert.deepEqual(sizesOfIcons,[180,192,512].map(n=>[n+'x'+n,n,n]));
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height});
      const measure=()=>p.evaluate(()=>['#topbar','#topbar h1','#horn','#skillsScale','#walkMode','#findMode'].map(sel=>{
        const {x,y,width,height}=document.querySelector(sel).getBoundingClientRect();
        return [x,y,width,height].map(n=>Math.round(n));
      }));
      const expected=await measure();
      for(const id of ['walkMode','findMode','skillsScale']){
        await p.tap('#'+id);
        assert.equal(await p.getAttribute('#'+id,'aria-pressed'),'true');
        assert.deepEqual(await measure(),expected,engine.name()+' '+width+'×'+height+' '+id);
      }
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'stable Skills controls at',sizes.length,'sizes and all install icons decoded');
  }finally{await browser.close()}
}
