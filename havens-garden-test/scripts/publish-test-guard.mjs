#!/usr/bin/env node
/**
 * Guard before copying a prepared build into stomp-arcade-preview/havens-garden-test/.
 * Aborts if the staged folder is missing index.html or has fewer than 100 files.
 * Usage: node scripts/publish-test-guard.mjs [stagedDir]
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const dir = path.resolve(process.argv[2] || '/opt/cursor/artifacts/havens-garden-pages-build');
const indexPath = path.join(dir, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('PUBLISH GUARD: missing index.html in', dir);
  process.exit(1);
}
const n = parseInt(execSync(`find "${dir}" -type f | wc -l`).toString().trim(), 10) || 0;
if (n < 100) {
  console.error('PUBLISH GUARD: only', n, 'files in', dir, '(need ≥100) — abort');
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, dir, files: n, index: true }, null, 2));
