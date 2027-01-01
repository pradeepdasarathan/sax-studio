// Bump the release whenever a shell file or a sample changes.
const CACHE='sax-studio-beginner-basics-1';
const SHELL=['./','./index.html','./midi.js','./coach.js','./home.js','./home.css','./drills.js','./drills.css','./practice.js','./practice.css','./tracking.js','./dashboard.js','./tracking.css','./listening.js','./song-key.js','./musicxml.js','./melody.js','./melody.css','./song-analysis.js','./song-key.css','./tuner.js','./tuner.css','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png'];
const AUDIO=['./audio/MTG-NOTICE.txt','./audio/vcsl-tenor-vibrato.mp3'];
for(const [horn,lo,hi] of [[14,45,75],[2,57,87],[9,48,81],[21,36,69]]) {
  AUDIO.push('./audio/mtg-'+horn+'-p.mp3','./audio/mtg-'+horn+'-f.mp3');
  for(let m=lo;m<=hi;m+=3) AUDIO.push('./audio/'+horn+'-'+m+'.mp3');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})));
  // A missing sample should not prevent the app shell from working offline.
  for(let i=0;i<AUDIO.length;i+=6) {
    await Promise.allSettled(AUDIO.slice(i,i+6).map(url=>cache.add(url)));
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith('sax-studio-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
const samples=new Set(AUDIO.map(file=>new URL(file,self.location.href).href));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(req);
    if(samples.has(req.url)&&cached)return cached;
    try {
      const response=await fetch(req);
      if(response.ok && samples.has(req.url))await cache.put(req,response.clone()).catch(()=>{});
      if(response.status>=500 && cached)return cached;
      return response;
    } catch {
      return cached || (req.mode==='navigate' && await cache.match('./index.html')) || Response.error();
    }
  })());
});
