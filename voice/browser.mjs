const maxRecordingSeconds = 45;
const sampleRate = 16000;
const signalThreshold = 0.003;
const windowFrames = sampleRate / 50;

// Ignore sound annotations even if the recognizer wraps them in speaker tags.
export function speechText(text) {
  if (typeof text !== 'string') return '';
  const clean = text.replace(/<\|?\s*speaker\s*:\s*\d+\s*\|?>/gi, ' ')
    .replace(/[\[(<*][^\])>*\n]{1,80}[\])>*]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = clean.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!words || /^(?:(?:(?:background |ambient |white |static )?noise|silence|inaudible|unintelligible|no speech|breathing|rauschen|hintergrundgeräusche?|geräusche?|unverständlich|шум|тиша|нерозбірливо|тишина|неразборчиво)(?: |$))+$/.test(words)) return '';
  return clean;
}

export async function toWav(recording) {
  const decoder = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await decoder.decodeAudioData(await recording.arrayBuffer());
  const frames = Math.min(buffer.length, maxRecordingSeconds * sampleRate);
  const wav = new DataView(new ArrayBuffer(44 + frames * 2));
  function tag(offset, value) {
    for (let index = 0; index < value.length; index++) wav.setUint8(offset + index, value.charCodeAt(index));
  }
  tag(0, 'RIFF');
  wav.setUint32(4, wav.byteLength - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 1, true);
  wav.setUint32(24, sampleRate, true);
  wav.setUint32(28, sampleRate * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  tag(36, 'data');
  wav.setUint32(40, frames * 2, true);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  let sum = 0;
  let energy = 0;
  // Measure variation across audible 20 ms frames, excluding leading/trailing silence.
  const levels = [];
  let crossings = 0;
  let previous = 0;
  let voicedFrames = 0;
  for (let index = 0; index < frames; index++) {
    let mixed = 0;
    for (const channel of channels) mixed += channel[index];
    const sample = Math.max(-1, Math.min(1, mixed / channels.length));
    wav.setInt16(44 + index * 2, sample * (sample < 0 ? 32768 : 32767), true);
    if ((sample >= 0) !== (previous >= 0)) crossings++;
    previous = sample;
    sum += sample;
    energy += sample * sample;
    if ((index + 1) % windowFrames === 0) {
      const mean = sum / windowFrames;
      const power = energy / windowFrames - mean * mean;
      if (power >= signalThreshold ** 2) {
        levels.push(power);
        // Broadband hiss crosses zero far more often than voiced syllables.
        if (crossings < windowFrames * 0.3) voicedFrames++;
      }
      crossings = 0;
      sum = 0;
      energy = 0;
    }
  }
  if (!levels.length) return { error: 'voiceNoSignal' };
  levels.sort((a, b) => a - b);
  const low = levels[Math.floor(levels.length * 0.1)];
  const high = levels[Math.floor(levels.length * 0.9)];
  if (voicedFrames < 3 || high < low * 1.6) return { error: 'voiceEmpty' };
  return { wav: new Blob([wav], { type: 'audio/wav' }) };
}

export function createMicrophones(key, media = navigator.mediaDevices) {
  const events = new EventTarget();
  let selected = '';
  let devices = [];
  let generation = 0;
  try { selected = localStorage.getItem(key) || ''; } catch { /* Session only. */ }

  function select(id) {
    selected = id;
    try { localStorage.setItem(key, id); } catch { /* Session only. */ }
    events.dispatchEvent(new Event('change'));
  }

  async function refresh() {
    const current = ++generation;
    try {
      const list = await media.enumerateDevices();
      if (current !== generation) return;
      devices = list.filter(d => d.kind === 'audioinput' && d.label && d.deviceId);
      events.dispatchEvent(new Event('change'));
    } catch {
      // The browser default remains available without device enumeration.
    }
  }

  function bind(picker, t, onUpdate, signal) {
    function render() {
      picker.replaceChildren(new Option(t('voiceDefaultInput'), ''));
      for (const device of devices) picker.add(new Option(device.label, device.deviceId));
      picker.value = devices.some(d => d.deviceId === selected) ? selected : '';
      onUpdate(devices.length);
    }
    events.addEventListener('change', render, { signal });
    picker.addEventListener('change', () => select(picker.value), { signal });
    render();
    return render;
  }

  async function open(audio) {
    const id = selected;
    if (id) {
      try {
        return await media.getUserMedia({ audio: { ...audio, deviceId: { exact: id } } });
      } catch (error) {
        if (!['NotFoundError', 'OverconstrainedError'].includes(error.name)) throw error;
        if (selected === id) select('');
      }
    }
    return media.getUserMedia({ audio });
  }

  media?.addEventListener?.('devicechange', refresh);
  return { bind, refresh, open };
}

export function mountVoicePractice(panel, exercise, steps, t, reset, getToken, signOut, getPartnerVoice, microphones, routerHeaders, showRouterSource) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const recordButton = panel.querySelector('[data-voice-record]');
  const retryButton = panel.querySelector('[data-voice-retry]');
  const resetButton = panel.querySelector('[data-voice-reset]');
  const status = panel.querySelector('[role="status"]');
  const meter = panel.querySelector('[data-voice-meter]');
  const turns = panel.querySelector('[data-voice-turns]');
  const controls = panel.querySelector('.voice-controls');
  const input = panel.querySelector('[data-voice-input]');
  const inputPicker = panel.querySelector('.voice-input-picker');
  const page = document.documentElement;
  const dock = new ResizeObserver(() => {
    page.style.setProperty('--voice-controls-height', controls.offsetHeight + 'px');
  });
  dock.observe(controls);
  const history = [];
  let dialogueVoice;
  let microphone;
  let recorder;
  let timer;
  let retry;
  let switchingInput = false;
  let recording = false;
  let canRecord = false;
  let meterContext;
  let meterFrame;
  const audioUrls = [];

  let inputProblem = false;

  function showInputPicker(problem) {
    inputProblem = problem;
    // The first option is the browser default, followed by the available inputs.
    inputPicker.hidden = !problem || input.options.length < 3;
  }

  microphones.bind(input, t, () => showInputPicker(inputProblem), signal);

  function update(key, { ready = false, capturing = false, failedStep } = {}) {
    if (signal.aborted) return;
    canRecord = ready;
    input.disabled = !ready;
    showInputPicker(key === 'voiceNoSignal' || key === 'voiceEmpty' || key === 'voiceMicError');
    recording = capturing;
    panel.dataset.phase = key;
    retry = failedStep;
    recordButton.disabled = !ready && !capturing;
    recordButton.setAttribute('aria-label', t(capturing ? 'voiceStop' : 'voiceRecord'));
    retryButton.hidden = !retry;
    meter.hidden = !capturing;
    status.textContent = t(key);
  }

  async function request(step, payload) {
    const headers = routerHeaders();
    const options = { headers, redirect: 'error' };
    if (payload !== undefined) {
      options.method = 'POST';
      headers['Content-Type'] = payload instanceof Blob ? payload.type : 'application/json';
      options.body = payload instanceof Blob ? payload : JSON.stringify(payload);
    }
    const limit = step === 'status' ? 1 : 3;
    for (let number = 1; number <= limit; number++) {
      signal.throwIfAborted();
      try {
        headers.Authorization = 'Bearer ' + await getToken();
        signal.throwIfAborted();
        // A retry must not reuse a disconnected key or a revoked paid fallback.
        const current = routerHeaders();
        if (headers['X-OpenRouter-Key'] !== current['X-OpenRouter-Key'] ||
            headers['X-OpenRouter-Paid'] !== current['X-OpenRouter-Paid']) throw new Error('voiceUnavailable');
        const response = await fetch(`./api/speaking/${step}`, {
          ...options, signal: AbortSignal.any([signal, AbortSignal.timeout(step === 'status' ? 6000 : 27000)]),
        });
        showRouterSource(response);
        if (response.status === 401) {
          if (!signal.aborted) await signOut();
          throw new Error('voiceLogin');
        }
        if (!response.ok) {
          const { error } = await response.json().catch(() => ({}));
          if (error === 'sharedLimit') throw new Error('voiceSharedLimit');
          if (response.status === 429) throw new Error('voiceRate');
          if (error === 'credits') throw new Error('voiceCredits');
          if (error === 'key') throw new Error('voiceKey');
          if (error === 'unconfigured') throw new Error('voiceSetup');
          if (response.status >= 400 && response.status < 500 && ![408,429].includes(response.status)) {
            throw new Error('voiceUnavailable');
          }
          throw new Error('provider');
        }
        if (step === 'speech') {
          const audio = await response.blob();
          if (!audio.size) throw new Error('provider');
          return audio;
        }
        const data = await response.json();
        if (step !== 'status' && (typeof data.text !== 'string' || (step === 'reply' && !data.text.trim()))) {
          throw new Error('provider');
        }
        return data;
      } catch (error) {
        signal.throwIfAborted();
        if (['voiceSharedLimit','voiceKey','voiceLogin','voiceSetup','voiceUnavailable','voiceRate','voiceCredits'].includes(error.message)) throw error;
        if (number === limit) throw new Error('voiceBackend');
        await new Promise(resolve => {
          const id = setTimeout(done, number * 1000);
          function done() {
            clearTimeout(id);
            signal.removeEventListener('abort', done);
            resolve();
          }
          signal.addEventListener('abort', done, { once: true });
        });
      }
    }
  }

  function addTurn(role, content) {
    history.push({ role, content });
    const turn = document.createElement('li');
    turn.className = `speaking-turn speaking-turn-${role === 'user' ? 'a' : 'b'}`;
    const label = document.createElement('span');
    label.className = 'speaking-role';
    label.textContent = t(role === 'user' ? 'speakingLearner' : 'speakingPartner');
    const text = document.createElement('p');
    text.lang = 'de';
    text.textContent = content;
    turn.append(label, text);
    turns.append(turn);
    turns.tabIndex = 0;
    turns.scrollTop = turns.scrollHeight;
    return turn;
  }

  function pauseAudio() {
    for (const player of turns.querySelectorAll('audio')) player.pause();
  }

  async function loadSpeech(text, turn) {
    update('voiceSynthesizing');
    try {
      const blob = await request('speech', { text, voice: dialogueVoice });
      if (signal.aborted) return;
      const player = document.createElement('audio');
      player.controls = true;
      player.setAttribute('aria-label', t('voicePlayback'));
      player.src = URL.createObjectURL(blob);
      audioUrls.push(player.src);
      const playing = document.createElement('span');
      playing.className = 'voice-playing';
      playing.textContent = t('voicePlaying');
      playing.hidden = true;
      turn.querySelector('.speaking-role').append(playing);
      player.addEventListener('playing', () => { playing.hidden = player.paused; });
      for (const event of ['pause', 'ended', 'waiting', 'error']) {
        player.addEventListener(event, () => { playing.hidden = true; });
      }
      player.addEventListener('play', () => {
        if (!canRecord) player.pause();
        else for (const other of turns.querySelectorAll('audio')) {
          if (other !== player) other.pause();
        }
      });
      turn.append(player);
      void microphones.refresh();
      update('voiceReady', { ready: true });
      turns.scrollTop = turns.scrollHeight;
      // Keep native controls available if the browser blocks autoplay.
      player.play().catch(() => {});
    } catch (error) {
      update(error.message === 'voiceUnavailable' ? 'voiceSpeechFailed' : apiError(error), {
        ready: true,
        failedStep: () => loadSpeech(text, turn),
      });
    }
  }

  function apiError(error) {
    return ['voiceSharedLimit','voiceKey', 'voiceSetup', 'voiceBackend', 'voiceLogin', 'voiceRate', 'voiceCredits'].includes(error.message) ? error.message : 'voiceUnavailable';
  }

  async function getReply() {
    update('voiceThinking');
    try {
      dialogueVoice ??= getPartnerVoice();
      const { text, feedback, completed = [] } = await request('reply', { ...exercise, voice: dialogueVoice, history: history.slice(-11) });
      if (signal.aborted) return;
      if (feedback && turns.lastElementChild) {
        const note = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = t('voiceFeedback');
        note.append(summary, feedback);
        turns.lastElementChild.append(note);
      }
      const turn = addTurn('assistant', text);
      for (const number of completed) {
        const step = steps[number - 1];
        if (!step || step.classList.contains('voice-step-complete')) continue;
        step.classList.add('voice-step-complete');
        step.querySelector('.voice-step-check').hidden = false;
        step.querySelector('.voice-step-status').hidden = false;
      }
      await loadSpeech(text, turn);
    } catch (error) {
      update(apiError(error), { failedStep: getReply });
    }
  }

  async function transcribe(wav) {
    update('voiceTranscribing');
    try {
      const result = await request('transcribe', wav);
      const text = speechText(result.text);
      if (signal.aborted) return;
      if (!text) {
        update('voiceEmpty', { ready: true });
        return;
      }
      addTurn('user', text);
      await getReply();
    } catch (error) {
      update(apiError(error), { ready: true, failedStep: () => transcribe(wav) });
    }
  }

  function releaseMicrophone() {
    clearTimeout(timer);
    cancelAnimationFrame(meterFrame);
    meter.style.removeProperty('--voice-level');
    if (meterContext) {
      meterContext.close().catch(() => {});
      meterContext = undefined;
    }
    microphone?.getTracks().forEach((track) => track.stop());
    microphone = undefined;
  }

  function stopRecording() {
    if (recorder?.state !== 'recording') return;
    recorder.stop();
    releaseMicrophone();
    update(switchingInput ? 'voiceMicRequest' : 'voiceTranscribing');
  }

  function monitorMicrophone(stream) {
    if (!meterContext) return;
    try {
      const analyser = meterContext.createAnalyser();
      analyser.fftSize = 1024;
      const muted = meterContext.createGain();
      muted.gain.value = 0;
      meterContext.createMediaStreamSource(stream).connect(analyser);
      analyser.connect(muted).connect(meterContext.destination);
      const samples = new Float32Array(analyser.fftSize);
      let level = 0;
      const started = performance.now();
      let heardSound = false;
      let quiet = false;
      function draw() {
        analyser.getFloatTimeDomainData(samples);
        let energy = 0;
        for (const sample of samples) energy += sample * sample;
        const rms = Math.sqrt(energy / samples.length);
        const now = performance.now();
        if (rms >= signalThreshold) heardSound = true;
        // A pause after speech must not invite discarding an existing answer.
        const isQuiet = !heardSound && now - started > 1800;
        if (quiet !== isQuiet) {
          quiet = isQuiet;
          input.disabled = !quiet;
          showInputPicker(quiet);
          status.textContent = t(quiet ? 'voiceNoSignal' : 'voiceRecording');
        }
        const target = Math.max(0, Math.min(1, (20 * Math.log10(rms) + 52) / 37));
        level += (target - level) * (target > level ? 0.6 : 0.18);
        meter.style.setProperty('--voice-level', level.toFixed(3));
        meterFrame = requestAnimationFrame(draw);
      }
      draw();
    } catch {
      // Recording is independent of the level indicator.
    }
  }

  async function recordTurn() {
    if (getComputedStyle(controls).position === 'fixed') {
      panel.closest('.conversation-workspace').scrollIntoView({ block: 'start' });
    }
    pauseAudio();
    update('voiceMicRequest');
    try {
      meterContext = new AudioContext();
      meterContext.resume().catch(() => {});
    } catch {
      // The indicator still shows when the recorder is active.
    }
    let recordingBlob;
    try {
      const stream = await microphones.open({ channelCount: 1, echoCancellation: true, noiseSuppression: true });
      if (signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      microphone = stream;
      void microphones.refresh();
      recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.addEventListener('dataavailable', ({ data }) => {
        if (data.size) chunks.push(data);
      });
      recorder.start();
      const finished = new Promise((resolve, reject) => {
        recorder.addEventListener('stop', () => resolve(new Blob(chunks, { type: recorder.mimeType })), { once: true });
        recorder.addEventListener('error', () => reject(new Error('Recording failed')), { once: true });
      });
      timer = setTimeout(stopRecording, maxRecordingSeconds * 1000);
      update('voiceRecording', { capturing: true });
      monitorMicrophone(stream);
      if (meterContext?.state === 'suspended') meterContext.resume().catch(() => {});
      recordingBlob = await finished;
    } catch {
      switchingInput = false;
      void microphones.refresh();
      update('voiceMicError', { ready: true });
      return;
    } finally {
      releaseMicrophone();
      recorder = undefined;
    }
    if (signal.aborted) return;
    if (switchingInput) {
      switchingInput = false;
      return recordTurn();
    }
    update('voiceTranscribing');
    try {
      if (!recordingBlob.size) {
        update('voiceNoSignal', { ready: true });
        return;
      }
      const { wav, error } = await toWav(recordingBlob);
      if (signal.aborted) return;
      if (error) {
        update(error, { ready: true });
        return;
      }
      await transcribe(wav);
    } catch {
      update('voiceRecordingError', { ready: true });
    }
  }

  async function connect() {
    update('voiceConnecting');
    try {
      const { configured } = await request('status');
      if (!configured) {
        update('voiceSetup', { failedStep: connect });
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.OfflineAudioContext) {
        update('voiceUnsupported');
        return;
      }
      void microphones.refresh();
      update('voiceReady', { ready: true });
    } catch (error) {
      if (error.message !== 'voiceLogin') update('voiceConnectUnavailable', { failedStep: connect });
    }
  }

  input.addEventListener('change', () => {
    if (!recording || input.disabled || recorder?.state !== 'recording') return;
    switchingInput = true;
    stopRecording();
  });
  recordButton.addEventListener('click', () => {
    if (recording) stopRecording();
    else if (canRecord) void recordTurn();
  });
  retryButton.addEventListener('click', () => retry?.());
  resetButton.addEventListener('click', reset);
  window.addEventListener('routerchange', () => {
    if (panel.dataset.phase === 'voiceSetup') void connect();
  }, { signal });
  void connect();

  return () => {
    lifetime.abort();
    dock.disconnect();
    page.style.removeProperty('--voice-controls-height');
    stopRecording();
    releaseMicrophone();
    pauseAudio();
    for (const url of audioUrls) URL.revokeObjectURL(url);
  };
}
