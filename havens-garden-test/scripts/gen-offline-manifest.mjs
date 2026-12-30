#!/usr/bin/env node
/**
 * Generate assets/offline-manifest.json — every runtime asset the SW must
 * precache so offline play matches online after one online visit.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const OUT = path.join(ASSETS, 'offline-manifest.json');

const SKIP_DIR = new Set([
  'cbn-franz' // import source only; runtime uses cbn-vec library.json
]);
const SKIP_EXT = new Set(['.md', '.sha256', '.txt', '.DS_Store']);
const SKIP_NAME = /^(README|FRANZ|PRODUCTION|TOUCH-V3)/i;

function walk(dir, base = '') {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    if (name === '.' || name === '..') continue;
    if (SKIP_NAME.test(name) && SKIP_EXT.has(path.extname(name))) continue;
    const abs = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      if (SKIP_DIR.has(name)) continue;
      out.push(...walk(abs, rel));
    } else {
      const ext = path.extname(name).toLowerCase();
      if (SKIP_EXT.has(ext)) continue;
      if (name === '.DS_Store' || rel === 'offline-manifest.json') continue;
      // Import notes: gitignored, never shipped, never loaded by the game — each one was a 404.
      if (rel.startsWith('cbn-source/') && ext === '.json') continue;
      out.push('./assets/' + rel.replace(/\\/g, '/'));
    }
  }
  return out;
}

const files = walk(ASSETS).sort();
const payload = {
  ver: 'v0.1.92',
  generated: new Date().toISOString(),
  count: files.length,
  files
};
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2) + '\n');
console.log('wrote', OUT, 'count', files.length);
