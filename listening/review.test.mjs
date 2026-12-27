import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { listeningExamFiles } from '../exercises.mjs';

for (const file of listeningExamFiles) {
  test(file + ' has multilingual feedback and verbatim excerpts', async () => {
    const { parts } = JSON.parse(await readFile(new URL('../' + file, import.meta.url)));
    for (const { questions, clips, review } of parts) {
      for (const [number] of questions) {
        const clip = clips.length === 1 ? clips[0] : clips.find(c => c.number === number);
        const transcript = clip.lines.map(([, line]) => line).join(' ');
        const item = review[number];
        let offset = 0;
        for (const fragment of item.quote.split(' … ')) {
          const index = transcript.indexOf(fragment, offset);
          assert.ok(fragment && index >= 0, number + ' ' + fragment);
          offset = index + fragment.length;
        }
        for (const lang of ['ru', 'uk', 'en']) {
          for (const key of ['statement', 'explanation', 'quote']) {
            assert.match(item[lang][key], lang !== 'en' ? /[а-я]/i : /[a-z]/i);
          }
        }
      }
    }
  });
}
