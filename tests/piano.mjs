// Exercise the touch keyboard, sounding octave and written fingerings on a tablet.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#piano';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const page=await browser.newPage({viewport:{width:1024,height:1366},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const notes=()=>page.locator('#skCards [data-sax]').evaluateAll(cards=>cards.map(b=>+b.dataset.sax));
    const key=pc=>page.tap('#skPianoKeys [data-key="'+pc+'"]');
    await page.goto(url);
    await page.waitForSelector('#skPiano');
    assert.deepEqual(await notes(),[74]);
    await page.tap('#skChord');
    await page.tap('#skExample');
    for(const [horn,expected] of [['14',[74,78,81]],['2',[62,66,69]],['9',[69,73,76]],['21',[81,85,88]]]){
      await page.selectOption('#horn',horn);
      assert.deepEqual(await notes(),expected);
      assert.equal(await page.locator('#skCards svg').count(),3);
      assert.equal(await page.isVisible('#skShift'),false);
    }
    await page.tap('#skHigher');
    assert.deepEqual(await notes(),[81,85,88]);
    assert.ok(await page.isVisible('#skShift'));
    await page.tap('#skLower');
    await page.selectOption('#horn','14');
    assert.equal(await page.innerText('#skSaxName'),'D major');
    assert.deepEqual(await page.locator('#skCards strong').allTextContents(),['D5','F♯5','A5']);
    if(engine===chromium){
      await page.tap('#skArp');
      await page.waitForSelector('#skCards .sk-playing[data-sax="78"]');
      assert.ok(await page.isVisible('#skPianoKeys .sk-playing[data-key="4"]'));
      await page.waitForSelector('#skArp[aria-pressed="false"]');
      await page.tap('#skArp');
      await page.waitForSelector('#skCards .sk-playing');
      await page.tap('#skArp');
      assert.equal(await page.locator('#skPiano .sk-playing').count(),0);
    }
    await page.tap('#skClear');
    assert.ok(await page.isDisabled('#skArp'));
    for(const pc of [9,2,6])await key(pc);
    assert.deepEqual(await page.locator('#skCards strong').allTextContents(),['E5','G♯5','B5']);
    await key(6);
    assert.deepEqual(await notes(),[76,83]);
    await page.setViewportSize({width:1194,height:834});
    await key(4);await key(5);
    const rows=()=>page.locator('#skCards button').evaluateAll(cards=>{
      const counts=new Map();
      for(const card of cards)counts.set(card.offsetTop,(counts.get(card.offsetTop)||0)+1);
      return [...counts.values()];
    });
    const keyboardWidth=async()=>(await page.locator('#skPianoKeys').boundingBox()).width;
    const narrow=await keyboardWidth();
    await key(7);
    assert.deepEqual(await notes(),[76,78,79,81,83]);
    assert.ok(await keyboardWidth()>1.8*narrow);
    for(const [width,height] of [[1194,834],[1024,1366],[390,844],[320,670]]){
      await page.setViewportSize({width,height});
      assert.deepEqual(await rows(),[5]);
      assert.ok(await page.locator('#skCards').evaluate(cards=>cards.scrollWidth<=cards.clientWidth+1));
    }
    await page.setViewportSize({width:1194,height:834});
    await key(7);
    assert.equal(await keyboardWidth(),narrow);
    await key(7);await key(11);
    assert.deepEqual(await rows(),[3,3]);
    for(const pc of [0,1,3,6,8,10])await key(pc);
    assert.deepEqual(await rows(),[4,4,4]);
    await page.setViewportSize({width:1024,height:1366});
    await page.tap('#skSingle');
    await key(1);
    assert.deepEqual(await notes(),[75]);
    await page.tap('[data-page="listen"]');
    await page.tap('#skDemo');
    await page.waitForTimeout(300);
    await page.tap('[data-piano="0"]');
    assert.equal(await page.innerText('#skQuick strong'),'D5');
    await page.tap('#skBuildChord');
    await key(4);await key(7);
    assert.deepEqual(await notes(),[74,78,81]);
    await page.goto(url.split('#')[0]+'#fingerings');
    await page.waitForSelector('#fpKeys button');
    assert.equal(await page.isVisible('#fingers'),false);
    assert.equal(await page.isVisible('#fingerList'),false);
    assert.equal(await page.title(),'Sax Studio');
    assert.equal((await page.innerText('#topbar h1')).trim(),'Sax Studio');
    for(const [width,height] of [[320,670],[390,792],[430,873],[667,375],[814,430],[844,390]]){
      await page.setViewportSize({width,height});
      const layout=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        return {
          tilesInside:rect('#notes button').top>=rect('#visual').top,
          pianoVisible:rect('#fpKeys').bottom<=rect('#nav').top,
          icons:[...document.querySelectorAll('#nav svg')].filter(i=>i.getBoundingClientRect().height>0).length,
          navPadding:parseFloat(getComputedStyle(document.querySelector('#nav')).paddingBottom)
        };
      });
      assert.ok(layout.tilesInside&&layout.pianoVisible&&layout.icons===7&&layout.navPadding>=(width>height?7:18),
        JSON.stringify({width,height,layout}));
    }
    // Alternate fingerings must change the keys without shifting the Explorer.
    const positions=()=>page.evaluate(()=>['#notes','#keys','#transport','#fpKeys'].map(id=>
      document.querySelector(id).getBoundingClientRect().top));
    const tapWritten=m=>page.tap('#notes [data-i="'+(m-58)+'"]');
    const diagram=()=>page.innerHTML('#keys');
    for(const [width,height] of [[320,670],[390,844],[844,390],[834,1194],[1194,834],[1024,1366]]){
      await page.setViewportSize({width,height});
      await tapWritten(58);
      assert.ok(await page.isHidden('#alt'));
      for(const m of [70,82]){
        await tapWritten(m-1);
        const before=await positions();
        await tapWritten(m);
        assert.deepEqual(await positions(),before);
        const [heading,alt,card]=await Promise.all(['.fpTitle h2','#alt','#visual'].map(s=>page.locator(s).boundingBox()));
        assert.ok(Math.abs(alt.x+alt.width-card.x-card.width)<1,'Align Alt B-flat with the card edge at '+width);
        assert.ok(Math.abs(alt.y+alt.height/2-heading.y-heading.height/2)<1,'Center Alt B-flat on the title at '+width);
        const standard=await diagram();
        assert.equal(await page.getAttribute('#alt','aria-pressed'),'false');
        await page.tap('#alt');
        assert.equal(await page.getAttribute('#alt','aria-pressed'),'true');
        assert.notEqual(await diagram(),standard);
        assert.deepEqual(await positions(),before);
        await tapWritten(m+1);
        assert.ok(await page.isHidden('#alt'));
        assert.deepEqual(await positions(),before);
        await tapWritten(m);
        assert.equal(await diagram(),standard);
      }
    }
    const chosen='#fpKeys [aria-pressed=true]';
    for(const shift of [14,2,9,21]){
      await page.selectOption('#horn',String(shift));
      assert.equal(await page.locator('#fpKeys [data-written-note]').count(),33);
      await page.tap('#fpKeys [data-written-note="'+(60+shift)+'"]');
      assert.equal(await page.innerText('#fpPitch'),'C4');
      assert.equal(await page.innerText('#note'),({14:'D5',2:'D4',9:'A4',21:'A5'})[shift]);
      await page.tap('#next');
      assert.equal(await page.innerText('#fpPitch'),'C♯4');
      assert.equal(await page.getAttribute(chosen,'data-written-note'),String(61+shift));
      for(const index of [0,32]){
        await page.tap('#notes [data-i="'+index+'"]');
        assert.equal(await page.getAttribute(chosen,'data-written-note'),String(58+index));
      }
    }
    await page.selectOption('#horn','14');
    if(engine===chromium){
      await page.tap('#hear');
      await page.waitForSelector('#hear.is-sounding');
      assert.equal(await page.innerText('#hear'),'Hear pitch');
      await page.tap('#hear');
      assert.ok(await page.isVisible('#hear.is-sounding'));
      assert.equal(await page.innerText('#hear'),'Hear pitch');
      await page.waitForSelector('#hear:not(.is-sounding)');
      assert.equal(await page.innerText('#hear'),'Hear pitch');
      await page.tap('#play');
      await page.waitForSelector('#fpKeys [data-written-note="59"][aria-pressed=true]');
      assert.match(await page.innerText('#play'),/Stop/);
      assert.equal(await page.innerText('#hear'),'Hear pitch');
      await page.tap('#play');
      assert.equal(await page.getAttribute('#play','aria-pressed'),'false');
      assert.match(await page.innerText('#play'),/Walk/);
      assert.equal(await page.innerText('#hear'),'Hear pitch');
    }
    for(const [width,height] of [[1024,1366],[1194,834],[844,390],[320,670],[390,844]]){
      await page.setViewportSize({width,height});
      const buttons=await page.locator('#transport button:visible').evaluateAll(bs=>bs.map(b=>({
        y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight,fits:b.scrollWidth<=b.clientWidth+1
      })));
      assert.equal(buttons.length,4);
      assert.ok(buttons.every(b=>b.y===buttons[0].y&&b.w>=44&&b.h>=44&&b.fits),JSON.stringify({width,buttons}));
    }
    await page.tap('#fpKeys [data-written-note="74"]');
    assert.equal(await page.innerText('#note'),'D5');
    const tile=m=>'#notes [data-i="'+(m-58)+'"]';
    const fp=m=>'#fpKeys [data-written-note="'+m+'"]';
    await page.click(tile(74),{delay:610});
    assert.ok(await page.isVisible('#fpChord'));
    await page.tap(fp(78));
    await page.tap(tile(81));
    assert.equal(await page.innerText('#fpWritten'),'D major');
    assert.equal(await page.innerText('#fpConcert'),'C major');
    assert.equal(await page.locator('#notes .on').count(),3);
    assert.equal(await page.locator(chosen).count(),3);
    if(engine===chromium){
      await page.tap('#fpPlay');
      await page.waitForSelector('#fpCards [data-sax="78"].fp-playing');
      assert.ok(await page.isVisible(fp(78)+'.fp-playing'));
      await page.tap('#fpPlay');
      assert.equal(await page.locator('.fp-playing').count(),0);
    }
    await page.tap(fp(78));
    assert.equal(await page.locator('#fpCards button').count(),2);
    await page.tap('#fpClear');
    assert.ok(await page.isVisible('#keys'));
    await page.click(tile(60),{modifiers:['Shift']});
    await page.tap(tile(64));await page.tap(tile(67));
    assert.equal(await page.innerText('#fpWritten'),'C major');
    assert.equal(await page.innerText('#fpConcert'),'B♭ major');
    await page.tap('#fpClear');
    const point=await page.locator(tile(67)).boundingBox();
    await page.mouse.move(point.x+30,point.y+30);
    await page.mouse.down();
    await page.mouse.move(point.x-25,point.y+30);
    await page.waitForTimeout(580);
    await page.mouse.up();
    assert.ok(await page.isHidden('#fpChord'));
    await page.goto(url);
    await page.waitForSelector('#skPiano');
    assert.equal(await page.isVisible('#fingerPiano'),false);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'Piano passed');
  }finally{await browser.close()}
}
