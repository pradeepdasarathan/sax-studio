// Render the local arrangement into memory. No speakers or microphone needed.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=(process.argv[2]||'http://127.0.0.1:4173/sax-studio/')+'#practice';
for(const engine of [webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--disable-audio-output']}:{});
  try{
    const p=await browser.newPage();
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);
    await p.waitForSelector('[data-do="adaptive"]');
    const cached=await p.evaluate(async()=>{
      const reg=await navigator.serviceWorker.ready;
      return !!reg.active&&!!await caches.match(new URL('./coach.js',location.href).href);
    });
    assert(cached);
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector('[data-do="adaptive"]');
    const outputs=await p.evaluate(async()=>{
      const result=[];
      for(const [tune] of Coach.tunes.entries()){
        const song=Coach.build(Coach.settings({tune}),'advanced',15,[]).piece;
        const rate=22050,beat=.64;
        ctx=new OfflineAudioContext(2,Math.ceil((song.meter*8*beat+1)*rate),rate);
        const sax=ctx.createChannelMerger(2),lead=ctx.createGain(),pad=ctx.createGain();
        lead.connect(sax,0,0);pad.connect(sax,0,1);sax.connect(ctx.destination);
        const arrange=Coach.backing(song,14,beat);
        let at=.04;
        for(const [i,m] of song.notes.entries()){
          arrange(ctx,pad,at,i);
          const duration=beat*song.rhythm[i];
          legatoNote(await phraseSample(m,song.styles[i]),lead,at,duration,
            !i||song.styles[i-1].separate,!!song.styles[i].separate,song.styles[i],i);
          at+=duration;
        }
        const frame=await ctx.startRendering();
        const a=frame.getChannelData(0),b=frame.getChannelData(1);
        let peak=0,sa=0,sb=0;
        for(let i=0;i<a.length;i++){
          peak=Math.max(peak,Math.abs(a[i]+b[i]));
          sa+=a[i]**2;sb+=b[i]**2;
        }
        result.push([peak,Math.sqrt(sa/a.length),Math.sqrt(sb/a.length)]);
      }
      return result;
    });
    assert.equal(outputs.length,12);
    console.log(engine.name(),'offline peak / sax RMS / backing RMS',outputs.map(row=>row.map(n=>n.toFixed(3))));
    for(const [peak,sax,backing] of outputs)assert(peak<1&&sax>.01&&backing>.005&&backing<sax);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
