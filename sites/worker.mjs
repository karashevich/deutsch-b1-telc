import { languageVotes } from './votes.mjs';
import { feedback } from '../feedback/server.mjs';
import { audioResponse } from '../listening/media.mjs';
import { speakingFiles, speakingExercisesFrom } from '../exercises.mjs';
import { firebaseConfig } from '../firebase-config.mjs';
import { RequestError, voiceJson } from '../voice/request.mjs';
import { createVoiceService } from '../voice/server.mjs';
import assets from '../dist/server/browser-assets.mjs';

const speakingExercises = new Map(speakingFiles.flatMap((file, index) =>
  speakingExercisesFrom(JSON.parse(assets.get('/' + file).body), index + 1)
    .map(exercise => [exercise.id, exercise])));

async function requireGoogleAccount(request) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]{100,8192})$/)?.[1];
  if (!token) throw new RequestError(401, 'login');
  let claims;
  try {
    claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    throw new RequestError(401, 'login');
  }
  if (claims?.aud !== firebaseConfig.projectId ||
      claims.iss !== `https://securetoken.google.com/${firebaseConfig.projectId}` ||
      claims.firebase?.sign_in_provider !== 'google.com') throw new RequestError(401, 'login');

  // Firebase validates the signature and expiry before returning an account.
  const url = new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');
  url.searchParams.set('key', firebaseConfig.apiKey);
  const result = await fetch(url.href, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token }),
    signal: AbortSignal.timeout(4_000),
    redirect: 'manual',
  });
  if (!result.ok) {
    const data = result.status === 400 ? await result.json().catch(() => ({})) : {};
    const reason = data.error?.message;
    if (['INVALID_ID_TOKEN', 'TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND'].includes(reason)) {
      throw new RequestError(401, 'login');
    }
    console.error(`Firebase account lookup: HTTP ${result.status}`);
    throw new RequestError(502, 'provider');
  }
  const { users: [user] = [] } = await result.json();
  if (!user || user.disabled || user.localId !== claims.sub ||
      (user.validSince && !(claims.auth_time >= Number(user.validSince)))) {
    throw new RequestError(401, 'login');
  }
  return user.localId;
}

function decodeAudio(body) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(body);
  const decoded = atob(body);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index++) bytes[index] = decoded.charCodeAt(index);
  return bytes;
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (pathname === '/api/feedback' || pathname === '/api/feedback/transcribe') {
      return feedback(request, env, request.headers.get('CF-Connecting-IP') || 'shared');
    }
    if (pathname === '/api/language-votes') {
      try {
        const source = request.headers.get('Origin');
        if (source && source !== origin) throw new RequestError(403, 'invalid');
        return await languageVotes(request, env.DB, requireGoogleAccount);
      } catch (error) {
        if (error instanceof RequestError) return voiceJson({ error: error.message }, error.status);
        console.error('Language votes failed', error.name);
        return voiceJson({ error: 'unavailable' }, 503);
      }
    }
    if (pathname.startsWith('/api/speaking/') || pathname === '/api/writing/review') {
      try {
        const requestOrigin = request.headers.get('Origin');
        if (requestOrigin && requestOrigin !== origin) throw new RequestError(403, 'invalid');
        try {
          await requireGoogleAccount(request);
        } catch (error) {
          if (error instanceof RequestError && error.status === 401) throw error;
          throw new RequestError(502, 'authCheckFailed');
        }
        const voice = createVoiceService({
          apiKey: env.OPENROUTER_API_KEY,
          speakingExercises,
        });
        return await voice(request, pathname);
      } catch (error) {
        if (error instanceof RequestError) return voiceJson({ error: error.message }, error.status);
        console.error(`Voice request failed: ${error.name}`);
        return voiceJson({ error: 'provider' }, 502);
      }
    }

    if (!['GET', 'HEAD'].includes(request.method)) return voiceJson({ error: 'invalid' }, 405);
    const asset = assets.get(pathname === '/' ? '/index.html' : pathname);
    if (!asset) return voiceJson({ error: 'invalid' }, 404);
    if (asset.contentType === 'audio/webm') {
      const bytes = asset.bytes ??= decodeAudio(asset.body);
      return audioResponse(bytes, request.method, request.headers.get('Range'));
    }
    return new Response(request.method === 'HEAD' ? null : asset.body, {
      headers: { 'Content-Type': asset.contentType, 'Cache-Control':
        ['/', '/index.html', '/build.json'].includes(pathname) ? 'no-store' : 'no-cache' },
    });
  },
};
