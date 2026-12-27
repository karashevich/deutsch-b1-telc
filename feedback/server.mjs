import { readRequestBody, readJson, RequestError, voiceJson as json } from '../voice/request.mjs';

const categories = {
  error: '🚩 Ошибка в задании или ответе', bug: '🐞 Техническая проблема',
  idea: '💡 Предложение', other: '💬 Другое',
};
const sections = {
  start: 'Главная', lesen: 'Lesen 2', read: 'Lesen 2', 'lesen-1': 'Lesen 1', 'lesen-3': 'Lesen 3',
  practice: 'Sprachbausteine 2', 'practice-1': 'Sprachbausteine 1', schreiben: 'Schreiben',
  talk: 'Sprechen 1', sprechen: 'Sprechen 1', 'talk-2': 'Sprechen 2', 'talk-3': 'Sprechen 3',
  review: 'Повторение', exam: 'Экзамен', theory: 'Теория',
};

// Short-lived, per-process limits. Worker instances do not share memory.
const attempts = new Map();
function allowed(client) {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
  const entry = attempts.get(client);
  if (entry) return ++entry.count <= 3;
  if (attempts.size >= 2000) return false;
  attempts.set(client, { count: 1, until: now + 60_000 });
  return true;
}

function format(data, origin) {
  const { category, description, email = '', route, exercise, question, language, device } = data;
  const listening = typeof route === 'string' && /^hoeren(?:-exam-(?:[2-9]|10))?(?:-([23]))?$/.exec(route);
  const position = n => n == null || (Number.isInteger(n) && n > 0 && n <= 100);
  if (typeof category !== 'string' || !Object.hasOwn(categories, category) ||
      typeof description !== 'string' || !description.trim() || description.length > 2000 ||
      typeof email !== 'string' || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+$/.test(email)) ||
      typeof route !== 'string' || (!listening && !Object.hasOwn(sections, route)) ||
      !position(exercise) || !position(question) || !['uk','ru','de','en'].includes(language) ||
      typeof device !== 'string' || !/^[a-zA-Z0-9 ,_-]{1,60}$/.test(device) || data.website) {
    throw new RequestError(400, 'invalid');
  }
  const link = new URL('/', origin);
  if (exercise && !listening) link.searchParams.set('exercise', exercise);
  link.hash = route;
  return [categories[category], listening ? 'Hören ' + (listening[1] || 1) : sections[route],
    exercise && 'Задание №' + exercise, question && 'Вопрос №' + question,
    language.toUpperCase() + ' · ' + device, link.href, email && 'Email: ' + email,
    '\n' + description.trim()].filter(Boolean).join('\n');
}

let busy = false;
async function transcribe(request, url, client, send) {
  if (request.method === 'GET') return json({ enabled: Boolean(url) });
  if (!url) return json({ error: 'unavailable' }, 503);
  const language = new URL(request.url).searchParams.get('language');
  const type = request.headers.get('Content-Type')?.split(';')[0];
  if (!['uk','ru','de','en'].includes(language) || !['audio/webm','audio/mp4','audio/ogg'].includes(type)) {
    return json({ error: 'invalid' }, 400);
  }
  if (busy || !allowed('speech:' + client)) return json({ error: 'rate' }, 429);
  const body = await readRequestBody(request, 2_000_000);
  if (!body.length) return json({ error: 'invalid' }, 400);
  if (busy) return json({ error: 'rate' }, 429);
  busy = true;
  try {
    const response = await send(url + '/' + language, {
      method: 'POST', headers: { 'Content-Type': type }, body, redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]),
    });
    const text = response.ok && (await response.json()).text;
    if (typeof text !== 'string' || text.length > 2000) return json({ error: 'speech' }, 502);
    return json({ text: text.trim() });
  } finally {
    busy = false;
  }
}

function screenshot(value) {
  if (typeof value !== 'string' || value.length > 1_000_000 ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new RequestError(400, 'invalid');
  }
  let bytes;
  try {
    bytes = Uint8Array.from(atob(value.slice(23)), char => char.charCodeAt(0));
  } catch {
    throw new RequestError(400, 'invalid');
  }
  if (bytes.length < 100 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) throw new RequestError(400, 'invalid');
  return new Blob([bytes], { type: 'image/jpeg' });
}

export async function feedback(request, env, client, send = fetch) {
  const { origin, pathname } = new URL(request.url);
  const speech = pathname === '/api/feedback/transcribe';
  if (request.method !== 'POST' && !(speech && request.method === 'GET')) return json({ error: 'method' }, 405);
  if (request.method === 'POST' && request.headers.get('Origin') !== origin) return json({ error: 'origin' }, 403);
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat_id } = env;
  try {
    if (speech) return await transcribe(request, env.FEEDBACK_STT_URL, client, send);
    const data = await readJson(request, 1_016_384);
    const { image, ...report } = data;
    if (new TextEncoder().encode(JSON.stringify(report)).length > 16384) throw new RequestError(413, 'invalid');
    const text = format(report, origin);
    if (!token || !chat_id) return json({ error: 'unavailable' }, 503);
    if (!allowed(client)) return json({ error: 'rate' }, 429);
    const photo = image === undefined ? null : screenshot(image);
    async function post(method, options) {
      const response = await send('https://api.telegram.org/bot' + token + '/' + method, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), ...options,
      });
      const result = response.ok && await response.json();
      if (result.ok !== true) throw Error();
      return result.result;
    }
    let message;
    if (!photo || text.length > 1024) {
      message = await post('sendMessage', {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id, text, link_preview_options: { is_disabled: true } }),
      });
    }
    if (photo) {
      const body = new FormData();
      body.set('chat_id', chat_id);
      body.set('photo', photo, 'trainer.jpg');
      if (message) body.set('reply_parameters', JSON.stringify({ message_id: message.message_id }));
      else body.set('caption', text);
      try {
        await post('sendPhoto', { body });
      } catch {
        if (message) return json({ ok: true, imageFailed: true });
        throw Error();
      }
    }
    return json({ ok: true });
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    return json({ error: 'delivery' }, 502);
  }
}
