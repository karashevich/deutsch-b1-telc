function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function authorizeRouter(limit, signal) {
  const state = crypto.randomUUID();
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const popup = window.open('about:blank', '_blank');
  if (!popup) throw new Error('routerPopup');
  popup.opener = null;
  const channel = new BroadcastChannel('telc-router-' + state);
  let timer;
  try {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    signal.throwIfAborted();
    const params = new URLSearchParams({
      callback_url: new URL('./router-callback.html', location.href).href,
      code_challenge_method: 'S256', code_challenge: base64url(new Uint8Array(hash)),
      state, limit, key_label: 'Deutsch B1',
    });
    const code = await new Promise((resolve, reject) => {
      channel.onmessage = ({ data }) => data?.code ? resolve(data.code) : reject(new Error('routerFailed'));
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      timer = setTimeout(() => reject(new Error('routerFailed')), 300000);
      popup.location.replace('https://openrouter.ai/auth?' + params);
    });
    const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
    });
    if (!response.ok) throw new Error('routerFailed');
    return (await response.json()).key;
  } finally {
    clearTimeout(timer);
    channel.close();
    if (!popup.closed) popup.close();
  }
}
