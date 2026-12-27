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
    const { text } = await (await call('reply', { exerciseId: 'demo', history, voice, language: 'uk' })).json();
    assert.match(payloads.at(-1).messages[0].content, /auf Ukrainisch/);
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
  const targets = [[/Russian/, 'Добрый день!'], [/Ukrainian/, 'Добрий день!']];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { messages } = JSON.parse(options.body);
    const [target, content] = targets.shift();
    assert.match(messages[0].content, target);
    assert.equal(messages[1].content, 'Guten Tag!');
    return Response.json({ choices: [{ message: { content } }] });
  });
  assert.deepEqual(await (await call('ru', 'Guten Tag!')).json(), { text: 'Добрый день!' });
  assert.deepEqual(await (await call('uk', 'Guten Tag!')).json(), { text: 'Добрий день!' });
  await assert.rejects(call('de', 'Guten Tag!'), { status: 400 });
  await assert.rejects(call('en', ' '), { status: 400 });
});

const personalKey = 'sk-or-v1-example-personal';
function personalRequest(path, key, body, paid = false) {
  const headers = { 'Content-Type': 'application/json' };
  if (key !== undefined) headers['X-OpenRouter-Key'] = key;
  if (paid) headers['X-OpenRouter-Paid'] = 'true';
  return [new Request('https://example.test', {
    method: 'POST', headers, body: JSON.stringify(body),
  }), '/api/speaking/' + path];
}

test('verification only checks the submitted key and returns only the spending limit', async t => {
  const service = createVoiceService({});
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/key');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer ' + personalKey);
    return Response.json({ data: { label: 'private', limit: 1 } });
  });
  for (const key of [undefined, '', 'bad']) {
    await assert.rejects(service(...personalRequest('check-key', key)), { message: 'key' });
  }
  const response = await service(...personalRequest('check-key', personalKey));
  assert.deepEqual(await response.json(), { verified: true, limit: 1 });
  assert.equal(mock.mock.callCount(), 1);
});

test('concurrent personal and site dialogues isolate billing, model and written feedback', async t => {
  const service = createVoiceService({
    apiKey: 'site', chatModel: 'custom/model', allowPaid: true,
    speakingExercises: new Map([['demo', { part: 1, structure: ['Name'] }]]),
  });
  const calls = new Map();
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const payload = JSON.parse(options.body);
    assert.match(payload.messages[0].content, /auf Russisch/);
    calls.set(options.headers.Authorization, payload.model);
    if (options.headers.Authorization === 'Bearer site') return new Response(null, { status: 429 });
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      text: 'Hallo!', completed: [1], feedback: 'Хорошее приветствие.',
    }) } }] });
  });
  const body = { exerciseId: 'demo', language: 'ru', history: [{ role: 'user', content: 'Hallo!' }] };
  const responses = await Promise.all([personalKey, personalKey + '2'].map(key =>
    service(...personalRequest('reply', key, body))));
  await assert.rejects(service(...personalRequest('reply', undefined, body)), { message: 'sharedLimit' });
  assert.equal(calls.get('Bearer site'), 'openrouter/free');
  assert.equal(responses[0].headers.get('X-OpenRouter-Source'), 'personal');
  assert.equal(calls.get('Bearer ' + personalKey), 'openrouter/free');
  assert.equal(calls.get('Bearer ' + personalKey + '2'), 'openrouter/free');
  assert.deepEqual(await responses[0].json(), { text: 'Hallo!', completed: [1], feedback: 'Хорошее приветствие.' });
});

test('personal keys never inherit paid fallback or switch to site credentials after errors', async t => {
  const service = createVoiceService({ apiKey: 'site', allowPaid: true });
  const models = [];
  let status = 429;
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    if (options.headers.Authorization === 'Bearer site') return new Response(null, { status: 402 });
    assert.equal(options.headers.Authorization, 'Bearer ' + personalKey);
    models.push(JSON.parse(options.body).model);
    return new Response(null, { status });
  });
  const call = paid => service(...personalRequest('speech', personalKey, { text: 'Hallo!' }, paid));
  await assert.rejects(call(false), { message: 'rate' });
  assert.deepEqual(models, ['fish-audio/s3-pro:free']);
  await assert.rejects(call(true), { message: 'rate' });
  assert.equal(models.at(-1), 'fish-audio/s2.1-pro');
  status = 401;
  await assert.rejects(call(true), { message: 'key' });
  assert.equal(models.length, 4);
});

