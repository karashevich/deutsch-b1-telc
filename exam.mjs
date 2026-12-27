import { exams, explanation } from './exams.mjs';

const names = ['Lesen', 'Sprachbausteine', 'Hören', 'Schreiben'];
const pages = ['Lesen 1','Lesen 2','Lesen 3','Sprachbausteine 1','Sprachbausteine 2','Hören 1','Hören 2','Hören 3'];
const weights = [5, 5, 2.5, 1.5, 1.5, 5, 2.5, 5];
const durations = [90, 30, 30];
const alphabet = 'abcdefghijklmno';

export function scoreExam(listening, answers, exam = exams[0]) {
  const { stories, details, situations, keys } = exam;
  const groups = [
    stories.map(row => row[1]), details.map(row => row[2]), situations.map(row => row[1]),
    ...keys, ...listening.parts.map(part => part.questions.map(row => String(row[2]))),
  ];
  let number = 0;
  return groups.map((group, i) => {
    const rows = Array.from(group, key => ({ number: ++number, key, correct: answers[number] === key }));
    return { rows, score: rows.filter(row => row.correct).length * weights[i], max: rows.length * weights[i] };
  });
}

export function advance(run, now) {
  while (run.stage < 3 && now >= run.end) {
    run.stage++;
    if (run.stage < 3) run.end += durations[run.stage] * 60000;
    run.page = run.stage === 1 ? 5 : 0;
  }
}

