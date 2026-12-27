import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteFiles } from './site-files.mjs';
import { buildRelease } from './build-release.mjs';

const { html, manifest } = await buildRelease();

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webm': 'audio/webm',
};
const forNode = process.argv.includes('--node-assets');
const directory = new URL('./dist/server/', import.meta.url);
const assetsFile = new URL('browser-assets.mjs', directory);
await mkdir(directory, { recursive: true });

async function compactAudio(source) {
  // Write to a seekable file so browsers get the duration and cue index.
  const target = new URL(source.pathname.split('/').at(-1), directory);
  try {
    execFileSync('ffmpeg', [
      '-v', 'error', '-y', '-i', fileURLToPath(source), '-c:a', 'libopus', '-application', 'voip',
      '-b:a', '13k', '-frame_duration', '60', fileURLToPath(target),
    ]);
    return await readFile(target, 'base64');
  } finally {
    await rm(target, { force: true });
  }
}

const assets = await Promise.all(siteFiles.map(async file => {
  const contentType = contentTypes[extname(file)];
  const encoding = contentType === 'audio/webm' ? 'base64' : 'utf8';
  const source = new URL(file, import.meta.url);
  // Keep the embedded Worker below 10 MiB compressed. Only the four
  // legacy practice sets need smaller copies. Keep mock exams untouched.
  const body = file === 'index.html' ? html : !forNode && /^data\/listening\/exam-[1-4]-part-\d\.webm$/.test(file)
    ? await compactAudio(source)
    : await readFile(source, encoding);
  return ['/' + file, { body, contentType }];
}));

assets.push(['/build.json', { body: manifest, contentType: contentTypes['.json'] }]);
await writeFile(assetsFile, 'export default new Map(' + JSON.stringify(assets) + ');\n');
if (forNode) process.exit(0);
try {
  execFileSync('esbuild', [
    'sites/worker.mjs', '--bundle', '--format=esm', '--platform=browser', '--target=es2022',
    '--outfile=' + fileURLToPath(new URL('index.js', directory)),
  ], { cwd: fileURLToPath(new URL('.', import.meta.url)), stdio: 'inherit' });
} finally {
  await rm(assetsFile);
}