test('shared success uses free models even with user opt-in and legacy paid configuration', async t => {
  const service = createVoiceService({ apiKey: 'site', allowPaid: true, chatModel: 'custom/model' });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    calls.push([options.headers.Authorization, JSON.parse(options.body).model]);
    return Response.json({ choices: [{ message: { content: 'Hello' } }] });
  });
  for (const key of [personalKey, undefined]) {
    const response = await service(...personalRequest('translate', key, { text: 'Hallo', language: 'en' }, true));
    assert.equal(response.headers.get('X-OpenRouter-Source'), 'shared');
  }
  assert.deepEqual(calls, Array(2).fill(['Bearer site', 'openrouter/free']));
});

test('invalid shared key and unrelated provider failures do not spend personal quota', async t => {
  const service = createVoiceService({ apiKey: 'site' });
  let status;
  const mock = t.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.equal(options.headers.Authorization, 'Bearer site');
    return new Response(null, { status });
  });
  for (status of [401, 403, 503]) {
    await assert.rejects(service(...personalRequest('speech', personalKey, { text: 'Hallo' }, true)), { status: 502 });
  }
  assert.equal(mock.mock.callCount(), 3);
});

test('writing retries stay free on site and only switch to paid after both limits with consent', async t => {
  const service = createVoiceService({ apiKey: 'site', allowPaid: true });
  const calls = [];
  let status = 429;
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    calls.push([options.headers.Authorization, JSON.parse(options.body).model]);
    return new Response(null, { status });
  });
  const call = paid => {
    const [request] = personalRequest('writing', personalKey, {
      id: 'schreiben-01', draft: 'Hallo!', language: 'ru',
    }, paid);
    return service(request, '/api/writing/review');
  };
  const shared = ['Bearer site', 'openrouter/free'];
  const free = ['Bearer ' + personalKey, 'openrouter/free'];
  await call(false);
  assert.deepEqual(calls.splice(0), [shared, free]);
  await call(true);
  assert.deepEqual(calls.splice(0), [shared, free, ['Bearer ' + personalKey, 'openai/gpt-4.1-mini']]);
  status = 503;
  await call(true);
  assert.deepEqual(calls, [shared, shared]);
});

test('no shared key still permits personal-only deployments', async t => {
  const service = createVoiceService({});
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.equal(options.headers.Authorization, 'Bearer ' + personalKey);
    return new Response('audio', { headers: { 'Content-Type': 'audio/mpeg' } });
  });
  const result = await service(...personalRequest('speech', personalKey, { text: 'Hallo' }));
  assert.equal(result.headers.get('X-OpenRouter-Source'), 'personal');
});

test('reading probe retries an incomplete translation once on the free router', async t => {
  const service = createVoiceService({ apiKey: 'site' });
  const models = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const payload = JSON.parse(options.body);
    models.push(payload.model);
    assert.equal(payload.reasoning.enabled, false);
    return Response.json({ choices: [models.length === 1
      ? { finish_reason: 'length', message: { content: 'Поезд' } }
      : { message: { content: 'Поезд прибудет сегодня в восемь.' } }] });
  });
  const response = await service(...personalRequest('translate', personalKey,
    { language: 'ru', text: 'Der Zug kommt heute um acht Uhr.' }));
  assert.deepEqual(await response.json(), { text: 'Поезд прибудет сегодня в восемь.' });
  assert.deepEqual(models, ['openrouter/free', 'openrouter/free']);
});

test('translation distinguishes persistent errors and does not retry quota failures', async t => {
  const service = createVoiceService({ apiKey: 'site' });
  let reply;
  const mock = t.mock.method(globalThis, 'fetch', () => reply());
  for (const [respond, code, status, attempts] of [
    [() => Response.json({ choices: [] }), 'translationIncomplete', 502, 2],
    [() => new Response('invalid'), 'translationIncomplete', 502, 2],
    [() => { throw new DOMException('timeout', 'TimeoutError'); }, 'timeout', 504, 2],
    [() => new Response(null, { status: 429 }), 'sharedLimit', 429, 1],
  ]) {
    reply = respond;
    mock.mock.resetCalls();
    const response = await service(...personalRequest('translate', undefined, { text: 'Hallo', language: 'ru' }));
    const result = await response.json();
    assert.equal(response.status, status);
    assert.equal(result.error, code);
    assert.equal(result.attempts, attempts);
    assert.equal(mock.mock.callCount(), attempts);
  }
});
