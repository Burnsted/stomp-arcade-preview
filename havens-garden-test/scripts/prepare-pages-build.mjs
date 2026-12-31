#!/usr/bin/env node
/**
 * Prepare a static folder for https://burnsted.github.io/stomp-arcade-preview/havens-garden/
 * Relative paths only — ready to drop into stomp-arcade-preview/havens-garden/.
 * Does NOT push or deploy.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const OUT = path.join(ART, 'havens-garden-pages-build');
const ZIP = path.join(ART, 'havens-garden-pages-build.zip');

const SKIP = new Set([
  'node_modules', 'test-evidence', 'tests', 'art-ref', 'playwright.config.js',
  'package.json', 'package-lock.json', '.git'
]);

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (SKIP.has(name)) continue;
    if (name.startsWith('.')) continue;
    const from = path.join(src, name);
    const to = path.join(dest, name);
    const st = fs.statSync(from);
    if (st.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(ART, { recursive: true });
copyDir(ROOT, OUT);

/** Abort if the staged folder is incomplete (empty publish wiped TEST once). */
function assertPublishReady(dir) {
  const indexPath = path.join(dir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    console.error('PUBLISH GUARD: staged folder missing index.html — abort');
    process.exit(1);
  }
  const fileCount = execSync(`find "${dir}" -type f | wc -l`).toString().trim();
  const n = parseInt(fileCount, 10) || 0;
  if (n < 100) {
    console.error('PUBLISH GUARD: staged folder has only ' + n + ' files (need ≥100) — abort');
    process.exit(1);
  }
  return n;
}

const stagedFiles = assertPublishReady(OUT);

// Sanity: relative entry points
const index = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
if (/href="https?:\/\/(?!burnsted\.github\.io)/.test(index) && /fonts\.google/.test(index)) {
  console.error('index.html still references outside fonts');
  process.exit(1);
}
if (!/noindex/.test(index)) {
  console.error('missing robots noindex meta');
  process.exit(1);
}
if (!fs.existsSync(path.join(OUT, 'robots.txt'))) {
  console.error('missing robots.txt');
  process.exit(1);
}
if (!fs.existsSync(path.join(OUT, 'assets/share/havens-garden-qr.png'))) {
  console.error('missing QR asset');
  process.exit(1);
}

/** Ted 184/185: Flower Run upright geometry + goal bar clear of banner + no cart chip. */
try {
  console.log('Running Flower Run visreg…');
  execSync(`node "${path.join(ROOT, 'scripts/flower-run-visreg.mjs')}" "${ROOT}"`, {
    stdio: 'inherit', cwd: ROOT
  });
} catch (e) {
  console.error('PUBLISH GUARD: Flower Run visreg failed — abort');
  process.exit(1);
}

fs.rmSync(ZIP, { force: true });
execSync(`cd "${ART}" && zip -rq havens-garden-pages-build.zip havens-garden-pages-build`, { stdio: 'inherit' });

const man = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.webmanifest'), 'utf8'));
console.log(JSON.stringify({
  out: OUT,
  zip: ZIP,
  name: man.name,
  short_name: man.short_name,
  display: man.display,
  files: String(stagedFiles)
}, null, 2));
