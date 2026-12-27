import { readingRu } from './exam-reading-ru.mjs';
import { rulesRu } from './exam-rules-ru.mjs';
import { readingUk } from './exam-reading-uk.mjs';
import { rulesUk } from './exam-rules-uk.mjs';
import * as original from './exam-data.mjs';
import { readings } from './exam-reading.mjs';
import { languages, originalRules } from './exam-language.mjs';

export const exams = [
  { ...original, rules: originalRules },
  ...readings.map((reading, i) => ({ ...reading, ...languages[i] })),
].map((exam, i) => ({
  ...exam,
  readingByLanguage: { ru: readingRu[i], uk: readingUk[i] },
  rulesByLanguage: { ru: rulesRu[i], uk: rulesUk[i] },
  listeningId: 'exam-' + (5 + i),
}));

const index = key => key.charCodeAt(0) - 97;

function gapSentence(exam, number) {
  const text = number <= 30 ? exam.grammar : exam.vocabulary;
  const sentence = text.split(/(?<=[.!?])\s+|\n\n/).find(s => s.includes('[' + number + ']'));
  return sentence.replace(/\[(\d+)\]/g, (_, n) => {
    if (+n === number) return '___';
    const words = n <= 30 ? exam.choices[n - 21] : exam.bank;
    return words[index(exam.keys[n <= 30 ? 0 : 1][(n - 21) % 10])];
  });
}

export function explanation(exam, listening, n, language) {
  if (n <= 20) {
    const row = n <= 5 ? exam.stories[n - 1]
      : n <= 10 ? exam.details[n - 6] : exam.situations[n - 11];
    return {
      prompt: row[0],
      options: n <= 5 ? exam.headings : n <= 10 ? row[1] : exam.ads,
      why: exam.readingByLanguage[language]?.[n - 1] ?? exam.readingNotes?.[n - 1] ?? row.at(-1),
    };
  }
  if (n <= 40) return {
    prompt: gapSentence(exam, n), options: n <= 30 ? exam.choices[n - 21] : exam.bank,
    why: (exam.rulesByLanguage[language] ?? exam.rules)[n - 21],
  };
  const part = listening.parts[n <= 45 ? 0 : n <= 55 ? 1 : 2];
  const [,prompt,,reason] = part.questions.find(([number]) => number === n);
  const review = part.review[n];
  return { prompt, quote: review.quote, why: review[language]?.explanation ?? reason };
}
