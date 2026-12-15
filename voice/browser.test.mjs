import test from 'node:test';
import assert from 'node:assert/strict';
import { speechText, toWav } from './browser.mjs';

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
