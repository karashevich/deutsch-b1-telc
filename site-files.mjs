import { languageElementsFile, readingFile, writingFile, speakingFiles } from './exercises.mjs';

export const siteFiles = [
  'index.html', 'styles.css', 'app.mjs', 'i18n.mjs', 'progress.mjs', 'exercises.mjs', 'voice/browser.mjs',
  languageElementsFile, readingFile, writingFile, ...speakingFiles,
];
