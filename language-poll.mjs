import { voteLanguages } from './vote-languages.mjs';

export function createLanguagePoll({ t, googleHosted, getUser, openProfile }) {
  const dialog = document.querySelector('#language-poll');
  const picker = dialog.querySelector('select');
  const submit = dialog.querySelector('#poll-submit');
  const status = dialog.querySelector('#poll-status');
  const list = dialog.querySelector('#poll-list');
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
    if (!rows.length && !failed && !busy && googleHosted) list.textContent = t('pollEmpty');
    for (const row of rows) {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = busy;
      button.setAttribute('aria-pressed', row.language === picker.value);
      button.textContent = (row.voted ? '✓ ' : '') + names.get(row.language);
      const total = document.createElement('strong');
      total.textContent = row.votes;
      button.append(total);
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
      if (id === revision) rows = data;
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
      const native = new Intl.DisplayNames(code, { type: 'language' }).of(code);
      const label = display.of(code);
      return [code, native === label ? label : label + ' · ' + native];
    }).sort((a, b) => a[1].localeCompare(b[1], locale)));
    dialog.querySelector('#poll-title').textContent = t('pollTitle');
    dialog.querySelector('#poll-info').textContent = t('pollInfo');
    dialog.querySelector('#poll-results').textContent = t('pollVotes');
    close.setAttribute('aria-label', t('pollClose'));
    picker.replaceChildren(new Option(t('pollChoose'), ''),
      ...Array.from(names, ([code, name]) => new Option(name, code)));
    rows = [];
    dialog.showModal();
    if (googleHosted) refresh();
    else render();
  }
  return { open, refresh };
}
