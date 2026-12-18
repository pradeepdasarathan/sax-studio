const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const source=html.match(/\(function setupScreenLock\(\)[\s\S]*?\n\}\)\(\);/)[0];
async function check(){
  const events={},status={},label={},stored={};
  const button={setAttribute(k,v){this[k]=v},querySelector(){return label}};
  const document={hidden:false,getElementById:id=>id==='keepAwake'?button:status,
    addEventListener(k,fn){events[k]=fn}};
  const context={document,window:document,navigator:{},setTimeout(){},clearTimeout(){},
    localStorage:{getItem:k=>stored[k],setItem:(k,v)=>stored[k]=v}};
  const run=()=>vm.runInNewContext(source,context);
  const tick=()=>new Promise(r=>setImmediate(r));
  function sentinel(){
    return {released:false,addEventListener(k,fn){this[k+'Handler']=fn},
      async release(){this.released=true;this.releaseHandler?.()}};
  }
  run();
  button.onclick();
  assert.match(status.textContent,/unavailable/);
  const locks=[];
  const grant=async type=>{assert.equal(type,'screen');let lock=sentinel();locks.push(lock);return lock};
  context.navigator.wakeLock={request:grant};
  run();
  assert.equal(locks.length,0);
  button.onclick();await tick();
  assert.equal(button['aria-pressed'],'true');
  document.hidden=true;events.visibilitychange();
  assert.equal(locks[0].released,true);
  document.hidden=false;events.visibilitychange();events.pageshow();await tick();
  assert.equal(locks.length,2);
  assert.equal(button['aria-pressed'],'true');
  events.pagehide();
  assert.equal(locks[1].released,true);
  run();await tick();
  assert.equal(locks.length,3);
  await locks[2].release();
  assert.equal(button['aria-pressed'],'false');
  assert.match(status.textContent,/may sleep/);
  context.navigator.wakeLock.request=async()=>{throw Error('denied')};
  button.onclick();await tick();
  assert.equal(button['aria-pressed'],'false');
  let resolve;
  const late=sentinel();
  context.navigator.wakeLock.request=()=>new Promise(r=>resolve=r);
  button.onclick();button.onclick();
  resolve(late);await tick();
  assert(late.released);
  assert.equal(button['aria-pressed'],'false');
  assert.equal(stored['sax.keep-awake.v1'],'0');
  console.log('Passed wake lock support, restore, visibility, duplicate requests, revocation, denial and cancellation');
}
check().catch(err=>{console.error(err);process.exitCode=1});
