import test from 'node:test';
import assert from 'node:assert/strict';
import { createMicrophones, speechText, toWav } from './browser.mjs';

test('noise annotations and punctuation do not trigger a reply', () => {
  for (const text of ['', '...', '[NOISE]', '(Rauschen)', '<|speaker:0|> [noise] [music]', 'Noise. Noise!', 'Background noise']) {
    assert.equal(speechText(text), '');
  }
  assert.equal(speechText('[noise] Ja!'), 'Ja!');
  assert.equal(speechText('Musik.'), 'Musik.');
  assert.equal(speechText('Ich höre ein Geräusch.'), 'Ich höre ein Geräusch.');
});

test('filter silence, hum, clicks and hiss but keep a short modulated signal', async t => {
  const original = globalThis.OfflineAudioContext;
  t.after(() => {
    if (original) globalThis.OfflineAudioContext = original;
    else delete globalThis.OfflineAudioContext;
  });
  async function analyse(sample) {
    const data = Float32Array.from({ length: 4800 }, (_, i) => sample(i));
    globalThis.OfflineAudioContext = class {
      decodeAudioData() {
        return { length: data.length, numberOfChannels: 1, getChannelData: () => data };
      }
    };
    return toWav(new Blob());
  }
  assert.equal((await analyse(() => 0)).error, 'voiceNoSignal');
  assert.equal((await analyse(i => i === 20 ? 1 : 0)).error, 'voiceEmpty');
  assert.equal((await analyse(i => 0.1 * Math.sin(Math.PI * i / 160))).error, 'voiceEmpty');
  let seed = 42;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
  assert.equal((await analyse(i => random() * (1 + i / 4800))).error, 'voiceEmpty');
  const result = await analyse(i => 0.1 * Math.sin(i / 16) * Math.sin(Math.PI * i / 4800));
  assert.equal(result.wav.type, 'audio/wav');
});

test('settings and practice share a persistent microphone and recover after disconnect', async t => {
  const storage = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value),
  } });
  globalThis.Option = class {};
  t.after(() => {
    delete globalThis.Option;
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const media = {
    enumerateDevices: async () => ['usb', 'builtin'].map(deviceId => ({ deviceId, kind: 'audioinput', label: deviceId })),
    getUserMedia: async ({ audio }) => audio.deviceId?.exact ?? 'default',
  };
  class Picker extends EventTarget {
    replaceChildren() {}
    add() {}
    choose(id) { this.value = id; this.dispatchEvent(new Event('change')); }
  }
  const settings = new Picker();
  const practice = new Picker();
  const inputs = createMicrophones('mic', media);
  for (const picker of [settings, practice]) inputs.bind(picker, key => key, () => {});
  await inputs.refresh();
  settings.choose('usb');
  assert.equal(practice.value, 'usb');
  practice.choose('builtin');
  assert.equal(settings.value, 'builtin');
  const next = createMicrophones('mic', media);
  assert.equal(await next.open({}), 'builtin');
  media.getUserMedia = async ({ audio }) => {
    if (audio.deviceId) throw new DOMException('Disconnected', 'OverconstrainedError');
    return 'default';
  };
  assert.equal(await next.open({}), 'default');
  assert.equal(storage.get('mic'), '');
});
