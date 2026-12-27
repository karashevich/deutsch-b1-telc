import { createLanguagePoll } from './language-poll.mjs';
import { localizeFeedback, openReportedExercise } from './feedback/browser.mjs';
import { authorizeRouter } from './router-auth.mjs';
import { mountExam } from './exam.mjs';
import { mountTheory } from './theory.mjs';
import { STORAGE_KEY, emptyProgress, assignWord, recordAttempt, recordReview } from './progress.mjs';

import { message, supportedLanguage } from './i18n.mjs';
import { onboarding, voiceOnboarding } from './onboarding.mjs';
import { choiceFiles, languageElementsFile, writingFile, speakingFiles, speakingExercisesFrom, listeningExamFiles } from './exercises.mjs';
import { getListeningRoute, mountListening } from './listening/browser.mjs';
import { createMicrophones, mountVoicePractice } from './voice/browser.mjs';
import { defaultPartnerVoice, partnerVoices } from './voice/voices.mjs';

import { watchUpdates } from './updates.mjs';
import { setupAnalytics } from './analytics.mjs';

const analytics = setupAnalytics(window);
const app = document.querySelector('#app');
const languagePicker = document.querySelector('#language');
const sessionKey = STORAGE_KEY + ':session';
const languageKey = STORAGE_KEY + ':language';
const account = document.querySelector('#account');
const dialog = document.querySelector('#profile-dialog');
const nameInput = document.querySelector('#profile-name');
const modePicker = document.querySelector('.mode-switch');
const tabs = document.querySelector('.tabs');
const sectionsMenu = document.querySelector('#sections-menu');
const compactHeader = matchMedia('(max-width: 920px)');
function layoutHeader() {
  tabs.toggleAttribute('popover', compactHeader.matches);
  sectionsMenu.hidden = !compactHeader.matches || tabs.hidden;
}
compactHeader.addEventListener('change', layoutHeader);
layoutHeader();
tabs.addEventListener('click', () => {
  if (tabs.matches(':popover-open')) tabs.hidePopover();
});
let trainingRoute = 'start';
modePicker.addEventListener('change', () => {
  location.hash = modePicker.value === 'training' ? trainingRoute : modePicker.value;
});
const settings = document.querySelector('#settings');
const settingsDialog = document.querySelector('#settings-dialog');
const showOnboarding = document.querySelector('#show-onboarding');
const router = document.querySelector('#router');
const keyInput = router.querySelector('[type=password]');
const freeOnly = router.querySelector('#free-only');
const limitInput = router.querySelector('#router-limit');
const keyStatus = router.querySelector('[role=status]');
let personalKey = '';
let keyLimit = null;
let keyCheck;
let lastRouterSource = '';

function showRouterSource(response) {
  const source = response?.headers.get('X-OpenRouter-Source');
  if (source && response.ok && personalKey) lastRouterSource = source;
  const note = router.querySelector('#router-last');
  note.hidden = !lastRouterSource;
  if (lastRouterSource) note.textContent = t(lastRouterSource === 'personal' ? 'routerLastPersonal' : 'routerLastShared');
}

function routerHeaders({ freeTest = false } = {}) {
  return personalKey ? {
    'X-OpenRouter-Key': personalKey,
    'X-OpenRouter-Paid': String(!freeTest && !freeOnly.checked),
  } : {};
}

function renderRouter() {
  showRouterSource();
  router.querySelector('#router-state').textContent = t(personalKey ? 'routerActive' : 'routerDefault');
  router.querySelector('#router-login').hidden = Boolean(profile);
  router.querySelector('#manual-entry').hidden = !profile;
  router.querySelector('#router-manual').hidden = Boolean(personalKey || keyCheck);
  router.querySelector('#router-controls').hidden = !profile;
  router.querySelector('#router-setup').hidden = Boolean(personalKey || keyCheck);
  router.querySelector('#router-connected').hidden = !personalKey;
  router.querySelector('#router-cancel').hidden = !keyCheck;
  router.querySelector('#router-mode').textContent = t(freeOnly.checked ? 'routerStop' : 'routerPaid');
  router.querySelector('#router-budget').textContent = keyLimit === null ? t('routerUnlimited') :
    t('routerBudget', { limit: keyLimit });
}

function cancelKeyCheck() {
  keyCheck?.abort();
  keyCheck = undefined;
  keyInput.value = keyStatus.textContent = '';
  keyInput.setCustomValidity('');
  renderRouter();
}

function clearRouter() {
  lastRouterSource = '';
  personalKey = '';
  keyLimit = null;
  freeOnly.checked = true;
  limitInput.value = '1';
  cancelKeyCheck();
}

window.addEventListener('pagehide', clearRouter);
settingsDialog.addEventListener('close', cancelKeyCheck);
freeOnly.addEventListener('change', renderRouter);
router.querySelector('#router-cancel').addEventListener('click', cancelKeyCheck);
router.querySelector('#router-remove').addEventListener('click', () => {
  clearRouter();
  window.dispatchEvent(new Event('routerchange'));
});
keyInput.addEventListener('input', () => keyInput.setCustomValidity(''));
keyInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    void connectRouter(false);
  }
});
router.querySelector('#router-connect').addEventListener('click', () => connectRouter(false));
router.querySelector('#router-oauth').addEventListener('click', () => connectRouter(true));

async function connectRouter(oauth) {
  if (keyCheck || !profile) return;
  if (oauth && (!limitInput.value || !limitInput.checkValidity())) {
    keyStatus.textContent = t('routerInvalid');
    limitInput.focus();
    return;
  }
  let candidate = keyInput.value.trim();
  if (!oauth && !candidate) {
    keyInput.focus();
    keyInput.setCustomValidity(t('routerMissing'));
    keyInput.reportValidity();
    return;
  }
  keyInput.value = '';
  keyCheck = new AbortController();
  const { signal } = keyCheck;
  keyStatus.textContent = t(oauth ? 'routerWaiting' : 'voiceConnecting');
  renderRouter();
  keyStatus.scrollIntoView({ block: 'nearest' });
  try {
    if (oauth) candidate = await authorizeRouter(limitInput.valueAsNumber.toFixed(2), signal);
    if (!/^sk-or-[A-Za-z0-9_-]{10,250}$/.test(candidate)) throw new Error('key');
    const auth = googleHosted ? await googleUser?.getIdToken() : token;
    if (!auth) throw new Error('login');
    const response = await fetch('./api/speaking/check-key', {
      method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      headers: { Authorization: 'Bearer ' + auth, 'X-OpenRouter-Key': candidate },
    });
    const data = await response.json();
    if (signal.aborted) return;
    if (!response.ok || !data.verified) throw new Error(response.status === 401 ? 'login' : data.error);
    personalKey = candidate;
    keyLimit = data.limit ?? null;
    if (keyLimit === null || (oauth && keyLimit > limitInput.valueAsNumber)) freeOnly.checked = true;
    keyStatus.textContent = '';
    window.dispatchEvent(new Event('routerchange'));
  } catch (error) {
    if (!signal.aborted) keyStatus.textContent = ['routerPopup','routerFailed'].includes(error.message)
      ? t(error.message) : modelError(error);
  } finally {
    if (!signal.aborted) {
      keyCheck = undefined;
      renderRouter();
      if (!router.hidden && settingsDialog.open) {
        if (personalKey) router.scrollTop = 0;
        else keyStatus.scrollIntoView({ block: 'center' });
      }
    }
  }
}

const partnerVoicePicker = document.querySelector('#partner-voice');
const partnerVoiceKey = STORAGE_KEY + ':partner-voice';
const googleHosted = ['deutsch-b1-telc.sergeykarashevich.chatgpt.site', 'b1exam.de'].includes(location.hostname);
const tokenKey = sessionKey + ':token';
const pendingSettingsKey = sessionKey + ':settings';
const pendingExerciseKey = sessionKey + ':exercise';
let token = '';
let profile = '';
let googleUser;
let googleAuth;
let googleAuthFailed = false;
let preferredLanguage;
let partnerVoice = defaultPartnerVoice;
let storageAvailable = true;
let progress;
try {
  const savedVoice = localStorage.getItem(partnerVoiceKey);
  if (partnerVoices.has(savedVoice)) partnerVoice = savedVoice;
} catch {
  storageAvailable = false;
}
try {
  if (!googleHosted) {
    token = sessionStorage.getItem(tokenKey) || '';
    profile = token ? sessionStorage.getItem(sessionKey) || '' : '';
  }
  preferredLanguage = sessionStorage.getItem(languageKey);
} catch {
  storageAvailable = false;
}
loadProgress();

function progressKey() {
  if (googleUser) return STORAGE_KEY + ':google:' + googleUser.uid;
  return profile ? STORAGE_KEY + ':profile:' + profile : STORAGE_KEY;
}

const examKey = owner => owner + ':mock-';
function transferGuestExam(owner) {
  if (location.hash !== '#exam') return;
  try {
    const from = examKey(STORAGE_KEY);
    const to = examKey(owner);
    const selected = sessionStorage.getItem(from + 'selected') || '1';
    if (!sessionStorage.getItem(to + selected)) {
      sessionStorage.setItem(to + 'selected', selected);
      const guest = sessionStorage.getItem(from + selected);
      if (guest) {
        sessionStorage.setItem(to + selected, guest);
        sessionStorage.removeItem(from + selected);
      }
    }
  } catch { /* Storage is optional. */ }
}

function loadProgress() {
  progress = emptyProgress();
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey()));
    if (saved?.exercises && saved?.mistakes) progress = saved;
  } catch {
    storageAvailable = false;
  }
}

function save() {
  try {
    localStorage.setItem(progressKey(), JSON.stringify(progress));
  } catch {
    storageAvailable = false;
    localizePage();
  }
}

let language = supportedLanguage(preferredLanguage) ? preferredLanguage : supportedLanguage(progress.language) ? progress.language : 'ru';
let refresh = () => {};
const t = (key, values) => message(language, key, values);

const microphones = createMicrophones(STORAGE_KEY + ':microphone');
const microphoneAccess = document.querySelector('#microphone-access');
const microphoneHint = document.querySelector('#microphone-hint');
const microphonePicker = document.querySelector('#microphone');
const renderMicrophones = microphones.bind(microphonePicker, t, count => {
  const supported = Boolean(navigator.mediaDevices?.getUserMedia);
  microphoneAccess.hidden = !supported || count > 0;
  microphonePicker.disabled = !count;
  microphoneHint.textContent = t(supported ? 'voiceInputHint' : 'voiceUnsupported');
});

microphoneAccess.addEventListener('click', async () => {
  microphoneAccess.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      await microphones.refresh();
    } finally {
      stream.getTracks().forEach(track => track.stop());
    }
    if (!microphonePicker.disabled) microphonePicker.focus();
  } catch {
    microphoneHint.textContent = t('voiceMicError');
  } finally {
    microphoneAccess.disabled = false;
  }
});

// Storage keys still use the original exam numbers so existing attempts remain valid.
const gapNumber = (number) => number - 30;

const sectionNames = { lesen: 'startReadingTitle', hoeren: 'listeningName', schreiben: 'writingName', sprechen: 'startSpeakingTitle' };
const sectionTimes = {
  lesen: ['minutes', 90],
  hoeren: ['approxMinutes', 30],
  schreiben: ['minutes', 30],
  sprechen: ['approxMinutes', 15],
};
const sectionTime = (section) => {
  const [key, number] = sectionTimes[section];
  return t(key, { number });
};
const writtenParts = {
  'lesen-1': { group: 'startReadingTitle', part: 1, title: 'readingPart1', intro: 'matchHeadings' },
  lesen: { group: 'startReadingTitle', part: 2, title: 'readingPart2', intro: 'readingIntro', selection: 'activeReading' },
  'lesen-3': { group: 'startReadingTitle', part: 3, title: 'readingPart3', intro: 'matchAds' },
  'practice-1': { group: 'wordsName', part: 1, title: 'languagePart1', intro: 'chooseGrammar' },
  practice: { group: 'wordsName', part: 2, title: 'languagePart2' },
};
const partTitle = (route) => {
  const { group, part } = writtenParts[route];
  return `${t(group)} · ${t('part')} ${part}`;
};

