// Only derived written pitches enter this module. Never request a microphone here.
const PracticeTracker = (() => {
  const preference = 'sax.track.v1';
  const storage = horn => 'sax.sessions.v1.' + horn;
  const minimum = 15000;
  const sources = ['Tuner','Practice','Scales','Range','Key Finder'];
  const duration = ms => {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2,'0');
  };
  const localDay = date => [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');

  // Group successive pitch frames. A long tone is one event, even across
  // short detector dropouts. A changed coach target starts a new attempt.
  function session(meta, now, date) {
    const record = { ...meta, at:date.getTime(), day:localDay(date), ms:0, notes:[] };
    let tone, lastCue, last = now, paused = false;
    function flush() {
      if (tone && tone.end-tone.start >= 120 && tone.count >= 3) {
        const mean = tone.sum / tone.count;
        const spread = Math.sqrt(Math.max(0, tone.squares / tone.count - mean*mean));
        record.notes.push([tone.note, Math.round(mean), Math.round(tone.end-tone.start),
                           Math.round(spread), tone.target]);
        // Count only the first sustained match after each timed Coach cue.
        // Keep the original note tuple readable by earlier offline versions.
        if(tone.cue!==undefined && tone.cue!==lastCue && tone.note===tone.target){
          (record.responses??=[]).push([tone.note, Math.round(tone.start-tone.cue)]);
          lastCue=tone.cue;
        }
      }
      tone = null;
    }
    function tick(time, muted) {
      if (!paused) record.ms += Math.max(0,time-last);
      last = Math.max(time,last);
      paused = muted;
      if (paused || (tone && time-tone.end > 160)) flush();
    }
    function pitchFrame(written, time, target = null, cueTime) {
      const cue=meta.mode==='beat' && Number.isFinite(cueTime) && cueTime>=now && cueTime<=time ? cueTime : undefined;
      const note = Math.round(written);
      if (paused || !Number.isFinite(written) || note < 58 || note > 90) return;
      if (tone && (tone.note !== note || tone.target !== target || tone.cue !== cue || time-tone.end > 160)) flush();
      if (!tone) tone = { note, target, cue, start:time, count:0, sum:0, squares:0 };
      const cents = (written-note)*100;
      tone.end = time;
      tone.sum += cents;
      tone.squares += cents*cents;
      tone.count++;
    }
    function finish(time) {
      tick(time,true);
      // Key Finder documents listening time only. Don't grade a recording
      // or count a silent microphone as instrumental practice.
      if (record.ms < minimum || (!record.notes.length && meta.source !== 'Key Finder')) return null;
      record.ms = Math.round(record.ms);
      return record;
    }
    return {tick,pitchFrame,finish,record,
      get count(){return record.notes.length + (tone && tone.end-tone.start>=120 ? 1 : 0)},
      get paused(){return paused}};
  }

  function valid(r) {
    return r && sources.includes(r.source) && Number.isFinite(r.at) && Number.isFinite(r.ms) &&
      typeof r.day==='string' && Array.isArray(r.notes) &&
      r.notes.every(n=>Array.isArray(n) && n.length===5 && n.slice(0,4).every(Number.isFinite) &&
        Number.isInteger(n[0]) && n[0]>=58 && n[0]<=90 && (n[4]===null || Number.isInteger(n[4])));
  }
  function history(horn) {
    const list = JSON.parse(localStorage.getItem(storage(horn)) || '[]');
    if (!Array.isArray(list)) throw new Error('Invalid session history');
    return list.filter(valid);
  }
  function save(horn, row) {
    const list = history(horn);
    list.unshift(row);
    // Bound the footprint independently of existing Live Coach results.
    let notes = 0;
    const keep = list.slice(0,300).filter((r,i)=>{
      notes += r.notes.length;
      return i===0 || notes<=18000;
    });
    localStorage.setItem(storage(horn),JSON.stringify(keep));
  }

  let enabled=false, connection, current, timeout, lastDisplay;
  function announce(message) {
    const status = $('trackingStatus');
    clearTimeout(timeout);
    status.textContent = message;
    timeout = setTimeout(()=>status.textContent='',4300);
  }
  function paint() {
    const button = $('trackPractice');
    button.setAttribute('aria-checked',String(enabled));
    button.classList.toggle('recording',!!current && !current.paused);
    button.title = !enabled ? 'Track practice' : !current ? 'Tracking enabled' :
      current.paused ? 'Tracking paused' : 'Tracking · '+duration(current.record.ms);
    if ($('tuTracking')) {
      $('tuTracking').hidden = !enabled;
      $('tuScale').disabled = !!connection;
      $('tuTracked').textContent = current ? duration(current.record.ms)+' · '+current.count+(current.count===1?' note':' notes') : '15 s minimum';
    }
  }
  function begin() {
    if (enabled && connection) current = session(connection,performance.now(),new Date());
    lastDisplay = -Infinity;
    paint();
  }
  function finish() {
    if (!current) return;
    const row = current.finish(performance.now());
    const short = current.record.ms < minimum;
    current = null;
    if (row) {
      try {
        save(row.horn,row);
        if (enabled) announce(row.source==='Key Finder'?'Listening saved · Dashboard':
          'Session saved · Dashboard');
      }
      catch { announce('Could not save this session. Check browser storage.'); }
    } else if (enabled) {
      announce(short?'Daily tracking starts at 15 seconds.':'No clear sax notes to add to your daily summary.');
    }
  }
  function init() {
    try { enabled = localStorage.getItem(preference)==='on'; } catch {}
    $('trackPractice').onclick = () => {
      enabled = !enabled;
      announce(enabled ? 'Tracking on · Mic sessions from 15 seconds appear in Dashboard.' :
        'Tracking off · Finished Coach rounds still appear in exercise history.');
      if (enabled) begin();
      else { finish(); paint(); }
      try { localStorage.setItem(preference,enabled?'on':'off'); }
      catch { announce('Browser storage unavailable. Tracking settings and sessions may be lost.'); }
      document.dispatchEvent(new Event('trackingchange'));
    };
    paint();
  }
  function connect(meta) {
    connection = {...meta,horn:Number($('horn').value)};
    begin();
  }
  function disconnect() {
    if (!connection) return;
    finish();
    connection = null;
    paint();
  }
  function tick(time, paused) {
    if (!current) return;
    const changed = paused!==current.paused;
    current.tick(time,paused);
    if (changed || time-lastDisplay>=250) {
      paint();
      lastDisplay=time;
    }
  }
  function match(key) {
    if (current && connection.source==='Key Finder') current.record.concert = key;
  }
  function note(written,time,target,cueTime) { current?.pitchFrame(written,time,target,cueTime); }
  function tunerOptions() {
    const select = $('tuScale');
    for (const type of Object.keys(patterns)) {
      const group = document.createElement('optgroup');
      group.label = type;
      for (let root=0;root<12;root++) {
        const label = scaleRoot(root,type)+' '+type;
        group.append(new Option(label,root+':'+type));
      }
      select.append(group);
    }
    paint();
  }
  function tunerMeta() {
    const [root,type] = $('tuScale').value.split(':');
    return {source:'Tuner',scale:type ? {root:Number(root),type} : null};
  }
  return {init,connect,disconnect,tick,match,note,tunerOptions,tunerMeta,history,localDay,duration,
    get enabled(){return enabled}, session};
})();
