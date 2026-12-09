export const languageElementsFile = 'data/language-elements/language-elements-part-2.json';
export const readingFile = 'data/reading/reading-part-2.json';
export const writingFile = 'data/writing/writing.json';
export const speakingFiles = [
  'data/speaking/speaking-part-1.json',
  'data/speaking/speaking-part-2.json',
  'data/speaking/speaking-part-3.json',
];

export function speakingExercisesFrom({ defaults, exercises }, part) {
  return exercises.map(exercise => ({ ...defaults, ...exercise, part }));
}
