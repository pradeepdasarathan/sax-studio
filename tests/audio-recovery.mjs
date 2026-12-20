// Run with a local server and Playwright. Exercise Web Audio without a microphone.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#key-finder';
const score='<score-partwise><part-list><score-part id="s"><part-name>Piano</part-name></score-part></part-list>'+
  '<part id="s"><measure number="1"><attributes><divisions>4</divisions></attributes>'+
  '<direction><sound tempo="120"/></direction>'+
  [...'CDEFGFEDC'].map(step=>'<note><pitch><step>'+step+'</step><octave>4</octave></pitch><duration>4</duration></note>').join('')+
  '</measure></part></score-partwise>';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const page=await browser.newPage({viewport:{width:1024,height:1366},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>{
      const start=AudioBufferSourceNode.prototype.start;
      window.started=[];
      AudioBufferSourceNode.prototype.start=function(...args){
        window.started.push({context:this.context,rate:this.playbackRate.value});
        return start.apply(this,args);
      };
    });
    await page.goto(url);
    await page.click('[data-page=melody]');
    await page.setInputFiles('#hmFile',{name:'Recovery.musicxml',mimeType:'application/xml',buffer:Buffer.from(score)});
    await page.click('#mxOpen');
    const play=page.locator('[data-hm=play]');
    const paused=()=>page.waitForFunction(()=>document.querySelector('[data-hm=play]')?.textContent.includes('Resume'));
    const resume=async()=>{
      const n=await page.evaluate(()=>started.length);
      await play.click();
      await page.waitForFunction(n=>started.length>n,n);
      assert(await page.evaluate(()=>started.at(-1).context!==started.at(-2).context));
    };
    await play.click();
    await page.waitForFunction(()=>document.querySelector('.hm-note.hm-on')?.dataset.i==='2');
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    await paused();
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await resume();
    await page.waitForFunction(()=>document.querySelector('.hm-note.hm-on')?.dataset.i==='2');
    await page.evaluate(()=>started.at(-1).context.suspend());
    await paused();await resume();
    await page.evaluate(()=>Object.defineProperty(started.at(-1).context,'currentTime',{value:0}));
    await paused();await resume();
    await page.evaluate(()=>started.at(-1).context.close());
    await paused();await resume();
    await play.click();
    await page.evaluate(()=>{started.at(-1).context.resume=()=>new Promise(()=>{})});
    await play.click();await paused();await resume();
    await play.click();
    await page.selectOption('#horn','9');
    await page.selectOption('#hmSpeed','0.5');
    await page.click('[data-hm=loop]');
    await page.reload();
    assert.equal(await page.inputValue('#hmName'),'Recovery');
    assert.equal(await page.inputValue('#horn'),'9');
    assert.equal(await page.inputValue('#hmSpeed'),'0.5');
    assert.equal(await page.getAttribute('[data-hm=loop]','aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>started.length),0);
    await play.click();
    await page.waitForFunction(()=>started.length>0);
    await play.click();
    await page.click('[data-hm=discard]');
    await page.reload();
    await page.click('[data-page=melody]');
    assert.equal(await page.locator('#hmName').count(),0);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed background, suspended, stalled, closed, pending restart, reload and discard');
  }finally{await browser.close()}
}
