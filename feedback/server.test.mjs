import test from 'node:test';
import assert from 'node:assert/strict';
import { feedback } from './server.mjs';

const env = { TELEGRAM_BOT_TOKEN: 'test-token', TELEGRAM_CHAT_ID: '-123' };
const origin = 'https://example.test';
const sample = { category: 'bug', description: 'No sound', language: 'en', route: 'lesen',
  exercise: 3, question: 2, device: 'Android, Chrome' };
function request(data = {}, source = origin) {
  return new Request(origin + '/api/feedback', {
    method: 'POST', headers: { Origin: source, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...sample, ...data }),
  });
}

test('guest delivery uses the configured group, an exercise link and only explicit fields', async () => {
  let payload;
  const response = await feedback(request({ language: 'uk', chat_id: 'other', draft: 'private', email: 'a@example.org' }),
    env, 'guest', async (_, options) => {
      payload = JSON.parse(options.body);
      return Response.json({ ok: true, result: { private: true } });
    });
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(payload.chat_id, '-123');
  assert.ok(payload.text.includes(origin + '/?exercise=3#lesen'));
  assert.match(payload.text, /UK · Android/);
  assert.match(payload.text, /Вопрос №2/);
  assert.match(payload.text, /a@example.org/);
  assert.doesNotMatch(payload.text, /private|test-token/);
});

test('rejects invalid input without contacting Telegram', async () => {
  let calls = 0;
  const status = async req => (await feedback(req, env, 'bad', () => { calls++; })).status;
  assert.equal(await status(request({}, 'https://other.test')), 403);
  assert.equal(await status(new Request(origin)), 405);
  for (const data of [{ category: '__proto__' }, { description: ' ' }, { email: 'x' },
    { question: -1 }, { website: 'spam' }, { route: 'auth?token=secret' }]) {
    assert.equal(await status(request(data)), 400);
  }
  assert.equal(await status(request({ description: 'x'.repeat(17000) })), 413);
  assert.equal(calls, 0);
});

test('configuration and provider failures never return a success or leak the token', async () => {
  assert.equal((await feedback(request(), {}, 'missing')).status, 503);
  for (const send of [() => Response.json({ ok: false }), () => { throw Error(env.TELEGRAM_BOT_TOKEN); }]) {
    const response = await feedback(request(), env, 'failed', send);
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /test-token/);
  }
});

test('limits repeated submissions per client', async () => {
  const post = async client => (await feedback(request({ route: 'hoeren-exam-10-3' }),
    env, client, () => Response.json({ ok: true }))).status;
  for (const expected of [200, 200, 200, 429]) assert.equal(await post('same'), expected);
  assert.equal(await post('another'), 200);
});

const image = 'data:image/jpeg;base64,' + Buffer.concat([
  Buffer.from([255,216,255]), Buffer.alloc(110), Buffer.from([255,217]),
]).toString('base64');

test('photo uses the configured chat and a caption, invalid attachments are rejected', async () => {
  let sent;
  const result = await feedback(request({ image }), env, 'photo', (url, { body }) => {
    sent = { url, body };
    return Response.json({ ok: true });
  });
  assert.equal(result.status, 200);
  assert.match(sent.url, /sendPhoto$/);
  assert.equal(sent.body.get('chat_id'), '-123');
  assert.match(sent.body.get('caption'), /No sound/);
  assert.equal(sent.body.get('photo').type, 'image/jpeg');
  assert.equal((await feedback(request({ image: 'data:text/html,hi' }), env, 'photo', () => {})).status, 400);
});

test('long report is acknowledged even if the photo reply fails', async () => {
  const result = await feedback(request({ image, description: 'x'.repeat(1500) }), env, 'long', (url, { body }) => {
    if (url.endsWith('sendMessage')) return Response.json({ ok: true, result: { message_id: 17 } });
    return Response.json({ ok: body.get('reply_parameters') !== '{"message_id":17}' });
  });
  assert.deepEqual(await result.json(), { ok: true, imageFailed: true });
});

test('guest transcription only forwards supported languages and bounded audio to the local service', async () => {
  const url = origin + '/api/feedback/transcribe';
  const config = { FEEDBACK_STT_URL: 'http://whisper:8000' };
  const audio = (language, size = 50) => new Request(url + '?language=' + language, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'audio/webm;codecs=opus' },
    body: new Uint8Array(size),
  });
  assert.deepEqual(await (await feedback(new Request(url), {}, 'guest')).json(), { enabled: false });
  assert.equal((await feedback(audio('en'), {}, 'guest')).status, 503);
  assert.equal((await feedback(audio('xx'), config, 'guest')).status, 400);
  assert.equal((await feedback(audio('ru', 2000001), config, 'large')).status, 413);
  for (const language of ['ru', 'de', 'en', 'uk']) {
    const response = await feedback(audio(language), config, language === 'uk' ? 'guest-uk' : 'guest', (target, options) => {
      assert.equal(target, config.FEEDBACK_STT_URL + '/' + language);
      assert.equal(options.body.length, 50);
      return Response.json({ text: ' Test ', private: true });
    });
    assert.deepEqual(await response.json(), { text: 'Test' });
  }
  assert.equal((await feedback(audio('ru'), config, 'guest')).status, 429);
});
