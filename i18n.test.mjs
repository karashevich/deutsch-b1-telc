import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { message, messages, supportedLanguage } from './i18n.mjs';
import { onboarding, voiceOnboarding } from './onboarding.mjs';
import { choiceFiles, languageElementsFile, writingFile } from './exercises.mjs';

const placeholders = text => (text.match(/\{\w+\}/g) ?? []).sort();

test('Ukrainian interface and guides preserve every substitution', () => {
  assert.ok(supportedLanguage('uk'));
  assert.equal(message('uk', 'gap', { number: 31 }), 'Пропуск 31');
  assert.deepEqual(Object.keys(messages.uk).sort(), Object.keys(messages.ru).sort());
  for (const [key, text] of Object.entries(messages.ru)) {
    assert.ok(messages.uk[key].trim(), key);
    assert.deepEqual(placeholders(messages.uk[key]), placeholders(text), key);
  }
  for (const guide of [...Object.values(onboarding), voiceOnboarding]) {
    assert.deepEqual(guide.uk.map(placeholders), guide.ru.map(placeholders));
  }
});

test('each grammar, vocabulary and writing explanation has Ukrainian text', async () => {
  function check(item) {
    if (!item || typeof item !== 'object') return;
    if (item.ru || item.explanationRu) {
      const uk = item.explanationRu ? item.translations.uk : item.uk;
      assert.match(uk, /[а-яіїєґ]/i);
      assert.doesNotMatch(uk, /[ыэёъ]/i);
    }
    Object.values(item).forEach(check);
  }
  for (const file of [choiceFiles['practice-1'], languageElementsFile, writingFile]) {
    check(JSON.parse(await readFile(new URL(file, import.meta.url))));
  }
});
