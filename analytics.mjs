const id = 'G-TJ0082RTBK';
const key = 'b1exam.analytics.v1';
const labels = {
  uk: ['Дозволити Google Analytics використовувати файли cookie для статистики відвідувань розділів? Вибір можна змінити в налаштуваннях.', 'Дозволити', 'Відмовитися', 'Вимкнути', 'Політика Google'],
  ru: ['Разрешить Google Analytics использовать cookies для статистики посещений разделов? Выбор можно изменить в настройках.', 'Разрешить', 'Отказаться', 'Отключить', 'Политика Google'],
  de: ['Darf Google Analytics Cookies nutzen, um Besuche der einzelnen Bereiche zu zählen? Du kannst deine Wahl in den Einstellungen ändern.', 'Zulassen', 'Ablehnen', 'Deaktivieren', 'Google-Datenschutz'],
  en: ['Allow Google Analytics to use cookies to measure visits to each section? You can change your choice in Settings.', 'Allow', 'Decline', 'Disable', 'Google privacy policy'],
};

export function setupAnalytics(win) {
  if (win.location.origin !== 'https://b1exam.de') return;
  const doc = win.document;
  const banner = doc.querySelector('#analytics-consent');
  const toggle = doc.querySelector('#analytics-toggle');
  const [allow, decline] = banner.querySelectorAll('button');
  let choice, section, lastView, loaded, language;
  try { choice = win.localStorage.getItem(key); } catch {}

  function gtag() { win.dataLayer.push(arguments); }

  function view(next) {
    section = next;
    if (!section || choice !== 'yes' || lastView === section) return;
    const page_location = win.location.origin + '/' + section;
    if (!loaded) {
      loaded = true;
      win.dataLayer ??= [];
      gtag('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied',
      });
      gtag('js', new Date());
      gtag('config', id, {
        send_page_view: false, page_location, page_referrer: '',
        allow_google_signals: false, allow_ad_personalization_signals: false,
      });
      const script = doc.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
      doc.head.append(script);
    }
    gtag('event', 'page_view', { send_to: id, page_location, page_title: section });
    lastView = section;
  }

  function localize(lang) {
    language = lang;
    const [message, yes, no, disable, privacy] = labels[lang];
    banner.querySelector('span').textContent = message;
    banner.querySelector('a').textContent = privacy;
    allow.textContent = yes;
    decline.textContent = no;
    banner.hidden = choice === 'yes' || choice === 'no';
    toggle.hidden = !banner.hidden;
    toggle.textContent = 'Google Analytics · ' + (choice === 'yes' ? disable : yes);
  }

  function choose(value, persist = true) {
    choice = value;
    if (persist) {
      try { win.localStorage.setItem(key, value); } catch {}
    }
    localize(language);
    win['ga-disable-' + id] = value !== 'yes';
    if (value === 'yes') return view(section);
    lastView = undefined;
    for (const name of ['_ga', '_ga_' + id.slice(2)]) {
      doc.cookie = name + '=; Max-Age=0; Path=/; Domain=b1exam.de';
    }
  }

  allow.onclick = () => choose('yes');
  decline.onclick = () => choose('no');
  toggle.onclick = () => choose(choice === 'yes' ? 'no' : 'yes');
  win.addEventListener('storage', event => {
    if (event.key === key || event.key === null) choose(event.newValue, false);
  });
  return { view, localize };
}
