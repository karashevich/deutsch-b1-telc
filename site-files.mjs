import { choiceFiles, languageElementsFile, writingFile, speakingFiles, listeningExamFiles, listeningAudioFiles } from './exercises.mjs';

export const siteFiles = [
  'index.html', 'rechtliches.html', 'router-auth.mjs', 'router-callback.html', 'router-callback.mjs', 'styles.css', 'bretzel-b1.svg', 'app.mjs', 'updates.mjs', 'vote-languages.mjs', 'language-poll.mjs', 'feedback/browser.mjs', 'feedback/capture.mjs', 'feedback/vendor/html2canvas.mjs', 'analytics.mjs', 'exam.mjs', 'exam-data.mjs', 'exams.mjs', 'exam-rules-ru.mjs', 'exam-rules-uk.mjs', 'exam-reading-uk.mjs', 'exam-reading.mjs', 'exam-reading-ru.mjs', 'exam-language.mjs', 'theory.mjs', 'i18n.mjs', 'onboarding.mjs', 'progress.mjs', 'exercises.mjs', 'google-profile.mjs',
  'firebase-config.mjs', 'listening/browser.mjs', 'voice/browser.mjs', 'voice/voices.mjs',
  ...Object.values(choiceFiles), languageElementsFile, writingFile, ...speakingFiles, ...listeningExamFiles, ...listeningAudioFiles,
];
