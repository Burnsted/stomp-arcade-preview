#!/usr/bin/env node
/**
 * Import Franz CBN pictures into the compact lazy library.
 *
 * Franz package layout (per picture):
 *   assets/cbn-franz/<id>/
 *     picture.svg   — viewBox="0 0 1000 1000", closed <path data-n="N" d="…"/>
 *     palette.json  — map { "1":"#FFD400", … } or Franz [ {n,hex,name}, … ] (6–12, 1-based)
 *     labels.json   — OPTIONAL number placements, one point per region (see loadLabels)
 *     lineart.png   — pure B/W preview for the gallery picker (preferred when present)
 *     thumb.png     — colored reference (optional; used as gallery thumb if no lineart)
 *
 * Validates:
 *   - every path has data-n
 *   - palette covers all n used
 *   - approx bbox ≥ 40×40, or long-thin stems (min≥28, max≥120, area≥1600)
 *   - 6–12 palette colors
 *   - labels (if present): one {n,x,y} per region path, n matches path data-n, in viewBox
 *
 * Compacts into assets/cbn-vec/library.json (paths + optional lbl coords; thumbs lazy by id).
 *
 * SHIP RULE (Ted): never keep PLACEHOLDER / procedural pics in the library.
 * Empty gallery ("New pictures coming") until Franz packs land. One commit drop-in:
 *   mkdir assets/cbn-franz/<id> && add picture.svg + palette.json (+ labels.json, thumb.png)
 *   npm run cbn:import
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FRANZ = path.join(ROOT, 'assets/cbn-franz');
const OUT = path.join(ROOT, 'assets/cbn-vec');
const MIN_BOX = 40;
/** Long thin stems (flower stalks) may be narrower than MIN_BOX if still tap-able. */
const MIN_THIN = 28;
const MIN_LONG = 120;
const MIN_AREA = MIN_BOX * MIN_BOX;
const LIB_PATH = path.join(OUT, 'library.json');

function regionTooSmall(b) {
  if (b.w >= MIN_BOX && b.h >= MIN_BOX) return false;
  const mn = Math.min(b.w, b.h);
  const mx = Math.max(b.w, b.h);
  if (mn >= MIN_THIN && mx >= MIN_LONG && b.w * b.h >= MIN_AREA) return false;
  return true;
}

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(FRANZ, { recursive: true });

function attr(attrs, name) {
  const m = attrs.match(new RegExp('\\b' + name + '=["\']([^"\']*)["\']', 'i'));
  return m ? m[1] : null;
}

/** Compact SVG path data so library.json stays under the gzip budget. */
function compactPath(d) {
  let s = String(d || '').replace(/,/g, ' ');
  // Round floats to nearest int (viewBox is 1000×1000; sub-pixel noise is not needed)
  s = s.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n))));
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/ ([MmLlHhVvCcSsQqTtAaZz])/g, '$1');
  s = s.replace(/([MmLlHhVvCcSsQqTtAaZz]) /g, '$1');
  return s;
}

/**
 * Region paths (data-n) are fillable.
 * Non-region paths are Franz ink. `outline-*` duplicates region borders and are
 * omitted from the library — the runtime strokes regions at Franz lineart weight
 * instead (keeps gzip under budget). Extra strokes (antennae, legs, smiles,
 * pupils, midribs, …) are kept. Compact ink row: [d, sw, strokeHex|'', fillHex|'']
 */
