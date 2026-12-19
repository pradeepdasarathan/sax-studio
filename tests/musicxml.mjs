// Optional browser checks. Run with Playwright and Chrome/WebKit installed.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';

const concert=`<?xml version="1.0"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
<movement-title>Study &amp; &lt;test&gt;</movement-title>
<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
<part id="P1"><measure number="1">
<attributes><divisions>4</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes>
<direction><sound tempo="96"/></direction>
<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note>
<note><rest/><duration>2</duration></note>
<note><pitch><step>D</step><alter>1</alter><octave>4</octave></pitch><duration>6</duration><tie type="start"/></note>
<backup><duration>12</duration></backup>
<note><pitch><step>F</step><octave>3</octave></pitch><duration>12</duration><voice>2</voice></note>
<note><chord/><pitch><step>A</step><octave>3</octave></pitch><duration>12</duration><voice>2</voice></note>
</measure><measure number="2">
<note><pitch><step>D</step><alter>1</alter><octave>4</octave></pitch><duration>4</duration><tie type="stop"/></note>
<note><pitch><step>F</step><octave>4</octave></pitch><duration>8</duration></note>
</measure></part></score-partwise>`;

for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(new URL('../index.html#key-finder',import.meta.url).href);
    await page.click('[data-page=melody]');
    const file=xml=>page.setInputFiles('#hmFile',{name:'sample.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)});
    await file(concert);
    await page.waitForSelector('#mxOpen');
    assert.match(await page.innerText('#mxPitch'),/C4 concert → D5/);
    await page.check('#mxWritten');
    assert.match(await page.innerText('#mxPitch'),/B♭2 concert → C4/);
    await page.selectOption('#mxPart','1');
    assert.match(await page.innerText('#mxPitch'),/A3 concert → B4/);
    await page.selectOption('#mxPart','0');
    await page.click('#mxOpen');
    assert.equal(await page.inputValue('#hmName'),'Study & <test>');
    assert.deepEqual(await page.locator('.hm-note strong').allTextContents(),['D5','Rest','F5','F5','G5']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    for(const invalid of ['<wrong/>','<broken','<!DOCTYPE score-partwise [<!ENTITY a "x">]><score-partwise/>']){
      await file(invalid);
      await page.waitForFunction(()=>document.querySelector('#mxMessage')?.textContent.length>12);
      assert.equal(await page.isVisible('#mxOpen'),false);
      await page.click('#mxCancel');
      assert.equal(await page.inputValue('#hmName'),'Study & <test>');
    }
    const data=await page.evaluate(async xml=>{
      const decode=source=>MusicXML.open(new TextEncoder().encode(source),'test.xml');
      const original=(await decode(xml)).select(0);
      const output=[];
      for(const offset of [2,9,14,21]){
        const {events,meter,bpm}=original;
        const written=Melody.transpose(events,offset);
        const bars=Melody.measures(events,written.notes,meter);
        const encoded=Melody.xml(bars,bpm,offset,meter,'Test & <title>');
        const score=await decode(encoded);
        const result=score.select(0,offset);
        output.push({offset,result,title:score.title});
      }
      return output;
    },concert);
    for(const {offset,result,title} of data){
      assert.equal(title,'Test & <title>');
      assert.equal(result.marked,true);
      assert.equal(result.meter,'3/4');
      assert.equal(result.bpm,96);
      assert.deepEqual(result.events,[{m:60,n:2},{m:null,n:1},{m:63,n:5},{m:65,n:4}],'round trip '+offset);
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed MusicXML import, voices, ties, written pitch override, malformed files and all four sax round trips');
  }finally{await browser.close()}
}
