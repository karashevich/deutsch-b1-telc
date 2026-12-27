import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import worker from '../sites/worker.mjs';

const env = {
  FEEDBACK_STT_URL: process.env.FEEDBACK_STT_URL,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
  OPENROUTER_API_KEY: readFileSync('/run/secrets/openrouter', 'utf8').trim(),
};
if (!env.OPENROUTER_API_KEY) throw new Error('Empty OpenRouter credential');

createServer(async (req, res) => {
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  try {
    if (req.headers.host !== 'b1exam.de' || !req.url.startsWith('/')) {
      res.writeHead(400).end();
      return;
    }
    // Caddy replaces X-Forwarded-For at the public edge.
    req.headers['cf-connecting-ip'] = req.headers['x-forwarded-for'] || 'shared';
    const request = new Request('https://b1exam.de' + req.url, {
      method: req.method, headers: req.headers, signal: controller.signal,
      body: req.method === 'POST' ? Readable.toWeb(req) : undefined, duplex: 'half',
    });
    const result = await worker.fetch(request, env);
    res.writeHead(result.status, Object.fromEntries(result.headers));
    if (result.body) await pipeline(Readable.fromWeb(result.body), res);
    else res.end();
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  } finally {
    req.resume();
  }
}).listen(8080, '0.0.0.0');
