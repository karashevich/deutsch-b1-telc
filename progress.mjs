export const STORAGE_KEY = 'deutsch-b1-sprachbausteine-v1';

export function emptyProgress() {
  return { active: null, exercises: {}, mistakes: {} };
}

export function assignWord(answers, number, word) {
  const next = { ...answers };
  for (const [gap, selected] of Object.entries(next)) {
    if (selected === word) delete next[gap];
  }
  if (word) next[number] = word;
  else delete next[number];
  return next;
}

export function recordAttempt(progress, exercise, answers) {
  let score = 0;
  for (const gap of exercise.questions ?? exercise.gaps) {
    const chosen = answers[gap.number];
    if (chosen === gap.answer.toLowerCase()) {
      score += 1;
    } else {
      const key = `${exercise.id}:${gap.number}`;
      const previous = progress.mistakes[key];
      progress.mistakes[key] = {
        exerciseId: exercise.id,
        number: gap.number,
        wrongWord: chosen,
        count: (previous?.count ?? 0) + 1,
        pending: true,
      };
    }
  }
  const attempt = progress.exercises[exercise.id];
  progress.exercises[exercise.id] = {
    answers,
    result: score,
    best: Math.max(attempt?.best ?? 0, score),
  };
  return score;
}

export function recordReview(mistake, gap, chosen) {
  const correct = chosen === gap.answer.toLowerCase();
  mistake.pending = !correct;
  if (!correct) {
    mistake.count += 1;
    mistake.wrongWord = chosen;
  }
  return correct;
}