function writtenNavigation(currentRoute) {
  return `<nav class="written-nav" aria-label="${t('readingBlock')}">
    <div class="written-groups">
      ${['startReadingTitle', 'wordsName'].map(group => `<section>
        <h2>${t(group)}</h2>
        <ul>${Object.entries(writtenParts).filter(([, part]) => part.group === group)
          .map(([route, part]) => `<li><a href="#${route}" ${route === currentRoute ? 'aria-current="page"' : ''}>
            ${t('part')} ${part.part} · ${t(part.title)}
          </a></li>`).join('')}</ul></section>`).join('')}
    </div>
  </nav>`;
}
const speakingRoutes = new Map([['talk', 1], ['sprechen', 1], ['talk-2', 2], ['talk-3', 3]]);
const speakingGuideSteps = [
  { target: 'task', title: 'speakingGuideTask' },
  { target: 'plan', title: 'speakingGuidePlan' },
  { target: 'voice', title: 'speakingGuideVoice' },
];
const wordCount = text => text.trim().split(/\s+/).filter(Boolean).length;

function localizeUpdateNotice() {
  document.querySelector('#update-notice').textContent = t(personalKey ? 'updateKey' : 'updateReady');
}
window.addEventListener('routerchange', localizeUpdateNotice);

function localizePage() {
  analytics?.localize(language);
  document.documentElement.lang = language;
  localizeUpdateNotice();
  document.title = 'Deutsch B1 · ' + t('prep');
  document.querySelector('meta[name="description"]').content = t('startDescription');
  localizeFeedback(language);
  languagePicker.value = language;
  languagePicker.parentElement.dataset.flag = languagePicker.selectedOptions[0].dataset.flag;
  document.querySelector('#microphone-label').textContent = t('voiceInput');
  microphoneAccess.textContent = t('voiceAccess');
  renderMicrophones();
  renderRouter();
  settings.title = t('settings');
  settings.setAttribute('aria-label', settings.title);
  document.querySelector('#settings-title').textContent = settings.title;
  document.querySelector('#partner-voice-label').textContent = t('partnerVoice');
  document.querySelector('#partner-voice-hint').textContent = t('partnerVoiceHint');
  document.querySelector('#settings-close').textContent = t('settingsDone');
  for (const element of settingsDialog.querySelectorAll('[data-setting]')) {
    element.textContent = t(element.dataset.setting);
  }
  document.querySelector('#settings-user').textContent = profile || t('guestMode');
  document.querySelector('#settings-storage').textContent = t(storageAvailable ? 'saved' : 'unsaved');
  document.querySelector('#probe-mode').textContent = t(profile ? 'probeFree' : 'probeLogin');
  document.querySelector('#checks [data-settings-login]').hidden = Boolean(profile);
  document.querySelector('#model-settings').innerHTML = profile ? modelChecks() : '';
  showOnboarding.textContent = t('onboardingShow');
  account.querySelector('span').textContent = t(profile ? 'logout' : 'login');
  account.title = profile || t('profile');
  document.querySelector('#profile-title').textContent = profile ? t('profile') + ' · ' + profile : t('profile');
  document.querySelector('#profile-info').textContent = t(profile ? 'logoutHint' : googleHosted ? 'googleLoginHint' : 'loginHint');
  document.querySelector('#profile-label').hidden = nameInput.disabled = googleHosted || Boolean(profile);
  document.querySelector('#profile-label span').textContent = t('profileName');
  document.querySelector('#profile-cancel').textContent = t('cancel');
  document.querySelector('#profile-submit').textContent = t(profile ? 'logout' : googleHosted ? 'googleLogin' : 'login');
  languagePicker.setAttribute('aria-label', t('language'));
  document.querySelector('.brand').setAttribute('aria-label', t('brand'));
  document.querySelector('#brand-caption').textContent = t('prep');
  document.querySelector('.tabs').setAttribute('aria-label', t('nav'));
  sectionsMenu.setAttribute('aria-label', t('nav'));
  modePicker.setAttribute('aria-label', {uk:'Режим',ru:'Режим', de:'Modus', en:'Mode'}[language]);
  modePicker.options[0].textContent = {uk:'Тренажер',ru:'Тренажёр', de:'Training', en:'Practice'}[language];
  modePicker.options[2].textContent = {uk:'Іспит',ru:'Экзамен', de:'Prüfung', en:'Exam'}[language];
  modePicker.options[1].textContent = {uk:'Теорія',ru:'Теория', de:'Theorie', en:'Theory'}[language];
  for (const [section, label] of Object.entries(sectionNames)) {
    document.getElementById(section + '-link').textContent = t(label);
  }
  document.querySelector('#review-label').textContent = t('review');
  for (const field of ['title', 'report', 'checks', 'guides', 'diff']) {
    document.getElementById('release-' + field).textContent = t('release_' + field);
  }
  document.querySelector('#storage-note').textContent = t(storageAvailable ? 'saved' : 'unsaved');
  const status = app.querySelector('[data-status]');
  if (status) status.textContent = t(status.dataset.status);
}

function changeLanguage(value) {
  if (!supportedLanguage(value) || language === value) return;
  language = value;
  progress.language = language;
  try { sessionStorage.setItem(languageKey, language); } catch { /* Local preferences still work. */ }
  save();
  localizePage();
  refresh();
}

for (const voice of partnerVoices.keys()) partnerVoicePicker.add(new Option(voice, voice));
partnerVoicePicker.value = partnerVoice;
const settingsTabs = [...settingsDialog.querySelectorAll('[role=tab]')];
const settingsMenu = settingsDialog.querySelector('[role=tablist]');
const compactSettings = matchMedia('(max-width: 700px)');
function orientSettings() {
  settingsMenu.setAttribute('aria-orientation', compactSettings.matches ? 'horizontal' : 'vertical');
}
orientSettings();
compactSettings.addEventListener('change', orientSettings);

function selectSettingsTab(selected) {
  for (const tab of settingsTabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
  selected.focus();
  document.getElementById(selected.getAttribute('aria-controls')).scrollTop = 0;
}
for (const tab of settingsTabs) tab.addEventListener('click', () => selectSettingsTab(tab));
settingsMenu.addEventListener('keydown', event => {
  const count = settingsTabs.length;
  const index = settingsTabs.indexOf(event.target);
  const next = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1,
    ArrowUp: index - 1, Home: 0, End: count - 1 }[event.key];
  if (typeof next !== 'number') return;
  event.preventDefault();
  selectSettingsTab(settingsTabs[(next + count) % count]);
});
for (const button of settingsDialog.querySelectorAll('[data-go]')) {
  button.addEventListener('click', () => selectSettingsTab(document.getElementById('tab-' + button.dataset.go)));
}
for (const button of settingsDialog.querySelectorAll('[data-settings-login]')) {
  button.addEventListener('click', openProfile);
}
function openSettings(tab = settingsMenu.querySelector('[aria-selected=true]') || settingsTabs[0]) {
  document.querySelector('[data-setting=guideIntro]').textContent = t(showOnboarding.hidden ? 'guideIntro' : 'guideReady');
  settingsDialog.showModal();
  selectSettingsTab(tab);
  void microphones.refresh();
}
settings.addEventListener('click', () => openSettings());
partnerVoicePicker.addEventListener('change', () => {
  partnerVoice = partnerVoicePicker.value;
  try {
    localStorage.setItem(partnerVoiceKey, partnerVoice);
  } catch {
    storageAvailable = false;
    localizePage();
  }
});

account.addEventListener('click', openProfile);
function openProfile() {
  const error = document.querySelector('#profile-error');
  error.hidden = !googleAuthFailed;
  if (googleAuthFailed) error.textContent = t('googleLoginUnavailable');
  nameInput.value = '';
  dialog.showModal();
  if (!googleHosted && !profile) nameInput.focus();
}
document.querySelector('#profile-cancel').addEventListener('click', () => dialog.close());
function signOut() {
  clearRouter();
  if (googleHosted) return googleAuth.signOutFromGoogleProfile();
  sessionStorage.removeItem(tokenKey);
  sessionStorage.removeItem(sessionKey);
  location.reload();
}