function parseSvgPaths(svgText) {
  const paths = [];
  const ink = [];
  let outlineSkipped = 0;
  let inkStrokeW = 0;
  const re = /<path\b([^>]*)\/?>/gi;
  let m;
  while ((m = re.exec(svgText))) {
    const attrs = m[1];
    const nMatch = attrs.match(/\bdata-n=["']?(\d+)["']?/i);
    const dMatch = attrs.match(/\bd=["']([^"']+)["']/i);
    if (!dMatch) {
      if (nMatch) throw new Error('path missing d');
      continue;
    }
    const d = compactPath(dMatch[1]);
    if (nMatch) {
      paths.push({ n: Number(nMatch[1]), d, id: attr(attrs, 'id') || '' });
      continue;
    }
    const id = attr(attrs, 'id') || '';
    const fillRaw = attr(attrs, 'fill');
    const strokeRaw = attr(attrs, 'stroke');
    const swRaw = attr(attrs, 'stroke-width');
    const fill = (!fillRaw || fillRaw === 'none') ? '' : fillRaw;
    const stroke = (!strokeRaw || strokeRaw === 'none') ? '' : strokeRaw;
    const sw = stroke ? Math.max(0, Number(swRaw) || 0) : 0;
    if (!fill && !stroke) continue; // invisible
    // Region border clones — runtime draws these via region stroke
    if (/^outline-/i.test(id)) {
      outlineSkipped++;
      if (sw > inkStrokeW) inkStrokeW = sw;
      continue;
    }
    ink.push([d, +sw.toFixed(2), stroke, fill]);
  }
  return { paths, ink, outlineSkipped, inkStrokeW: inkStrokeW || 12 };
}

/** Rough bbox from path commands (M/L/H/V/C/Q/A/Z). Good enough for min-size gate. */
function approxBBox(d) {
  let x = 0, y = 0, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const mark = (px, py) => {
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    minX = Math.min(minX, px); minY = Math.min(minY, py);
    maxX = Math.max(maxX, px); maxY = Math.max(maxY, py);
  };
  const tokens = d.replace(/,/g, ' ').match(/[MmLlHhVvCcSsQqTtAaZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let i = 0;
  let cmd = 'M';
  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[MmLlHhVvCcSsQqTtAaZz]$/.test(t)) { cmd = t; i++; continue; }
    const num = () => Number(tokens[i++]);
    const rel = cmd === cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case 'M':
      case 'L': {
        const nx = num(), ny = num();
        x = rel ? x + nx : nx; y = rel ? y + ny : ny; mark(x, y);
        cmd = cmd === 'M' ? 'L' : cmd === 'm' ? 'l' : cmd;
        break;
      }
      case 'H': { const nx = num(); x = rel ? x + nx : nx; mark(x, y); break; }
      case 'V': { const ny = num(); y = rel ? y + ny : ny; mark(x, y); break; }
      case 'C': {
        const x1 = num(), y1 = num(), x2 = num(), y2 = num(), nx = num(), ny = num();
        const ax = rel ? x + x1 : x1, ay = rel ? y + y1 : y1;
        const bx = rel ? x + x2 : x2, by = rel ? y + y2 : y2;
        const cx = rel ? x + nx : nx, cy = rel ? y + ny : ny;
        mark(ax, ay); mark(bx, by); mark(cx, cy); x = cx; y = cy; break;
      }
      case 'Q': {
        const x1 = num(), y1 = num(), nx = num(), ny = num();
        const ax = rel ? x + x1 : x1, ay = rel ? y + y1 : y1;
        const cx = rel ? x + nx : nx, cy = rel ? y + ny : ny;
        mark(ax, ay); mark(cx, cy); x = cx; y = cy; break;
      }
      case 'A': {
        num(); num(); num(); num(); num();
        const nx = num(), ny = num();
        x = rel ? x + nx : nx; y = rel ? y + ny : ny; mark(x, y); break;
      }
      case 'Z': break;
      default: i++; break;
    }
  }
  if (!Number.isFinite(minX)) return { w: 0, h: 0 };
  return { w: maxX - minX, h: maxY - minY, minX, minY, maxX, maxY };
}

function loadPalette(p) {
  const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
  let entries;
  if (Array.isArray(raw)) {
    // Franz batch form: [ { "n":1, "hex":"#FFD400", "name":"…" }, … ]
    entries = raw.map((e) => {
      if (e && typeof e === 'object' && e.hex != null) {
        return [Number(e.n), String(e.hex)];
      }
      // bare hex string array (1-based via index+1)
      return null;
    }).filter((e) => e && e[0] > 0);
    if (!entries.length && raw.every((e) => typeof e === 'string')) {
      entries = raw.map((hex, i) => [i + 1, String(hex)]).filter(([n]) => n > 0);
    }
  } else if (raw && typeof raw === 'object') {
    // Compact map: { "1":"#FFD400", "2":"#FF6BA8", … }
    entries = Object.keys(raw).map((k) => [Number(k), String(raw[k])])
      .filter(([n]) => n > 0);
  } else {
    throw new Error(`palette: unsupported JSON shape`);
  }
  entries.sort((a, b) => a[0] - b[0]);
  if (entries.length < 6 || entries.length > 12) {
    throw new Error(`palette must have 6–12 colors, got ${entries.length}`);
  }
  // Compact to 0-based array indexed by n (slot 0 unused / bg-friendly)
  const maxN = Math.max(...entries.map((e) => e[0]));
  const arr = new Array(maxN + 1).fill('#CCCCCC');
  entries.forEach(([n, hex]) => { arr[n] = hex; });
  return { arr, nums: entries.map((e) => e[0]) };
}

/**
 * Optional Franz labels JSON — number placement per region path.
 * Accepted shapes (pick first that parses):
 *   [ { "n":1, "x":412, "y":288 }, … ]           // SVG path order
 *   [ { "id":"sky", "n":1, "x":…, "y":… }, … ]   // match by SVG path id (order-independent)
 *   { "labels"|"points"|"regions": [ …same… ] }
 *   { "1":[x,y], "2":{"x":…,"y":…} }             // by color n (first region of that n)
 * Coordinates are in the 1000×1000 viewBox.
 * Returns array parallel to paths: [ [x,y] | null, … ]
 */
function loadLabels(dir, paths) {
  const candidates = ['labels.json', 'label.json', 'points.json'];
  const file = candidates.map((n) => path.join(dir, n)).find((p) => fs.existsSync(p));
  if (!file) return null;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  let entries = null;
  if (Array.isArray(raw)) entries = raw;
  else if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.labels)) entries = raw.labels;
    else if (Array.isArray(raw.points)) entries = raw.points;
    else if (Array.isArray(raw.regions)) entries = raw.regions;
    else {
      // Map by n → assign to first unmatched path with that n
      const byN = Object.create(null);
      Object.keys(raw).forEach((k) => {
        const n = Number(k);
        if (!(n > 0)) return;
        const v = raw[k];
        if (Array.isArray(v) && v.length >= 2) byN[n] = { n, x: Number(v[0]), y: Number(v[1]) };
        else if (v && typeof v === 'object' && (v.x != null || v.y != null)) {
          byN[n] = { n, x: Number(v.x), y: Number(v.y) };
        }
      });
      if (!Object.keys(byN).length) throw new Error('labels.json: unrecognized shape');
      const used = Object.create(null);
      entries = paths.map((p) => {
        if (!byN[p.n] || used[p.n]) return null;
        used[p.n] = 1;
        const e = byN[p.n];
        return { n: p.n, x: e.x, y: e.y };
      });
    }
  }
  if (!entries) throw new Error('labels.json: unrecognized shape');

  // Prefer id-keyed matching when Franz ships {id,n,x,y} rows (order may differ from SVG)
  const withIds = entries.filter((e) => e && typeof e === 'object' && e.id);
  if (withIds.length === entries.length && withIds.length === paths.length) {
    const byId = Object.create(null);
    withIds.forEach((e) => {
      const id = String(e.id);
      if (byId[id]) throw new Error(`labels.json: duplicate id ${id}`);
      byId[id] = e;
    });
    const out = [];
    for (let i = 0; i < paths.length; i++) {
      const pid = paths[i].id || '';
      const e = byId[pid];
      if (!e) throw new Error(`labels.json: missing id for path[${i}] id=${pid || '(none)'}`);
      const n = Number(e.n != null ? e.n : paths[i].n);
      const x = Number(e.x);
      const y = Number(e.y);
      if (!(n > 0) || !Number.isFinite(x) || !Number.isFinite(y)) {
        throw new Error(`labels.json id=${pid}: need n,x,y numbers`);
      }
      if (n !== paths[i].n) {
        throw new Error(`labels.json id=${pid}: n=${n} does not match path data-n=${paths[i].n}`);
      }
      if (x < -20 || y < -20 || x > 1020 || y > 1020) {
        throw new Error(`labels.json id=${pid}: (${x},${y}) outside viewBox`);
      }
      out.push([+x.toFixed(1), +y.toFixed(1)]);
    }
    return out;
  }

  // Sparse map-by-n may include nulls; array form must match path count
  if (entries.length !== paths.length) {
    throw new Error(`labels.json: expected ${paths.length} points (one per region path), got ${entries.length}`);
  }
  const out = [];
  for (let i = 0; i < paths.length; i++) {
    const e = entries[i];
    if (e == null) { out.push(null); continue; }
    const n = Number(e.n != null ? e.n : paths[i].n);
    const x = Number(e.x != null ? e.x : (Array.isArray(e) ? e[0] : NaN));
    const y = Number(e.y != null ? e.y : (Array.isArray(e) ? e[1] : NaN));
    if (!(n > 0) || !Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`labels.json[${i}]: need n,x,y numbers`);
    }
    if (n !== paths[i].n) {
      throw new Error(`labels.json[${i}]: n=${n} does not match path data-n=${paths[i].n}`);
    }
    if (x < -20 || y < -20 || x > 1020 || y > 1020) {
      throw new Error(`labels.json[${i}]: (${x},${y}) outside viewBox`);
    }
    out.push([+x.toFixed(1), +y.toFixed(1)]);
  }
  return out;
}

