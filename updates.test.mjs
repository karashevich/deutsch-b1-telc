import test from 'node:test';
import assert from 'node:assert/strict';
import { watchUpdates } from './updates.mjs';
import { buildRelease } from './build-release.mjs';

const old = '1234567890abcdef';
const latest = 'abcdef1234567890';

test('build metadata agrees with the HTML and cache keys', async () => {
  const { html, manifest } = await buildRelease();
  const { id } = JSON.parse(manifest);
  assert.match(id, /^[0-9a-f]{16}$/);
  assert.match(html, /<summary>Deutsch B1 · v\d+ · <span id="release-title">/);
  for (const token of ['data-build="' + id + '"', './styles.css?v=' + id, './app.mjs?v=' + id]) {
    assert.ok(html.includes(token));
  }
});

function tab({ id = old, safe = false, hidden = false, last = null } = {}) {
  const events = {};
  const addEventListener = (name, fn) => { events[name] = fn; };
  const notice = { hidden: true };
  const win = {
    id, safe, notice, events, calls: 0, reloads: 0,
    document: { hidden, addEventListener, documentElement: { dataset: { build: old } }, querySelector: () => notice },
    addEventListener,
    sessionStorage: { getItem: () => last, setItem: (_, value) => { last = value; } },
    location: { reload() { win.reloads++; } },
    setInterval(fn, delay) { assert.equal(delay, 60000); events.tick = fn; },
    async fetch(url, options) {
      win.calls++;
      win.request = [url, options.cache];
      return Response.json({ id: win.id });
    },
  };
  watchUpdates(win, () => win.safe);
  return win;
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('a stale exercise waits for home, then reloads once', async () => {
  const win = tab({ id: latest });
  await settle();
  assert.deepEqual(win.request, ['./build.json', 'no-store']);
  assert.equal(win.reloads, 0);
  assert.equal(win.notice.hidden, false);
  win.safe = true;
  win.events.hashchange();
  await settle();
  await win.events.tick();
  assert.equal(win.reloads, 1);
});

test('hidden tabs check on return and re-evaluate safety after a request', async () => {
  const win = tab({ safe: true, hidden: true, id: latest });
  assert.equal(win.calls, 0);
  win.document.hidden = false;
  const pending = win.events.visibilitychange();
  win.safe = false;
  await pending;
  assert.equal(win.reloads, 0);
  win.safe = true;
  win.events.pageshow({ persisted: true });
  await settle();
  assert.equal(win.reloads, 1);
});

test('current, malformed, offline and recently reloaded tabs do not reload', async () => {
  const win = tab({ safe: true });
  await settle();
  win.id = 'invalid';
  await win.events.tick();
  win.fetch = async () => { throw Error('offline'); };
  await win.events.tick();
  assert.equal(win.reloads, 0);
  const recent = tab({ safe: true, id: latest, last: String(Date.now()) });
  await settle();
  assert.equal(recent.reloads, 0);
});
