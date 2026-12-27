import { feedback } from './feedback/server.mjs';
import { loadEnvFile } from 'node:process';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { Readable } from 'node:stream';
import { audioResponse } from './listening/media.mjs';
import { siteFiles } from './site-files.mjs';
import { speakingFiles, speakingExercisesFrom } from './exercises.mjs';
import { RequestError, hasText, json, jsonBody } from './http.mjs';
import { createVoiceService } from './voice/server.mjs';

// Keep direct launches equivalent to node --run dev.
try {
  loadEnvFile(new URL('./.env', import.meta.url));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const port = Number(process.env.PORT ?? 4173);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};
const exerciseGroups = await Promise.all(speakingFiles.map(async (file, index) => {
  const data = JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
  return speakingExercisesFrom(data, index + 1);
}));
const voice = createVoiceService({
  apiKey: process.env.OPENROUTER_API_KEY,
  speakingExercises: new Map(exerciseGroups.flat().map(exercise => [exercise.id, exercise])),
});

// A local profile is passwordless. Only a live server session may use the provider.
const sessions = new Map();
const sessionLifetime = 12 * 60 * 60 * 1000;
function sessionToken(request) {
  return request.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
}
function requireSession(request) {
  const token = sessionToken(request);
  if (!(sessions.get(token) > Date.now())) {
    sessions.delete(token);
    throw new RequestError(401, 'login');
  }
  sessions.set(token, Date.now() + sessionLifetime);
}

const server = createServer(async (request, response) => {
  const disconnected = new AbortController();
  response.on('close', () => disconnected.abort());
  try {
    const host = request.headers.host;
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) throw new RequestError(403, 'invalid');
    const { pathname: path, search } = new URL(request.url, 'http://localhost');
    if (path === '/api/session') {
      if (request.headers.origin && request.headers.origin !== `http://${host}`) throw new RequestError(403, 'invalid');
      if (request.method === 'DELETE') {
        sessions.delete(sessionToken(request));
        return json(response, { signedOut: true });
      }
      if (request.method !== 'POST') throw new RequestError(405, 'invalid');
      const { name } = await jsonBody(request, 1024);
      if (!hasText(name) || name.length > 32) throw new RequestError(400, 'invalid');
      for (const [id, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(id);
      if (sessions.size >= 1000) throw new RequestError(429, 'rate');
      const token = randomBytes(32).toString('hex');
      sessions.set(token, Date.now() + sessionLifetime);
      return json(response, { token });
    }
    const isFeedback = path === '/api/feedback' || path === '/api/feedback/transcribe';
    if (isFeedback || path.startsWith('/api/speaking/') || path === '/api/writing/review') {
      if (!isFeedback) requireSession(request);
      if (request.headers.origin && request.headers.origin !== `http://${host}`) throw new RequestError(403, 'invalid');
      const body = request.method === 'POST' ? Readable.toWeb(request) : undefined;
      const incoming = new Request(`http://${host}${path}${search}`, {
        method: request.method, headers: request.headers, body, duplex: 'half', signal: disconnected.signal,
      });
      const result = isFeedback ? await feedback(incoming, process.env, request.socket.remoteAddress) : await voice(incoming, path);
      const bytes = Buffer.from(await result.arrayBuffer());
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(bytes);
      return;
    }
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (!siteFiles.includes(file) || !['GET', 'HEAD'].includes(request.method)) throw new RequestError(404, 'invalid');

    const bytes = await readFile(new URL(file, import.meta.url));
    if (extname(file) === '.webm') {
      const result = audioResponse(bytes, request.method, request.headers.range);
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    response.writeHead(200, { 'Content-Type': contentTypes[extname(file)], 'Content-Length': bytes.length });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    if (response.destroyed) return;
    request.resume();
    if (error instanceof RequestError) json(response, { error: error.message }, error.status);
    else {
      console.error(`Request failed: ${error.name}`);
      json(response, { error: 'provider' }, 502);
    }
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Deutsch B1: http://127.0.0.1:${port}`);
});