export function mountExam(app, { listeningExams, translation, language, escape, t, storageKey: prefix, signedIn, openProfile, modelError, requestReview, renderFeedback }) {
  const tr = (ru, de, en, uk) => ({ ru, de, en, uk })[language];
  const controller = new AbortController();
  const { signal } = controller;
  let run, selected, storageKey, exam, listening, letter;
  const read = key => {
    try { return JSON.parse(sessionStorage.getItem(prefix + key)); } catch { return null; }
  };
  function choose(number) {
    selected = number;
    storageKey = prefix + selected;
    exam = exams[selected - 1];
    listening = listeningExams.find(item => item?.id === exam.listeningId);
    letter = exam.letter;
    run = read(selected);
    try { sessionStorage.setItem(prefix + 'selected', selected); } catch {}
  }
  const last = read('selected');
  choose(Number.isInteger(last) && exams[last - 1] ? last : 1);
  const numberLabel = n => String(n).padStart(2, '0');
  const picker = () => `<div class="exam-picker">
    <strong>${tr('Вариант','Variante','Variant', 'Варіант')}</strong>
    <div role="group" aria-label="${tr('Вариант','Variante','Variant', 'Варіант')}">
      ${exams.map((_,i) => {
        const n = i + 1;
        const done = (selected === n ? run : read(n))?.stage === 3;
        return `<button type="button" class="${selected === n ? 'primary' : 'secondary'}"
          aria-pressed="${selected === n}" data-variant="${n}">${numberLabel(n)}${done ? ' ✓' : ''}</button>`;
      }).join('')}
    </div></div>`;
  const save = () => {
    try {
      if (run) sessionStorage.setItem(storageKey, JSON.stringify(run));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Continue in memory when storage is disabled. */ }
  };
  const button = (action, label, style = 'secondary') =>
    `<button type="button" class="${style}" data-exam="${action}">${label}</button>`;
  const line = (label, value) => `<div class="exam-line"><strong>${label}</strong><b>${value}</b></div>`;
  const stages = ['Lesen + Sprachbausteine', 'Hören', 'Schreiben'];
  const title = tr('Письменный экзамен', 'Schriftliche Prüfung', 'Written exam', 'Письмовий іспит');
  const threshold = tr('Порог письменной части', 'Bestehensgrenze (schriftlich)', 'Written pass mark', 'Прохідний бал письмової частини') + ' · 135 / 225';
  const reset = tr('Начать заново','Neu starten','Restart', 'Почати спочатку');
  const finish = tr('Сдать работу','Prüfung abgeben','Submit exam', 'Здати роботу');
  const audioRetry = tr('Продолжить аудио','Audio fortsetzen','Resume audio', 'Продовжити відтворення');
  const privacy = t('reviewPrivacy');
  const intro = () => `<small>telc Deutsch B1</small><h1>${title}</h1>${picker()}
    <p>${tr('Три блока без перерывов. Таймер не останавливается при смене режима. Вернуться в завершённый блок нельзя.',
      'Drei Blöcke ohne Pause. Die Zeit läuft auch beim Moduswechsel weiter. Abgeschlossene Blöcke bleiben gesperrt.',
      'Three blocks without breaks. The timer keeps running when you change modes. Completed blocks stay locked.', 'Три блоки без перерв. Таймер не зупиняється під час зміни режиму. Повернутися до завершеного блоку неможливо.')}</p>
    <section class="sheet">${stages.map((name,i) => line('0' + (i+1) + '　' + name, durations[i] + ' ' + tr('мин','Min.','min', 'хв'))).join('')}
    <p>${threshold}</p></section>
    <p>${tr('Включи звук. Записи запускаются автоматически, затем можно проверить ответы до конца блока.',
      'Ton einschalten. Die Aufnahmen starten automatisch. Danach kannst du deine Antworten bis zum Blockende prüfen.',
      'Turn on sound. Audio starts automatically. Afterwards you can check your answers until the block ends.', 'Увімкни звук. Записи запускаються автоматично. Після прослуховування можна перевірити відповіді до кінця блоку.')}</p>
    <small>${t('reviewEstimate')} · ${signedIn ? '' : t('reviewLogin')} ${privacy}</small>
    <div class="exam-actions">
      ${listening ? button('start',tr('Начать','Starten','Start', 'Почати'),'primary exam-start') : t('loadError')}
      ${signedIn ? '' : button('login',t('login'))}
    </div>`;

  function select(n, options) {
    return `<select aria-label="Aufgabe ${n}" data-item="${n}"><option value="">${n} …</option>${options.map((option,i) => {
      const key = option === 'X' ? 'x' : alphabet[i];
      return `<option value="${key}" ${run.answers[n] === key ? 'selected' : ''}>${key.toUpperCase()}${option && key !== 'x' ? ' · ' + option : ''}</option>`;
    }).join('')}</select>`;
  }
  function match(items, texts, first) {
    const options = items.map(() => '');
    if (first === 11) options.push('X');
    return `<div class="exam-columns"><div>${items.map((item,i) => `<p><b>${alphabet[i].toUpperCase()}</b>　${item}</p>`).join('')}</div>
      <div>${texts.map(([text],i) => `<p><b>${first+i}.</b> ${text} ${select(first+i,options)}</p>`).join('')}</div></div>`;
  }
  function radio(n, text, options) {
    return `<fieldset><legend>${n}. ${text}</legend>${options.map(([key,label]) =>
      `<label><input type="radio" name="q${n}" data-item="${n}" value="${key}" ${run.answers[n] === key ? 'checked' : ''}> ${label}</label>`).join('')}</fieldset>`;
  }
  function content(i) {
    const { headings, stories, article, details, ads, situations, grammar, choices, vocabulary, bank } = exam;
    if (i === 0) return 'Welche Überschrift passt zu welchem Text? Verwenden Sie jede Überschrift höchstens einmal.' + match(headings,stories,1);
    if (i === 1) return 'Lesen Sie den Artikel. Welche Lösung ist richtig? A, B oder C?' +
      `<div class="exam-columns"><div class="exam-text">${article}</div><div>${details.map(([text,options],j) =>
        radio(j+6,text,options.map((label,k) => [alphabet[k],label]))).join('')}</div></div>`;
    if (i === 2) return 'Welche Anzeige passt zu welcher Situation? Verwenden Sie jede Anzeige höchstens einmal. Wählen Sie X, wenn keine Anzeige passt.' + match(ads,situations,11);
    if (i < 5) return (i === 3 ? 'Welches Wort passt in die Lücke? Wählen Sie A, B oder C.' :
      'Welches Wort passt in die Lücke? Verwenden Sie jedes Wort höchstens einmal.<p class="exam-bank">' +
      bank.map((word,j) => `<span><b>${alphabet[j].toUpperCase()}</b> ${word}</span>`).join('') + '</p>') +
      `<div class="exam-text">${(i === 3 ? grammar : vocabulary).replace(/\[(\d+)\]/g, (_,n) => select(+n,i === 3 ? choices[n-21] : bank))}</div>`;
    return listening.parts[i-5].questions.map(([n,text]) => radio(n,text,[['true','Richtig'],['false','Falsch']])).join('');
  }

  function writing() {
    return `<div lang="de" class="exam-columns"><div><div class="exam-text">${letter.incoming}</div>
      <p>Antworten Sie auf die E-Mail. Schreiben Sie etwas zu allen vier Punkten. Achten Sie auf die Reihenfolge, eine passende Anrede, Einleitung und einen passenden Schluss.</p>
      <ul>${letter.points.map(({question}) => `<li>${question}</li>`).join('')}</ul></div>
      <div><textarea maxlength="3000" spellcheck="false" autocorrect="off" aria-label="Ihre E-Mail" placeholder="Ihre E-Mail …">${escape(run.draft)}</textarea>
      <small>${privacy}</small></div></div>`;
  }

  const formatted = value => new Intl.NumberFormat(language).format(value);
  const display = key => ({true:'Richtig',false:'Falsch',x:tr('X · Нет подходящего объявления','X · Keine passende Anzeige','X · No matching ad', 'X · Немає відповідного оголошення')})[key]
    ?? key?.toUpperCase() ?? tr('Нет ответа','Keine Antwort','No answer', 'Немає відповіді');

  function reviewRow({number, key, correct}, weight) {
    const chosen = run.answers[number];
    const { prompt, options, quote, why } = explanation(exam, listening, number, language);
    const option = value => {
      const text = value && options?.[alphabet.indexOf(value)];
      return escape(display(value)) + (text ? ' · ' + escape(text) : '');
    };
    const gap = number > 20 && number <= 40;
    const context = gap ? escape(prompt).replace('___', () =>
      `<ins>${escape(options[alphabet.indexOf(key)])}</ins>`) : escape(prompt);
    return `<article class="exam-solution" data-correct="${correct}">
      <div class="exam-line"><b>№ ${number}</b>${correct ? '✓' : `<b class="exam-loss">−${formatted(weight)}</b>`}</div>
      <p lang="de">${context}</p>
      ${correct ? '' : `<p>${tr('Твой ответ','Deine Antwort','Your answer', 'Твоя відповідь')} · <mark>${option(chosen)}</mark></p>`}
      <p>${tr('Верно','Lösung','Correct', 'Правильно')} · <ins>${option(key)}</ins></p>
      ${quote ? `<blockquote lang="de">„${escape(quote)}“</blockquote>` : ''}
      <div class="exam-reason"><strong>${tr('Почему','Warum','Why', 'Чому')}</strong>
        <div lang="${number <= 40 && language === 'en' ? 'de' : language}">${escape(why)}${number <= 40 && language === 'en' ? translation(why) : ''}</div></div>
    </article>`;
  }

  function results() {
    const parts = scoreExam(listening,run.answers,exam);
    const subtotal = parts.reduce((sum,p) => sum + p.score,0);
    const writingScore = run.draft.trim() ? run.review?.total ?? run.manual : 0;
    const total = subtotal + writingScore;
    const missed = parts.flatMap(part => part.rows).filter(row => !row.correct).length;
    return `<h1>${tr('Результаты','Ergebnis','Results', 'Результати')} · ${numberLabel(selected)}</h1>${picker()}
      <section class="sheet exam-results">${writingScore == null
        ? line(tr('Без письма','Ohne Schreiben','Excluding writing', 'Без письма'),formatted(subtotal) + ' / 180')
        : line(total >= 135 ? tr('Порог достигнут','Bestanden','Passed', 'Прохідний бал набрано') : tr('Ниже порога','Nicht bestanden','Below pass mark', 'Нижче прохідного бала'), formatted(total) + ' / 225')}
      <p>${threshold}</p>
      <label class="exam-filter"><input type="checkbox" data-errors-only ${missed ? 'checked' : ''}>
        ${tr('Только ошибки и пропуски','Nur Fehler und Lücken','Only mistakes and blanks', 'Лише помилки й пропуски')} · ${missed}</label>
      ${[[0,3],[3,5],[5,8]].map(([from,to],i) => {
        const group = parts.slice(from,to);
        return line(names[i],formatted(group.reduce((sum,p) => sum+p.score,0))+' / '+[75,30,75][i]) +
          group.map(({rows,score,max},j) => {
            const index = from + j;
            return `<details class="exam-part" data-perfect="${score === max}">
              <summary>Teil ${j+1} · ${formatted(score)} / ${max}</summary>
              ${index === 1 ? `<details><summary>${tr('Прочитать статью','Artikel lesen','Read article', 'Прочитати статтю')}</summary><p class="exam-text" lang="de">${escape(exam.article)}</p></details>` : ''}
              ${index >= 5 ? `<audio controls preload="none" src="./data/listening/${listening.id}-part-${index-4}.webm"></audio>` : ''}
              ${rows.map(row => reviewRow(row, weights[index])).join('')}</details>`;
          }).join('');
      }).join('')}
      ${line('Schreiben', (writingScore ?? '—') + ' / 45')}</section>
      ${run.draft.trim() ? `<section class="sheet"><details><summary>${tr('Задание','Aufgabe','Writing prompt', 'Завдання')}</summary>
      <p class="exam-text" lang="de">${escape(letter.incoming)}</p>
      <ol lang="de">${letter.points.map(p => `<li>${escape(p.question)}</li>`).join('')}</ol></details>
      ${run.review?.paragraphs.length ? '' : `<h2>${t('reviewOriginal')}</h2><p class="exam-text" data-private>${escape(run.draft)}</p>`}
      ${run.review ? `<div id="letter-feedback">${renderFeedback(run.review,letter)}</div>` : ''}
      ${run.review?.paragraphs.length ? '' : `<p role="status" data-review-status>${signedIn ? '' : t('reviewLogin')}</p>
        ${signedIn ? button('review',t('reviewLetter'),'primary') : button('login',t('login'),'primary')}
        ${run.review ? '' : (signedIn ? button('score',t('scoreOnly')) : '') + `
        <label>${tr('Оценка вручную','Manuelle Bewertung','Manual score', 'Оцінити вручну')}
        <select data-manual><option value="">—</option>${Array.from({length:16},(_,i) => `<option ${run.manual === i*3 ? 'selected':''}>${i*3}</option>`).join('')}</select> / 45</label>`}`}</section>` : `<p class="exam-missed">${tr('Письмо не написано','Keine E-Mail geschrieben','No email submitted', 'Листа не написано')} · −45</p>`}
      ${button('reset',reset)}`;
  }

  async function review(scoreOnly = false) {
    const current = run;
    const status = app.querySelector('[data-review-status]');
    const retry = app.querySelector('[data-exam=review]');
    const variants = app.querySelectorAll('[data-variant]');
    variants.forEach(button => button.disabled = true);
    retry.disabled = true;
    const manual = app.querySelector('[data-manual]');
    const quick = app.querySelector('[data-exam=score]');
    if (manual) manual.disabled = true;
    if (quick) quick.disabled = true;
    status.textContent = t('reviewPending');
    try {
      const result = await requestReview(letter,current.draft,signal,undefined,scoreOnly);
      if (signal.aborted || current !== run) return;
      run.review = result;
      save();
      draw();
    } catch (error) {
      status.textContent = modelError(error);
      variants.forEach(button => button.disabled = false);
      retry.disabled = false;
      if (manual) manual.disabled = false;
      if (quick) quick.disabled = false;
    }
  }

  let audio;
  function play() {
    const retry = app.querySelector('[data-exam=audio]');
    retry.hidden = true;
    if (audio?.error) stop();
    if (!audio) {
      const track = new Audio('./data/listening/' + listening.id + '-part-' + (run.track+1) + '.webm');
      audio = track;
      track.currentTime = run.offset;
      track.ontimeupdate = () => {
        if (audio === track && Math.floor(track.currentTime) > run.offset) {
          run.offset = Math.floor(track.currentTime);
          save();
        }
      };
      track.onended = () => {
        if (track !== audio) return;
        run.track++;
        run.offset = 0;
        run.page = Math.min(7,5 + run.track);
        audio = undefined;
        save();
        draw();
      };
      track.onpause = track.onerror = () => { if (track === audio) retry.hidden = false; };
    }
    audio.play().catch(() => { retry.hidden = false; });
  }
  function stop() {
    audio?.pause();
    audio = undefined;
  }
  function draw() {
    stop();
    let body;
    if (!run || !listening) body = intro();
    else if (run.stage === 3) body = results();
    else {
      const {stage,page,track} = run;
      const playing = stage === 1 && track < 3;
      const first = stage === 0 ? 0 : 5;
      const last = stage === 0 ? 4 : 7;
      const nav = pages.slice(first,last+1).map((name,i) => button(first+i,name,first+i === page ? 'primary':'secondary')).join('');
      body = `<div class="exam-clock"><strong>${numberLabel(selected)} · ${stages[stage]}</strong><time role="timer"></time></div>
        ${stage === 1 && !playing ? '<p>' + tr('Запись завершена. Проверь ответы или переходи к письму.', 'Die Aufnahme ist zu Ende. Prüfe deine Antworten oder gehe zum Schreiben weiter.', 'Audio finished. Check your answers or continue to writing.', 'Запис завершився. Перевір відповіді або переходь до письма.') + '</p>' : ''}
        ${stage === 2 ? '' : playing ? `<h2>♪ ${pages[page]}</h2>${button('audio',audioRetry)}` : `<nav>${nav}</nav>`}
        <section class="sheet" lang="de">${stage === 2 ? writing() : content(page)}</section>
        <footer>${button('reset',reset)}
        ${stage < 2 && page < last && !playing ? button(page+1,pages[page+1] + ' →') : ''}
        ${playing ? '' : button('next',stage === 2 ? finish : stages[stage+1] + ' →','primary')}</footer>`;
    }
    app.innerHTML = `<div class="mock-exam">${body}</div>`;
    window.scrollTo(0,0);
    if (!listening) return;
    if (run?.stage === 1 && run.track < 3) play();
    tick();
  }

  function tick() {
    if (!listening || !run || run.stage === 3) return;
    const now = Date.now();
    if (now >= run.end) {
      advance(run,now);
      save();
      draw();
      if (signedIn && run.stage === 3 && run.draft.trim()) review();
      return true;
    }
    const seconds = Math.ceil((run.end-now)/1000);
    app.querySelector('time').textContent = Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
  }

  app.addEventListener('input', ({target}) => {
    if (!run || tick()) return;
    if (target.matches('textarea')) run.draft = target.value;
    else if (target.dataset.item) {
      if (target.value) run.answers[target.dataset.item] = target.value;
      else delete run.answers[target.dataset.item];
    } else if (target.hasAttribute('data-manual')) {
      run.manual = target.value === '' ? undefined : Number(target.value);
      draw();
    }
    save();
  },{signal});
  app.addEventListener('click', event => {
    const variant = event.target.closest('[data-variant]')?.dataset.variant;
    if (variant && +variant !== selected) {
      choose(+variant);
      return draw();
    }
    const action = event.target.closest('[data-exam]')?.dataset.exam;
    if (!action || tick()) return;
    if (action === 'login') return openProfile();
    if (action === 'audio') return play();
    if (action === 'review' || action === 'score') return review(action === 'score');
    if (action === 'start') {
      run = { stage:0, page:0, end:Date.now()+durations[0]*60000, answers:{}, draft:'', track:0, offset:0 };
    } else if (action === 'reset') {
      if (!confirm(tr('Удалить ответы этой попытки?', 'Antworten dieses Versuchs löschen?', 'Delete this attempt?', 'Видалити відповіді цієї спроби?'))) return;
      run = null;
    } else if (action === 'next') {
      if (!confirm(tr('Завершить блок? Вернуться к нему будет нельзя.', 'Block abschließen? Eine Rückkehr ist nicht möglich.', 'Finish this block? You cannot return to it.', 'Завершити блок? Повернутися до нього буде неможливо.')) || tick()) return;
      run.end = Date.now();
      return tick();
    } else run.page = Number(action);
    save();
    draw();
  },{signal});
  draw();
  const timer = setInterval(tick,500);
  return () => { clearInterval(timer); stop(); controller.abort(); };
}
