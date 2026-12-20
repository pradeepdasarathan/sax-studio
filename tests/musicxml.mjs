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
    const expression=await page.evaluate(async()=>{
      const decode=async src=>(await MusicXML.open(new TextEncoder().encode(src),'test.xml')).select(0);
      const note=(step,n,marks='')=>`<note><pitch><step>${step}</step><octave>4</octave></pitch>
        <duration>${n}</duration><notations>${marks}</notations></note>`;
      const src=`<score-partwise><part-list><score-part id="P1"><part-name>Solo</part-name></score-part></part-list>
      <part id="P1"><measure number="1"><attributes><divisions>8</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <direction><direction-type><dynamics><p/></dynamics></direction-type><sound dynamics="50"/></direction>
      <direction><direction-type><wedge type="crescendo"/></direction-type></direction>
      ${note('C',2,'<articulations><staccato/></articulations>')}
      ${note('D',1,'<slur type="start"/>')}${note('E',1)}${note('F',28)}
      </measure><measure number="2"><attributes><time><beats>5</beats><beat-type>4</beat-type></time></attributes>
      <direction><direction-type><wedge type="stop"/></direction-type></direction>
      <direction><direction-type><dynamics><f/></dynamics></direction-type></direction>
      <note><grace slash="yes"/><pitch><step>G</step><octave>4</octave></pitch></note>
      ${note('A',8,'<slur type="stop"/><articulations><accent/></articulations>')}${note('B',32)}
      </measure></part></score-partwise>`;
      const track=await decode(src),written=Melody.transpose(track.events,14);
      const bars=Melody.measures(track.events,written.notes,track.meter,track);
      const back=await decode(Melody.xml(bars,track.bpm,14,track.meter));
      const seq=Melody.performance(bars,track);
      const loop=Melody.performance(bars,track,2,2,.5);
      return {track,back,seq,loop};
    });
    const {track,back,seq,loop}=expression;
    assert.deepEqual(back.layout,track.layout);
    assert.deepEqual(back.events,track.events);
    assert.deepEqual(back.directions,track.directions);
    assert.equal(track.meterLabel,'Mixed meter');
    assert.deepEqual(seq.map(e=>e.m),[74,76,78,79,81,83,85]);
    assert.equal(seq[0].style.gate,.5);
    assert.equal(seq[1].join,true);
    assert(seq[3].style.endLevel>seq[3].style.level);
    assert(loop[1].style.strong);
    assert.equal(loop[1].join,false);
    assert(Math.abs(loop.reduce((n,e)=>n+e.seconds,0)-7.5)<1e-6);
    // A tiny original study covers the rhythmic and expression cases found
    // in the two Ave Maria arrangements and the alternate endings in Joplin.
    const study=[
      '<score-partwise><part-list><score-part id="P"><part-name>Piano</part-name></score-part></part-list><part id="P">',
      '<measure number="1"><attributes><divisions>12</divisions><key><fifths>2</fifths><mode>major</mode></key></attributes>',
      '<barline location="left"><repeat direction="forward"/></barline>',
      '<direction><direction-type><words>Lent &amp; &lt;calme&gt;</words></direction-type><sound tempo="44"/></direction>',
      '<harmony><root><root-step>D</root-step></root><kind>major</kind></harmony>',
      ...['D','E','D'].map((n,i)=>'<note><pitch><step>'+n+'</step><octave>4</octave></pitch><duration>4</duration>'+
        '<type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>'+
        (i===1?'':'<notations><tuplet type="'+(i?'stop':'start')+'"/></notations>')+
        '<lyric><text>la</text></lyric></note>'),
      '</measure><measure number="2"><barline location="left"><ending number="1" type="start"/></barline>',
      '<direction><direction-type><words>rit.</words></direction-type><sound tempo="30"/></direction>',
      '<note><pitch><step>A</step><octave>4</octave></pitch><duration>12</duration><notations><articulations><breath-mark/></articulations></notations></note>',
      '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>',
      '<measure number="3"><attributes><key><fifths>-2</fifths></key></attributes>',
      '<barline location="left"><ending number="2" type="start"/></barline>',
      '<direction><direction-type><rehearsal>B</rehearsal></direction-type><sound tempo="164"/></direction>',
      '<note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>12</duration>',
      '<notations><ornaments><trill-mark/></ornaments><fermata/></notations></note>',
      '<barline location="right"><ending number="2" type="discontinue"/></barline></measure></part></score-partwise>'
    ].join('');
    const result=await page.evaluate(async source=>{
      const read=async str=>(await MusicXML.open(new TextEncoder().encode(str),'music.xml')).select(0);
      const score=await read(source);
      const make=(s,horn)=>Melody.measures(s.events,Melody.transpose(s.events,horn).notes,s.meter,s);
      const bars=make(score,14);
      const seq=Melody.performance(bars,score);
      const exports=[];
      for(const h of [2,9,14,21]){
        const xml=Melody.xml(make(score,h),score.bpm,h);
        const back=await read(xml);
        exports.push({xml,back,shift:Melody.transpose(score.events,h).shift});
      }
      return {score,seq,exports,loop:Melody.performance(bars,score,2,2,.5)};
    },study);
    assert.equal(result.score.bpm,44);
    const {seq:played}=result;
    const total=events=>events.reduce((a,e)=>a+e.seconds,0);
    assert.deepEqual(played.filter(e=>e.bar===0).map(e=>e.m),[76,78,76,76,78,76]);
    assert(played.filter(e=>e.bar===0).every(e=>Math.abs(e.seconds-20/44)<1e-6));
    assert.equal(played.filter(e=>e.m===null).length,1);
    assert(Math.abs(total(result.loop)-4)<1e-6);
    assert(Math.abs(total(played)-(120/44+2+90/164))<1e-6);
    assert(played.filter(e=>e.bar===2).length>1);
    for(const {xml,back,shift} of result.exports){
      assert.deepEqual(back.events,result.score.events.map(e=>({...e,m:e.m+shift})));
      assert.deepEqual(back.directions,result.score.directions);
      assert(xml.includes('Lent &amp; &lt;calme&gt;'));
      assert(xml.includes('<breath-mark/>')&&xml.includes('<trill-mark/>')&&xml.includes('<ending number="2"'));
    }
    assert.match(result.exports[2].xml,/<fifths>4<\/fifths>/);
    assert.match(result.exports[2].xml,/<root-step>E<\/root-step>/);
    await file(study);
    await page.click('#mxOpen');
    assert.equal(await page.locator('.hm-cue',{hasText:'Lent & <calme>'}).count(),1);
    await page.click('[data-hm=details]');
    assert((await page.locator('.hm-cue').allTextContents()).includes('E'));
    await page.selectOption('#hmHold','2');
    await page.click('[data-hm=save]');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed MusicXML import, voices, ties, written pitch override, malformed files and all four sax round trips');
  }finally{await browser.close()}
}
