import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceService } from './server.mjs';
import { partnerVoices } from './voices.mjs';

test('the speaking partner and synthesis use the same identity', async t => {
  const exercise = { part: 2, structure: [], cards: { B: { source: 'Jonas', text: 'Ich fahre Rad.' } } };
  const service = createVoiceService({ apiKey: 'test', speakingExercises: new Map([['demo', exercise]]) });
  const call = (step, body) => service(new Request('https://example.test', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), '/api/speaking/' + step);
  const payloads = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    payloads.push(JSON.parse(options.body));
    return url.endsWith('/speech')
      ? new Response('audio', { headers: { 'Content-Type': 'audio/mpeg' } })
      : Response.json({ choices: [{ message: { content: '{"text":"Hallo!"}' } }] });
  });
  const history = [{ role: 'user', content: 'Hallo!' }];
  for (const [voice, gender] of [['Markus', 'ein Mann'], ['Amelie', 'eine Frau']]) {
    const { text } = await (await call('reply', { exerciseId: 'demo', history, voice })).json();
    assert.ok(payloads.at(-1).messages[0].content.includes(`Du heißt ${voice} und bist ${gender}`));
    await call('speech', { text, voice });
    assert.equal(payloads.at(-1).voice, partnerVoices.get(voice));
  }
  await assert.rejects(call('reply', { exerciseId: 'demo', history, voice: 'unknown' }), { status: 400 });
});

test('translation selects the requested language and rejects invalid input', async t => {
  const service = createVoiceService({ apiKey: 'test' });
  const call = (language, text) => service(new Request('https://example.test', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language, text }),
  }), '/api/speaking/translate');
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { messages } = JSON.parse(options.body);
    assert.match(messages[0].content, /Russian/);
    assert.equal(messages[1].content, 'Guten Tag!');
    return Response.json({ choices: [{ message: { content: 'Добрый день!' } }] });
  });
  assert.deepEqual(await (await call('ru', 'Guten Tag!')).json(), { text: 'Добрый день!' });
  await assert.rejects(call('de', 'Guten Tag!'), { status: 400 });
  await assert.rejects(call('en', ' '), { status: 400 });
});
