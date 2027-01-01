import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=process.argv[2]||'http://127.0.0.1:4173/sax-studio/';
for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage({viewport:{width:1024,height:1366},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.goto(url+'#practice-scale');
    await p.waitForSelector('#pcScore');
    const checked=await p.evaluate(()=>{
      const check=(v,msg)=>{if(!v)throw Error(msg)};
      let count=0;
      const verify=d=>{
        check(d.notes.length===d.names.length&&d.rhythm.length===d.notes.length,d.title);
        d.notes.forEach((n,j)=>{
          const name=d.names[j],delta=(name.match(/♯/g)||[]).length-(name.match(/♭/g)||[]).length;
          check(n===12*(+name.at(-1)+1)+natural[letters.indexOf(name[0])]+delta&&n>=58&&n<=90&&fing(n),name+' '+d.title);
        });
        count++;
      };
      const sample=(section,item,opts={})=>Drills.build({section,item,direction:1,...opts}).notes;
      for(const [item,expected] of [[1,64],[2,65],[3,67],[6,69]]){
        check(sample(2,item)[1]===expected,'wrong interval '+item);
      }
      check(sample(2,7).slice(0,6).join()==='60,62,64,62,64,65','three-note groups');
      check(sample(2,8).slice(0,8).join()==='60,62,64,65,62,64,65,67','four-note groups');
      check(sample(3,9,{scale:'Natural minor'}).join()==='60,63,67,72','minor triad');
      check(sample(3,10,{scale:'Mixolydian'}).join()==='60,64,67,70,72','dominant seventh');
      check(Drills.build({section:2,item:9}).memory,'memory challenge');
      check(Drills.build({section:1,item:3}).wait,'self paced tone');
      check(Drills.build({section:4,item:6}).freeBeats===4,'chord targets');
      const variants=new Set();
      for(let key=0;key<12;key++){
        for(let section=0;section<6;section++){
          for(const item of Drills.choices(Drills.clean({section})).keys()){
            const test=cfg=>Drills.build({key,section,item,...cfg});
            if(section===5)for(let feel=0;feel<4;feel++)for(let level=0;level<3;level++){
              const d=test({feel,level});verify(d);
              if(!key)variants.add(d.notes.join()+'-'+d.rhythm.join());
              check(Math.abs(d.rhythm.reduce((a,b)=>a+b,0)-8)<.001,d.title);
            }
            else if(section===2||section===3)for(let span=0;span<3;span++)for(let direction=0;direction<3;direction++){
              if(section===2)for(const scale of Object.keys(patterns))verify(test({scale,span,direction}));
              else for(let inversion=0;inversion<4;inversion++)verify(test({inversion,span,direction}));
            }
            else for(const minor of [0,1])verify(test({minor}));
          }
        }
      }
      check(variants.size===48,'distinct licks');
      for(const [level,units] of Object.entries(Practice.programs)){
        const seen=new Set();
        for(const lesson of units.keys())for(let day=1;day<=28;day++){
          const args=[level,lesson,15,[],'2026-12-'+String(day).padStart(2,'0')];
          const a=Practice.dailyPlan(...args),b=Practice.dailyPlan(...args);
          check(JSON.stringify(a)===JSON.stringify(b),'stable date');
          check(units[lesson].core.every(id=>a.slice(0,3).some(d=>d.id===id)),'core');
          for(const d of a.filter(d=>d.studio)){seen.add(d.id);verify(d)}
        }
        check(Drills.families.slice(level==='beginner'?0:1).every(id=>seen.has(id)),'missing family '+level);
      }
      check(Drills.grade([1,201],[2,203],30).score===100,'on beat');
      check(Drills.grade([1,201],[2,3,203],30).score===67,'double taps');
      check(Drills.grade([1,201],[100],30).hits===0,'miss');
      window.sound=()=>{};
      window.playPhrase=(notes,time,on,done)=>{window.advance=on};
      return count;
    });
    const click=k=>p.tap('[data-do="'+k+'"]');
    const lab=k=>p.tap('[data-lab="'+k+'"]');
    const pick=async(k,v)=>{
      const field=p.locator('select#lab'+k);
      await field.selectOption(String(v));
      assert.equal(await field.inputValue(),String(v));
    };
    for(const [w,h] of [[1440,820],[1280,720],[1024,768],[1024,1366],[1366,1024],[768,1024],[390,844],[844,390],[320,568]]){
      await p.setViewportSize({width:w,height:h});
      await p.waitForTimeout(110);
      await click('demo');
      const problem=await p.evaluate(()=>{
        const sheet=$('pcScore');
        for(let i=0;i<15;i++){
          advance(i);
          if(innerWidth>=660&&(sheet.scrollHeight>sheet.clientHeight||sheet.scrollTop!==0))return 'two lines moved';
          const n=sheet.querySelector('[aria-current]');
          const r=n.ownerSVGElement.getBoundingClientRect(),box=sheet.getBoundingClientRect();
          if(n.getAttribute('aria-label')!==$('pcTarget').querySelector('b').textContent||
             $('pcTarget').querySelector('svg').getAttribute('viewBox')!=='0 0 220 410')return 'mismatch '+i;
          if(r.top<box.top-2||r.bottom>box.bottom+2)return [i,r.top,r.bottom,box.top,box.bottom];
        }
        return document.documentElement.scrollWidth>innerWidth?'overflow':null;
      });
      assert.equal(problem,null,w+' '+JSON.stringify(problem));
      await click('demo');
    }
    await p.setViewportSize({width:834,height:1194});
    await p.locator('#pcScore [data-step="2"]').tap();
    assert.equal(await p.textContent('#pcTarget b'),'E4');
    await click('names');assert(await p.isHidden('.lab-name'));
    await click('fingers');assert(await p.isHidden('#pcTarget'));
    await click('back');
    await click('today');await click('basics');
    assert.deepEqual(await p.locator('.pc-program button').allTextContents(),['Lessons','Adaptive coach']);
    for(const [width,height] of [[320,568],[390,844],[844,390],[834,1194],[1194,834],[1440,900]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(80);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.equal(await p.locator('.lab-steps button').count(),8);
      assert.equal(await p.locator('.lab-tabs button').count(),0);
    }
    await p.setViewportSize({width:834,height:1194});
    await lab('step-5');
    assert.match(await p.innerText('.lab-lesson'),/D major/);
    assert.doesNotMatch(await p.innerText('.lab-lesson'),/D4|F♯4|C♯5/);
    await click('library');
    assert.equal(await p.locator('.lab-tabs button').count(),6);
    for(const section of [1,2,3,4,5]){
      await lab('tab-'+section);
      assert.ok(await p.innerText('.lab-example h3'));
      assert.ok(await p.innerText('.lab-example p'));
      assert.doesNotMatch(await p.innerText('.lab-example'),/Starts on concert|[A-G][♭♯]?\d\s+[A-G][♭♯]?\d/);
    }
    await click('today');await click('basics');
    await lab('step-7');await lab('openCourse');
    assert.equal(await p.locator('#pcScore [data-step]').count(),12);
    await click('back');
    await click('library');await lab('tab-2');await lab('options');
    await pick('item',3);
    assert.match(await p.innerText('.lab-example h3'),/Fifths/);
    // Single-event paths, duplicate delivery and no touch refocus after the field is redrawn.
    for(const events of [['input'],['change'],['input','change']]){
      const key=events.length+(events[0]==='change'?3:0);
      await p.locator('#labkey').evaluate((field,{key,events})=>{
        field.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));
        field.focus();field.value=String(key);
        for(const type of events)field.dispatchEvent(new Event(type,{bubbles:true}));
      },{key,events});
      await p.waitForFunction(n=>JSON.parse(localStorage['sax.drills.v1.14']).config.key===n,key);
      assert.equal(await p.inputValue('#labkey'),String(key));
      assert(!await p.locator('#labkey').evaluate(el=>el===document.activeElement));
    }
    await pick('key',0);
    await pick('scale','Minor pentatonic');
    await pick('span',1);await pick('direction',1);
    await pick('item',5);assert.equal(await p.locator('#labscale').count(),0);
    await pick('item',0);assert.equal(await p.inputValue('#labscale'),'Minor pentatonic');
    await pick('scale','Major');await pick('direction',0);
    await lab('tab-3');await lab('options');await pick('item',5);await pick('inversion',2);
    await lab('open');assert.equal(await p.textContent('#pcTarget b'),'G4');
    await click('back');await lab('queue');await lab('fourths');
    assert.equal(await p.locator('#pcDrills li').count(),12);
    await lab('down-0');await lab('save');await lab('reset');await lab('confirm');await lab('load');
    assert.match(await p.textContent('#pcDrills li:first-child'),/F · Dominant/);
    await lab('queue');await lab('tab-6');
    await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+2000));
    await p.evaluate(()=>window.resumeAudio=async()=>{});
    await lab('rhythm');
    await p.clock.runFor(12200);
    for(let i=0;i<4;i++){await p.evaluate(()=>$('labPad').click());await p.clock.runFor(1000)}
    assert.match(await p.textContent('#labMsg'),/100%/);
    await p.reload();await click('back');await lab('queue');
    assert.equal(await p.locator('#pcDrills li').count(),12);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),checked,'configurations, daily pools, fingering, staff, presets and tap playback passed');
  }finally{await browser.close()}
}
