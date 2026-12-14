import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteFiles } from './site-files.mjs';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webm': 'audio/webm',
};
const directory = new URL('./dist/server/', import.meta.url);
const assetsFile = new URL('browser-assets.mjs', directory);
const assets = await Promise.all(siteFiles.map(async file => {
  const contentType = contentTypes[extname(file)];
  const encoding = contentType === 'audio/webm' ? 'base64' : 'utf8';
  const body = await readFile(new URL(file, import.meta.url), encoding);
  return ['/' + file, { body, contentType }];
}));

await mkdir(directory, { recursive: true });
await writeFile(assetsFile, 'export default new Map(' + JSON.stringify(assets) + ');\n');
try {
  execFileSync('esbuild', [
    'sites/worker.mjs', '--bundle', '--format=esm', '--platform=browser', '--target=es2022',
    '--outfile=' + fileURLToPath(new URL('index.js', directory)),
  ], { cwd: fileURLToPath(new URL('.', import.meta.url)), stdio: 'inherit' });
} finally {
  await rm(assetsFile);
}
