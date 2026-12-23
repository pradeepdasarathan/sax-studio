// Shared by the tuner, Key Finder and Live Coach. No recordings or network analysis.
const Listening = (() => {
  // Cumulative mean normalized difference (YIN). Search complete periods,
  // excluding the short-lag shoulder that used to masquerade as a high note.
  const minimumRms = .005;
  function detector(rate) {
    const stride = Math.max(1, Math.floor(rate / 21000));
    const fs = rate / stride;
    const last = Math.ceil(fs / 56), first = Math.floor(fs / 1460);
    const size = Math.round(fs * .032);
    const x = new Float32Array(size + last + 2);
    const diff = new Float64Array(last + 2);
    return input => {
      let energy = 0, mean = 0;
      const start = input.length - stride * x.length;
      if (start < 0) return null;
      for (let i = 0, k = start; i < x.length; i++) {
        let sum = 0;
        for (let j = 0; j < stride; j++) sum += input[k++];
        x[i] = sum / stride;
        mean += x[i];
        energy += x[i] * x[i];
      }
      const rms = Math.sqrt(Math.max(0, energy/x.length - (mean/x.length)**2));
      if (rms < minimumRms) return null;
      let acc = 0, best = 0;
      for (let lag = 1; lag <= last + 1; lag++) {
        let d = 0;
        for (let i = 0; i < size; i++) {
          const delta = x[i] - x[i+lag];
          d += delta * delta;
        }
        acc += d;
        diff[lag] = acc ? d * lag / acc : 1;
        const p = lag - 1;
        if (p < first || diff[p] >= diff[p-1] || diff[p] > diff[lag]) continue;
        if (!best || diff[p] < diff[best]) best = p;
        if (diff[p] < .12) break;
      }
      if (!best || diff[best] > .2) return null;
      const a = diff[best-1], b = diff[best], c = diff[best+1];
      const lag = best + .5 * (a-c) / (a+c-2*b);
      const hz = fs / lag;
      if (!(hz >= 58 && hz <= 1440)) return null;
      return {hz, midi:69 + 12*Math.log2(hz/440), confidence:1-b, rms};
    };
  }

  // Show input before pitch or chord filtering, without storing audio.
  function levelMeter(prefix,stopButton) {
    const row = document.getElementById(prefix+'Input');
    const retry = document.getElementById(prefix+'Retry');
    // Keep the accessible meter separate from the button's name and tap target.
    if(stopButton)row.classList.add('mic-accessible');
    row.innerHTML = `<span>Mic level</span>
      <div class="mic-level" id="${prefix}Level" role="meter" aria-label="Microphone level"
        aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      <strong id="${prefix}Signal">Checking</strong>`;
    const bar = row.querySelector('.mic-level'), label = row.querySelector('strong');
    let peak, lastMeter, lastSound, lastStrong, started;
    function draw(percent, state) {
      if(stopButton)stopButton.style.setProperty('--mic-level',percent/100);
      else bar.firstElementChild.style.transform = 'scaleX('+percent/100+')';
      bar.setAttribute('aria-valuenow',percent);
      // Silence and quiet playing are normal. Only an interrupted input needs recovery.
      if (label.textContent !== state) {
        label.textContent = state;
        retry.hidden = state !== 'Paused';
      }
    }
    function show() {
      peak = 0;
      lastMeter = lastSound = lastStrong = -Infinity;
      started = performance.now();
      draw(0,'Checking');
      row.hidden = false;
      stopButton?.classList.add('mic-stop');
    }
    function read(buffer,now,paused) {
      if (now-lastMeter < 75) return;
      if (paused) {
        peak = 0;
        lastSound = lastStrong = -Infinity;
      }
      lastMeter = now;
      let sum = 0, energy = 0;
      if (!paused) {
        for (let i=0; i<buffer.length; i++) {
          sum += buffer[i];
          energy += buffer[i]*buffer[i];
        }
      }
      const rms = Math.sqrt(Math.max(0,energy/buffer.length-(sum/buffer.length)**2));
      peak = Math.max(rms,peak*.68);
      if (rms > .00001) lastSound = now;
      if (rms >= minimumRms) lastStrong = now;
      const audible = now-lastSound < 700;
      const state = paused ? 'Paused' : now-lastStrong < 550 ? 'Active' : audible ? 'Quiet' :
        now-started < 1500 ? 'Checking' : 'No signal';
      // Logarithmic display, from -90 to -6 dBFS. Hold peaks between note attacks.
      const percent = paused || !audible ? 0 : Math.max(1,Math.min(100,Math.round((20*Math.log10(peak)+90)*100/84)));
      draw(percent,state);
    }
    function hide() {
      row.hidden=retry.hidden=true;
      stopButton?.classList.remove('mic-stop');
      stopButton?.style.removeProperty('--mic-level');
    }
    return {show,read,hide,get state(){return label.textContent}};
  }

  let generation = 0, source, stream, frame, silentOutput;
  let tracking,opening=false,held=false;
  // End the exercise and its tracking, independently of the microphone lease.
  function endAnalysis() {
    generation++;opening=false;
    tracking?.disconnect();
    tracking = null;
    cancelAnimationFrame(frame);
    source?.disconnect();
    silentOutput?.disconnect();
    source = silentOutput = null;
  }
  function stop() {
    endAnalysis();
    held=false;
    stream?.getTracks().forEach(t => {t.onended = null; t.stop()});
    stream = null;
  }
  // Only guided practice retains an input between exercises. No analysis runs
  // while the player is reading a report or answering a fingering quiz.
  function hold(disconnected) {
    if(!stream||stream.getAudioTracks()[0]?.readyState!=='live'){
      stop();
      return;
    }
    endAnalysis();
    held=true;
    const token=generation;
    for(const track of stream.getTracks())track.onended=()=>{
      if(token!==generation)return;
      stop();
      disconnected();
    };
  }
  async function start(ready, update, failed, {spectrum = false, meter, session, beforeListen, reuse=false} = {}) {
    const continuing=reuse && held && stream?.getAudioTracks()[0]?.readyState==='live' && ctx.state!=='closed';
    if(continuing){
      held=false;
      generation++;
    }else stop();
    const token = generation;
    opening=true;
    const fail = message => {
      if (token !== generation) return;
      stop();
      failed(message);
    };
    try {
      if (!navigator.mediaDevices?.getUserMedia) return fail('Open Sax Studio on localhost or HTTPS to use the microphone.');
      if(!continuing){
        // First tap and Retry share the input path that worked on iPad.
        if (ctx && ctx.state !== 'closed') ctx.close().catch(()=>{});
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ctx.resume().catch(()=>fail('Audio could not start. Please try again.'));
        const fresh = await navigator.mediaDevices.getUserMedia({audio:true});
        if (token !== generation) {
          fresh.getTracks().forEach(t => t.stop());
          return;
        }
        stream = fresh;
      }
      const input=stream;
      const track = input.getAudioTracks()[0];
      if (!track || track.readyState === 'ended') return fail('No live microphone. Please try again.');
      for (const t of input.getTracks()) t.onended = () => fail('Microphone disconnected. Reconnect it and try again.');
      if(ctx.state!=='running') {
        await Promise.race([ctx.resume(),new Promise(resolve=>setTimeout(resolve,3000))]);
        if(token!==generation)return;
        if(ctx.state!=='running')return fail('Audio is paused. Please try again.');
      }
      // A reference can use the freshly activated audio route. Attach neither
      // the analyser nor practice tracking until playback and its tail end.
      if(beforeListen) {
        const played=await beforeListen();
        if(token!==generation)return;
        if(!played)return fail('Reference audio unavailable. Try again.');
      }
      source = ctx.createMediaStreamSource(input);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = Math.min(32768,2**Math.ceil(Math.log2(ctx.sampleRate * (spectrum ? .3 : .06))));
      if(spectrum)analyser.smoothingTimeConstant=0;
      source.connect(analyser);
      if (meter) {
        // Keep the analysis graph rendering without playing the mic through the speaker.
        silentOutput = ctx.createGain();
        silentOutput.gain.value = 0;
        analyser.connect(silentOutput);
        silentOutput.connect(ctx.destination);
      }
      const buffer = new Float32Array(spectrum ? analyser.frequencyBinCount : analyser.fftSize);
      const detect = spectrum ? null : detector(ctx.sampleRate);
      let last = -Infinity;
      if (session) {
        tracking = PracticeTracker;
        tracking.connect(session);
      }
      ready();
      function read(now) {
        if (token !== generation) return;
        if (now-last >= (spectrum ? 110 : 30)) {
          last = now;
          if (track.readyState === 'ended') return fail('Microphone disconnected. Reconnect it and try again.');
          const paused = track.muted || track.enabled === false || ctx.state !== 'running';
          tracking?.tick(now,paused);
          // Reuse the same buffer for time samples and frequency bins.
          if (!spectrum || meter) {
            if (paused) buffer.fill(0);
            else analyser.getFloatTimeDomainData(buffer);
            meter?.read(buffer,now,paused);
          }
          if (spectrum) {
            if (paused) buffer.fill(-Infinity);
            else analyser.getFloatFrequencyData(buffer);
            update(buffer,now,ctx.sampleRate/analyser.fftSize);
          } else {
            update(detect(buffer),now);
          }
        }
        if (token === generation) frame = requestAnimationFrame(read);
      }
      frame = requestAnimationFrame(read);
    } catch (err) {
      fail(err.name === 'NotAllowedError' ? 'Microphone access is off. Allow it in your browser settings and try again.' :
        'Microphone unavailable. Check your input device and try again.');
    }finally{
      if(token===generation)opening=false;
    }
  }
  return {start, stop, hold, get held(){return held}, detector, levelMeter,get active(){return opening||!!stream}};
})();
