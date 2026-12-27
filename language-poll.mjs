import { languageFlags, voteLanguages } from './vote-languages.mjs';

export function createLanguagePoll({ t, googleHosted, getUser, openProfile }) {
  const dialog = document.querySelector('#language-poll');
  const picker = dialog.querySelector('select');
  const submit = dialog.querySelector('#poll-submit');
  const status = dialog.querySelector('#poll-status');
  const list = dialog.querySelector('#poll-list');
  const heading = dialog.querySelector('#poll-results');
  const close = dialog.querySelector('#poll-close');
  let names, rows, busy, failed, revision = 0;

  function render() {
    const current = rows.find(row => row.language === picker.value);
    status.textContent = !googleHosted ? t('pollLocal') : failed ? t('pollError') : busy ? '…' :
      picker.value ? t('pollVotes') + ' · ' + (current?.votes ?? 0) : '';
    submit.textContent = failed ? t('pollRetry') : !getUser() ? t('googleLogin') :
      current?.voted ? '✓ ' + t('pollDone') : t('pollVote');
    submit.disabled = !googleHosted || busy || (!failed && !!getUser() && (!picker.value || !!current?.voted));
    picker.disabled = busy;
    list.replaceChildren();
    heading.hidden = failed || (busy && !rows.length);
    if (heading.hidden) return;
    const recent = rows.filter(row => row.recent !== -1);
    heading.textContent = t(!rows.length ? 'pollEmpty' : recent.length ? 'pollRecent' : 'pollVotes');
    const visible = rows.length ? (recent.length ? recent : rows).slice(0, 5) : voteLanguages.slice(0, 5).map(language => ({ language, votes: 0 }));
    const max = Math.max(1, ...visible.map(row => row.votes));
    for (const row of visible) {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = busy;
      button.setAttribute('aria-pressed', row.language === picker.value);
      const flag = document.createElement('span');
      flag.textContent = languageFlags[row.language];
      flag.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = names.get(row.language) + (row.voted ? ' ✓' : '');
      const track = document.createElement('span');
      track.className = 'poll-track';
      const bar = document.createElement('span');
      bar.style.width = (100 * row.votes / max) + '%';
      track.append(bar);
      label.append(track);
      const total = document.createElement('strong');
      total.textContent = row.votes;
      button.append(flag, label, total);
      button.onclick = () => {
        picker.value = row.language;
        render();
        picker.focus();
      };
      list.append(button);
    }
  }

  async function refresh(write = false) {
    if (!dialog.open || !googleHosted) return;
    const id = ++revision;
    const user = getUser();
    const language = picker.value;
    busy = true;
    failed = false;
    render();
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (user) headers.Authorization = 'Bearer ' + await user.getIdToken();
      const response = await fetch('./api/language-votes', {
        headers, redirect: 'error', signal: AbortSignal.timeout(10000),
        method: write ? 'POST' : 'GET', body: write ? JSON.stringify({ language }) : undefined,
      });
      if (!response.ok) throw new Error('votes');
      const data = await response.json();
      if (id === revision) rows = data.filter(row => names.has(row.language));
    } catch {
      if (id === revision) failed = true;
    } finally {
      if (id === revision) {
        busy = false;
        render();
      }
    }
  }

  close.onclick = () => dialog.close();
  picker.onchange = render;
  submit.onclick = () => {
    if (failed) return refresh();
    if (!getUser()) return openProfile();
    refresh(true);
  };

  function open(locale) {
    const display = new Intl.DisplayNames(locale, { type: 'language' });
    names = new Map(voteLanguages.map(code => {
      const label = display.of(code);
      return [code, label[0].toLocaleUpperCase(locale) + label.slice(1)];
    }).sort((a, b) => a[1].localeCompare(b[1], locale)));
    dialog.querySelector('#poll-title').textContent = t('pollTitle');
    dialog.querySelector('#poll-info').textContent = t('pollInfo');
    close.setAttribute('aria-label', t('pollClose'));
    picker.replaceChildren(new Option(t('pollChoose'), ''),
      ...Array.from(names, ([code, name]) => new Option(languageFlags[code] + '  ' + name, code)));
    rows = [];
    dialog.showModal();
    if (googleHosted) refresh();
    else render();
  }
  return { open, refresh };
}
