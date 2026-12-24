import test from 'node:test';
import assert from 'node:assert/strict';
import { setupAnalytics } from './analytics.mjs';

function fixture(saved) {
  const buttons = [{}, {}], scripts = [], toggle = {}, cookies = [];
  const banner = { querySelectorAll: () => buttons, querySelector: () => ({}) };
  const win = {
    location: { origin: 'https://b1exam.de', hash: '#private', search: '?code=private' },
    document: {
      querySelector: selector => selector === '#analytics-consent' ? banner : toggle,
      createElement: () => ({}), head: { append: script => scripts.push(script) },
      set cookie(value) { cookies.push(value); },
    },
    localStorage: { getItem: () => saved, setItem: (_, value) => { saved = value; } },
    addEventListener(event, callback) { this[event] = callback; },
  };
  const analytics = setupAnalytics(win);
  analytics.localize('ru');
  analytics.view('start');
  return { win, scripts, banner, buttons, toggle, cookies, analytics };
}

test('GA is inactive outside production and before opt-in', () => {
  assert.equal(setupAnalytics({ location: { origin: 'http://localhost' } }), undefined);
  const { win, scripts, buttons, banner, analytics } = fixture();
  assert.equal(banner.hidden, false);
  buttons[1].onclick();
  analytics.view('exam');
  assert.equal(scripts.length, 0);
  assert.equal(win.dataLayer, undefined);
  assert.equal(fixture('no').banner.hidden, true);
});

test('opt-in counts section changes once and withdrawal stops views', () => {
  const { win, scripts, buttons, toggle, cookies, analytics } = fixture();
  buttons[0].onclick();
  analytics.view('start');
  analytics.view('lesen');
  toggle.onclick();
  analytics.view('exam');
  assert.equal(scripts.length, 1);
  assert.equal(cookies.length, 2);
  assert.equal(win['ga-disable-G-TJ0082RTBK'], true);
  assert.deepEqual(win.dataLayer.filter(args => args[0] === 'event').map(args => args[2].page_title), ['start', 'lesen']);
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /private/);
});

test('saved consent and cross-tab withdrawal are respected', () => {
  const { win, scripts } = fixture('yes');
  assert.equal(scripts.length, 1);
  win.storage({ key: 'b1exam.analytics.v1', newValue: 'no' });
  assert.equal(win['ga-disable-G-TJ0082RTBK'], true);
});
