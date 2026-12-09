import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { siteFiles } from './site-files.mjs';
import { RequestError, hasText, json, jsonBody } from './http.mjs';
import { voiceConfigured, voiceEndpoints } from './voice/server.mjs';

const port = Number(process.env.PORT ?? 4173);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};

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
    const path = new URL(request.url, 'http://localhost').pathname;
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
    if (path.startsWith('/api/speaking/')) requireSession(request);
    if (request.method === 'GET' && path === '/api/speaking/status') {
      json(response, { configured: voiceConfigured });
      return;
    }
    const endpoint = voiceEndpoints.get(path);
    if (endpoint) {
      if (request.method !== 'POST') throw new RequestError(405, 'invalid');
      if (request.headers.origin && request.headers.origin !== `http://${host}`) throw new RequestError(403, 'invalid');
      if (!voiceConfigured) throw new RequestError(503, 'unconfigured');
      await endpoint(request, response, disconnected.signal);
      return;
    }
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (!siteFiles.includes(file) || !['GET', 'HEAD'].includes(request.method)) throw new RequestError(404, 'invalid');

    const bytes = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': contentTypes[extname(file)], 'Content-Length': bytes.length });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    if (response.destroyed) return;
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
