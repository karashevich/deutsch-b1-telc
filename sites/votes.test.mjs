import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { languageVotes } from './votes.mjs';
import { RequestError } from '../voice/request.mjs';

test('only authenticated accounts vote, once per language, with public aggregate counts', async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_language_votes.sql', import.meta.url), 'utf8'));
  const db = {
    prepare: sql => ({ bind: (...args) => ({ all: () => ({ results: sqlite.prepare(sql).all(...args) }) }) }),
    batch: statements => statements.map(statement => statement.all()),
  };
  async function poll(user, language) {
    const headers = { 'Content-Type': 'application/json' };
    if (user) headers.Authorization = user;
    const request = new Request('https://example.org/api/language-votes', {
      headers, method: language ? 'POST' : 'GET', body: language ? JSON.stringify({ language }) : undefined,
    });
    const result = await languageVotes(request, db, req => {
      if (!req.headers.has('Authorization')) throw new RequestError(401, 'login');
      return req.headers.get('Authorization');
    });
    return result.json();
  }
  await assert.rejects(poll(null, 'pl'), { status: 401 });
  for (const lang of ['en', 'uk', 'ru', 'de', 'xyz']) await assert.rejects(poll('first', lang), { status: 400 });
  assert.deepEqual(await poll(), []);
  await poll('first', 'pl');
  assert.deepEqual(await poll('first', 'pl'), [{ language: 'pl', votes: 1, voted: 1 }]);
  await poll('second', 'pl');
  await poll('second', 'es');
  assert.deepEqual(await poll(), [{ language: 'pl', votes: 2, voted: 0 }, { language: 'es', votes: 1, voted: 0 }]);
  assert.deepEqual((await poll('first')).map(row => row.voted), [1, 0]);
  sqlite.close();
});
