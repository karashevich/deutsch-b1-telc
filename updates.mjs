// A tab can outlive several deployments. Never interrupt an active exercise.
export function watchUpdates(win, canReload) {
  const doc = win.document;
  const current = doc.documentElement.dataset.build;
  if (!current) return;
  const notice = doc.querySelector('#update-notice');
  let checking = false;
  let reloading = false;

  async function check() {
    if (checking || reloading || doc.hidden) return;
    checking = true;
    try {
      const response = await win.fetch('./build.json', {
        cache: 'no-store', signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return;
      const { id } = await response.json();
      if (typeof id !== 'string' || !/^[a-f0-9]{16}$/.test(id)) return;
      notice.hidden = id === current;
      if (notice.hidden || doc.hidden || !canReload()) return;

      // Avoid repeated reloads if different edge nodes briefly serve different releases.
      const key = 'telc.lastBuildReload';
      const last = Number(win.sessionStorage.getItem(key));
      if (Date.now() - last < 60000) return;
      win.sessionStorage.setItem(key, String(Date.now()));
      reloading = true;
      win.location.reload();
    } catch {
      // Offline or storage disabled. Keep the current page usable.
    } finally {
      checking = false;
    }
  }

  doc.addEventListener('visibilitychange', check);
  win.addEventListener('pageshow', event => { if (event.persisted) check(); });
  win.addEventListener('online', check);
  win.addEventListener('hashchange', () => { if (canReload()) check(); });
  doc.addEventListener('close', () => { if (!notice.hidden) check(); }, true);
  win.setInterval(check, 60000);
  check();
}
