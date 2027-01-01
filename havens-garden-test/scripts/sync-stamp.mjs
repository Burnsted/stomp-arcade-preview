#!/usr/bin/env node
/**
 * One stamp source: arcade/havens-garden/STAMP
 * Writes the same string into index.html <small>, sw.js CACHE, and game.js VER.
 * Run after editing STAMP:  node scripts/sync-stamp.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stampPath = path.join(root, 'STAMP');
const stamp = fs.readFileSync(stampPath, 'utf8').trim();
if (!/^v\d+\.\d+\.\d+(-[a-z0-9]+)?$/i.test(stamp)) {
  console.error('STAMP must look like v0.1.142-howto, got:', JSON.stringify(stamp));
  process.exit(1);
}

function rewrite(rel, re, next) {
  const fp = path.join(root, rel);
  const before = fs.readFileSync(fp, 'utf8');
  if (!re.test(before)) {
    console.error('No stamp pattern matched in', rel);
    process.exit(1);
  }
  const after = before.replace(re, next);
  if (after !== before) fs.writeFileSync(fp, after);
  console.log(after === before ? 'ok' : 'synced', rel, '→', stamp);
}

rewrite('js/game.js', /const VER = 'v[^']+';/, `const VER = '${stamp}';`);
rewrite('sw.js', /const CACHE = 'havens-garden-consolidated-v[^']+';/,
  `const CACHE = 'havens-garden-consolidated-${stamp}';`);
rewrite('index.html', /<small>v[^<]+<\/small>/, `<small>${stamp}</small>`);

console.log('ok', stamp);
