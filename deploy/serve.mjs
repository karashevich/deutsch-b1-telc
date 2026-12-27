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
    // Both domains use the same vote ledger. Forward only the Firebase token and JSON.
    let result;
    if (new URL(request.url).pathname === '/api/language-votes') {
      if (req.headers.origin && req.headers.origin !== 'https://b1exam.de') {
        res.writeHead(403).end();
        return;
      }
      const headers = new Headers();
      for (const key of ['authorization', 'content-type']) {
        if (request.headers.has(key)) headers.set(key, request.headers.get(key));
      }
      result = await fetch('https://deutsch-b1-telc.sergeykarashevich.chatgpt.site/api/language-votes', {
        headers, method: request.method, body: request.body, duplex: 'half', redirect: 'error',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]),
      });
      res.writeHead(result.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    } else {
      result = await worker.fetch(request, env);
      res.writeHead(result.status, Object.fromEntries(result.headers));
    }
    if (result.body) await pipeline(Readable.fromWeb(result.body), res);
    else res.end();
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  } finally {
    req.resume();
  }
}).listen(8080, '0.0.0.0');
