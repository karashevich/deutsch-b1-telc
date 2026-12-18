export const languageElementsFile = 'data/language-elements/language-elements-part-2.json';
export const readingFile = 'data/reading/reading-part-2.json';
export const choiceFiles = {
  'lesen-1': 'data/reading/reading-part-1.json',
  lesen: readingFile,
  'lesen-3': 'data/reading/reading-part-3.json',
  'practice-1': 'data/language-elements/language-elements-part-1.json',
};
export const writingFile = 'data/writing/writing.json';
export const listeningExamFiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(number => `data/listening/exam-${number}.json`);
export const listeningAudioFiles = listeningExamFiles.flatMap(file =>
  [1, 2, 3].map(part => file.replace('.json', `-part-${part}.webm`)));
export const speakingFiles = [
  'data/speaking/speaking-part-1.json',
  'data/speaking/speaking-part-2.json',
  'data/speaking/speaking-part-3.json',
];

export function speakingExercisesFrom({ defaults, exercises }, part) {
  return exercises.map(exercise => ({ ...defaults, ...exercise, part }));
}
