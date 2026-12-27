import { listeningExamFiles } from '../exercises.mjs';

const routeFor = (examIndex, index = 0) => {
  const exam = examIndex ? `-exam-${examIndex + 1}` : '';
  return `hoeren${exam}${index ? `-${index + 1}` : ''}`;
};
const routes = new Map(listeningExamFiles.flatMap((_, examIndex) =>
  [0, 1, 2].map(index => [routeFor(examIndex, index), { examIndex, index }])));

export const getListeningRoute = (hash) => routes.get(hash);

export function mountListening(app, { exams, examIndex, index, progress, save, language, t, escape, translation }) {
  const exam = exams[examIndex];
  const picker = `<div class="sheet-header">
    <label for="listening-exercise">${t('exercise', { number: examIndex + 1, total: listeningExamFiles.length })}</label>
    <select id="listening-exercise">
      ${listeningExamFiles.map((_, position) => `<option value="${routeFor(position, index)}"${position === examIndex ? ' selected' : ''}>
        ${String(position + 1).padStart(2, '0')} · ${t('listeningVariant')}
      </option>`).join('')}
    </select>
  </div>`;
  app.innerHTML = `
    <section class="intro"><div>
      <h1>${t('listeningName')}</h1>
      <p class="intro-copy">${t('listeningExam', { number: examIndex + 1 })}</p>
    </div></section>`;

  const part = exam?.parts?.[index];
  if (!part) {
    app.insertAdjacentHTML('beforeend', `
      <section class="sheet listening-sheet">
        ${picker}
        <p class="load-error" role="alert">${t('loadError')}</p>
      </section>`);
    return;
  }
  const attempts = (progress.listening ??= {})[exam.id] ??= {};
  const attempt = attempts[index] ??= { answers: {}, checked: false };
  const labels = { true: 'Richtig', false: 'Falsch' };
  const heading = (position) => t('part') + ' ' + (position + 1);
  const numberFormat = new Intl.NumberFormat(language);
  const correctCount = (section, entry) => section.questions.filter(
    ([number, , answer]) => entry.answers[number] === String(answer),
  ).length;

  app.insertAdjacentHTML('beforeend', `
    <nav class="written-nav listening-nav" aria-label="${t('listeningName')}">
      <div class="written-groups"><ul>
        ${[0, 1, 2].map(position => `<li><a href="#${routeFor(examIndex, position)}"${position === index ? ' aria-current="page"' : ''}>
          ${heading(position)} · ${t('listeningPart' + (position + 1))}
        </a></li>`).join('')}
      </ul></div>
    </nav>
    <section class="sheet listening-sheet" aria-labelledby="listening-part-heading">
      ${picker}
      <h2 id="listening-part-heading" tabindex="-1">${heading(index)} · ${t('listeningPart' + (index + 1))}</h2>
      <p>${t('listeningDirections' + (index + 1))}</p>
      <audio controls preload="metadata" aria-labelledby="listening-part-heading"
        src="./data/listening/${escape(exam.id)}-part-${index + 1}.webm"></audio>
      <p class="load-error" data-audio-error role="alert" hidden>${t('listeningAudioError')}</p>
      <form class="listening-form"></form>
    </section>`);

  const controller = new AbortController();
  const options = { signal: controller.signal };
  const form = app.querySelector('.listening-form');
  const audio = app.querySelector('audio');
  audio.addEventListener('error', () => { app.querySelector('[data-audio-error]').hidden = false; }, options);

  const reviewLabels = {
    uk: ['Чому', 'Як сказано в записі', 'Правильно', 'Неправильно'],
    ru: ['Почему', 'Как сказано в записи', 'Верно', 'Неверно'],
    en: ['Why', 'In the recording', 'True', 'False'],
    de: ['Warum', 'Im Hörtext', 'Richtig', 'Falsch'],
  }[language];

  function drawQuestions() {
    form.innerHTML = part.questions.map(([number, statement, answer, explanation]) => {
      const chosen = attempt.answers[number];
      const review = part.review[number];
      const local = review[language];
      const reason = local && reviewLabels[answer ? 2 : 3] + '. ' + local.explanation;
      return `<fieldset class="listening-question">
        <legend lang="de"><b>${number}.</b> ${escape(statement)}${translation(statement, !chosen, local?.statement)}</legend>
        <div class="listening-options">
          ${Object.entries(labels).map(([value, label]) => `<label>
            <input type="radio" name="${number}" value="${value}" required${chosen === value ? ' checked' : ''}${attempt.checked ? ' disabled' : ''}>
            <span lang="de">${label}</span>
          </label>`).join('')}
        </div>
        <div class="listening-feedback ${chosen === String(answer) ? 'correct' : 'incorrect'}" ${chosen ? '' : 'hidden'}>
          <b>${reviewLabels[0]}</b>
          <p><strong lang="de">${labels[answer]}.</strong> <span lang="de">${escape(explanation)}</span>${translation(explanation, false, reason)}</p>
          <b>${reviewLabels[1]}</b>
          <blockquote lang="de">„${escape(review.quote)}“${translation(review.quote, false, local?.quote)}</blockquote>
        </div>
      </fieldset>`;
    }).join('');

    if (!attempt.checked) {
      form.insertAdjacentHTML('beforeend', `<div class="listening-actions">
        <button class="primary" type="submit">${t('check')}</button>
      </div>`);
      return;
    }

    const count = correctCount(part, attempt);
    const total = exam.parts.every((_, position) => attempts[position]?.checked)
      ? exam.parts.reduce((score, section, position) => score + correctCount(section, attempts[position]) * 25 / section.questions.length, 0)
      : undefined;
    const result = t('listeningScore', { correct: count, count: part.questions.length });
    const next = exam.parts.findIndex((_, position) => !attempts[position]?.checked);
    form.insertAdjacentHTML('beforeend', `
      <div class="notice listening-result">
        <h3 id="listening-result" tabindex="-1">${result}</h3>
        ${total === undefined ? '' : `<p>${t('listeningTotal', { points: numberFormat.format(total) })}</p>`}
      </div>
      <details class="listening-transcript">
        <summary>${t('listeningTranscript')}</summary>
        <div lang="de">
          ${part.intro ? `<p>${escape(part.intro)}</p>` : ''}
          ${part.clips.map(({ number, context, lines, speakers }) => `
            ${number ? `<h3>${number}</h3>` : ''}
            ${context ? `<p><em>${escape(context)}</em></p>` : ''}
            ${lines.map(([voice, line]) => `<p>${speakers?.[voice] ? `<strong>${escape(speakers[voice])}:</strong> ` : ''}${escape(line)}</p>`).join('')}
          `).join('')}
        </div>
      </details>
      <div class="listening-actions">
        ${next >= 0 ? `<a class="primary" href="#${routeFor(examIndex, next)}">${t('listeningContinue')}</a>` : ''}
        <button class="secondary" type="button" data-listening-retry>${t('listeningRetry')}</button>
      </div>`);
  }

  form.addEventListener('change', ({ target }) => {
    attempt.answers[target.name] = target.value;
    const field = target.closest('fieldset');
    field.querySelector('legend .translation')?.removeAttribute('hidden');
    const feedback = field.querySelector('.listening-feedback');
    const answer = part.questions.find(([number]) => String(number) === target.name)[2];
    feedback.className = 'listening-feedback ' + (target.value === String(answer) ? 'correct' : 'incorrect');
    feedback.hidden = false;
    save();
  }, options);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    attempt.checked = true;
    audio.pause();
    save();
    drawQuestions();
    form.querySelector('#listening-result').focus();
  }, options);
  form.addEventListener('click', (event) => {
    if (!event.target.closest('[data-listening-retry]')) return;
    attempt.checked = false;
    attempt.answers = {};
    audio.pause();
    if (audio.readyState) audio.currentTime = 0;
    save();
    drawQuestions();
    app.querySelector('#listening-part-heading').focus();
  }, options);

  drawQuestions();
  return () => {
    audio.pause();
    controller.abort();
  };
}
