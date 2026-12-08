import { STORAGE_KEY, emptyProgress, assignWord, recordAttempt, recordReview } from './progress.mjs';

const app = document.querySelector('#app');
const note = document.querySelector('#storage-note');
let progress = emptyProgress();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved?.exercises && saved?.mistakes) progress = saved;
} catch {
  note.textContent = 'Хранилище браузера недоступно';
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    note.textContent = 'Прогресс доступен до закрытия страницы';
  }
}

const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

let exercises;
try {
  const response = await fetch('./sprachbausteine-teil-2.json');
  if (!response.ok) throw new Error('Exercises unavailable');
  ({ exercises } = await response.json());
} catch {
  app.innerHTML = '<p class="load-error" role="alert">Задания не загрузились. Откройте тренажёр через локальный сервер или обновите страницу.</p>';
}

if (exercises) start();

function start() {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const validMistakes = () => Object.entries(progress.mistakes).filter(([, mistake]) =>
    byId.get(mistake.exerciseId)?.gaps.some((gap) => gap.number === mistake.number));
  const pending = () => validMistakes().filter(([, mistake]) => mistake.pending);
  let current = byId.get(progress.active) ?? exercises[0];
  let selected = null;
  let reviewKey = null;
  let reviewResult = null;

  function openExercise(id) {
    current = byId.get(id);
    selected = null;
    progress.active = id;
    save();
    if (location.hash === '#review') location.hash = 'practice';
    else render();
  }

  function render() {
    const review = location.hash === '#review';
    for (const [id, active] of [['practice-link', !review], ['review-link', review]]) {
      const link = document.getElementById(id);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.querySelector('#review-count').textContent = pending().length;
    app.innerHTML = review ? renderReview() : renderExercise();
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
      <section class="intro">
        <div>
          <p class="eyebrow">Sprachbausteine · Teil 2</p>
          <h1>Слова на своём месте</h1>
          <p class="intro-copy">Заполни 10 пропусков в письме. Из 15 слов пять останутся лишними.</p>
        </div>
        <div class="progress-box">
          <div><span>Пройдено вариантов</span><strong>${finished} <span>/ ${exercises.length}</span></strong></div>
          <progress aria-label="Пройдено вариантов" value="${finished}" max="${exercises.length}"></progress>
        </div>
      </section>

      <div class="workspace">
        <section class="sheet" aria-label="Письмо с пропусками">
          <div class="sheet-header">
            <label for="exercise">Вариант ${position + 1} из ${exercises.length}</label>
            <select id="exercise">${choices}</select>
          </div>
          <aside class="notice"><span>Anzeige</span><p lang="de">${escape(current.prompt)}</p></aside>
          <div class="letter" lang="de">${paragraphs(current.text, (number) => {
            const gap = current.gaps.find((item) => item.number === number);
            const word = answers[number];
            const valid = word === gap.answer.toLowerCase();
            const sentenceForm = (value) => gap.answer[0] === gap.answer[0].toUpperCase()
              ? value[0].toUpperCase() + value.slice(1) : value;
            const label = checked ? `${number}, ${valid ? 'верно' : 'ошибка'}, ${gap.answer}` :
              `Пропуск ${number}${word ? `, ${word}` : ''}`;
            return `<button class="gap ${selected === number ? 'active' : ''} ${checked ? (valid ? 'correct' : 'incorrect') : ''}"
              data-gap="${number}" aria-label="${escape(label)}" ${checked ? 'disabled' : `aria-pressed="${selected === number}"`}>
              <span>${number}</span>${checked ? escape(gap.answer) : word ? escape(sentenceForm(word)) : ''}
            </button>`;
          })}</div>
        </section>

        <section class="bank" aria-label="${checked ? 'Результаты' : 'Банк слов'}">
          ${checked ? `<div class="bank-heading"><h2>Результат</h2><strong>${attempt.result} / 10</strong></div>
            <p>${attempt.result === 10 ? 'Все слова на своих местах.' : 'Ошибки добавлены в повторение. Ниже — разбор каждого ответа.'}</p>
            <div class="actions">
              ${position < exercises.length - 1 ? `<button class="primary" data-next>Следующий вариант</button>` : ''}
              <button class="secondary" data-retry>Решить ещё раз</button>
              ${pending().length ? '<a class="text-link" href="#review">Повторить ошибки</a>' : ''}
            </div>` :
          `<div class="bank-heading"><h2>Банк слов</h2><span>${complete} из 10</span></div>
           <p>${selected === null ? 'Нажми на пропуск, чтобы выбрать слово.' : `Выбери слово для пропуска ${selected}. Использованное слово можно переставить.`}</p>
           <div class="words" lang="de">${current.wordBank.map((word) => {
            const used = Object.values(answers).includes(word);
            return `<button data-word="${escape(word)}" ${selected === null ? 'disabled' : ''} class="word ${used ? 'used' : ''}">${escape(word)}</button>`;
           }).join('')}</div>
           <div class="actions">
             <button class="primary" data-check ${complete !== 10 ? 'disabled' : ''}>Проверить</button>
             ${selected !== null && answers[selected] ? '<button class="secondary" data-clear>Очистить пропуск</button>' : ''}
             ${selected !== null ? '<button class="secondary mobile-dismiss" data-dismiss>Свернуть банк слов</button>' : ''}
           </div>`}
        </section>
      </div>
      ${checked ? `<section class="explanations" aria-labelledby="results-title"><h2 id="results-title" tabindex="-1">Разбор ответов</h2>
        ${current.gaps.map((gap) => explanation(gap, answers[gap.number])).join('')}</section>` : ''}`;
  }

  function renderReview() {
    if (reviewKey && !reviewResult && !pending().some(([key]) => key === reviewKey)) reviewKey = null;
    if (!reviewKey) {
      const mistakes = validMistakes();
      return `<section class="intro"><div>
        <p class="eyebrow">Sprachbausteine · Teil 2</p><h1>Повторение ошибок</h1>
        <p class="intro-copy">Вставь нужное слово ещё раз, опираясь на исходное письмо.</p>
        </div><div class="progress-box"><div><span>К повторению</span><strong>${pending().length}</strong></div></div></section>
        <section class="review-list">${mistakes.length === 0 ?
          '<div class="sheet empty"><h2>Здесь появятся ошибки</h2><p>Проверь первый вариант, чтобы собрать слова для повторения.</p><a class="primary" href="#practice">К тренировке</a></div>' :
          pending().length ? '<button class="primary" data-start-review>Начать повторение</button>' :
            '<p class="all-done" role="status">Все ошибки повторены.</p>'}
        ${mistakes.map(([key, mistake]) => `<div class="review-row"><div>
          <strong lang="de">${escape(byId.get(mistake.exerciseId).title)}</strong>
          <span>Пропуск ${mistake.number} · выбранное слово <b lang="de">${escape(mistake.wrongWord)}</b> · ошибок: ${mistake.count}</span>
        </div>${mistake.pending ? `<button class="secondary" data-review="${escape(key)}">Повторить</button>` :
          '<span class="resolved">Повторено</span>'}</div>`).join('')}</section>`;
    }

    const mistake = progress.mistakes[reviewKey];
    const exercise = byId.get(mistake.exerciseId);
    const gap = exercise.gaps.find(({ number }) => number === mistake.number);
    return `<section class="intro"><div>
      <p class="eyebrow">Повторение · пропуск ${gap.number}</p><h1 lang="de">${escape(exercise.title)}</h1>
      </div><button class="secondary" data-review-list>К списку ошибок</button></section>
      <div class="workspace">
        <section class="sheet review-sheet">
          <aside class="notice"><span>Anzeige</span><p lang="de">${escape(exercise.prompt)}</p></aside>
          <div class="letter" lang="de">${paragraphs(exercise.text, (number) => {
            const item = exercise.gaps.find((g) => g.number === number);
            if (number !== gap.number) return escape(item.answer);
            return `<mark class="gap active">${reviewResult ? escape(gap.answer) : `${number} · …`}</mark>`;
          })}</div>
        </section>
        <section class="bank">
          <h2>${reviewResult ? (reviewResult.correct ? 'Верно' : 'Пока не получилось') : 'Какое слово подходит?'}</h2>
          ${reviewResult ? `${explanation(gap, reviewResult.chosen)}
              <div class="actions">${pending().some(([key]) => key !== reviewKey) ?
                '<button class="primary" data-next-review>Следующая ошибка</button>' : ''}
                <button class="secondary" data-review-list>К списку ошибок</button></div>` :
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

  app.addEventListener('change', ({ target }) => {
    if (target.id === 'exercise' && byId.has(target.value)) {
      openExercise(target.value);
      app.querySelector('#exercise').focus();
    }
  });

  app.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset;
    const attempt = progress.exercises[current.id] ?? {};
    if (action.gap) {
      selected = Number(action.gap);
      render();
      app.querySelector('[data-word]:not(.used)')?.focus();
    } else if (action.word && selected !== null) {
      const answered = selected;
      const answers = assignWord(attempt.answers, selected, action.word);
      progress.exercises[current.id] = { ...attempt, answers };
      progress.active = current.id;
      selected = current.gaps.find(({ number }) => !answers[number])?.number ?? null;
      save();
      render();
      (selected === null ? app.querySelector('[data-check]') : app.querySelector(`[data-gap="${answered}"]`))?.focus();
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
      const gap = byId.get(mistake.exerciseId).gaps.find(({ number }) => number === mistake.number);
      reviewResult = { chosen: action.reviewWord, correct: recordReview(mistake, gap, action.reviewWord) };
      save();
      render();
      app.querySelector('.bank h2').setAttribute('tabindex', '-1');
      app.querySelector('.bank h2').focus();
    }
  });

  window.addEventListener('hashchange', () => {
    reviewKey = null;
    reviewResult = null;
    render();
  });
  render();
}

function paragraphs(text, gapMarkup) {
  return text.split('\n\n').map((paragraph) => `<p>${escape(paragraph)
    .replaceAll('\n', '<br>')
    .replace(/\[\[(\d+)\]\]/g, (_, number) => gapMarkup(Number(number)))}</p>`).join('');
}

function explanation(gap, chosen) {
  const correct = gap.answer.toLowerCase() === chosen;
  return `<article class="explanation ${correct ? '' : 'needs-review'}">
    <div><span class="answer-index">${gap.number}</span><strong lang="de">${escape(gap.answer)}</strong>
      ${correct ? '<span class="resolved">Верно</span>' : `<span class="chosen">Твой ответ: <b lang="de">${escape(chosen)}</b></span>`}</div>
    <p>${escape(gap.explanationRu)}</p>
  </article>`;
}
