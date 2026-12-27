const endpoint = '/api/feedback/transcribe';

async function capture() {
  const x = window.scrollX, y = window.scrollY, width = innerWidth, height = innerHeight;
  await import('./vendor/html2canvas.mjs');
  const canvas = await window.html2canvas(document.body, {
    x, y, width, height, scrollX: x, scrollY: y, logging: false,
    scale: Math.min(1.5, 1800 / Math.max(width, height)),
    ignoreElements: el => el.matches('dialog, #quick-report, .account-tools, script, iframe, audio, video'),
    onclone(doc) {
      doc.querySelectorAll('textarea, input:not([type=radio],[type=checkbox]), [contenteditable], .speaking-turn, #letter-feedback, [data-private]')
        .forEach(el => el.style.setProperty('visibility', 'hidden', 'important'));
    },
  });
  for (const quality of [.84, .64, .45]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.startsWith('data:image/jpeg;base64,') && url.length <= 1_000_000) return url;
  }
  throw Error();
}

export function prepareCapture(dialog, language, t) {
  const form = dialog.querySelector('form');
  const { description, attach, dictate } = form.elements;
  const preview = form.querySelector('img');
  const submit = form.querySelector('[type=submit]');
  const hint = form.querySelector('.speech-hint');
  const elapsed = form.querySelector('.speech-time');
  const lifetime = new AbortController();
  const { signal } = lifetime;
  capture().then(url => {
    if (signal.aborted) return;
    preview.src = url;
    preview.hidden = attach.disabled = false;
    form.querySelector('.capture-label').textContent = t.attach;
  }).catch(() => {
    attach.hidden = true;
    form.querySelector('.capture-label').textContent = t.noImage;
  });

  if (navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
    fetch(endpoint, { signal }).then(r => r.json()).then(({ enabled }) => {
      if (enabled) dictate.parentElement.hidden = false;
    }).catch(() => {});
  }

  let recorder, stream, timer;
  function release() {
    clearInterval(timer);
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
  }
  function finish(message) {
    release();
    recorder = null;
    dictate.disabled = submit.disabled = description.readOnly = false;
    dictate.removeAttribute('data-processing');
    elapsed.textContent = '';
    dictate.textContent = t.dictate;
    hint.textContent = message;
  }
  dialog.addEventListener('close', () => {
    lifetime.abort();
    release();
    preview.removeAttribute('src');
  });
  dictate.onclick = async () => {
    if (recorder?.state === 'recording') {
      recorder.stop();
      return;
    }
    dictate.disabled = submit.disabled = description.readOnly = true;
    hint.textContent = t.permission;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) return release();
      const mimeType = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw Error();
      recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 });
      const chunks = [];
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onerror = () => {
        recorder.onstop = null;
        finish(t.micError);
      };
      recorder.onstop = async () => {
        release();
        if (signal.aborted) return;
        dictate.disabled = true;
        dictate.textContent = t.processing;
        dictate.setAttribute('data-processing', '');
        hint.textContent = '';
        const started = performance.now();
        const updateTime = () => {
          const seconds = Math.floor((performance.now() - started) / 1000);
          elapsed.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
        };
        updateTime();
        timer = setInterval(updateTime, 250);
        try {
          const result = await fetch(endpoint + '?language=' + language, {
            method: 'POST', body: new Blob(chunks, { type: mimeType }),
            signal: AbortSignal.any([signal, AbortSignal.timeout(50_000)]),
          });
          if (result.status === 429) return finish(t.rate);
          const text = result.ok && (await result.json()).text;
          if (!text) return finish(t.noSpeech);
          const value = [description.value.trimEnd(), text].filter(Boolean).join(' ');
          if (value.length > description.maxLength) return finish(t.full);
          description.value = value;
          finish(t.review);
          description.focus();
          description.scrollTop = description.scrollHeight;
        } catch { finish(t.noSpeech); }
      };
      recorder.start();
      dictate.disabled = false;
      hint.textContent = '';
      dictate.textContent = t.stop;
      const end = Date.now() + 30000;
      const tick = () => {
        const left = Math.ceil((end - Date.now()) / 1000);
        elapsed.textContent = '● ' + Math.max(0, left) + ' s';
        if (left <= 0 && recorder.state === 'recording') recorder.stop();
      };
      tick();
      timer = setInterval(tick, 250);
    } catch { finish(t.micError); }
  };
  return () => attach.checked && !attach.disabled ? preview.src : undefined;
}
