import { copyFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

import { siteFiles } from './site-files.mjs';

const dist = new URL('./dist/', import.meta.url);

await Promise.all(siteFiles.map(async (file) => {
  await mkdir(new URL(dirname(file) + '/', dist), { recursive: true });
  await copyFile(new URL(file, import.meta.url), new URL(file, dist));
}));
console.log('Static site built in dist/');