document.querySelector('#profile-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = document.querySelector('#profile-submit');
  if (submit.disabled) return;
  submit.disabled = true;
  const error = document.querySelector('#profile-error');
  error.hidden = true;
  const name = nameInput.value.trim().normalize('NFC');
  try {
    if (googleHosted) {
      if (googleUser) await googleAuth.signOutFromGoogleProfile();
      else {
        const { user } = await googleAuth.signInWithGoogle();
        transferGuestExam(STORAGE_KEY + ':google:' + user.uid);
        if (googleUser) refresh();
      }
      dialog.close();
      return;
    }
    if (profile) {
      await fetch('./api/session', { method:'DELETE', headers:{ Authorization: 'Bearer '+token },
        signal: AbortSignal.timeout(4000) }).catch(() => {});
      signOut();
      return;
    }
    const response = await fetch('./api/session', {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({name}), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('server');
    const data = await response.json();
    if (!data.token) throw new Error('server');
    sessionStorage.setItem(languageKey, language);
    sessionStorage.setItem(sessionKey, name);
    sessionStorage.setItem(tokenKey, data.token);
    if (settingsDialog.open) {
      sessionStorage.setItem(pendingSettingsKey, settingsMenu.querySelector('[aria-selected=true]').id);
    }
    transferGuestExam(STORAGE_KEY + ':profile:' + name);
    const speakingExercise = app.querySelector('[data-speaking-exercise]')?.dataset.speakingExercise;
    if (speakingExercise) {
      const role = app.querySelector('#speaking-role')?.value;
      sessionStorage.setItem(pendingExerciseKey, JSON.stringify({ id: speakingExercise, role }));
    }
    location.reload();
  } catch (reason) {
    if (reason.code !== 'auth/popup-closed-by-user') {
      error.textContent = t(googleHosted ? 'googleLoginUnavailable' :
        reason.name === 'SecurityError' ? 'profileError' : 'loginUnavailable');
      error.hidden = false;
    }
  } finally {
    submit.disabled = false;
  }
});

const poll = createLanguagePoll({ t, googleHosted, openProfile, getUser: () => googleUser });
function selectLanguage(value) {
  if (value !== 'request') return changeLanguage(value);
  languagePicker.value = language;
  poll.open(language);
}
languagePicker.addEventListener('change', () => selectLanguage(languagePicker.value));
localizePage();
if (!googleHosted && profile) {
  try {
    const pending = sessionStorage.getItem(pendingSettingsKey);
    sessionStorage.removeItem(pendingSettingsKey);
    const tab = settingsTabs.find(item => item.id === pending);
    if (tab) openSettings(tab);
  } catch { /* The settings can still be opened manually. */ }
}
if (googleHosted) {
  const submit = document.querySelector('#profile-submit');
  submit.disabled = true;
  import('./google-profile.mjs').then(auth => {
    googleAuth = auth;
    auth.watchGoogleProfile(user => {
      submit.disabled = false;
      if (googleUser?.uid === user?.uid) return;
      clearRouter();
      googleUser = user;
      poll.refresh();
      profile = user ? user.displayName || user.email || t('profile') : '';
      loadProgress();
      localizePage();
      refresh({ profileChanged: true });
    });
  }).catch(() => {
    googleAuthFailed = true;
    const error = document.querySelector('#profile-error');
    error.textContent = t('googleLoginUnavailable');
    error.hidden = false;
  });
}

const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

async function loadExercises(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error('Exercises unavailable');
  return (await response.json()).exercises;
}

async function loadSpeaking(file, part) {
  const response = await fetch(file);
  if (!response.ok) throw new Error('Exercises unavailable');
  return speakingExercisesFrom(await response.json(), part);
}

const mic = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/></svg>';

function translation(text, hidden = false, prepared) {
  if (language === 'de') return '';
  const label = t('translate');
  const params = !prepared && new URLSearchParams({ sl: 'de', tl: language, text, op: 'translate' });
  return `<span class="translation" lang="${language}" ${hidden ? 'hidden' : ''}>
    <button type="button" class="flink" data-translate="${escape(text)}" aria-expanded="false">${label}</button>
    <span role="status" hidden${prepared ? ' data-ready="true"' : ''}>${escape(prepared ?? '')}</span>
    ${prepared ? '' : `<a hidden target="_blank" rel="noopener noreferrer" href="https://translate.google.com/?${escape(params)}">Google Translate ↗</a>`}
  </span>`;
}

function modelProbe(id, label) {
  return `<div class="model-probe"><button type="button" class="secondary" data-probe="${id}">${label}</button>
    <span role="status"></span></div>`;
}

function modelChecks() {
  const tr = (ru, de, en, uk) => ({ ru, de, en, uk })[language];
  const tests = modelProbe('translate',tr('Чтение · перевод','Lesen · Übersetzung','Reading · translation', 'Читання · переклад')) +
    modelProbe('review',tr('Письмо · оценка','Schreiben · Bewertung','Writing · assessment', 'Письмо · оцінка'));
  return `<div class="model-checks">${tests}</div>`;
}

function reviewStats(result) {
  return result.attempts ? t('reviewStats', { count: result.attempts, seconds: Math.ceil(result.elapsedMs / 1000) }) : '';
}

function modelError(error) {
  const keys = new Map([['login','reviewLogin'], ['sharedLimit','voiceSharedLimit'], ['rate','voiceRate'], ['credits','voiceCredits'],
    ['key','voiceKey'], ['unconfigured','voiceSetup'], ['review','reviewIncomplete'],
    ['translationIncomplete','translationIncomplete'], ['timeout','modelTimeout'], ['modelUnavailable','modelUnavailable'], ['authCheckFailed','authCheckFailed'],
    ['network','modelNetwork'], ['invalid','reviewLimit']]);
  if (error.message === 'login' && profile) {
    return {uk:'Сеанс завершено. Вийди й увійди знову в налаштуваннях.',ru:'Сессия истекла. Выйди и войди снова в настройках.',de:'Sitzung abgelaufen. In den Einstellungen abmelden und erneut anmelden.',en:'Session expired. Sign out and sign back in through settings.'}[language];
  }
  const code = error.name === 'TimeoutError' ? 'timeout' : error instanceof TypeError ? 'network' : error.message;
  const message = t(keys.get(code) ?? 'modelProvider');
  return [message, reviewStats(error), error.status && 'HTTP ' + error.status].filter(Boolean).join(' · ');

}

async function translateText(text, targetLanguage) {
  const options = { sourceLanguage: 'de', targetLanguage };
  if (globalThis.Translator) {
    try {
      if (await Translator.availability(options) === 'available') {
        const translator = await Translator.create(options);
        try { return await translator.translate(text); }
        finally { translator.destroy(); }
      }
    } catch { /* Try the configured service if the browser model fails. */ }
  }
  return serverTranslation(text, targetLanguage);
}

async function serverTranslation(text, targetLanguage, options = {}) {
  const auth = googleHosted ? await googleUser?.getIdToken() : token;
  if (!auth) throw new Error('login');
  const response = await fetch('./api/speaking/translate', {
    method: 'POST', signal: AbortSignal.timeout(42000),
    redirect: 'error', headers: { ...routerHeaders(options), 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth },
    body: JSON.stringify({ text, language: targetLanguage }),
  });
  showRouterSource(response);
  const result = await response.json().catch(() => null);
  if (!response.ok || typeof result?.text !== 'string' || !result.text.trim()) {
    const code = response.status === 401 ? 'login' : result?.error ??
      (response.status === 504 ? 'timeout' : response.ok ? 'translationIncomplete' : 'provider');
    throw Object.assign(new Error(code), { status: response.status, attempts: result?.attempts, elapsedMs: result?.elapsedMs });
  }
  return result.text;
}

async function toggleTranslation(button) {
  const output = button.nextElementSibling;
  const fallback = output.nextElementSibling;
  const opening = output.hidden;
  output.hidden = !opening;
  if (fallback) fallback.hidden = true;
  button.setAttribute('aria-expanded', String(opening));
  button.textContent = t(opening ? 'hideTranslation' : 'translate');
  if (!opening || output.dataset.ready) return;
  output.setAttribute('aria-busy', 'true');
  output.textContent = t('translating');
  button.disabled = true;
  try {
    output.textContent = await translateText(button.dataset.translate, language);
    output.dataset.ready = 'true';
  } catch (error) {
    output.textContent = modelError(error);
    fallback.hidden = false;
  } finally {
    output.removeAttribute('aria-busy');
    button.disabled = false;
  }
}

function mountFocus(app, { section, list, part, progress, language, t, escape: esc, save, updateOnboarding }) {
  const tr = (ru, de, en, uk) => ({ ru, de, en, uk })[language];
  const reading = section === 'lesen', speaking = section === 'sprechen';
  const key = speaking ? (part === 2 ? 'activeDiscussion' : 'activeSpeaking') : 'activeReading';
  const state = progress.focus ??= {};
  let pos = part === 1 ? 0 : Math.max(0, list.findIndex(x => x.id === progress[key]));
  if (speaking && profile) {
    const pending = sessionStorage.getItem(pendingExerciseKey);
    if (pending !== null) {
      try {
        const { id, role } = JSON.parse(pending);
        const index = list.findIndex(exercise => exercise.id === id);
        if (index >= 0) {
          pos = index;
          if (part !== 1) progress[key] = id;
          if (part === 2) progress.discussionRole = role;
          save();
        }
      } catch {
        // A pending selection from an older app session can be ignored.
      }
    }
    sessionStorage.removeItem(pendingExerciseKey);
  }
  let discussionRole = progress.discussionRole === 'B' ? 'B' : 'A';
  let stopVoice;
  const controller = new AbortController();
  const { signal } = controller;
  const next = tr('Дальше', 'Weiter', 'Continue', 'Далі');
  const finish = tr('Результат', 'Ergebnis', 'Results', 'Результат');
  const full = t('onboardingFullReading');
  const dots = [5,10,17,9,21,32,14,39,23,11,20,32,14,24,10,16,7,5]
    .map((h,i) => `<i style="--height:${h}px;animation-delay:-${i * .14}s"></i>`).join('');
  const button = (action, label, cls = 'flink') =>
    `<button type="button" class="${cls}" data-do="${action}">${label}</button>`;
  function cleanup() {
    stopVoice?.();
    stopVoice = undefined;
  }
  function draw() {
    cleanup();
    const ex = list[pos];
    const speakingNav = speaking ? `<nav class="speaking-parts" aria-label="${t('startSpeakingTitle')}">
      ${[1, 2, 3].map(number => `<a href="#talk${number === 1 ? '' : '-' + number}" ${number === part ? 'aria-current="page"' : ''}>
        <small>${t('part')} ${number}</small>
        <span>${t('speakingPart' + number)}</span>
      </a>`).join('')}
    </nav>` : writtenNavigation('lesen');
    if (!ex) {
      app.innerHTML = `<section class="fokus">${speakingNav}<p class="load-error" role="alert">${t('loadError')}</p></section>`;
      updateOnboarding();
      return;
    }
    const run = reading ? (state[ex.id] ??= { answers: [], index: 0 }) : null;
    app.innerHTML = `<section class="fokus">
      ${speakingNav}
      ${part !== 1 ? `<div class="ftop ${speaking ? 'ftop-speaking' : ''}">
        <select id="fvariant" lang="de" aria-label="${t('exercise',{number: pos+1,total:list.length})}">
          ${list.map((x,i) => `<option value="${i}" ${i===pos?'selected':''}>${String(i+1).padStart(2,'0')} · ${esc(x.title)}</option>`).join('')}
        </select>
        ${reading ? `<div class="fmeter">${partTitle('lesen')}</div><a href="#lesen">${full} ↗</a>` : ''}
        ${part === 2 ? `<label class="speaking-role-control" for="speaking-role">${t('discussionRole')}
          <select id="speaking-role">
            ${['A', 'B'].map(role => `<option ${role === discussionRole ? 'selected' : ''}>${role}</option>`).join('')}
          </select>
        </label>` : ''}
      </div>` : ''}
      ${speaking ? talk(ex) : run.index === ex.questions.length ? result(ex,run) : task(ex,run,ex.questions[run.index])}
    </section>`;
    updateOnboarding();
    if (!speaking) return;
    if (!profile) {
      app.querySelector('[data-login]').onclick = () => account.click();
    } else {
      const panel = app.querySelector('#voice-practice');
      const getToken = googleHosted ? () => googleUser.getIdToken() : () => token;
      stopVoice = mountVoicePractice(panel, { exerciseId: ex.id, language, role: part === 2 ? discussionRole : undefined },
        app.querySelectorAll('[data-voice-step]'), t, draw, getToken, signOut, () => partnerVoice, microphones, routerHeaders, showRouterSource);
    }
  }
  function result(ex, run) {
    const score = run.answers.filter((a,i) => a === (ex.questions ?? ex.gaps)[i].answer.toLowerCase()).length;
    return `<div class="fcenter"><div class="fcaption">${esc(ex.title)}</div><h1>${score} / ${run.index}</h1>
      <div class="fchoices">${button('repeat', t('retry'),'foption')}
      ${pos+1<list.length ? button('nextSet',t('next')+' →','primary') : ''}</div>
      <a class="flink" href="#review">${t('review')} →</a></div>`;
  }
  function task(ex,run,q) {
    const chosen = run.answers[run.index], right = q.answer.toLowerCase();
    const correct = chosen === right;
    const options = Object.entries(q.options);
    const choices = options.map(([value,label]) => {
      const status = chosen && value===right ? 'good' : chosen===value ? 'wrong' : '';
      return `<button class="foption ${status}" data-choice="${esc(value)}" ${chosen?'disabled':''} lang="de">
        <small>${value.toUpperCase()}</small>${esc(label)}${status ? (status==='good'?' ✓':' ×') : ''}</button>`;
    }).join('');
    const complete = ex.questions.every((_,i) => run.answers[i]);
    const pager = `<nav class="questions-nav" aria-label="${t('readingQuestions')}">${ex.questions.map(({number},i) =>
      `<button data-question="${i}" aria-label="${t('question',{number})}" ${run.index===i?'aria-current="step"':''} class="${run.answers[i]?'answered':''}">${number}</button>`
    ).join('')}</nav>`;
    const feedback = chosen ? `<div class="fback" role="status"><strong class="${correct?'good':'wrong'}">${correct?t('right'):t('tryAgain')}</strong>
      <q class="fevidence" lang="de">${esc(q.evidence)}</q>
      <div>${button('continue',(complete ? finish : next)+' →','primary')}</div></div>` : '';
    return `<div class="fread"><article lang="de"><h1>${esc(ex.title)}</h1><div>${passage(ex,q,chosen)}</div>${translation(ex.text)}</article>
      <aside><div class="question-body"><h2 lang="de" tabindex="-1">${esc(q.prompt)}</h2>${choices}</div>${pager}${feedback}</aside></div>`;
  }
  function passage(ex,q,chosen) {
    const text = esc(ex.text);
    return chosen ? text.replace(esc(q.evidence),match=>'<mark>'+match+'</mark>') : text;
  }
  function showQuestion(ex,run,index) {
    run.index=index;
    progress[key]=ex.id;
    save();
    const q=ex.questions[index];
    const pane=app.querySelector('.fread aside');
    if(!q || !pane) {
      draw();
      window.scrollTo(0,0);
      return;
    }
    const template=document.createElement('template');
    template.innerHTML=task(ex,run,q);
    pane.replaceChildren(...template.content.querySelector('aside').childNodes);
    app.querySelector('.fread article div').innerHTML=passage(ex,q,run.answers[index]);
    pane.querySelector('h2').focus({preventScroll:true});
  }
  function talk(ex) {
    const card = ex.cards?.[discussionRole];
    return `<div class="ftalk" data-speaking-exercise="${esc(ex.id)}">
      <div class="speaking-guide-target" data-speaking-guide="task">
      <h1 lang="de">${esc(part === 3 ? ex.situation : ex.title)}</h1>
      ${part !== 3 ? `<p class="speaking-instructions" lang="de">${esc(ex.situation)}</p>` : ''}
      ${card ? `<figure class="sheet discussion-card" lang="de">
        <blockquote>„${esc(card.text)}“</blockquote>
        <figcaption>${esc(card.source)}</figcaption>
      </figure>` : ''}
            ${translation([ex.title, ex.situation, card?.text, card?.source].filter(Boolean).join('\n\n'))}
      </div>
      <div class="conversation-workspace">
      <aside class="fplan speaking-guide-target" data-speaking-guide="plan" aria-labelledby="speaking-plan-title" tabindex="0">
        <h2 id="speaking-plan-title">${t('speakingStructure')}</h2>
        <ol lang="de">${ex.structure.map(s=>`<li data-voice-step><span class="voice-step-label">${esc(s)}</span><span class="voice-step-check" hidden> ✓</span><span class="voice-step-status" hidden>${t(part === 3 ? 'voiceStepCompleted' : 'voiceStepCovered')}</span></li>`).join('')}</ol>
            ${translation(ex.structure.join('\n'))}
      </aside>
      <div class="conversation-practice">
      <div class="speaking-guide-target" data-speaking-guide="voice">
      ${!profile ? `<div class="voice-login">
        <p>${t('voiceLogin')}</p>
        <button class="primary" data-login aria-haspopup="dialog">${mic}${t(googleHosted ? 'googleLogin' : 'login')}</button>
      </div>` : `<section id="voice-practice" ${progress.hidePartnerText?'data-hide-partner-text':''}>
        <div class="voice-controls">
          <div class="fwave" aria-hidden="true">${dots}</div>
          <button class="fmic" data-voice-record aria-label="${t('voiceRecord')}" disabled>${mic}</button>
          <div class="voice-control-status">
            <p role="status"></p>
            <label class="voice-input-picker" hidden>
              ${t('voiceInput')}
              <select data-voice-input></select>
            </label>
            <div class="voice-meter" data-voice-meter hidden><span class="voice-meter-track"><span class="voice-meter-fill"></span></span></div>
            <button class="primary" data-voice-retry hidden>${t('voiceRetry')}</button>
          </div>
        </div>
        <div class="voice-dialogue">
          <ol class="speaking-turns" data-voice-turns aria-label="${t('voiceTranscript')}" aria-live="polite"></ol>
          <p class="fcaption">${t('voiceHint')}</p>
        </div>
        <label><input type="checkbox" id="voice-show-partner-text" ${progress.hidePartnerText?'':'checked'}> ${t('voiceShowPartnerText')}</label>
        <button class="flink" data-voice-reset>${t('voiceReset')}</button>
      </section>`}
      </div>
      <details><summary>${t('speakingPhrases')}</summary><ul lang="de">${ex.phrases.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>${translation(ex.phrases.join('\n'))}</details>
      ${ex.dialogue ? `<details><summary>${t('speakingDialogue')}</summary><ol class="speaking-turns">${ex.dialogue.map(({speaker,text})=>
        `<li class="speaking-turn speaking-turn-${speaker.toLowerCase()}" lang="de">${speaker} · ${esc(text)}</li>`).join('')}</ol>${translation(ex.dialogue.map(({ speaker, text }) => speaker + ' · ' + text).join('\n'))}</details>` : ''}
      </div>
      </div>
    </div>`;
  }
  function select(index) {
    pos=index;
    progress[key]=list[pos].id;
    save();
    draw();
    window.scrollTo(0,0);
  }
  app.addEventListener('change',e=>{
    if(e.target.id==='fvariant') {
      select(Number(e.target.value));
      app.querySelector('#fvariant').focus({preventScroll:true});
    } else if (e.target.id === 'speaking-role') {
      discussionRole = e.target.value;
      progress.discussionRole = discussionRole;
      save();
      draw();
      app.querySelector('#speaking-role').focus({preventScroll:true});
    }
  },{signal});
  app.addEventListener('click',e=>{
    const b=e.target.closest('button[data-question], button[data-choice], button[data-do]');
    if(!b||b.disabled)return;
    const ex=list[pos],run=state[ex.id],action=b.dataset.do;
    if(b.dataset.question!==undefined){
      showQuestion(ex,run,Number(b.dataset.question));
    }else if(b.dataset.choice){
      const q=(ex.questions??ex.gaps)[run.index];
      const choice=b.dataset.choice;
      run.answers[run.index]=choice;
      progress[key]=ex.id;
      if(choice!==q.answer.toLowerCase()){
        const id=ex.id+':'+q.number;
        progress.mistakes[id]={exerciseId:ex.id,number:q.number,wrongWord:choice,pending:true,count:(progress.mistakes[id]?.count??0)+1};
      }
      showQuestion(ex,run,run.index);
      app.querySelector('[data-do="continue"]').focus({preventScroll:true});
    }else if(action==='continue'){
      const total=ex.questions.length;
      let target=total;
      for(let offset=1;offset<=total;offset++){
        const i=(run.index+offset)%total;
        if(!run.answers[i]){target=i;break}
      }
      showQuestion(ex,run,target);
    }else if(action==='repeat'){
      state[ex.id]={index:0,answers:[]};
      select(pos);
    }else if(action==='nextSet')select(pos+1);
  },{signal});
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('dialog,select,input,textarea')||speaking)return;
    const option=app.querySelectorAll('[data-choice]')[Number(e.key)-1];
    if(option&&!option.disabled)option.click();
  },{signal});
  draw();
  return ()=>{controller.abort();cleanup()};
}

