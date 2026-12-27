import { voteLanguages } from '../vote-languages.mjs';

// The shared API returns totals only. Keep the order of observed increases
// for this server process, without retaining any per-account data.
export function createVoteOrder() {
  const counts = new Map();
  let recent = [];
  let initialized = false;
  return rows => {
    const visible = rows.filter(row => voteLanguages.includes(row.language));
    for (const { language, votes } of visible) {
      if (votes <= (counts.get(language) ?? 0)) continue;
      counts.set(language, votes);
      if (initialized) recent = [language, ...recent.filter(code => code !== language)];
    }
    initialized = true;
    return visible.map(row => ({ ...row, recent: recent.indexOf(row.language) }))
      .sort((a, b) => (a.recent < 0 ? Infinity : a.recent) - (b.recent < 0 ? Infinity : b.recent));
  };
}
