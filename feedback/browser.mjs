import { prepareCapture } from './capture.mjs';

const copy = {
  uk: {
    dictate: 'Диктувати',
    stop: 'Зупинити',
    processing: 'Розшифровуємо запис…',
    privacy: 'До 30 секунд. Сервер тренажера обробляє запис. До відгуку додається лише текст.',
    permission: 'Дозвольте доступ до мікрофона.',
    micError: 'Мікрофон недоступний. Перевірте дозволи браузера.',
    noSpeech: 'Не вдалося розпізнати мовлення. Повторіть запис або введіть текст.',
    review: 'Перевірте розпізнаний текст.',
    full: 'Бракує місця. Скоротіть опис і повторіть запис.',
    preparing: 'Готуємо знімок…',
    attach: 'Додати знімок сторінки до відгуку',
    noImage: 'Знімок недоступний. Можна надіслати текст.',
    partial: 'Текст надіслано, але знімок доставити не вдалося.',
    title: 'Зворотний зв’язок', type: 'Що сталося?',
    options: ['Помилка в завданні або відповіді', 'Технічна проблема', 'Пропозиція щодо покращення', 'Інше'],
    question: 'Номер запитання', task: 'Завдання', description: 'Опис', email: 'Електронна пошта для відповіді (необов’язково)',
    note: 'Разом із відгуком автор отримає назву розділу, номер завдання, мову та відомості про пристрій і браузер. Не вказуйте особистих даних в описі.',
    close: 'Закрити', send: 'Надіслати', sending: 'Надсилаємо…', success: 'Дякуємо! Повідомлення надіслано.',
    error: 'Не вдалося надіслати. Спробуйте ще раз пізніше.', rate: 'Забагато повідомлень. Зачекайте хвилину.',
  },
  ru: {
    dictate: 'Диктовать',
    stop: 'Остановить',
    processing: 'Расшифровываем запись…',
    privacy: 'До 30 секунд. Сервер тренажёра обрабатывает запись. В отзыв попадает только текст.',
    permission: 'Разрешите доступ к микрофону.',
    micError: 'Микрофон недоступен. Проверьте разрешения браузера.',
    noSpeech: 'Не удалось распознать речь. Повторите запись или введите текст.',
    review: 'Проверьте распознанный текст.',
    full: 'Не хватает места. Сократите описание и повторите запись.',
    preparing: 'Готовим снимок…',
    attach: 'Приложить снимок страницы к отзыву',
    noImage: 'Снимок недоступен. Можно отправить текст.',
    partial: 'Текст отправлен, но снимок доставить не удалось.',
    title: 'Обратная связь', type: 'Что случилось?',
    options: ['Ошибка в задании или ответе', 'Техническая проблема', 'Предложение по улучшению', 'Другое'],
    question: 'Номер вопроса', task: 'Задание', description: 'Описание', email: 'Email для ответа (необязательно)',
    note: 'Вместе с отзывом автор получит название раздела, номер задания, язык и сведения об устройстве и браузере. Не указывайте личные данные в описании.',
    close: 'Закрыть', send: 'Отправить', sending: 'Отправляем…', success: 'Спасибо! Сообщение отправлено.',
    error: 'Не удалось отправить. Попробуйте ещё раз позже.', rate: 'Слишком много сообщений. Подождите минуту.',
  },
  de: {
    dictate: 'Diktieren',
    stop: 'Stopp',
    processing: 'Aufnahme wird transkribiert…',
    privacy: 'Bis zu 30 Sekunden. Der Server des Trainers verarbeitet die Aufnahme. Nur der erkannte Text wird in dein Feedback eingefügt.',
    permission: 'Bitte Mikrofonzugriff erlauben.',
    micError: 'Mikrofon nicht verfügbar. Bitte Berechtigungen prüfen.',
    noSpeech: 'Spracherkennung fehlgeschlagen. Noch einmal versuchen oder Text eingeben.',
    review: 'Bitte den erkannten Text prüfen.',
    full: 'Zu wenig Platz. Beschreibung kürzen und erneut aufnehmen.',
    preparing: 'Screenshot wird erstellt…',
    attach: 'Screenshot der Seite an dein Feedback anhängen',
    noImage: 'Screenshot nicht verfügbar. Du kannst den Text trotzdem senden.',
    partial: 'Text gesendet. Der Screenshot konnte nicht zugestellt werden.',
    title: 'Feedback', type: 'Worum geht es?',
    options: ['Fehler in der Aufgabe oder Lösung', 'Technisches Problem', 'Verbesserungsvorschlag', 'Sonstiges'],
    question: 'Fragenummer', task: 'Aufgabe', description: 'Beschreibung', email: 'E-Mail für Rückfragen (optional)',
    note: 'Mit deinem Feedback erhält der Autor Angaben zu Bereich, Aufgabennummer, Sprache, Gerät und Browser. Bitte gib in der Beschreibung keine persönlichen Daten an.',
    close: 'Schließen', send: 'Senden', sending: 'Wird gesendet…', success: 'Danke! Deine Nachricht wurde gesendet.',
    error: 'Senden fehlgeschlagen. Bitte später erneut versuchen.', rate: 'Zu viele Nachrichten. Bitte warte eine Minute.',
  },
  en: {
    dictate: 'Dictate',
    stop: 'Stop',
    processing: 'Transcribing audio…',
    privacy: 'Up to 30 seconds. The trainer’s server processes the audio. Only the transcript is added to your feedback.',
    permission: 'Allow microphone access.',
    micError: 'Microphone unavailable. Check browser permissions.',
    noSpeech: 'Could not transcribe. Try again or type your message.',
    review: 'Review the transcript.',
    full: 'Not enough space. Shorten the description and record again.',
    preparing: 'Taking a snapshot…',
    attach: 'Attach a screenshot of this page to your feedback',
    noImage: 'Snapshot unavailable. You can still send text.',
    partial: 'Text sent, but the snapshot could not be delivered.',
    title: 'Feedback', type: 'What happened?',
    options: ['Error in an exercise or answer', 'Technical problem', 'Suggestion', 'Other'],
    question: 'Question number', task: 'Exercise', description: 'Description', email: 'Email for a reply (optional)',
    note: 'Your feedback includes the section, exercise number, language, and details about your device and browser. Leave personal details out of the description.',
    close: 'Close', send: 'Send', sending: 'Sending…', success: 'Thanks! Your message has been sent.',
    error: 'Could not send. Please try again later.', rate: 'Too many messages. Please wait a minute.',
  },
};

