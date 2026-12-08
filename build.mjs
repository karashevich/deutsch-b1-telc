import { copyFile, mkdir } from 'node:fs/promises';

const files = ['index.html', 'styles.css', 'app.mjs', 'i18n.mjs', 'progress.mjs', 'sprachbausteine-teil-2.json'];
const dist = new URL('./dist/', import.meta.url);

await mkdir(dist, { recursive: true });
await Promise.all(files.map((file) => copyFile(new URL(file, import.meta.url), new URL(file, dist))));
console.log('Static site built in dist/');
