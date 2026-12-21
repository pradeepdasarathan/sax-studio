// Web MIDI input only. Concert pitches stay in MIDI units until Explorer renders them.
function setupMidi({showNotes,active,noteName}) {
  const connect=document.getElementById('midiConnect');
  const picker=document.getElementById('midiInput');
  const status=document.getElementById('midiStatus');
  const panel=document.getElementById('soundPanel');
  const preference='sax.midi.input';
  const held=new Map();
  let access,port,preferred,releaseTimer,last=[];
  try{preferred=localStorage.getItem(preference)||undefined}catch{}
  function release(){
    clearTimeout(releaseTimer);
    held.clear();
  }
  function clear(){
    release();
    last=[];
  }
  function display(){
    last=[...new Set(held.values())].sort((a,b)=>a-b);
    if(last.length)showNotes(last);
  }
  function message(event){
    if(event.currentTarget!==port||document.hidden)return;
    const [statusByte,note,value]=event.data;
    const command=statusByte&240,channel=statusByte&15,key=channel*128+note;
    const down=command===144&&value>0;
    if(panel.open){
      if(down)status.textContent='Receiving concert '+noteName(note)+' · Open Fingerings to play.';
      return;
    }
    if(!active())return;
    if(down){
      clearTimeout(releaseTimer);
      held.set(key,note);
      display();
      return;
    }
    if(command===128||(command===144&&value===0)){
      if(!held.delete(key))return;
    }else if(command===176&&(note===120||note===123)){
      for(const k of held.keys())if((k>>7)===channel)held.delete(k);
    }else return;
    // Group releases from the same chord. Keep the final fingering for review.
    clearTimeout(releaseTimer);
    if(held.size)releaseTimer=setTimeout(display,75);
  }
  function detach(){
    clear();
    if(!port)return;
    port.removeEventListener('midimessage',message);
    port.close().catch(()=>{});
    port=null;
  }
  function report(){
    status.textContent=port?'Connected · Play a note in Fingering Explorer.':
      preferred?'Controller disconnected. Reconnect it or choose another.':
      picker.options.length===1?'No inputs found. Plug in your keyboard to list it.':
      'Choose a controller for Fingering Explorer.';
  }
  async function update(){
    const inputs=[...access.inputs.values()].filter(p=>p.state==='connected');
    if(preferred===undefined&&inputs.length===1)preferred=inputs[0].id;
    const next=inputs.find(p=>p.id===preferred);
    picker.replaceChildren(new Option('Off',''));
    inputs.forEach((p,i)=>picker.add(new Option(p.name||'Input '+(i+1),p.id)));
    if(preferred&&!next)picker.add(new Option('Disconnected',preferred));
    picker.value=preferred||'';
    if(next&&port===next)return;
    detach();
    if(!next){report();return}
    port=next;
    status.textContent='Connecting…';
    try{
      await next.open();
      if(port!==next)return;
      next.addEventListener('midimessage',message);
      report();
    }catch{
      if(port!==next)return;
      port=null;
      preferred='';
      picker.value='';
      status.textContent='Could not open this input. Choose a controller to retry.';
    }
  }
  picker.onchange=()=>{
    preferred=picker.value;
    try{localStorage.setItem(preference,preferred)}catch{}
    update();
  };
  if(!navigator.requestMIDIAccess){
    connect.hidden=true;
    status.textContent=window.isSecureContext?'MIDI is unavailable here. Try desktop Chrome or Edge.':'Open Sax Studio over HTTPS to use MIDI.';
  }
  connect.onclick=async()=>{
    connect.disabled=true;
    status.textContent='Waiting for MIDI permission…';
    try{
      access=await navigator.requestMIDIAccess({sysex:false});
    }catch{
      status.textContent='MIDI unavailable. Check site permissions and try again.';
      connect.disabled=false;
      return;
    }
    connect.hidden=true;
    picker.hidden=false;
    access.onstatechange=e=>{
      if(e.port.type==='input')update();
    };
    update();
    if(panel.open)picker.focus();
  };
  panel.addEventListener('close',()=>{if(access)report()});
  return {clear,release,transpose(){
    if(!last.length)return false;
    showNotes(last);
    return true;
  }};
}
