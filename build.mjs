import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { siteFiles } from './site-files.mjs';
import { buildRelease } from './build-release.mjs';

const { html, manifest } = await buildRelease();

const dist = new URL('./dist/', import.meta.url);

await Promise.all(siteFiles.map(async (file) => {
  await mkdir(new URL(dirname(file) + '/', dist), { recursive: true });
  if (file === 'index.html') return writeFile(new URL(file, dist), html);
  await copyFile(new URL(file, import.meta.url), new URL(file, dist));
}));
await writeFile(new URL('build.json', dist), manifest);
console.log('Static site built in dist/');
