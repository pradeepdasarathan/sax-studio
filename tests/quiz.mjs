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
    // Practice the written key selected on Scales, including both tonics.
    await page.evaluate(()=>navigateToTab('Scales'));
    await page.evaluate(()=>{$('root').value='5';$('scale').value='Major';regenerate();$('coachScale').click()});
    await click('scaleQuiz');
    assert.equal(await page.textContent('.pc-quiz h3'),'F major');
    assert.deepEqual(await page.locator('.pc-answers button').allTextContents(),['F','G','A','B♭','C','D','E']);
    const heard=[];
    for(let i=0;i<10;i++){
      await click('answer-5');
      const m=Number(await page.getAttribute('.pc-quiz [data-midi]','data-midi'));
      assert([65,67,69,70,72,74,76,77].includes(m));
      assert.equal(await page.getAttribute('.pc-answers .pc-hit','data-do'),'answer-'+m%12);
      assert.notEqual(m,heard.at(-1));
      heard.push(m);
      await page.clock.fastForward(1700);
    }
    assert.equal(new Set(heard.slice(0,8)).size,8);
    const saved=await page.evaluate(()=>Practice.quizHistory(14)[0]);
    assert.deepEqual(saved.quizScale,{root:5,type:'Major'});
    assert.equal(saved.good,heard.filter(m=>m%12===5).length);
    await click('again');
    assert.equal(await page.textContent('.pc-quiz h3'),'F major');
    await click('back');
    await click('root-4');
    await click('scaleQuiz');
    assert.deepEqual(await page.locator('.pc-answers button').allTextContents(),['E','F♯','G♯','A','B','C♯','D♯']);
    await click('back');
    assert.equal(await page.inputValue('#pcOther'),'');
    await page.selectOption('#pcOther','Minor pentatonic');
    assert.equal(await page.inputValue('#pcOther'),'Minor pentatonic');
    await click('back');
    await click('drill-quiz');
    assert.deepEqual(await page.locator('.pc-answers button').allTextContents(),['E','G','A','B','D']);
    await page.evaluate(()=>navigateToTab('Dashboard'));
    assert.match(await page.innerText('.ds-quiz'),/F major/);
    await click('quiz');
    assert.equal(await page.textContent('.pc-quiz h3'),'F major');
    await page.evaluate(()=>navigateToTab('Practice'));
    await click('lesson-3');
    await click('time-45');
    await click('drill-quiz');
    assert.equal(await page.textContent('.pc-quiz h3'),'F major');
    await click('back');
    await click('drill-scale');
    await click('root-7');
    await click('back');
    await click('drill-quiz');
    assert.equal(await page.textContent('.pc-quiz h3'),'G major');
    // Compare answer choices to the actual Practice strip in every written scale.
    const tested=await page.evaluate(()=>{
      let checked=0;
      for(const [type,degrees] of Object.entries(patterns)){
        for(let root=0;root<12;root++){
          const scale=Practice.scaleExercise(root,type,'up');
          navigateToTab('Practice',scale);
          const strip=Array.from(document.querySelectorAll('#pcStrip strong'),b=>b.textContent);
          document.querySelector('[data-do="scaleQuiz"]').click();
          const buttons=Array.from(document.querySelectorAll('.pc-answers button'));
          const names=strip.slice(0,-1).map(n=>n.slice(0,-1));
          if(buttons.length!==degrees.length || buttons.some((b,i)=>
            b.textContent!==names[i] || b.dataset.do!=='answer-'+((root+degrees[i])%12)))
            throw new Error('Choices differ from '+scale.title);
          buttons[0].click();
          const m=Number(document.querySelector('.pc-quiz [data-midi]').dataset.midi);
          if(!scale.notes.includes(m)||document.querySelector('.pc-answers .pc-hit')?.dataset.do!=='answer-'+(m%12)||
             !$('pcAnswer').textContent.includes(strip[scale.notes.indexOf(m)]))
            throw new Error('Wrong feedback for '+scale.title);
          checked++;
        }
      }
      return checked;
    });
    assert.equal(tested,216);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed all',tested,'scales, automatic quiz, answer layout, scoring, navigation, legacy and current progress');
  }finally{await browser.close()}
}
