import { voteLanguages } from '../vote-languages.mjs';
import { readJson, RequestError, voiceJson } from '../voice/request.mjs';

export async function languageVotes(request, db, requireGoogleAccount) {
  const write = request.method === 'POST';
  if (!write && request.method !== 'GET') throw new RequestError(405, 'invalid');
  const voter = write || request.headers.has('Authorization') ? await requireGoogleAccount(request) : null;
  // Rows are append-only. A duplicate vote never moves a language to the top.
  const counts = db.prepare(`SELECT language, COUNT(*) AS votes,
    MAX(CASE WHEN voter = ? THEN 1 ELSE 0 END) AS voted
    FROM language_votes GROUP BY language ORDER BY MAX(rowid) DESC`).bind(voter);
  if (!write) return voiceJson((await counts.all()).results);
  const { language } = await readJson(request, 128);
  if (!voteLanguages.includes(language)) throw new RequestError(400, 'invalid');
  const insert = db.prepare('INSERT INTO language_votes (language, voter) VALUES (?, ?) ON CONFLICT DO NOTHING')
    .bind(language, voter);
  const [, totals] = await db.batch([insert, counts]);
  return voiceJson(totals.results);
}
