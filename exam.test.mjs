import test from 'node:test';
import assert from 'node:assert/strict';
import listening from './data/listening/exam-5.json' with { type: 'json' };
import { advance, scoreExam } from './exam.mjs';
import { bank, choices, keys, letter } from './exam-data.mjs';

import { readFile } from 'node:fs/promises';
import { exams, explanation } from './exams.mjs';
import { siteFiles } from './site-files.mjs';

test('one shared reading deadline, then listening and writing without a break', () => {
  const minute = 60000;
  const run = { stage:0, page:4, end:90*minute };
  advance(run,90*minute-1);
  assert.equal(run.page,4);
  advance(run,90*minute);
  assert.deepEqual(run,{stage:1,page:5,end:120*minute});
  advance(run,121*minute);
  assert.equal(run.stage,2);
  assert.equal(run.end,150*minute);
  advance(run,150*minute);
  assert.equal(run.stage,3);
  const sleeping = { stage:0, end:90*minute };
  advance(sleeping,151*minute);
  assert.equal(sleeping.stage,3);
});

test('60 items with telc weights, including blank answers and false statements', () => {
  const blank = scoreExam(listening,{});
  assert.ok(blank.every(part => part.score === 0));
  const rows = blank.flatMap(part => part.rows);
  assert.deepEqual(rows.map(row => row.number), Array.from({length:60},(_,i) => i+1));
  const answers = Object.fromEntries(rows.map(row => [row.number,row.key]));
  const parts = scoreExam(listening,answers);
  assert.deepEqual(parts.map(p => p.score),[25,25,25,15,15,25,25,25]);
  delete answers[11];
  answers[25] = 'a';
  answers[41] = 'false';
  assert.equal(scoreExam(listening,answers).reduce((sum,p) => sum+p.score,0),171);
});

test('language keys match the supplied words and the email has four prompts', () => {
  const words = (key,options) => Array.from(key,(k,i) => options(i)[k.charCodeAt(0)-97]).join(' ');
  assert.equal(words(keys[0],i=>choices[i]),'die an unserem als bevor mich eingeladen obwohl zu dem');
  assert.equal(words(keys[1],()=>bank),'für noch beginnt nämlich ob falls zum deshalb ausstellen Voraus');
  assert.equal(letter.points.length,4);
});

test('six distinct papers have complete keys, contextual explanations and audio', async () => {
  for (const field of ['article','grammar','vocabulary','listeningId']) {
    assert.equal(new Set(exams.map(exam => exam[field])).size, 6);
  }
  for (const [i, exam] of exams.entries()) {
    assert.equal(exam.letter.id, 'exam-0' + (i + 1) + '-letter');
    assert.equal(exam.letter.points.length, 4);
    assert.equal(new Set(exam.keys[1]).size, 10);
    const path = 'data/listening/' + exam.listeningId;
    const audio = JSON.parse(await readFile(path + '.json', 'utf8'));
    for (const part of [1,2,3]) {
      const file = path + '-part-' + part + '.webm';
      assert.ok(siteFiles.includes(file));
      assert.ok((await readFile(file)).length > 100000);
    }
    const rows = scoreExam(audio, {}, exam).flatMap(part => part.rows);
    assert.equal(rows.length, 60);
    const answers = {};
    for (const { number, key } of rows) {
      answers[number] = key;
      for (const language of ['ru','uk','de','en']) {
        const {prompt, options, quote, why} = explanation(exam, audio, number, language);
        assert.ok(prompt && why, exam.letter.id + ' ' + number);
        if (language === 'ru' || language === 'uk') assert.match(why, /[а-яё]/i);
        if (number <= 40 && key !== 'x') assert.ok(options[key.charCodeAt(0)-97]);
        if (number > 20 && number <= 40) {
          assert.match(prompt, /___/);
          assert.doesNotMatch(prompt, /\[\d+\]/);
        }
        if (number > 40) assert.ok(quote);
      }
    }
    assert.deepEqual(scoreExam(audio, answers, exam).map(p => p.score), [25,25,25,15,15,25,25,25]);
  }
});
