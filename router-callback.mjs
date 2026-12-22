// Only the initiating tab has the PKCE verifier. Never send an API key across tabs.
const params = new URLSearchParams(location.search);
history.replaceState(null, '', location.pathname);
const state = params.get('state');
if (state && /^[a-f0-9-]{36}$/.test(state)) {
  const channel = new BroadcastChannel('telc-router-' + state);
  channel.postMessage({ code: params.get('code') });
  channel.close();
}
window.close();
