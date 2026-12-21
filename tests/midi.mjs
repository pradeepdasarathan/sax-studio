// Use two simulated controllers to test routing, hot plug and octave mapping.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#fingerings';
for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const page=await browser.newPage({serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(6000);
    await page.addInitScript(()=>{
      const access={inputs:new Map()};
      window.requests=[];
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
        requests.push(options);
        if(requests.length===1)throw new Error('permission denied');
        return access;
      }});
      window.plug=(id,state='connected')=>{
        const p=access.inputs.get(id)||Object.assign(new EventTarget(),{
          id,name:'Keyboard '+id,type:'input',open:async()=>{},close:async()=>{}
        });
        p.state=state;
        access.inputs.set(id,p);
        access.onstatechange?.({port:p});
      };
      window.send=(id,...data)=>access.inputs.get(id).dispatchEvent(new MessageEvent('midimessage',{data:new Uint8Array(data)}));
    });
    await page.goto(url);
    const send=(...data)=>page.evaluate(args=>send(...args),data);
    const note=()=>page.textContent('#note');
    const chord=()=>page.locator('#fpCards [data-sax]').evaluateAll(cards=>cards.map(b=>+b.dataset.sax));
    const plug=(...args)=>page.evaluate(args=>plug(...args),args);
    const settings=()=>page.getByRole('button',{name:'Settings',exact:true}).click();
    const done=()=>page.click('#soundDone');
    await settings();
    assert.equal(await page.textContent('#soundTitle'),'Settings');
    assert.deepEqual(await page.evaluate(()=>requests),[]);
    await page.click('#midiConnect');
    assert.match(await page.textContent('#midiStatus'),/permissions/);
    await page.click('#midiConnect');
    assert.deepEqual(await page.evaluate(()=>requests),[{sysex:false},{sysex:false}]);
    assert.match(await page.textContent('#midiStatus'),/No inputs/);
    await plug('A');
    await plug('B');
    assert.equal(await page.inputValue('#midiInput'),'A');
    await page.selectOption('#midiInput','B');
    await send('B',144,60,88);
    assert.match(await page.textContent('#midiStatus'),/C4/);
    await done();
    await send('A',144,60,90);
    assert.equal(await note(),'B♭3');
    await send('B',144,60,75);
    for(const [shift,label] of [[14,'D5'],[2,'D4'],[9,'A4'],[21,'A5']]){
      await page.selectOption('#horn',String(shift));
      assert.equal(await note(),label);
      assert.equal(await page.textContent('#fpPitch'),'C4');
      assert.equal(await page.inputValue('#pick'),String(60+shift));
    }
    await send('B',145,64,80);
    await send('B',145,67,70);
    for(const shift of [21,14,2,9]){
      await page.selectOption('#horn',String(shift));
      assert.deepEqual(await chord(),[60,64,67].map(n=>n+shift));
      assert.equal(await page.textContent('#fpConcert'),'C major');
    }
    await send('B',145,64,0);
    await send('B',129,67,0);
    await page.waitForSelector('#fpChord',{state:'hidden'});
    assert.equal(await note(),'A4');
    await send('B',128,60,0);
    await send('B',144,115,85);
    assert.match(await page.textContent('#fpHelp'),/Outside range/);
    await send('B',144,115,0);
    await send('B',144,61,87);
    assert.equal(await note(),'B♭4');
    assert(await page.isVisible('#alt'));
    await send('B',176,123,0);
    await send('B',144,62,98);
    assert.equal(await note(),'B4');
    await plug('B','disconnected');
    await settings();
    assert.match(await page.textContent('#midiStatus'),/disconnected/);
    await plug('B');
    assert.match(await page.textContent('#midiStatus'),/Connected/);
    await done();
    await send('B',144,60,46);
    assert.equal(await note(),'A4');
    assert(await page.isHidden('#fpChord'));
    await page.click('#next');
    await page.selectOption('#horn','14');
    assert.equal(await note(),'B♭4');
    await page.click('#nav [aria-label="Scales"]');
    await send('B',144,65,50);
    await page.click('#nav [aria-label="Fingerings"]');
    await send('B',144,60,78);
    assert.equal(await note(),'D5');
    await settings();
    await page.selectOption('#midiInput','');
    await done();
    await send('B',144,62,70);
    assert.equal(await note(),'D5');
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed controller selection, notes, chords, all saxes, range, reconnect and Off');
  }finally{await browser.close()}
}