const [languageElements, writing, listening, ...groups] = await Promise.allSettled([
  loadExercises(languageElementsFile),
  loadExercises(writingFile),
  Promise.allSettled(listeningExamFiles.map(async file => {
    const response = await fetch(file);
    if (!response.ok) throw new Error('Listening exam unavailable');
    return response.json();
  })),
  ...Object.values(choiceFiles).map(loadExercises),
  ...speakingFiles.map((file, index) => loadSpeaking(file, index + 1)),
]);
const listeningExams = listening.value?.map(result => result.value) ?? [];
const questionsOf = (exercise) => exercise?.questions ?? exercise?.gaps ?? [];

const choiceRoutes = Object.keys(choiceFiles);
const choiceGroups = Object.fromEntries(choiceRoutes.map((route, index) => [route, groups[index].value ?? []]));
start(languageElements.value ?? [], groups.slice(choiceRoutes.length).map(result => result.value ?? []), writing.value ?? []);

function start(exercises, speakingExercises, writingExercises) {
  const sections = [...Object.keys(sectionNames), 'review', 'theory', 'exam'];
  let activeSection;
  let onboardingPart;
  const onboardingDismissed = new Map();
  const speakingGuidePositions = new Map();
  const byId = new Map([...exercises, ...Object.values(choiceGroups).flat()].map((exercise) => [exercise.id, exercise]));
  const routeById = new Map(Object.entries(choiceGroups).flatMap(([route, list]) => list.map(({ id }) => [id, route])));
  const validMistakes = () => Object.entries(progress.mistakes).filter(([, mistake]) =>
    questionsOf(byId.get(mistake.exerciseId)).some(({ number }) => number === mistake.number));
  const pending = () => validMistakes().filter(([, mistake]) => mistake.pending);
  let current = exercises.find(({ id }) => id === progress.active) ?? exercises[0];
  let choiceRoute;
  let choiceExercises = [];
  let currentChoice;
  let selectedGrammarGap = null;

  function choiceSelectionKey(route) {
    return writtenParts[route].selection ?? route;
  }
  let disposeExam;
  let disposeVoice;
  let disposeListening;
  let pendingReview;
  let writingPosition = Math.max(0, writingExercises.findIndex(({ id }) => id === progress.activeWriting));
  let selected = null;
  let reviewKey = null;
  let reviewResult = null;

  function onboardingStorageKey() {
    return `${STORAGE_KEY}:onboarding:${onboardingPart}`;
  }

  function setOnboardingDismissed(dismissed) {
    onboardingDismissed.set(onboardingPart, dismissed);
    try {
      if (dismissed) localStorage.setItem(onboardingStorageKey(), '1');
      else localStorage.removeItem(onboardingStorageKey());
    } catch {
      // The guide can still be closed and reopened in this tab.
    }
  }

  function speakingGuideStep(position) {
    const key = `${onboardingStorageKey()}:step`;
    if (position === undefined) {
      if (speakingGuidePositions.has(onboardingPart)) return speakingGuidePositions.get(onboardingPart);
      try {
        const saved = Number(sessionStorage.getItem(key));
        if (Number.isInteger(saved) && saved >= 0 && saved <= speakingGuideSteps.length) return saved;
      } catch {
        // The walkthrough can still progress in this tab.
      }
      return 0;
    }
    speakingGuidePositions.set(onboardingPart, position);
    try { sessionStorage.setItem(key, position); } catch { /* Use tab state. */ }
    return position;
  }

  function updateSpeakingGuide({ scroll = false } = {}) {
    app.querySelector('.speaking-guide-active')?.classList.remove('speaking-guide-active');
    app.querySelector('.speaking-guide-prompt')?.remove();
    app.querySelector('.speaking-guide-actions')?.remove();
    const jump = app.querySelector('[data-speaking-guide-jump]');
    if (!jump) return;

    const position = speakingGuideStep();
    const step = speakingGuideSteps[position];
    jump.textContent = t(step ? 'speakingGuideJump' : 'speakingGuideRestart');
    if (!step) return;
    const target = app.querySelector(`[data-speaking-guide="${step.target}"]`);
    const voice = step.target === 'voice';
    const instruction = step.target === 'task' && speakingRoutes.get(onboardingPart) === 2 ? 'speakingGuideCard'
      : voice ? (profile ? 'speakingGuideRecord' : 'speakingGuideLogin')
      : '';
    target.classList.add('speaking-guide-active');
    target.insertAdjacentHTML('afterbegin', `<div class="speaking-guide-prompt">
      <p class="speaking-guide-caption"><span aria-hidden="true">↓</span> ${t('speakingGuidePosition', { number: position + 1, total: speakingGuideSteps.length })}</p>
      <h3 tabindex="-1">${t(step.title)}</h3>
      ${instruction ? `<p>${t(instruction)}</p>` : ''}
    </div>`);
    target.insertAdjacentHTML('beforeend', `<div class="speaking-guide-actions">
      <button type="button" class="secondary" data-speaking-guide-next>${t(voice ? 'speakingGuideDone' : 'speakingGuideRead')}</button>
    </div>`);
    if (!scroll) return;
    const heading = target.querySelector('.speaking-guide-prompt h3');
    heading.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }

  function updateOnboarding() {
    showOnboarding.hidden = !onboardingPart;
    if (!onboardingPart || app.querySelector('#onboarding')) return;
    if (!onboardingDismissed.has(onboardingPart)) {
      let dismissed = false;
      try { dismissed = localStorage.getItem(onboardingStorageKey()) === '1'; } catch { /* Use tab state. */ }
      onboardingDismissed.set(onboardingPart, dismissed);
    }
    if (onboardingDismissed.get(onboardingPart)) return;

    const written = writtenParts[onboardingPart];
    const speakingPart = speakingRoutes.get(onboardingPart);
    const listening = onboardingPart === 'hoeren';
    const title = written ? `${partTitle(onboardingPart)} · ${t(written.title)}`
      : speakingPart ? `${t('part')} ${speakingPart} · ${t('speakingPart' + speakingPart)}`
      : t(sectionNames[onboardingPart]);
    const [strategy, ...steps] = onboarding[onboardingPart][language];
    const hasSpeakingGuide = speakingPart && app.querySelector('[data-speaking-guide="task"]');
    if (speakingPart) {
      steps.push(...voiceOnboarding[language]);
      steps.push(t('onboardingSampleDialogue', { speakingDialogue: t('speakingDialogue') }));
    }
    const localizeControls = (line) => escape(line.replace(/\{(\w+)\}/g, (_, key) => t(key)));
    const checklist = `<ol>${steps.map(step => `<li>${localizeControls(step)}</li>`).join('')}</ol>`;
    const probe = onboardingPart === 'schreiben' ? modelProbe('review', t('testAssessment'))
      : written?.group === 'startReadingTitle' && language !== 'de' ? modelProbe('translate', t('testTranslation')) : '';
    const markup = `<section class="onboarding" id="onboarding" aria-labelledby="onboarding-title">
      <header class="onboarding-header">
        <h2 id="onboarding-title" tabindex="-1">${escape(title)}</h2>
        <button type="button" class="onboarding-dismiss" data-onboarding-dismiss aria-label="${escape(t('onboardingClose'))}" title="${escape(t('onboardingClose'))}">×</button>
      </header>
      <div class="onboarding-body">
        <div><h3>${t('onboardingExam')}</h3><p>${localizeControls(strategy)}</p>${probe}</div>
        <div><h3>${t(listening ? 'onboardingListeningParts' : 'onboardingPractice')}</h3>
          ${hasSpeakingGuide ? `<button type="button" class="secondary" data-speaking-guide-jump></button>
          <details class="onboarding-details"><summary>${t('speakingGuideDetails')}</summary>${checklist}</details>` : checklist}
          ${listening ? `<a href="https://www.telc.net/sprachpruefungen/deutsch/zertifikat-deutsch-telc-deutsch-b1/">${t('onboardingListeningSample')}</a>` : ''}
        </div>
      </div>
    </section>`;
    const nav = app.querySelector('.written-nav, .speaking-parts');
    if (nav) nav.insertAdjacentHTML('afterend', markup);
    else app.insertAdjacentHTML('afterbegin', markup);
    if (hasSpeakingGuide) updateSpeakingGuide();
  }

  showOnboarding.addEventListener('click', () => {
    if (!onboardingPart) return;
    setOnboardingDismissed(false);
    settingsDialog.close();
    updateOnboarding();
    if (app.querySelector('[data-speaking-guide-jump]')) {
      speakingGuideStep(0);
      updateSpeakingGuide();
    }
    const heading = document.querySelector('#onboarding-title');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'nearest' });
  });

  function openExercise(id) {
    current = byId.get(id);
    selected = null;
    progress.active = id;
    save();
    if (location.hash === '#review') location.hash = 'practice';
    else render();
  }

  function render(writingAnswerOpen = false, drawLogo = activeSection !== 'start') {
    pendingReview?.abort();
    const route = location.hash.slice(1);
    const hash = route === 'words' ? 'practice' : route || 'start';
    const part = speakingRoutes.get(hash);
    const focus = part ? 'sprechen' : hash === 'read' ? 'lesen' : undefined;
    const listeningRoute = getListeningRoute(hash);
    const writtenRoute = Object.hasOwn(writtenParts, hash) ? hash : undefined;
    activeSection = focus ?? (listeningRoute ? 'hoeren' : writtenRoute ? 'lesen' : sections.includes(hash) ? hash : 'start');
    analytics?.view(activeSection);
    onboardingPart = part ? (part === 1 ? 'talk' : hash) : writtenRoute ?? (focus === 'lesen' ? 'lesen' : activeSection);
    if (!Object.hasOwn(onboarding, onboardingPart)) onboardingPart = undefined;
    choiceRoute = Object.hasOwn(choiceGroups, hash) ? hash : undefined;
    choiceExercises = choiceGroups[choiceRoute] ?? [];
    currentChoice = choiceRoute
      ? choiceExercises.find(({ id }) => id === progress[choiceSelectionKey(choiceRoute)]) ?? choiceExercises[0]
      : undefined;
    for (const section of sections) {
      if (section === 'theory' || section === 'exam') continue;
      const link = document.getElementById(`${section}-link`);
      if (section === activeSection) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const training = !['theory','exam'].includes(activeSection);
    tabs.hidden = !training;
    layoutHeader();
    modePicker.value = training ? 'training' : activeSection;
    if (training) trainingRoute = route || 'start';
    const home = document.querySelector('.brand');
    if (activeSection === 'start') home.setAttribute('aria-current', 'page');
    else home.removeAttribute('aria-current');
    disposeExam?.();
    disposeExam = undefined;
    disposeVoice?.();
    disposeVoice = undefined;
    disposeListening?.();
    disposeListening = undefined;
    document.querySelector('#review-count').textContent = pending().length;
    if (hash === 'practice' && current?.id !== progress.active && progress.active) {
      current = exercises.find(x => x.id === progress.active) ?? current;
      selected = null;
    }
    if (focus) {
      disposeVoice = mountFocus(app, {
        section: focus, part, list: part ? speakingExercises[part - 1] : choiceGroups.lesen,
        progress, language, t, escape, updateOnboarding, save: () => {
          save();
          document.querySelector('#review-count').textContent = pending().length;
        },
      });
      return;
    }
    if (activeSection === 'start') app.innerHTML = renderStart(drawLogo);
    else if (activeSection === 'exam') {
      disposeExam = mountExam(app, { listeningExams, translation, language, t, escape,
        openProfile, modelError, requestReview, renderFeedback, storageKey: examKey(progressKey()), signedIn: Boolean(googleUser || token) });
    }
    else if (activeSection === 'theory') mountTheory(app, language);
    else if (activeSection === 'review' && byId.size) app.innerHTML = renderReview();
    else if (currentChoice) app.innerHTML = writtenNavigation(choiceRoute) + renderChoiceExercise();
    else if (listeningRoute) {
      disposeListening = mountListening(app, { exams: listeningExams, ...listeningRoute, translation, progress, save, language, t, escape });
    }
    else if (activeSection === 'schreiben' && writingExercises.length) app.innerHTML = renderWriting(writingAnswerOpen);
    else if (writtenRoute === 'practice' && current) app.innerHTML = writtenNavigation('practice') + renderExercise();
    else app.innerHTML = (writtenRoute ? writtenNavigation(writtenRoute) : '') + `<p class="load-error" role="alert">${t('loadError')}</p>`;
    updateOnboarding();
  }

  function renderStart(drawLogo) {
    const cards = [
      { section: 'lesen', details: ['examReading', 'examLanguageElements'], icon: '<path d="M12 6v14m0-14c-3-3-7-3-10-2v14c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Z"/>' },
      { section: 'hoeren', details: ['examListening'], icon: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2Zm16 0a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2Z"/>' },
      { section: 'schreiben', details: ['examWriting'], icon: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>' },
      { section: 'sprechen', details: ['examSpeaking'], icon: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2 1.4-5.3A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11.5h8"/>' },
    ];
    const examUrl = language === 'de'
      ? 'https://www.telc.net/sprachpruefungen/deutsch/zertifikat-deutsch-telc-deutsch-b1/'
      : 'https://www.telc.net/en/language-examinations/certificate-exams/german/certificate-german-telc-german-b1/';
    const telc = `<a class="start-exam-link" href="${examUrl}">telc</a>`;
    return `
      <section class="start-page" aria-labelledby="start-title">
        <div class="start-header">
          <div>
            <svg class="start-logo${drawLogo ? ' start-logo-draw' : ''}" viewBox="0 0 72 60" aria-hidden="true"
                fill="none" stroke="currentColor" stroke-width="8.1" stroke-linecap="round" stroke-linejoin="round">
              <use class="start-logo-trace" href="./bretzel-b1.svg#pretzel-rope"/>
              <use class="start-logo-one" href="./bretzel-b1.svg#pretzel-one"/>
            </svg>
            <h1 id="start-title">${t('startTitle', { telc })}</h1>
            <p class="start-description">${t('startDescription')}</p>
          </div>
        </div>
        <div class="language-flags" role="group" aria-label="${t('startLanguage')}">
          ${Array.from(languagePicker.options, ({value, text, dataset}) => value === 'request'
            ? `<button data-lang="request" lang="en" aria-haspopup="dialog">${escape(text)}</button>`
            : `<button data-lang="${value}" lang="${value}" aria-pressed="${language===value}"><span aria-hidden="true">${dataset.flag}</span>${escape(text.replace(dataset.flag,'').trim())}</button>`).join('')}
        </div>
        <div class="start-cards">
          ${cards.map(({ section, details, icon }) => `
            <a class="sheet start-card" href="#${({ lesen: 'lesen-1', sprechen: 'talk' })[section] ?? section}">
              <span class="start-card-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
              </span>
              <h2>${t(sectionNames[section])}</h2>
              <div class="start-card-details">
                <p class="start-card-time">${sectionTime(section)}</p>
                ${details.map(key => `<p>${t(key)}</p>`).join('')}
              </div>
              <span class="start-card-arrow" aria-hidden="true">→</span>
            </a>`).join('')}
        </div>
      </section>`;
  }

  function renderFeedback(result, task) {
    const labels = ['Aufgabenbewältigung', 'Kommunikative Gestaltung', 'Formale Richtigkeit'];
    return `<h2 class="score-heading">${t('reviewEstimate')} <span><b data-total>${result.total}</b> / 45</span></h2>
      <small>${escape(reviewStats(result))}</small>
      <div class="score-grid">${result.criteria.map(({ grade, score, reason }, i) => `
        <div><strong lang="de">${labels[i]}</strong>
          <div class="score-line">${grade} · ${score}/15 ${score < 15 ? `<strong class="exam-loss">−${15-score}</strong>` : ''}
            <span><i style="width:${score / 15 * 100}%"></i></span>
          </div>${escape(reason)}</div>`).join('')}</div>
      <h3>${t('writingPoints')}</h3>
      <ol class="writing-list">${result.points.map(({met,note}, i) => `
        <li class="${met ? '' : 'exam-missed'}"><b>${met ? '✓' : '✗'} ${escape(task.points[i].question)}</b><br>${escape(note)}</li>`).join('')}</ol>
      <h3>${t(result.paragraphs.length ? 'reviewDetails' : 'scoreOnlyNote')}</h3>
      ${result.paragraphs.map(({original, corrected, errors, advice}) => {
        let cursor = 0;
        let marked = '';
        for (const {start, end} of errors) {
          marked += escape(original.slice(cursor, start)) + '<mark>' + escape(original.slice(start, end)) + '</mark>';
          cursor = end;
        }
        return `<section>
          <small>${t('reviewOriginal')}</small>
          <p class="excerpt" lang="de">${marked}${escape(original.slice(cursor))}</p>
          ${corrected !== original ? `<div class="revision"><small>${t('reviewRevision')}</small>
            <p class="excerpt" lang="de">${escape(corrected)}</p></div>` : ''}
          <div class="coach"><small>${t('reviewCoach')}</small>
            ${errors.map(({start,end,fix,why}) => `<div class="correction">
              <span lang="de"><del>${escape(original.slice(start,end))}</del> → <ins>${escape(fix || '∅')}</ins></span>
              <div>${escape(why)}</div></div>`).join('')}
            <p>${escape(advice)}</p>
          </div></section>`;
      }).join('')}`;
  }

  let estimatedSeconds = 30;

  function reviewProgress(output, signal) {
    const stages = ['reviewSend', 'reviewPending', 'reviewResult'];
    output.innerHTML = `<div class="review-progress">
      <ol>${stages.map(key => `<li>${t(key)}</li>`).join('')}</ol>
      <div class="activity"></div><div aria-live="off" class="elapsed"></div></div>`;
    const steps = output.querySelectorAll('li');
    const clock = output.querySelector('.elapsed');
    const started = performance.now();
    function tick() {
      const elapsed = Math.floor((performance.now() - started) / 1000);
      if (elapsed >= 15) {
        clock.textContent = t('reviewElapsed', { elapsed }) + ' · ' + t('reviewWaiting');
        return;
      }
      const left = estimatedSeconds - elapsed;
      clock.textContent = t('reviewElapsed', { elapsed }) + ' · ' +
        (left > 0 ? t('reviewLeft', { left }) : t('reviewLong'));
    }
    tick();
    const timer = setInterval(tick, 1000);
    const stop = () => clearInterval(timer);
    signal.addEventListener('abort', stop, { once: true });
    function stage(index) {
      steps.forEach((step, i) => {
        step.classList.toggle('done', i < index);
        if (i === index) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      });
    }
    stage(0);
    return { stage, stop, started };
  }

  function showFeedback(output, task, result, started) {
    estimatedSeconds = Math.max(1, Math.ceil((performance.now() - started) / 1000));
    output.innerHTML = renderFeedback(result, task);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const total = output.querySelector('[data-total]');
    const start = performance.now();
    function count(now) {
      if (!total.isConnected) return;
      const fraction = Math.min(1, Math.max(0, (now - start) / 1100));
      total.textContent = Math.round(result.total * fraction);
      if (fraction < 1) requestAnimationFrame(count);
    }
    count(start);
  }

  async function requestReview(task, draft, signal, progressView, scoreOnly = false, options = {}) {
    const auth = googleHosted ? await googleUser?.getIdToken() : token;
    if (!auth) throw new Error('login');
    const request = fetch('./api/writing/review', {
      method: 'POST', signal: AbortSignal.any([signal, AbortSignal.timeout(70000)]),
      redirect: 'error', headers: { ...routerHeaders(options), 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth },
      body: JSON.stringify({ id: task.id, draft, language, scoreOnly }),
    });
    progressView?.stage(1);
    const response = await request;
    showRouterSource(response);
    progressView?.stage(2);
    const result = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(result?.criteria)) {
      const code = response.status === 401 ? 'login' : result?.error ?? (response.status === 504 ? 'timeout' : 'provider');
      throw Object.assign(new Error(code), { status: response.status, attempts: result?.attempts, elapsedMs: result?.elapsedMs });
    }
    return result;
  }

  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-probe]');
    if (!button || button.disabled) return;
    if (!googleUser && !token) return openProfile();
    const status = button.nextElementSibling;
    button.disabled = true;
    try {
      if (button.dataset.probe === 'translate') {
        status.textContent = {uk:'Перевіряємо переклад…',ru:'Проверяем перевод…',de:'Übersetzung wird geprüft…',en:'Testing translation…'}[language];
        const text = await serverTranslation('Der Zug kommt heute um acht Uhr.', language === 'de' ? 'en' : language, { freeTest: true });
        status.textContent = '✓ ' + text;
      } else {
        status.textContent = t('reviewPending');
        const sample = 'Hallo Paula, ich komme im Mai für drei Tage. Ich möchte mit dem Schiff fahren, weil ich das Wasser liebe. Die Matratze ist ideal. Du könntest in einem Verein Leute kennenlernen. Liebe Grüße, Alex';
        const result = await requestReview({ id:'exam-01-letter' }, sample, AbortSignal.timeout(125000), undefined, false, { freeTest: true });
        status.textContent = '✓ ' + t('reviewEstimate') + ' · ' + result.total + ' / 45 · ' + reviewStats(result);
      }
    } catch (error) {
      status.textContent = modelError(error);
    } finally {
      button.disabled = false;
    }
  });

  function disableReviewButtons(disabled) {
    for (const button of app.querySelectorAll('#check-letter, #score-letter')) button.disabled = disabled;
  }

  async function checkLetter(button) {
    const task = writingExercises[writingPosition];
    const draft = app.querySelector('#draft').value;
    const output = app.querySelector('#letter-feedback');
    if (!draft.trim() || button.disabled) return;
    if (draft.length > 3000) {
      output.textContent = t('reviewLimit');
      return;
    }
    const controller = new AbortController();
    pendingReview = controller;
    disableReviewButtons(true);
    const scoreOnly = button.id === 'score-letter';
    const progressView = reviewProgress(output, controller.signal);
    if (output.getBoundingClientRect().bottom > innerHeight)
      output.scrollIntoView({ block: 'nearest' });
    try {
      const result = await requestReview(task, draft, controller.signal, progressView, scoreOnly);
      if (!controller.signal.aborted) showFeedback(output, task, result, progressView.started);
    } catch (error) {
      if (!controller.signal.aborted) {
        output.textContent = modelError(error);
        if (!scoreOnly && error.attempts) output.textContent += ' · ' + t('quickHint');
      }
    } finally {
      progressView.stop();
      if (!controller.signal.aborted) disableReviewButtons(false);
    }
  }

  function renderWriting(answerOpen) {
    const { title, incoming, subject, greeting, opening, closing, structure, points, phrases } = writingExercises[writingPosition];
    const choices = writingExercises.map((exercise, index) =>
      `<option value="${index}" ${index === writingPosition ? 'selected' : ''}>${String(index + 1).padStart(2, '0')} · ${escape(exercise.title)}</option>`).join('');
    const draft = progress.drafts?.[writingExercises[writingPosition].id] ?? '';
    return `
      <section class="fokus compose">
        <div class="ftop">
          <select id="writing-exercise" lang="de" aria-label="${t('writingName')}">${choices}</select>
          <div class="fmeter">${t('writingName')} <progress value="${writingPosition+1}" max="${writingExercises.length}"></progress> ${writingPosition+1} / ${writingExercises.length}</div>
          <button class="flink" data-letter-next>${t('nextLetter')} →</button>
        </div>
        <div class="fread">
          <article lang="de">
            <h1>${escape(title)}</h1>
            ${paragraphs(incoming)}
            ${translation([title, incoming].join('\n\n'))}
          </article>
          <div class="reply">
            <h2>${t('writingPoints')}</h2>
            <ol class="writing-list" lang="de">${points.map(({ question }) => `<li>${escape(question)}</li>`).join('')}</ol>
            ${translation(points.map(point => point.question).join('\n'))}
            <div class="draft-label"><label for="draft">${t('yourReply')}</label><span>${t('wordCount')} · <output id="draft-count">${wordCount(draft)}</output></span></div>
            <textarea id="draft" lang="de" rows="7" placeholder="Betreff: …">${escape(draft)}</textarea>
            <p class="writing-note">${t('reviewPrivacy')}</p>
            <button type="button" class="primary" id="check-letter" ${draft.trim() ? '' : 'disabled'}>${t('reviewLetter')}</button>
            <button type="button" class="secondary" id="score-letter" ${draft.trim() ? '' : 'disabled'}>${t('scoreOnly')}</button>
            <details class="tips"><summary>${t('writingTips')}</summary>
              <p>${t('writingFormat')}</p><p>${t('writingParagraphGuide')}</p>
            </details>
          </div>
        </div>
        <div id="letter-feedback" role="status"></div>
        <details class="writing-answer" id="writing-answer" ${answerOpen ? 'open' : ''}>
          <summary>${t('writingReveal')}</summary>
          <section aria-labelledby="writing-model-title">
            <h3 id="writing-model-title">${t('writingModel')}</h3>
            <p class="writing-note">${t('writingNumberedAnswers')}</p>
            <div class="letter writing-model" lang="de">
              <p><strong>Betreff: ${escape(subject)}</strong></p>
              ${paragraphs(`${greeting}\n${opening}`)}
              <ol class="writing-list writing-replies">
                ${points.map((point) => `<li>${markedWritingAnswer(point)}</li>`).join('')}
              </ol>
              ${paragraphs(closing)}
            ${translation(['Betreff: ' + subject, greeting, opening, ...points.map(point => point.answer), closing].join('\n\n'))}
            </div>
          </section>
          <section aria-labelledby="writing-analysis-title">
            <h3 id="writing-analysis-title">${t('writingAnalysis')}</h3>
            <p>${escape(structure[language])}</p>
            <ol class="writing-list writing-analysis">
              ${points.map(({ question, explanations }) => `
                <li>
                  <strong lang="de">${escape(question)}</strong>
                  <p>${escape(explanations[language])}</p>
                </li>`).join('')}
            </ol>
          </section>
          <section aria-labelledby="writing-phrases-title">
            <h3 id="writing-phrases-title">${t('writingPhrases')}</h3>
            <ul class="writing-list writing-phrases">
              ${phrases.map(({ pattern, explanations }) => `
                <li>
                  <strong lang="de">${escape(pattern)}</strong>
                  <p>${escape(explanations[language])}</p>
                </li>`).join('')}
            </ul>
          </section>
        </details>
      </section>`;
  }

  function renderChoiceExercise() {
    const { id, title, questions } = currentChoice;
    const { title: partName, intro } = writtenParts[choiceRoute];
    const attempt = progress.exercises[id] ?? {};
    const answers = attempt.answers ?? {};
    const checked = attempt.result !== undefined;
    const grammar = currentChoice.materialType === 'grammar';
    const activeGap = grammar && !checked && questions.find(({ number }) => number === selectedGrammarGap);
    const total = questions.length;
    const position = choiceExercises.indexOf(currentChoice);
    const finished = choiceExercises.filter(({ id }) => progress.exercises[id]?.best !== undefined).length;
    const choices = choiceExercises.map((exercise, index) => {
      const best = progress.exercises[exercise.id]?.best;
      return `<option value="${exercise.id}" ${exercise.id === id ? 'selected' : ''}>${String(index + 1).padStart(2, '0')} · ${escape(exercise.title)}${best === undefined ? '' : ` (${best}/${exercise.questions.length})`}</option>`;
    }).join('');

    return `
      <section class="intro">
        <div><p class="eyebrow" >${partTitle(choiceRoute)}</p><h1>${t(partName)}</h1>
          <p class="intro-copy">${t(intro)}</p>${choiceRoute === 'lesen' ? `<a class="text-link" href="#read">${t('quickReading')}</a>` : ''}</div>
        <div class="progress-box">
          <div><span>${t('completed')}</span><strong>${finished} <span>/ ${choiceExercises.length}</span></strong></div>
          <progress aria-label="${t('completed')}" value="${finished}" max="${choiceExercises.length}"></progress>
        </div>
      </section>
      <div class="workspace reading-workspace${grammar ? ' grammar grammar-choice' : ''}">
        <article class="sheet reading-article">
          <div class="sheet-header">
            <label for="reading-exercise">${t('exercise', { number: position + 1, total: choiceExercises.length })}</label>
            <select id="reading-exercise" lang="de">${choices}</select>
          </div>
          <h2 lang="de">${escape(title)}</h2>
          ${grammar ? grammarText(currentChoice, answers, checked) : exerciseMaterial(currentChoice, checked)}
          ${grammar ? '' : translation(currentChoice.text ?? Object.entries(currentChoice.material)
            .map(([key,item]) => key.toUpperCase() + ') ' + item.title + ' ' + (item.text ?? '')).join('\n'))}
        </article>
        <section class="bank reading-questions" aria-labelledby="questions-title" ${grammar ? 'data-grammar-panel' : ''}>
          <div class="bank-heading"><h2 id="questions-title" tabindex="-1">${activeGap ? t('grammarGapOptions', { number: activeGap.number }) : t(checked ? 'result' : grammar ? 'answerOptions' : 'readingQuestions')}</h2>
            <strong id="reading-count">${checked ? `${attempt.result} / ${total}` : t('answered', { number: Object.keys(answers).length, total })}</strong></div>
          ${checked ? `<p>${t(attempt.result === total ? 'readingPerfect' : 'added')}</p>` : ''}
          ${grammar && !checked ? grammarOptions(activeGap, answers)
            : questions.map((question) => readingQuestion(question, answers[question.number], checked, currentChoice)).join('')}
          <div class="actions">
            ${checked ? `
              ${position < choiceExercises.length - 1 ? `<button class="primary" data-reading-next>${t('next')}</button>` : ''}
              <button class="secondary" data-reading-retry>${t('retry')}</button>
              ${pending().length ? `<a class="text-link" href="#review">${t('reviewErrors')}</a>` : ''}` :
              `<button class="primary" data-reading-check ${Object.keys(answers).length === total ? '' : 'disabled'}>${t('check')}</button>
              ${activeGap && answers[activeGap.number] ? `<button class="secondary" data-grammar-clear>${t('clear')}</button>` : ''}
              ${activeGap ? `<button class="secondary" data-grammar-close>${t('closeOptions')}</button>` : ''}`}
          </div>
        </section>
      </div>`;
  }

  function grammarOptions(gap, answers) {
    if (!gap) return `<p>${t('pickGap')}</p>`;
    return `<div class="words grammar-options" lang="de">${Object.entries(gap.options).map(([key, option]) =>
      `<button type="button" class="word" data-grammar-option="${escape(key)}" aria-pressed="${answers[gap.number] === key}">
        ${escape(key)}) ${escape(option)}
      </button>`).join('')}</div>`;
  }

  function grammarText(exercise, answers, checked) {
    return `<div class="letter" lang="de">${paragraphs(exercise.text, number => {
      const gap = exercise.questions.find(question => question.number === number);
      if (!gap) return `<mark class="choice-gap">(${number}) …</mark>`;
      const chosen = answers[number];
      const word = gap.options[checked ? gap.answer : chosen];
      const correct = chosen === gap.answer;
      const active = selectedGrammarGap === number;
      const resultClass = !checked ? '' : correct ? ' correct' : ' incorrect';
      const label = `${t('gap', { number })}${word ? `, ${word}` : ''}${checked ? `, ${t(correct ? 'right' : 'wrong')}` : ''}`;
      return `<button type="button" class="gap${active ? ' active' : ''}${resultClass}"
        data-grammar-gap="${number}" aria-label="${escape(label)}" ${checked ? 'disabled' : `aria-pressed="${active}"`}>
        <span>${number}</span>${word ? escape(word) : ''}
      </button>`;
    })}</div>`;
  }

  function exerciseMaterial(exercise, checked = false) {
    if (!exercise.material) return `<div class="letter" lang="de">${paragraphs(exercise.text, number => {
      const gap = exercise.questions.find(question => question.number === number);
      const word = checked && gap ? escape(gap.options[gap.answer]) : '…';
      return `<mark class="choice-gap">(${number}) ${word}</mark>`;
    })}</div>`;
    return `<h3>${t(exercise.materialType)}</h3><dl class="match-material" lang="de">${Object.entries(exercise.material)
      .map(([key, { title, text }]) => `<div><dt>${key.toUpperCase()}) ${escape(title)}</dt>${text ? `<dd>${escape(text)}</dd>` : ''}</div>`).join('')}</dl>`;
  }

  function questionOptions(question, exercise) {
    if (question.options) return question.options;
    const options = Object.fromEntries(Object.entries(exercise.material).map(([key, { title }]) => [key, title]));
    if (exercise.materialType === 'ads') options.x = t('noAd');
    return options;
  }

  function readingQuestion(question, chosen, checked, exercise) {
    const { number, prompt, answer } = question;
    const options = questionOptions(question, exercise);
    const matching = Boolean(exercise.material);
    const explanation = question.explanations?.[language];
    const feedback = !checked ? '' : explanation ? `<div class="reading-evidence">
      <p><strong>${t('answerClue')}</strong> ${escape(explanation)}</p>
      <p><q lang="de">${escape(question.evidence)}</q></p>
    </div>` : `<p class="reading-evidence">${t(matching || exercise.materialType === 'grammar' ? 'answerClue' : 'readingEvidence')}
      <q lang="de">${escape(question.evidence)}</q></p>`;
    if (matching) return `<div class="reading-question match-question">
      <label for="match-${number}" lang="de">${number}. ${escape(prompt)}</label>
      ${translation(prompt)}
      <select id="match-${number}" data-reading-answer="${number}" ${checked ? 'disabled' : ''}>
        <option value="">${t('chooseAnswer')}</option>${Object.entries(options).map(([key, label]) =>
          `<option value="${key}" ${chosen === key ? 'selected' : ''} ${!checked && key !== chosen && key !== 'x' &&
            Object.values(progress.exercises[exercise.id]?.answers ?? {}).includes(key) ? 'disabled' : ''}>${key.toUpperCase()}) ${escape(label)}</option>`).join('')}
      </select>${checked ? `<p class="${chosen === answer ? 'match-right' : 'match-wrong'}">
        ${t(chosen === answer ? 'right' : 'wrong')} · ${answer.toUpperCase()}) ${escape(options[answer])}</p>` : ''}${feedback}</div>`;
    return `<fieldset class="reading-question" ${checked ? 'disabled' : ''}>
      <legend lang="de">${number}. ${escape(prompt)}</legend>
      ${Object.entries(options).map(([key, option]) => {
        const status = checked && key === answer ? 'correct' : checked && key === chosen ? 'incorrect' : '';
        return `<label class="reading-option ${status}">
          <input type="radio" name="question-${number}" data-reading-answer="${number}" value="${key}" ${chosen === key ? 'checked' : ''}>
          <span lang="de">${key}) ${escape(option)}</span>${status ? `<span aria-label="${t(status === 'correct' ? 'right' : 'wrong')}">${status === 'correct' ? '✓' : '✗'}</span>` : ''}
        </label>`;
      }).join('')}
      ${feedback}
    </fieldset>`;
  }

  function renderExercise() {
    const attempt = progress.exercises[current.id] ?? {};
    const answers = attempt.answers ?? {};
    const checked = attempt.result !== undefined;
    const complete = Object.keys(answers).length;
    const finished = exercises.filter(({ id }) => progress.exercises[id]?.best !== undefined).length;
    const position = exercises.indexOf(current);
    const choices = exercises.map(({ id, title }, index) => {
      const best = progress.exercises[id]?.best;
      return `<option value="${id}" ${id === current.id ? 'selected' : ''}>${String(index + 1).padStart(2, '0')} · ${escape(title)}${best === undefined ? '' : ` (${best}/10)`}</option>`;
    }).join('');

    return `
      <div class="ftop grammar-top">
        <select id="exercise" lang="de" aria-label="${t('exercise', { number: position + 1, total: exercises.length })}">${choices}</select>
        <div class="fmeter">${partTitle('practice')} <progress aria-label="${t('wordBank')}" value="${complete}" max="10"></progress> ${complete} / 10</div>
        <span>${t('completed')} · ${finished} / ${exercises.length}</span>
      </div>
      <div class="workspace grammar">
        <section class="sheet" aria-label="${t('letter')}">
          <h1 lang="de">${escape(current.title)}</h1>
          <aside class="notice"><span>Anzeige</span><p lang="de">${escape(current.prompt)}</p></aside>
          <div class="letter" lang="de">${paragraphs(current.text, (number) => {
            const gap = current.gaps.find((item) => item.number === number);
            const word = answers[number];
            const valid = word === gap.answer.toLowerCase();
            const sentenceForm = (value) => gap.answer[0] === gap.answer[0].toUpperCase()
              ? value[0].toUpperCase() + value.slice(1) : value;
            const visibleNumber = gapNumber(number);
            const label = checked ? `${visibleNumber}, ${t(valid ? 'right' : 'wrong')}, ${gap.answer}` :
              `${t('gap', { number: visibleNumber })}${word ? `, ${word}` : ''}`;
            return `<button class="gap ${selected === number ? 'active' : ''} ${checked ? (valid ? 'correct' : 'incorrect') : ''}"
              data-gap="${number}" aria-label="${escape(label)}" ${checked ? 'disabled' : `aria-pressed="${selected === number}"`}>
              <span>${visibleNumber}</span>${checked ? escape(gap.answer) : word ? escape(sentenceForm(word)) : ''}
            </button>`;
          })}</div>
        </section>

        <section class="bank" aria-label="${t(checked ? 'results' : 'wordBank')}">
          ${checked ? `<div class="bank-heading"><h2>${t('result')}</h2><strong>${attempt.result} / 10</strong></div>
            <p>${t(attempt.result === 10 ? 'perfect' : 'added')}</p>
            <div class="actions">
              ${position < exercises.length - 1 ? `<button class="primary" data-next>${t('next')}</button>` : ''}
              <button class="secondary" data-retry>${t('retry')}</button>
              ${pending().length ? `<a class="text-link" href="#review">${t('reviewErrors')}</a>` : ''}
            </div>` :
          `<div class="bank-heading"><h2>${t('wordBank')}</h2><span>${t('filled', { number: complete })}</span></div>
           <p>${selected === null ? t('intro') + ' ' + t('pickGap') : t('pickWord', { number: gapNumber(selected) })}</p>
           <div class="words" lang="de">${current.wordBank.map((word) => {
            const used = Object.values(answers).includes(word);
            return `<button data-word="${escape(word)}" ${selected === null ? 'disabled' : ''} class="word ${used ? 'used' : ''}">${escape(word)}</button>`;
           }).join('')}</div>
           <div class="actions">
             <button class="primary" data-check ${complete !== 10 ? 'disabled' : ''}>${t('check')}</button>
             ${selected !== null && answers[selected] ? `<button class="secondary" data-clear>${t('clear')}</button>` : ''}
             ${selected !== null ? `<button class="secondary mobile-dismiss" data-dismiss>${t('collapse')}</button>` : ''}
           </div>`}
        </section>
      </div>
      ${checked ? `<section class="explanations" aria-labelledby="results-title"><h2 id="results-title" tabindex="-1">${t('explanations')}</h2>
        ${current.gaps.map((gap) => explanation(gap, answers[gap.number])).join('')}</section>` : ''}`;
  }

  function renderReview() {
    if (reviewKey && !reviewResult && !pending().some(([key]) => key === reviewKey)) reviewKey = null;
    if (!reviewKey) {
      const mistakes = validMistakes();
      return `<section class="intro"><div>
        <h1>${t('reviewTitle')}</h1>
        <p class="intro-copy">${t('reviewBoth')}</p>
        </div><div class="progress-box"><div><span>${t('pending')}</span><strong>${pending().length}</strong></div></div></section>
        <section class="review-list">${mistakes.length === 0 ?
          `<div class="sheet empty"><h2>${t('emptyTitle')}</h2><p>${t('emptyBoth')}</p><a class="primary" href="#words">${t('wordsName')}</a> <a class="secondary" href="#read">${t('startReadingTitle')}</a></div>` :
          pending().length ? `<button class="primary" data-start-review>${t('startReview')}</button>` :
            `<p class="all-done" role="status">${t('allReviewed')}</p>`}
        ${mistakes.map(([key, mistake]) => {
          const exercise = byId.get(mistake.exerciseId);
          const question = exercise.questions?.find(({ number }) => number === mistake.number);
          const label = question ? t('question', { number: mistake.number }) : t('gap', { number: gapNumber(mistake.number) });
          const previous = question ? questionOptions(question, exercise)[mistake.wrongWord] : mistake.wrongWord;
          return `<div class="review-row"><div>
          <strong lang="de">${escape(exercise.title)}</strong>
          <span>${label} · ${t(question ? 'previousAnswer' : 'previousWord')} <b lang="de">${escape(previous)}</b> · ${t('errors')}: ${mistake.count}</span>
        </div>${mistake.pending ? `<button class="secondary" data-review="${escape(key)}">${t('reviewOne')}</button>` :
          `<span class="resolved">${t('reviewed')}</span>`}</div>`;
        }).join('')}</section>`;
    }

    const mistake = progress.mistakes[reviewKey];
    const exercise = byId.get(mistake.exerciseId);
    if (exercise.questions) {
      const question = exercise.questions.find(({ number }) => number === mistake.number);
      return `<section class="intro"><div>
        <p class="eyebrow" >${partTitle(routeById.get(exercise.id))}</p><h1 lang="de">${escape(exercise.title)}</h1>
        </div><button class="secondary" data-review-list>${t('backToReview')}</button></section>
        <div class="workspace reading-workspace">
          <article class="sheet reading-article">${exerciseMaterial(exercise)}</article>
          <section class="bank reading-questions">
            <h2>${reviewResult ? t(reviewResult.correct ? 'right' : 'tryAgain') : t('question', { number: question.number })}</h2>
            ${reviewResult ? `${readingQuestion(question, reviewResult.chosen, true, exercise)}
              <div class="actions">${pending().some(([key]) => key !== reviewKey) ?
                `<button class="primary" data-next-review>${t('nextError')}</button>` : ''}
                <button class="secondary" data-review-list>${t('backToReview')}</button></div>` :
              `<p lang="de">${escape(question.prompt)}</p>
              ${Object.entries(questionOptions(question, exercise)).map(([key, option]) =>
                `<button class="word" lang="de" data-review-word="${key}">${key}) ${escape(option)}</button>`).join('')}`}
          </section>
        </div>`;
    }
    const gap = exercise.gaps.find(({ number }) => number === mistake.number);
    return `<section class="intro"><div>
      <p class="eyebrow">${t('reviewGap', { number: gapNumber(gap.number) })}</p><h1 lang="de">${escape(exercise.title)}</h1>
      </div><button class="secondary" data-review-list>${t('backToReview')}</button></section>
      <div class="workspace">
        <section class="sheet review-sheet">
          <aside class="notice"><span>Anzeige</span><p lang="de">${escape(exercise.prompt)}</p></aside>
          <div class="letter" lang="de">${paragraphs(exercise.text, (number) => {
            const item = exercise.gaps.find((g) => g.number === number);
            if (number !== gap.number) return escape(item.answer);
            return `<mark class="gap active">${reviewResult ? escape(gap.answer) : `${gapNumber(number)} · …`}</mark>`;
          })}</div>
        </section>
        <section class="bank">
          <h2>${t(reviewResult ? (reviewResult.correct ? 'right' : 'tryAgain') : 'reviewQuestion')}</h2>
          ${reviewResult ? `${explanation(gap, reviewResult.chosen)}
              <div class="actions">${pending().some(([key]) => key !== reviewKey) ?
                `<button class="primary" data-next-review>${t('nextError')}</button>` : ''}
                <button class="secondary" data-review-list>${t('backToReview')}</button></div>` :
            `<div class="words review-words" lang="de">${exercise.wordBank
              .filter((word) => !exercise.gaps.some((other) => other !== gap && other.answer.toLowerCase() === word))
              .map((word) => `<button class="word" data-review-word="${escape(word)}">${escape(word)}</button>`).join('')}</div>`}
        </section>
      </div>`;
  }

  function advanceReview(excluded = null) {
    reviewKey = pending().find(([key]) => key !== excluded)?.[0] ?? null;
    reviewResult = null;
    render();
    app.querySelector('[data-review-word]')?.focus();
  }

  app.addEventListener('input', ({ target }) => {
    if (target.id !== 'draft') return;
    pendingReview?.abort();
    disableReviewButtons(!target.value.trim());
    app.querySelector('#letter-feedback').replaceChildren();
    const id = writingExercises[writingPosition].id;
    progress.drafts ??= {};
    progress.drafts[id] = target.value;
    progress.activeWriting = id;
    app.querySelector('#draft-count').textContent = wordCount(target.value);
    save();
  });

  app.addEventListener('change', ({ target }) => {
    if (target.id === 'exercise') {
      openExercise(target.value);
      app.querySelector('#exercise').focus();
    } else if (target.id === 'reading-exercise') {
      openChoiceExercise(byId.get(target.value));
    } else if (target.id === 'listening-exercise') {
      location.hash = target.value;
    } else if (target.id === 'voice-show-partner-text') {
      progress.hidePartnerText = !target.checked;
      app.querySelector('#voice-practice').toggleAttribute('data-hide-partner-text', progress.hidePartnerText);
      save();
    } else if (target.id === 'writing-exercise') {
      const position = Number(target.value);
      if (!writingExercises[position]) return;
      writingPosition = position;
      progress.activeWriting = writingExercises[position].id;
      save();
      render();
      app.querySelector('#writing-exercise').focus();
    } else if (target.dataset.readingAnswer) {
      const numberKey = target.dataset.readingAnswer;
      const answers = saveChoiceAnswer(numberKey, target.value);
      if (currentChoice.material) {
        render();
        app.querySelector(`#match-${numberKey}`).focus();
        return;
      }
      const number = Object.keys(answers).length;
      const total = currentChoice.questions.length;
      app.querySelector('#reading-count').textContent = t('answered', { number, total });
      app.querySelector('[data-reading-check]').disabled = number !== total;
    }
  });

  function saveChoiceAnswer(number, value) {
    const { id } = currentChoice;
    const attempt = progress.exercises[id] ?? {};
    const answers = { ...attempt.answers };
    if (value) answers[number] = value;
    else delete answers[number];
    progress.exercises[id] = { ...attempt, answers };
    progress[choiceSelectionKey(choiceRoute)] = id;
    save();
    return answers;
  }

  function openChoiceExercise(exercise) {
    selectedGrammarGap = null;
    currentChoice = exercise;
    progress[choiceSelectionKey(choiceRoute)] = exercise.id;
    save();
    render();
    app.querySelector('#reading-exercise').focus();
  }

  function focusGrammarGap(complete = false) {
    const gap = app.querySelector(`[data-grammar-gap="${selectedGrammarGap}"]`);
    const panel = app.querySelector('[data-grammar-panel]');
    const { top, bottom } = gap.getBoundingClientRect();
    const visibleBottom = getComputedStyle(panel).position === 'fixed'
      ? panel.getBoundingClientRect().top : window.innerHeight;
    if (top < 12) window.scrollBy(0, top - 12);
    else if (bottom > visibleBottom - 12) window.scrollBy(0, bottom - visibleBottom + 12);
    panel.querySelector(complete ? '[data-reading-check]' : '[data-grammar-option]').focus({ preventScroll: true });
  }

  app.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.id === 'check-letter' || button.id === 'score-letter') return checkLetter(button);
    if (button.hasAttribute('data-translate')) return toggleTranslation(button);
    const action = button.dataset;
    if ('onboardingDismiss' in action) {
      setOnboardingDismissed(true);
      button.closest('#onboarding').remove();
      updateSpeakingGuide();
      const heading = app.querySelector('h1');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
      return;
    }
    if ('speakingGuideJump' in action) {
      if (speakingGuideStep() === speakingGuideSteps.length) speakingGuideStep(0);
      updateSpeakingGuide({ scroll: true });
      return;
    }
    if ('speakingGuideNext' in action) {
      const position = speakingGuideStep() + 1;
      speakingGuideStep(position);
      updateSpeakingGuide({ scroll: true });
      if (position === speakingGuideSteps.length) {
        const voice = app.querySelector('[data-voice-record]:enabled, [data-login]');
        if (voice) voice.focus();
        else {
          const voiceHint = app.querySelector('#voice-practice .fcaption');
          voiceHint?.setAttribute('tabindex', '-1');
          voiceHint?.focus();
        }
      }
      return;
    }
    const attempt = progress.exercises[current?.id] ?? {};
    if (action.lang) {
      selectLanguage(action.lang);
      if (action.lang === 'request') return;
      app.querySelector('[data-lang][aria-pressed=true]').focus({preventScroll:true});
    } else if ('letterNext' in action) {
      const picker = app.querySelector('#writing-exercise');
      picker.selectedIndex = (writingPosition + 1) % writingExercises.length;
      picker.dispatchEvent(new Event('change', { bubbles: true }));
      window.scrollTo(0, 0);
    } else if (action.grammarGap) {
      selectedGrammarGap = Number(action.grammarGap);
      render();
      focusGrammarGap();
    } else if (action.grammarOption) {
      const answers = saveChoiceAnswer(selectedGrammarGap, action.grammarOption);
      const { questions } = currentChoice;
      const next = questions.find(({ number }) => number > selectedGrammarGap && !answers[number])
        ?? questions.find(({ number }) => !answers[number]);
      if (next) selectedGrammarGap = next.number;
      render();
      focusGrammarGap(!next);
    } else if ('grammarClear' in action) {
      saveChoiceAnswer(selectedGrammarGap, null);
      render();
      focusGrammarGap();
    } else if ('grammarClose' in action) {
      const number = selectedGrammarGap;
      selectedGrammarGap = null;
      render();
      app.querySelector(`[data-grammar-gap="${number}"]`).focus({ preventScroll: true });
    } else if ('readingCheck' in action) {
      selectedGrammarGap = null;
      recordAttempt(progress, currentChoice, progress.exercises[currentChoice.id].answers);
      save();
      render();
      app.querySelector('#questions-title').focus();
    } else if ('readingRetry' in action) {
      selectedGrammarGap = null;
      const { id } = currentChoice;
      progress.exercises[id] = { best: progress.exercises[id].best, answers: {} };
      save();
      render();
      app.querySelector('[data-grammar-gap], [data-reading-answer]').focus();
    } else if ('readingNext' in action) {
      openChoiceExercise(choiceExercises[choiceExercises.indexOf(currentChoice) + 1]);
    } else if (action.gap) {
      selected = Number(action.gap);
      render();
      app.querySelector('[data-word]:not(.used)')?.focus();
    } else if (action.word && selected !== null) {
      const answers = assignWord(attempt.answers, selected, action.word);
      progress.exercises[current.id] = { ...attempt, answers };
      progress.active = current.id;
      selected = (current.gaps.find(({ number }) => number > selected && !answers[number]) ?? current.gaps.find(({ number }) => !answers[number]))?.number ?? null;
      save();
      render();
      (selected === null ? app.querySelector('[data-check]') : app.querySelector(`[data-gap="${selected}"]`))?.focus();
    } else if ('dismiss' in action) {
      const dismissed = selected;
      selected = null;
      render();
      app.querySelector(`[data-gap="${dismissed}"]`)?.focus();
    } else if ('clear' in action) {
      progress.exercises[current.id] = { ...attempt, answers: assignWord(attempt.answers, selected, null) };
      save();
      render();
      app.querySelector(`[data-gap="${selected}"]`)?.focus();
    } else if ('check' in action) {
      recordAttempt(progress, current, attempt.answers);
      save();
      selected = null;
      render();
      app.querySelector('#results-title').focus();
    } else if ('retry' in action) {
      progress.exercises[current.id] = { best: attempt.best, answers: {} };
      save();
      render();
      app.querySelector('[data-gap]').focus();
    } else if ('next' in action) {
      openExercise(exercises[exercises.indexOf(current) + 1].id);
      app.querySelector('#exercise').focus();
    } else if ('startReview' in action) {
      advanceReview();
    } else if ('nextReview' in action) {
      advanceReview(reviewKey);
    } else if ('reviewList' in action) {
      reviewKey = null;
      reviewResult = null;
      render();
      app.querySelector('[data-start-review]')?.focus();
    } else if (action.review) {
      reviewKey = action.review;
      reviewResult = null;
      render();
      app.querySelector('[data-review-word]')?.focus();
    } else if (action.reviewWord && reviewKey && !reviewResult) {
      const mistake = progress.mistakes[reviewKey];
      const gap = questionsOf(byId.get(mistake.exerciseId)).find(({ number }) => number === mistake.number);
      reviewResult = { chosen: action.reviewWord, correct: recordReview(mistake, gap, action.reviewWord) };
      save();
      render();
      app.querySelector('.bank h2').setAttribute('tabindex', '-1');
      app.querySelector('.bank h2').focus();
    }
  });

  window.addEventListener('pageshow', event => {
    if (event.persisted && activeSection === 'start') render(false, true);
  });
  window.addEventListener('hashchange', () => {
    const previousSection = activeSection;
    const changingListeningVariant = document.activeElement?.id === 'listening-exercise';
    selectedGrammarGap = null;
    reviewKey = null;
    reviewResult = null;
    render();
    if (changingListeningVariant && activeSection === 'hoeren') {
      app.querySelector('#listening-exercise')?.focus({ preventScroll: true });
      return;
    }
    window.scrollTo(0, 0);
    if (previousSection === 'start' || activeSection === 'start') {
      const heading = app.querySelector('h1');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus();
    } else if (activeSection === 'hoeren') {
      app.querySelector('#listening-part-heading')?.focus({ preventScroll: true });
    }
  });
  refresh = ({ profileChanged = false } = {}) => {
    if (profileChanged) {
      current = exercises.find(({ id }) => id === progress.active) ?? exercises[0];
      writingPosition = Math.max(0, writingExercises.findIndex(({ id }) => id === progress.activeWriting));
      selected = null;
      selectedGrammarGap = null;
      reviewKey = null;
      reviewResult = null;
    }
    render(!profileChanged && app.querySelector('#writing-answer')?.open);
  };
  render();
  openReportedExercise();
  watchUpdates(window, () => activeSection === 'start' && storageAvailable &&
    !personalKey && !keyCheck && !keyInput.value && !document.querySelector('dialog[open]'));
}

