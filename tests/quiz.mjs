// Score taps and dashboard history without using a microphone or playing audio.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const page=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(url+'#practice');
    await page.waitForSelector('.pc-top');
    await page.clock.install({time:new Date(2026,11,23,12)});
    await page.evaluate(()=>{
      window.sound=()=>{};
      let i=0;
      Math.random=()=>((i++%10)+.1)/10;
      const history=[22,16].map((day,i)=>({kind:'quiz',id:'quiz',at:+new Date(2026,11,day,12),seconds:20,good:i?3:6,count:10,complete:true}));
      localStorage.setItem('sax.practice.v1.14',JSON.stringify({history}));
      navigateToTab('Practice');
    });
    const click=key=>page.evaluate(key=>document.querySelector('#studio [data-do="'+key+'"]').click(),key);
    await click('library');
    await click('drill-quiz');
    await click('answer-0');
    await click('back');
    await page.clock.fastForward(1700);
    assert.equal(await page.locator('.pc-quiz').count(),0);
    assert.equal(await page.evaluate(()=>Practice.quizHistory(14).length),2);
    await page.evaluate(()=>{let i=0;Math.random=()=>((i++%10)+.1)/10});
    await click('drill-quiz');
    const sizes=[[320,568],[390,844],[844,390],[834,1194],[1024,1366],[1194,834],[1440,900]];
    for(let i=0;i<10;i++){
      const [width,height]=sizes[i%sizes.length];
      await page.setViewportSize({width,height});
      assert.equal(await page.textContent('#pcQuestion'),'Question '+(i+1)+' / 10');
      const top=await page.locator('.pc-answers').boundingBox();
      await click('answer-'+(i<8?i+2:0));
      const answered=await page.locator('.pc-answers').boundingBox();
      assert.equal(answered.y,top.y);
      assert.equal(await page.locator('.pc-answers button:disabled').count(),12);
      assert.match(await page.textContent('#pcPoints'),new RegExp('^'+Math.min(i+1,8)+' point'));
      assert.equal(await page.locator('.pc-quiz [data-midi]').count(),1);
      const nav=await page.locator('#nav').boundingBox();
      const text=await page.locator('#pcAnswer').boundingBox();
      assert(text.y+text.height<=(nav.y>0?nav.y:height),engine.name()+' feedback '+width);
      await page.clock.fastForward(1700);
    }
    assert.equal(await page.textContent('.pc-quiz-result h3'),'8 / 10 correct');
    assert.match(await page.textContent('.pc-quiz-result p'),/B♭4.*B4/);
    assert.equal(await page.evaluate(()=>Practice.quizHistory(14).length),3);
    await click('dashboard');
    assert.match(await page.innerText('.ds-quiz'),/80% correct/);
    assert.match(await page.innerText('.ds-quiz'),/\+20 pts/);
    assert.equal(await page.locator('.ds-pitches').count(),0);
    await click('unit-week');
    assert.match(await page.innerText('.ds-quiz'),/70% correct/);
    assert.match(await page.innerText('.ds-quiz'),/\+40 pts/);
    await click('unit-month');
    assert.match(await page.innerText('.ds-quiz'),/17 of 30 correct/);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await click('quiz');
    assert.equal(await page.textContent('#pcPoints'),'0 points');
    assert.equal(await page.evaluate(()=>Practice.quizHistory(9).length),0);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed automatic quiz, answer layout, scoring, navigation, legacy and current progress');
  }finally{await browser.close()}
}
