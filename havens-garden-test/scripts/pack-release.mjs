#!/usr/bin/env node
/**
 * Copy only what the game needs to run into one folder (default: ./release).
 * Leaves out test pictures, tests, notes and import sources, which are most of the repository's size.
 *   node scripts/pack-release.mjs [out-folder]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'release'));
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) {
  console.error('Folder is not empty, choose another: ' + OUT);
  process.exit(1);
}

const art = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/offline-manifest.json'), 'utf8')).files;
const files = new Set(['index.html', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'assets/offline-manifest.json']);
fs.readdirSync(path.join(ROOT, 'js')).forEach((f) => files.add('js/' + f));
art.forEach((f) => files.add(f.replace(/^\.\//, '')));
// Everything the service worker saves up front must be there too
[...fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').matchAll(/'\.\/([^']+\.\w+)'/g)].forEach((m) => files.add(m[1]));

let bytes = 0;
const missing = [];
files.forEach((f) => {
  const from = path.join(ROOT, f);
  if (!fs.existsSync(from)) { missing.push(f); return; }
  const to = path.join(OUT, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  bytes += fs.statSync(to).size;
});
console.log(`${files.size - missing.length} files, ${(bytes / 1e6).toFixed(1)} MB in ${OUT}`);
if (missing.length) { console.error('Missing:\n' + missing.join('\n')); process.exit(1); }
