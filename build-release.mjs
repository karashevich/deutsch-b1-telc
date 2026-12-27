import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { siteFiles } from './site-files.mjs';

// The host extracts production releases with git archive (see .gitattributes).
// Plain local checkouts have no expanded revision, so fingerprint their files.
async function buildId() {
  const revision = (await readFile(new URL('revision.txt', import.meta.url), 'utf8')).trim();
  if (/^[0-9a-f]{40}$/.test(revision)) return revision.slice(0, 16);
  const hash = createHash('sha256');
  const files = [...siteFiles, 'sites/worker.mjs', 'sites/votes.mjs', 'listening/media.mjs',
    'voice/request.mjs', 'voice/server.mjs', 'voice/writing.mjs', 'feedback/server.mjs',
    'build-release.mjs', 'build-sites.mjs', 'deploy/serve.mjs'];
  for (const file of files.sort()) {
    const bytes = await readFile(new URL(file, import.meta.url));
    hash.update(file + ':' + bytes.length + ':').update(bytes);
  }
  return hash.digest('hex').slice(0, 16);
}

export async function buildRelease() {
  const id = await buildId();
  const html = (await readFile(new URL('index.html', import.meta.url), 'utf8'))
    .replace('data-build=""', 'data-build="' + id + '"')
    .replace('<!-- build -->', ' · ' + id.slice(0, 7))
    .replace('./styles.css"', './styles.css?v=' + id + '"')
    .replace('./app.mjs"', './app.mjs?v=' + id + '"');
  return { html, manifest: JSON.stringify({ id }) };
}
