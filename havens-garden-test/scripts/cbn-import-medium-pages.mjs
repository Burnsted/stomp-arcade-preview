#!/usr/bin/env node
/**
 * Import Sheet-3 medium CBN pages (page-21 … page-34) into:
 *  - assets/cbn-source/ (ink + regions + json)
 *  - assets/cbn/<stem>.webp (gallery/page preview)
 *  - js/systems.js CBN_PAGES
 *  - js/assets.js CBN_PAGE_STEMS
 *
 * Keeps Sheet 1 (#1–#12 easy+hard) and Sheet 2 (#13–#20) intact.
 * Does not touch Franz / v4-clipart packs.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = process.env.CBN_MEDIUM_SRC
  || '/cursor/stores/self/cbn-medium-14-2026-12-18';
const OUT_SOURCE = path.join(ROOT, 'assets/cbn-source');
const OUT_WEBP = path.join(ROOT, 'assets/cbn');
const SYSTEMS = path.join(ROOT, 'js/systems.js');
const ASSETS = path.join(ROOT, 'js/assets.js');

const STEMS = [
  'page-21-snail-medium',
  'page-22-collection-jars-medium',
  'page-23-ant-medium',
  'page-24-garden-gate-medium',
  'page-25-treehouse-medium',
  'page-26-picnic-medium',
  'page-27-garden-worm-medium',
  'page-28-turtle-medium',
  'page-29-owl-medium',
  'page-30-flower-cart-medium',
  'page-31-cow-medium',
  'page-32-red-barn-medium',
  'page-33-horse-medium',
  'page-34-baby-chick-medium'
];

function titleCase(s) {
  return String(s || '')
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function subjectFromStem(stem) {
  // page-21-snail-medium → snail
  return stem.replace(/^page-\d+-/, '').replace(/-medium$/, '');
}

function pageToSystemsEntry(raw, stem) {
  const w = raw.width | 0;
  const h = raw.height | 0;
  const subject = raw.subject || subjectFromStem(stem);
  const subjectIndex = raw.page | 0;
  const key = {};
  const palette = {};
  Object.keys(raw.palette || {}).forEach((n) => {
    const hex = raw.palette[n].hex || raw.palette[n];
    key[String(n)] = hex;
    palette[String(n)] = hex;
  });
  const regionColor = {};
  const regions = (raw.regions || []).map((r) => {
    const tid = String(r.target_id != null ? r.target_id : r.id);
    const n = r.color_number | 0;
    regionColor[tid] = n;
    const rr = Math.max(4, Number(r.r) || 8);
    const cx = Number(r.cx != null ? r.cx : r.x) || 0;
    const cy = Number(r.cy != null ? r.cy : r.y) || 0;
    return {
      id: tid,
      n,
      hex: r.color_hex || key[String(n)] || '#cccccc',
      x: cx / w,
      y: cy / h,
      w: Math.min(0.45, (rr * 2.2) / w),
      h: Math.min(0.45, (rr * 2.2) / h),
      shape: 'ellipse',
      prefilled: false
    };
  });
  return {
    id: stem,
    stem,
    title: titleCase(subject) + ' · Medium',
    subject,
    subjectIndex,
    difficulty: 'medium',
    colors: Object.keys(palette).length,
    targetCount: raw.target_count || regions.length,
    key,
    palette,
    regionColor,
    regions
  };
}

function optimizePng(buf) {
  // Optional sharp/pngquant — fall back to original bytes
  return buf;
}

async function makeWebpFromInk(inkPath, outPath) {
  const require = createRequire(import.meta.url);
  let sharp;
  try { sharp = require('sharp'); } catch (_) { sharp = null; }
  if (sharp) {
    const ink = sharp(inkPath).ensureAlpha();
    const meta = await ink.metadata();
    const w = meta.width || 585;
    const h = meta.height || 1266;
    const white = Buffer.from([255, 255, 255, 255]);
    await sharp({
      create: { width: w, height: h, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } }
    })
      .composite([{ input: await ink.png().toBuffer() }])
      .webp({ quality: 72, alphaQuality: 80 })
      .toFile(outPath);
    return;
  }
  // Pillow via python fallback
  const { spawnSync } = await import('child_process');
  const py = `
from PIL import Image
ink = Image.open(${JSON.stringify(inkPath)}).convert('RGBA')
bg = Image.new('RGBA', ink.size, (255,255,255,255))
bg.alpha_composite(ink)
bg.convert('RGB').save(${JSON.stringify(outPath)}, 'WEBP', quality=72, method=6)
print('webp', ink.size)
`;
  const r = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout || 'webp failed');
}

function patchSystems(pages) {
  let src = fs.readFileSync(SYSTEMS, 'utf8');
  const re = /const CBN_PAGES = \[[\s\S]*?\];/;
  if (!re.test(src)) throw new Error('CBN_PAGES not found in systems.js');
  const json = JSON.stringify(pages);
  src = src.replace(re, 'const CBN_PAGES = ' + json + ';');
  fs.writeFileSync(SYSTEMS, src);
}

function patchAssetsStems(stems) {
  let src = fs.readFileSync(ASSETS, 'utf8');
  const re = /const CBN_PAGE_STEMS = \[[\s\S]*?\];/;
  if (!re.test(src)) throw new Error('CBN_PAGE_STEMS not found');
  const body = stems.map((s) => "  '" + s + "'").join(',\n');
  src = src.replace(re, 'const CBN_PAGE_STEMS = [\n' + body + '\n];');
  fs.writeFileSync(ASSETS, src);
}

function loadExistingPages() {
  const src = fs.readFileSync(SYSTEMS, 'utf8');
  const m = src.match(/const CBN_PAGES = (\[[\s\S]*?\]);/);
  if (!m) throw new Error('cannot parse CBN_PAGES');
  return JSON.parse(m[1]);
}

fs.mkdirSync(OUT_SOURCE, { recursive: true });
fs.mkdirSync(OUT_WEBP, { recursive: true });

const existing = loadExistingPages().filter((p) => p.difficulty !== 'medium');
const keptIds = new Set(existing.map((p) => p.id));
const mediumPages = [];

for (const stem of STEMS) {
  const jsonPath = path.join(SRC_DIR, stem + '.json');
  const inkPath = path.join(SRC_DIR, stem + '-ink.png');
  const maskPath = path.join(SRC_DIR, stem + '-regions.png');
  if (!fs.existsSync(jsonPath) || !fs.existsSync(inkPath) || !fs.existsSync(maskPath)) {
    throw new Error('Missing pack files for ' + stem);
  }
  fs.copyFileSync(jsonPath, path.join(OUT_SOURCE, stem + '.json'));
  fs.copyFileSync(inkPath, path.join(OUT_SOURCE, stem + '-ink.png'));
  fs.copyFileSync(maskPath, path.join(OUT_SOURCE, stem + '-regions.png'));

  // Compress ink/regions lightly with pillow if available
  const { spawnSync } = await import('child_process');
  spawnSync('python3', ['-c', `
from PIL import Image
from pathlib import Path
import io
for name in [${JSON.stringify(stem + '-ink.png')}, ${JSON.stringify(stem + '-regions.png')}]:
  p = Path(${JSON.stringify(OUT_SOURCE)}) / name
  im = Image.open(p)
  if 'regions' in name:
    # Keep 16-bit / mode; just recompress
    im.save(p, optimize=True, compress_level=9)
  else:
    im = im.convert('RGBA')
    # mild downscale if huge
    w,h = im.size
    maxd = 720
    if max(w,h) > maxd:
      s = maxd / max(w,h)
      im = im.resize((max(1,int(w*s)), max(1,int(h*s))), Image.Resampling.LANCZOS)
    buf=io.BytesIO(); im.save(buf,'PNG',optimize=True,compress_level=9)
    try:
      q=im.quantize(colors=192, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
      b2=io.BytesIO(); q.save(b2,'PNG',optimize=True,compress_level=9)
      data = b2.getvalue() if len(b2.getvalue()) < len(buf.getvalue()) else buf.getvalue()
    except Exception:
      data = buf.getvalue()
    p.write_bytes(data)
print('optimized', name)
`], { encoding: 'utf8' });

  await makeWebpFromInk(path.join(OUT_SOURCE, stem + '-ink.png'), path.join(OUT_WEBP, stem + '.webp'));
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const entry = pageToSystemsEntry(raw, stem);
  if (keptIds.has(entry.id)) {
    // replace
  }
  mediumPages.push(entry);
  console.log('imported', stem, 'targets', entry.targetCount, 'colors', entry.colors);
}

const merged = existing.concat(mediumPages);
patchSystems(merged);

// Keep prior stem order: extra-easy, easy sheet1, hard sheet1, then medium
const priorStems = [
  'page-13-one-daisy',
  'page-14-one-honey-jar',
  'page-15-simple-bee',
  'page-16-simple-butterfly',
  'page-17-simple-ladybug',
  'page-18-watering-can',
  'page-19-small-hive',
  'page-20-one-tulip',
  'page-01-bee-close-easy',
  'page-02-bees-and-flowers-easy',
  'page-03-ladybug-daisy-easy',
  'page-04-butterfly-sunflower-easy',
  'page-05-grasshopper-grass-easy',
  'page-06-hive-close-easy',
  'page-07-honey-jars-easy',
  'page-08-flower-basket-easy',
  'page-09-watering-can-tulips-easy',
  'page-10-greenhouse-rows-easy',
  'page-11-meadow-path-easy',
  'page-12-bug-net-flowers-easy',
  'page-01-bee-close-hard',
  'page-02-bees-and-flowers-hard',
  'page-03-ladybug-daisy-hard',
  'page-04-butterfly-sunflower-hard',
  'page-05-grasshopper-grass-hard',
  'page-06-hive-close-hard',
  'page-07-honey-jars-hard',
  'page-08-flower-basket-hard',
  'page-09-watering-can-tulips-hard',
  'page-10-greenhouse-rows-hard',
  'page-11-meadow-path-hard',
  'page-12-bug-net-flowers-hard',
  ...STEMS
];
patchAssetsStems(priorStems);

const clean = merged.filter((p) => p.difficulty !== 'hard');
console.log(JSON.stringify({
  totalPages: merged.length,
  cleanPages: clean.length,
  byDiff: merged.reduce((a, p) => { a[p.difficulty] = (a[p.difficulty] || 0) + 1; return a; }, {}),
  medium: mediumPages.map((p) => p.id)
}, null, 2));
