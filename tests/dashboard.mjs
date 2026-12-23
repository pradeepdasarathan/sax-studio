import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const page=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:1024,height:1366}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4500);
    await page.goto(url+'#dashboard');
    await page.waitForSelector('#dailySummary');
    await page.evaluate(()=>{
      const rows=[];
      for(let i=0;i<5;i++){
        const date=new Date();
        date.setDate(date.getDate()-i);
        for(const root of [0,7]){
          const notes=[60,62,64,65,67,69,71,72].flatMap((m,j)=>[0,1,2].map(k=>[m,m===65?16+k:k===0&&j<=i+1?-14:2+j,600,3+j%4,m]));
          rows.push({day:PracticeTracker.localDay(date),at:date.getTime(),source:'Practice',horn:14,scale:{root,type:'Major'},ms:155000,
            notes,mode:'beat',responses:i?undefined:notes.map(([m])=>[m,120+m%7*20])});
        }
      }
      localStorage.setItem('sax.sessions.v1.14',JSON.stringify(rows));
      DailySummary.refresh();
    });
    const sizes=[[320,568],[390,844],[844,390],[834,1194],[1024,1366],[1194,834],[1440,900]];
    const capture=async name=>{
      if(process.env.PREVIEW && engine===chromium)
        await page.screenshot({path:process.env.PREVIEW+'/'+name+'.png',fullPage:true});
    };
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await capture('notes-'+width);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('.ds-note,.ds-scale,.ds-cols')].every(el=>!el.offsetWidth||el.scrollWidth<=el.clientWidth+1)),engine.name()+' dashboard '+width);
    }
    await page.click('[data-do="unit-week"]');
    assert.equal(await page.locator('.ds-columns button').count(),7);
    assert.match(await page.innerText('[data-do="metric-response"] b'),/ms/);
    await page.click('[data-do="unit-month"]');
    assert.equal(await page.locator('[data-do="date-next"]').isDisabled(),true);
    await page.click('[data-do="date-prev"]');
    assert.equal(await page.locator('[data-do="date-next"]').isDisabled(),false);
    await page.click('[data-do="date-next"]');
    await page.locator('.ds-calendar input').fill('2024-02-29');
    assert.equal(await page.locator('.ds-columns button').last().locator('span').last().innerText(),'26–29');
    await page.click('[data-do="date-today"]');
    for(const unit of ['month','week']){
      await page.click('[data-do="unit-'+unit+'"]');
      for(const key of ['response','time','spread','accuracy']){
        await page.click('[data-do="metric-'+key+'"]');
        assert.equal(await page.getAttribute('[data-do="metric-'+key+'"]','aria-pressed'),'true');
        await page.locator('.ds-pitch summary').first().click();
        await page.locator('.ds-scale summary').first().click();
        for(const [width,height] of sizes){
          await page.setViewportSize({width,height});
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
            [...document.querySelectorAll('.ds-columns button,.ds-date,.ds-metrics button,.ds-trend')].every(el=>el.scrollWidth<=el.clientWidth+1)),engine.name()+' '+unit+' '+key+' '+width);
          if(process.env.PREVIEW&&engine===chromium&&key==='accuracy'&&[390,1024].includes(width))
            await page.locator('.ds-period').screenshot({path:process.env.PREVIEW+'/'+unit+'-'+width+'.png'});
        }
      }
    }
    await page.click('[data-do="unit-month"]');
    await page.locator('.ds-columns button:enabled').last().click();
    assert.equal(await page.getAttribute('[data-do="unit-week"]','aria-pressed'),'true');
    await page.locator('.ds-columns button:enabled').last().click();
    assert.equal(await page.getAttribute('[data-do="unit-day"]','aria-pressed'),'true');
    assert.match(await page.innerText('.ds-tip h3'),/F4/);
    await page.click('[data-do="date-prev"]');
    assert.equal(await page.locator('.ds-pitch summary em').nth(1).textContent(),'—');
    await page.click('[data-do="date-today"]');
    await page.locator('.ds-scale summary').nth(1).click();
    await page.click('[data-do="scale-7"]');
    assert.equal(await page.innerText('#pcTarget b'),'G4');
    await page.click('#nav [aria-label="Dashboard"]');
    await page.click('.ds-tip button');
    assert.equal(await page.innerText('#pcTarget b'),'F4');
    await page.click('#nav [aria-label="Scales"]');
    assert.doesNotMatch(await page.innerText('#overview'),/Pressed|Open/);
    assert.match(await page.innerText('#visual .legend'),/Pressed.*Open/);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>{document.getElementById('root').value='0';document.getElementById('scale').value='Major';regenerate()});
      await capture('score-'+width);
      assert(await page.isVisible('#visual .legend'));
      await page.locator('.score-key .notation').nth(4).click();
      assert.equal(await page.innerText('#note'),'G4');
      if(width===1024){
        const staff=await page.locator('.staff-lines path').boundingBox();
        assert(staff.height>=86,'large iPad staff height');
      }
      const issues=await page.evaluate(()=>{
        const bad=[];
        for(const type of ['Major','Harmonic minor','Chromatic','Major pentatonic']){
          for(const root of [0,1,6,8,11]){
            $('root').value=root;
            $('scale').value=type;
            regenerate();
            for(const key of document.querySelectorAll('.score-key')){
              const oval=key.querySelector('ellipse');
              const box=oval.getBoundingClientRect(),note=key.querySelector('.notation').getBoundingClientRect();
              const chart=key.querySelector('.chart').getBoundingClientRect();
              const staff=key.closest('.score-line').querySelector('.staff-lines path').getBoundingClientRect();
              const spacing=staff.height/4;
              const expected=staff.top+(Number(oval.getAttribute('cy'))-50)*spacing/10;
              const centered=Math.abs((box.left+box.right-chart.left-chart.right)/2)<1;
              if(!centered||spacing<6.9||Math.abs((box.top+box.bottom)/2-expected)>1||
                 box.left<note.left||box.right>note.right||box.bottom>=chart.top)
                bad.push([type,root,key.dataset.i,spacing]);
            }
          }
        }
        return bad.slice(0,3);
      });
      assert.deepEqual(issues,[],engine.name()+' staff '+width+JSON.stringify(issues));
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'dashboard, practice links and staff alignment passed at',sizes.length,'sizes');
  }finally{await browser.close()}
}