function paragraphs(text, gapMarkup = (number) => `[[${number}]]`) {
  return text.split('\n\n').map((paragraph) => `<p>${escape(paragraph)
    .replaceAll('\n', '<br>')
    .replace(/\[\[(\d+)\]\]/g, (_, number) => gapMarkup(Number(number)))}</p>`).join('');
}

function markedWritingAnswer({ answer, answerPhrases }) {
  let html = '';
  let end = 0;
  for (const phrase of answerPhrases) {
    const start = answer.indexOf(phrase, end);
    if (start < 0) continue;
    html += escape(answer.slice(end, start));
    html += `<span class="writing-mark">${escape(phrase)}</span>`;
    end = start + phrase.length;
  }
  return html + escape(answer.slice(end));
}

function explanation(gap, chosen) {
  const correct = gap.answer.toLowerCase() === chosen;
  return `<article class="explanation ${correct ? '' : 'needs-review'}">
    <div><span class="answer-index">${gapNumber(gap.number)}</span><strong lang="de">${escape(gap.answer)}</strong>
      ${correct ? `<span class="resolved">${t('right')}</span>` : `<span class="chosen">${t('chosen')}: <b lang="de">${escape(chosen)}</b></span>`}</div>
    <p>${escape(language === 'ru' ? gap.explanationRu : gap.translations[language])}</p>
  </article>`;
}