const picker = () => document.querySelector('#exercise, #reading-exercise, #writing-exercise, #fvariant, #listening-exercise');
const variant = () => Number(document.querySelector('[data-variant][aria-pressed=true]')?.dataset.variant);
export function openReportedExercise() {
  const url = new URL(location.href);
  const number = Number(url.searchParams.get('exercise'));
  if (!Number.isInteger(number) || number < 1 || number > 100) return;
  url.searchParams.delete('exercise');
  history.replaceState(history.state, '', url);
  const select = picker();
  if (select && number <= select.options.length && number !== select.selectedIndex + 1) {
    select.selectedIndex = number - 1;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (variant() && variant() !== number) {
    document.querySelector('[data-variant="' + number + '"]')?.click();
  }
}

function deviceName() {
  const ua = navigator.userAgent;
  const platform = ua.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/)?.[0] || 'Other';
  const browser = /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other';
  return platform + ', ' + browser;
}

let lastQuestion;
document.addEventListener('change', ({ target }) => {
  if (!target.closest('#app')) return;
  const number = target.dataset.readingAnswer || target.dataset.item ||
    (target.matches('input[type=radio]') && target.name);
  if (Number(number)) lastQuestion = { target, number };
}, true);

function openFeedback(language, t) {
  const route = location.hash.slice(1);
  const exercise = picker()?.selectedIndex + 1 || variant() || null;
  const active = document.querySelector('#app [data-question][aria-current=step], #app .gap.active span');
  const question = active?.textContent.trim() || (lastQuestion?.target.isConnected ? lastQuestion.number : '');
  const dialog = document.createElement('dialog');
  dialog.id = 'feedback';
  dialog.setAttribute('aria-labelledby', 'feedback-title');
  dialog.innerHTML = `
    <div class="feedback-row"><h2 id="feedback-title">${t.title}</h2>
      <button type="button" class="dismiss" aria-label="${t.close}">×</button></div>
    <form>
      <fieldset>
        <label>${t.type}<select name="category">${['error','bug','idea','other'].map((value,i) =>
          `<option value="${value}">${t.options[i]}</option>`).join('')}</select></label>
        <div class="feedback-row" ${exercise ? '' : 'hidden'}>
          <span>${t.task} №${exercise}</span>
          <label>${t.question} <input name="question" type="number" min="1" max="100"></label>
        </div>
        <label>${t.description}<textarea name="description" rows="4" required maxlength="2000" autofocus></textarea></label>
        <div class="dictation" hidden>
          <button type="button" class="secondary" name="dictate" aria-live="polite">${t.dictate}</button>
          <span class="speech-time" aria-hidden="true"></span>
          <span class="speech-hint" aria-live="polite"></span>
          <small>${t.privacy}</small>
        </div>
        <div class="feedback-row">
          <label><input type="checkbox" name="attach" disabled><span class="capture-label">${t.preparing}</span></label>
          <img hidden alt="${t.attach}">
        </div>
        <label>${t.email}<input name="email" type="email" maxlength="254" autocomplete="off"></label>
        <input hidden name="website" tabindex="-1" autocomplete="off">
        <small>${t.note}</small>
      </fieldset>
      <p role="status"></p>
      <div class="feedback-row"><button type="button" class="secondary" data-close>${t.close}</button>
        <button type="submit" class="primary">${t.send}</button></div>
    </form>`;
  const form = dialog.querySelector('form');
  const fields = form.querySelector('fieldset');
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('[type=submit]');
  const close = form.querySelector('[data-close]');
  const getImage = prepareCapture(dialog, language, t);
  if (exercise) form.elements.question.value = question;
  const dismiss = dialog.querySelector('.dismiss');
  dismiss.onclick = close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.oncancel = event => { if (close.disabled) event.preventDefault(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    delete data.attach;
    data.image = getImage();
    if (!data.description.trim()) {
      form.elements.description.value = '';
      form.reportValidity();
      return;
    }
    data.question = Number(data.question) || null;
    data.route = route === 'words' ? 'practice' : /^(?:lesen(?:-[13])?|read|practice(?:-1)?|schreiben|talk(?:-[23])?|sprechen|review|exam|theory|hoeren(?:-exam-(?:[2-9]|10))?(?:-[23])?)$/.test(route) ? route : 'start';
    fields.disabled = submit.disabled = dismiss.disabled = close.disabled = true;
    status.textContent = t.sending;
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, exercise, language, device: deviceName() }),
        signal: AbortSignal.timeout(22000),
      });
      const result = response.ok && await response.json();
      if (result.ok) {
        fields.hidden = submit.hidden = true;
        status.textContent = result.imageFailed ? t.partial : t.success;
      } else status.textContent = response.status === 429 ? t.rate : t.error;
    } catch {
      status.textContent = t.error;
    } finally {
      dismiss.disabled = close.disabled = false;
      if (submit.hidden) close.focus();
      else fields.disabled = submit.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}

export function localizeFeedback(language) {
  const button = document.querySelector('#report');
  const t = copy[language];
  button.textContent = '⚑ ' + t.title;
  const settingsButton = document.querySelector('#settings-feedback');
  settingsButton.textContent = t.title;
  let quick = document.querySelector('#quick-report');
  if (!quick) {
    quick = button.cloneNode(false);
    quick.id = 'quick-report';
    quick.textContent = '⚑';
    document.body.append(quick);
    new IntersectionObserver(([entry]) => { quick.hidden = entry.isIntersecting; }).observe(button);
  }
  quick.title = t.title;
  quick.setAttribute('aria-label', t.title);
  settingsButton.onclick = quick.onclick = button.onclick = () => openFeedback(language, t);
}
