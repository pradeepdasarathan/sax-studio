// Shared by the free tuner and Live Coach. No recordings or network analysis.
const Listening = (() => {
  // Cumulative mean normalized difference (YIN). Search complete periods,
  // excluding the short-lag shoulder that used to masquerade as a high note.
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
      if (rms < .005) return null;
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

  let generation = 0, source, stream, frame;
  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    source?.disconnect();
    stream?.getTracks().forEach(t => t.stop());
    stream = source = null;
  }
  async function start(ready, update, failed) {
    stop();
    const token = generation;
    const fail = message => {
      if (token !== generation) return;
      stop();
      failed(message);
    };
    try {
      if (!navigator.mediaDevices?.getUserMedia) return fail('Open Sax Studio on localhost or HTTPS to use the microphone.');
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      // Request both while the Start button still has user activation.
      ctx.resume().catch(()=>fail('Audio could not start. Tap Start to retry.'));
      const input = await navigator.mediaDevices.getUserMedia({audio:{
        echoCancellation:false, noiseSuppression:false, autoGainControl:false
      }});
      if (token !== generation) {
        input.getTracks().forEach(t => t.stop());
        return;
      }
      stream = input;
      for (const t of input.getTracks()) t.onended = () => fail('Microphone disconnected. Reconnect it and try again.');
      if(ctx.state!=='running') {
        await Promise.race([ctx.resume(),new Promise(resolve=>setTimeout(resolve,3000))]);
        if(token!==generation)return;
        if(ctx.state!=='running')return fail('Audio is paused. Tap Start to retry.');
      }
      source = ctx.createMediaStreamSource(input);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2**Math.ceil(Math.log2(ctx.sampleRate * .06));
      source.connect(analyser);
      const buffer = new Float32Array(analyser.fftSize), detect = detector(ctx.sampleRate);
      let last = -Infinity;
      ready();
      function read(now) {
        if (token !== generation) return;
        if (now-last >= 30) {
          last = now;
          analyser.getFloatTimeDomainData(buffer);
          update(detect(buffer), now);
        }
        if (token === generation) frame = requestAnimationFrame(read);
      }
      frame = requestAnimationFrame(read);
    } catch (err) {
      fail(err.name === 'NotAllowedError' ? 'Microphone access is off. Allow it in your browser settings and try again.' :
        'Microphone unavailable. Check your input device and try again.');
    }
  }
  function tuner(e) {
    e.innerHTML = '<section><h2>Microphone tuner</h2><div class="big" id="tuned">—</div><p id="cents">Play a steady note</p><button id="mic">Start microphone</button> <button id="micstop">Stop</button></section>';
    const reset = message => {
      stop();
      $('mic').disabled = false;
      $('tuned').textContent = '—';
      $('cents').textContent = message;
    };
    $('micstop').onclick = () => reset('Stopped');
    $('mic').onclick = () => {
      $('mic').disabled = true;
      $('cents').textContent = 'Waiting for microphone…';
      let windowNotes = [];
      start(()=>{}, sample => {
        if (!sample) {
          windowNotes = [];
          $('cents').textContent = 'Waiting for a steady sound';
          $('tuned').textContent = '—';
          return;
        }
        windowNotes = [...windowNotes.slice(-4), sample.midi];
        if (windowNotes.length < 3) return;
        const m = [...windowNotes].sort((a,b)=>a-b)[Math.floor(windowNotes.length/2)], n = Math.round(m);
        $('tuned').textContent = pitch(n + Number($('horn').value));
        $('cents').textContent = 'Concert ' + pitch(n) + ' · ' + (440*2**((m-69)/12)).toFixed(1) + ' Hz · ' + Math.round((m-n)*100) + ' cents';
      }, reset);
    };
  }
  return {start, stop, detector, tuner};
})();