function importOne(id) {
  const dir = path.join(FRANZ, id);
  const svgPath = path.join(dir, 'picture.svg');
  const palPath = path.join(dir, 'palette.json');
  const lineartPath = path.join(dir, 'lineart.png');
  const thumbPath = path.join(dir, 'thumb.png');
  if (!fs.existsSync(svgPath) || !fs.existsSync(palPath)) {
    throw new Error(`${id}: need picture.svg + palette.json`);
  }
  const svg = fs.readFileSync(svgPath, 'utf8');
  if (!/viewBox\s*=\s*["']0\s+0\s+1000\s+1000["']/i.test(svg) &&
      !/viewBox\s*=\s*["']0\s+0\s+1000,\s*1000["']/i.test(svg)) {
    console.warn(`WARN ${id}: viewBox should be 0 0 1000 1000`);
  }
  const { paths, ink, outlineSkipped, inkStrokeW } = parseSvgPaths(svg);
  if (!paths.length) throw new Error(`${id}: no paths`);
  if (ink.length || outlineSkipped) {
    console.log(`  ${id}: ink ${ink.length} extra stroke/line path(s)`
      + (outlineSkipped ? ` (+${outlineSkipped} outline-* via region stroke @${inkStrokeW})` : ''));
  }
  const { arr: palette, nums } = loadPalette(palPath);
  const used = new Set(paths.map((p) => p.n));
  for (const n of used) {
    if (!nums.includes(n) && n !== 0) {
      // allow 0 as implicit background if present in palette index 0
      if (n > 0 && !palette[n]) throw new Error(`${id}: palette missing color ${n}`);
    }
  }
  const small = [];
  paths.forEach((p, i) => {
    const b = approxBBox(p.d);
    if (regionTooSmall(b)) small.push({ i, n: p.n, w: b.w, h: b.h });
  });
  if (small.length) {
    const msg = small.slice(0, 5).map((s) => `#${s.i} n=${s.n} ${s.w|0}x${s.h|0}`).join(', ');
    throw new Error(`${id}: ${small.length} region(s) too small (need ≥${MIN_BOX}×${MIN_BOX} or long-thin): ${msg}`);
  }
  const labels = loadLabels(dir, paths);
  // Gallery picker prefers Franz pure B/W lineart; fall back to colored thumb
  const previewSrc = fs.existsSync(lineartPath) ? lineartPath
    : (fs.existsSync(thumbPath) ? thumbPath : null);
  const hasThumb = !!previewSrc;
  if (hasThumb) {
    const thumbOut = path.join(OUT, 'thumbs');
    fs.mkdirSync(thumbOut, { recursive: true });
    fs.copyFileSync(previewSrc, path.join(thumbOut, id + '.png'));
  }
  const pic = {
    id,
    // Folder may be "14-puppy" — show as "Puppy" (strip leading Franz batch index)
    t: id.replace(/^\d+-/, '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    c: 'franz',
    w: 1000,
    h: 1000,
    p: palette,
    r: paths.map((p) => [p.n, p.d]),
    ph: 0,
    thumb: hasThumb ? 1 : 0
  };
  if (ink.length) pic.ink = ink;
  // Franz lineart weight for region borders (replaces omitted outline-* paths)
  if (outlineSkipped || ink.length) pic.inkW = +Number(inkStrokeW || 12).toFixed(2);
  if (labels) pic.lbl = labels;
  return pic;
}

function loadExistingPlaceholders() {
  if (!fs.existsSync(LIB_PATH)) return [];
  try {
    const lib = JSON.parse(fs.readFileSync(LIB_PATH, 'utf8'));
    return (lib.pics || []).filter((p) => p.ph !== 0);
  } catch (e) {
    return [];
  }
}

function ensurePlaceholderSeed() {
  // If no library yet, keep a tiny labeled placeholder set so the engine runs.
  const seed = {
    ver: 2,
    note: 'PLACEHOLDER geometry until Franz delivers SVG packs. Import via scripts/cbn-import-franz.mjs',
    cats: [
      { id: 'flowers', label: 'Flowers' },
      { id: 'bugs', label: 'Bugs' },
      { id: 'garden', label: 'Garden' },
      { id: 'animals', label: 'Animals' },
      { id: 'haven', label: 'Haven' },
      { id: 'franz', label: 'New' }
    ],
    pics: []
  };
  // Compact geometric placeholders (clearly titled)
  const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
  const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
  const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
  const pal = ['#4DB7FF', '#FFD400', '#FF6BA8', '#3DBE5A', '#FF6B4A', '#A56BFF', '#FFFFFF', '#2A2218'];
  function ph(id, title, cat, regions) {
    return { id, t: 'PLACEHOLDER · ' + title, c: cat, w: 260, h: 300, p: pal, r: regions, ph: 1, thumb: 0 };
  }
  const makers = [];
  // 48 labeled placeholders — distinct enough for engine tests, not final art
  const titles = [
    ['ph-ladybug', 'Ladybug', 'bugs'], ['ph-butterfly', 'Butterfly', 'bugs'], ['ph-bee', 'Bee', 'bugs'],
    ['ph-snail', 'Snail', 'bugs'], ['ph-caterpillar', 'Caterpillar', 'bugs'], ['ph-dragonfly', 'Dragonfly', 'bugs'],
    ['ph-frog', 'Frog', 'animals'], ['ph-bunny', 'Bunny', 'animals'], ['ph-kitty', 'Kitty', 'animals'],
    ['ph-chick', 'Chick', 'animals'], ['ph-fox', 'Fox', 'animals'], ['ph-owl', 'Owl', 'animals'],
    ['ph-mushroom', 'Mushroom House', 'garden'], ['ph-rainbow', 'Rainbow', 'garden'], ['ph-can', 'Watering Can', 'garden'],
    ['ph-sun', 'Sun Clouds', 'garden'], ['ph-basket', 'Flower Basket', 'garden'], ['ph-hive', 'Hive', 'garden'],
    ['ph-daisy', 'Daisy', 'flowers'], ['ph-tulip', 'Tulip', 'flowers'], ['ph-sunflower', 'Sunflower', 'flowers'],
    ['ph-rose', 'Rose', 'flowers'], ['ph-pot', 'Flower Pot', 'flowers'], ['ph-heart', 'Heart Bloom', 'flowers'],
    ['ph-net', 'Haven Net', 'haven'], ['ph-path', 'Meadow Path', 'haven'], ['ph-jar', 'Bug Jar', 'haven'],
    ['ph-tent', 'Camp Tent', 'haven'], ['ph-stars', 'Starry Night', 'haven'], ['ph-castle', 'Sand Castle', 'haven'],
    ['ph-tree', 'Apple Tree', 'garden'], ['ph-fish', 'Fish Bowl', 'animals'], ['ph-hedgehog', 'Hedgehog', 'animals'],
    ['ph-bird', 'Bird Nest', 'animals'], ['ph-cupcake', 'Cupcake', 'haven'], ['ph-balloon', 'Balloons', 'haven'],
    ['ph-icecream', 'Ice Cream', 'haven'], ['ph-gh', 'Greenhouse', 'garden'], ['ph-honey', 'Honey Pot', 'garden'],
    ['ph-leaf', 'Leaf Bug', 'bugs'], ['ph-pond', 'Pond', 'animals'], ['ph-cloud', 'Big Cloud', 'garden'],
    ['ph-mushroom2', 'Toadstool', 'garden'], ['ph-bee2', 'Bee Hive', 'bugs'], ['ph-kitty2', 'Kitty Ball', 'animals'],
    ['ph-daisy2', 'Daisy Pair', 'flowers'], ['ph-tulip2', 'Tulip Pot', 'flowers'], ['ph-net2', 'Net Catch', 'haven']
  ];
  titles.forEach(([id, title, cat], idx) => {
    const ox = (idx % 5) * 3;
    const oy = ((idx / 5) | 0) * 2;
    const regions = [
      [0, rect(0, 0, 260, 160)],
      [3, rect(0, 160, 260, 140)],
      [1, circ(130 + ox, 120 + oy, 36)],
      [2, circ(130 + ox, 120 + oy, 18)],
      [4, ell(70 + ox, 200, 40, 16)],
      [4, ell(190 + ox, 210, 35, 14)],
      [5, circ(40, 50, 16)],
      [6, circ(220, 55, 12)],
      [7, circ(118 + ox, 115 + oy, 4)],
      [7, circ(142 + ox, 115 + oy, 4)],
      [2, ell(130 + ox, 132 + oy, 10, 5)],
      [3, rect(118 + ox, 155, 24, 50, )].map ? null : [3, `M${118 + ox} 155h24v50h-24Z`],
      [1, ell(90 + ox, 100 + oy, 14, 22)],
      [1, ell(170 + ox, 100 + oy, 14, 22)],
      [5, circ(200, 100, 8)],
      [6, circ(60, 90, 7)]
    ];
    // fix the awkward rect line
    regions[11] = [3, `M${118 + ox} 155h24v50h-24Z`];
    makers.push(ph(id, title, cat, regions.filter(Boolean)));
  });
  seed.pics = makers;
  return seed;
}

// --- main ---
const franzIds = fs.existsSync(FRANZ)
  ? fs.readdirSync(FRANZ).filter((d) => fs.statSync(path.join(FRANZ, d)).isDirectory())
  : [];

const imported = [];
const errors = [];
franzIds.forEach((id) => {
  try {
    imported.push(importOne(id));
    console.log('imported', id);
  } catch (e) {
    errors.push(String(e.message || e));
    console.error('FAIL', id, e.message || e);
  }
});

const CATS = [
  { id: 'flowers', label: 'Flowers' },
  { id: 'bugs', label: 'Bugs' },
  { id: 'garden', label: 'Garden' },
  { id: 'animals', label: 'Animals' },
  { id: 'haven', label: 'Haven' },
  { id: 'franz', label: 'New' }
];

// Franz-only library — strip every placeholder / procedural pic. Empty is OK.
// Authoritative set = successfully imported packs THIS run only (drop orphans).
const byId = Object.create(null);
imported.forEach((p) => { byId[p.id] = p; });

const lib = {
  ver: 3,
  note: 'Franz-only CBN library. Empty until packs land in assets/cbn-franz/. Build: npm run cbn:import',
  cats: CATS,
  pics: Object.keys(byId).map((k) => byId[k]).filter((p) => p && p.ph === 0)
};

const raw = JSON.stringify(lib);
const gz = zlib.gzipSync(Buffer.from(raw));
fs.writeFileSync(LIB_PATH, raw);
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({
  ver: lib.ver,
  count: lib.pics.length,
  franz: lib.pics.filter((p) => p.c === 'franz').length,
  placeholders: 0,
  comingSoon: lib.pics.length === 0,
  cats: lib.cats,
  ids: lib.pics.map((p) => ({ id: p.id, t: p.t, c: p.c, n: p.r.length, ph: 0, thumb: !!p.thumb }))
}, null, 2));

// Franz README for designers — always refresh so labels contract stays current
fs.writeFileSync(path.join(FRANZ, 'README.md'), `# Franz CBN drop folder

Ship rule: **no PLACEHOLDER / procedural pictures** in the live library.
Until packs land here, the gallery shows **New pictures coming**.

Each picture is a folder — drop in and run one import commit:

\`\`\`
assets/cbn-franz/<picture-id>/
  picture.svg   # viewBox="0 0 1000 1000"; closed <path data-n="N" d="..."/>
  palette.json  # { "1":"#FFD400", "2":"#FF6BA8", ... }  6–12 colors (n≥1; never use 0)
  labels.json   # OPTIONAL — number point per region (SVG path order)
  thumb.png     # colored reference for gallery thumbnail
\`\`\`

## labels.json (optional)

One placement per region path, same order as \`<path>\` elements:

\`\`\`json
[
  { "n": 1, "x": 412, "y": 288 },
  { "n": 2, "x": 610, "y": 140 }
]
\`\`\`

Also accepted: \`{ "labels": [ … ] }\`, \`{ "points": [ … ] }\`, or a map by color
n (\`{ "1": [x,y], "2": { "x":…, "y":… } }\` — first region of that n).
Coordinates are in the 1000×1000 viewBox. When omitted, the engine estimates
a centroid for drawing the number.

## Rules

- Every region path must include \`data-n\` matching a palette key
- Prefer region bbox ≥ 40×40 units (long-thin stems ≥28×120 with area ≥1600 OK)
- Numbers 1..K map to palette; engine draws N at labels (or estimated center)
- Color \`0\` is never a kid swatch (sky/bg only if needed in SVG — omit from palette)

## Build

\`\`\`
npm run cbn:import
# or: node scripts/cbn-import-franz.mjs
\`\`\`

Engine QA fixture (not shipped): \`scripts/fixtures/cbn-daisy/\` — copy into
\`assets/cbn-franz/daisy-easy/\` then import if you need a local fill test.
`);

console.log('pics', lib.pics.length, 'franz', imported.length, 'placeholders', 0, 'comingSoon', lib.pics.length === 0);
console.log('raw', raw.length, 'gzip', gz.length);
if (errors.length) {
  console.error('import errors:', errors.length);
  process.exitCode = 1;
}
if (gz.length > 300 * 1024) {
  console.error('OVER 300KB gzip budget');
  process.exitCode = 1;
}
