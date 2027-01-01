#!/usr/bin/env node
/**
 * Fails the build if index.html, sw.js, and game.js stamps disagree with STAMP.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const want = fs.readFileSync(path.join(root, 'STAMP'), 'utf8').trim();

function grab(rel, re, label) {
  const text = fs.readFileSync(path.join(root, rel), 'utf8');
  const m = text.match(re);
  if (!m) {
    console.error('FAIL', label, '— stamp pattern missing in', rel);
    process.exit(1);
  }
  return m[1];
}

const found = {
  STAMP: want,
  'js/game.js': grab('js/game.js', /const VER = '(v[^']+)';/, 'game.js VER'),
  'sw.js': grab('sw.js', /const CACHE = 'havens-garden-consolidated-(v[^']+)';/, 'sw.js CACHE'),
  'index.html': grab('index.html', /<small>(v[^<]+)<\/small>/, 'index.html <small>')
};

const bad = Object.entries(found).filter(([, v]) => v !== want);
if (bad.length) {
  console.error('FAIL stamp mismatch — source STAMP =', want);
  for (const [k, v] of Object.entries(found)) {
    console.error(' ', k, '→', v, v === want ? '✓' : '✗');
  }
  console.error('Fix: edit STAMP then run  node scripts/sync-stamp.mjs');
  process.exit(1);
}

console.log('ok stamp', want, '(index.html, sw.js, game.js match)');
