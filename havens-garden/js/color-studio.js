'use strict';
/**
 * Haven's Garden — Color chapter Free Draw + Trace & Color (licensed SVG pages).
 */
const HGColorStudio = (() => {
  const CRAYONS = [
    { id: 'red', hex: '#E53935' },
    { id: 'orange', hex: '#FB8C00' },
    { id: 'yellow', hex: '#FDD835' },
    { id: 'green', hex: '#43A047' },
    { id: 'sky', hex: '#4FC3F7' },
    { id: 'blue', hex: '#1E88E5' },
    { id: 'purple', hex: '#8E24AA' },
    { id: 'pink', hex: '#F48FB1' },
    { id: 'brown', hex: '#8D5524' },
    { id: 'black', hex: '#212121' }
  ];
  const BRUSH = [10, 18, 28];
  const MAX_GALLERY = 12;
  const TRACE_TOL = 48;
  const FILL_WALL = 90;
  const ASSET_BASE = 'assets/coloring/';

  const catalog = () => (window.HGColoringCatalog && HGColoringCatalog.subjects) || [];
  const subjectById = (id) => catalog().find((s) => s.id === id) || catalog()[0];

  let mode = 'hub';
  let view = { W: 390, H: 844, padT: 40, padB: 20 };
  let crayon = 0, brushI = 1, erasing = 0, bucket = 0;
  let page = null, paint = null, ink = null;
  let pageBox = { x: 0, y: 0, w: 100, h: 100 };
  let strokes = [], marks = 0, away = 0, nudgeT = 0, tools = null, moveAt = 0;
  let drawing = 0, lastX = 0, lastY = 0, activePtr = null;
  let clearAsk = 0;
  let cheerT = 0, flyT = 0, flyThumb = null, flyImg = null;
  let hits = {};
  let outlineId = 'butterfly', outlineLevel = 1;
  let title = 'Colors';
  let pickScroll = 0, pickDrag = null;
  let svgCache = Object.create(null); // key -> { img, paths:[{pts,len}], outerIdx, vb }
  let pale = null;
  let tracePaths = []; // array of { pts:[{x,y}], prog }
  let tracePathI = 0;
  let svgReady = 0;

  function contentTop() { return view.padT + 64; }

  function setView(W, H, padT, padB) {
    view = { W: W | 0, H: H | 0, padT: padT | 0, padB: padB | 0 };
    if (mode === 'free' && window.HGFreeDraw) HGFreeDraw.setView(W, H, padT, padB);
  }

  /** One sheet of paper per picture: it is cut once and never again, so turning the tablet keeps her drawing. */
  function ensurePages(w, h) {
    if (page) return;
    const k = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1.6e6 / (w * h)));   // sharp lines on an iPad
    const cut = () => { const c = document.createElement('canvas'); c.width = Math.round(w * Math.max(1, k)); c.height = Math.round(h * Math.max(1, k)); return c; };
    page = cut(); paint = cut(); ink = cut();
    strokes = []; marks = 0;
  }
  const px = () => page.width / Math.max(1, pageBox.w);      // paper pixels per screen pixel

  /** Paper as big as fits; crayons and tools below it, or beside it when the screen is wide. */
  function layoutPage() {
    const { W, H, padB } = view;
    const side = W > H * 1.05, low = H < 520, steps = mode === 'trace' || mode === 'color';
    const top = low ? contentTop() - 6 + (steps ? 40 : 0) : contentTop() + (steps ? 86 : 40);
    const m = 14, foot = low ? 8 : 14;
    if (side) {
      const w = low ? 226 : 270;
      tools = { side, low, x: W - m - w, y: low ? contentTop() - 6 : contentTop() + 86, w };
    } else {
      const h = W >= 700 ? 206 : 176;
      tools = { side, low, x: m, y: H - padB - h, w: W - m * 2, h };
    }
    const area = side ? { x: m, y: top, w: tools.x - m * 2, h: H - padB - foot - top } : { x: m, y: top, w: W - m * 2, h: tools.y - 8 - top };
    ensurePages(area.w, area.h);
    const k = Math.min(area.w / page.width, area.h / page.height), w = page.width * k, h = page.height * k;
    pageBox = { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
    return pageBox;
  }

  function fileFor(id, level) { return ASSET_BASE + id + '-L' + level + '.svg'; }

  /**
   * The lines she traces are read off the finished picture itself: its outside edge first, then its
   * biggest inside shapes on Level 2 and 3. (The SVG parts can't be used: one part may hold six legs,
   * and joining them up drew stray lines all over the page.)
   */
  function outlinesFromPicture(img, vb, inner) {
    const N = 420, k = N / Math.max(vb.w, vb.h), pad = 6;
    const w = Math.round(vb.w * k) + pad * 2, h = Math.round(vb.h * k) + pad * 2;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.drawImage(img, pad, pad, w - pad * 2, h - pad * 2);
    let d;
    try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return []; }
    const lab = new Int32Array(w * h), stack = [];   // 0 = not seen, -1 = ink, 1 = outside, 2.. = inside shapes
    for (let i = 0; i < lab.length; i++) if (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11 < 150) lab[i] = -1;
    const fill = (from, to, id) => {   // spreads up, down, left and right only
      let n = 0; stack.length = 0; stack.push(from); lab[from] = id;
      while (stack.length) {
        const i = stack.pop(), x = i % w; n++;
        const near = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
        for (const q of near) if (q >= 0 && q < lab.length && lab[q] === to) { lab[q] = id; stack.push(q); }
      }
      return n;
    };
    fill(0, 0, 1);
    const shapes = [];
    for (let i = 0; i < lab.length; i++) if (!lab[i]) shapes.push({ id: shapes.length + 2, n: fill(i, 0, shapes.length + 2) });
    // Everything that isn't outside, split into separate pieces
    const body = new Int32Array(w * h), bodies = [];
    for (let i = 0; i < lab.length; i++) body[i] = lab[i] === 1 ? 0 : -9;
    for (let s0 = 0; s0 < body.length; s0++) {
      if (body[s0] !== -9) continue;
      const id = bodies.length + 1; let n = 0; stack.length = 0; stack.push(s0); body[s0] = id;
      while (stack.length) {
        const i = stack.pop(), x = i % w; n++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, q = i + dy * w + dx;
          if (nx >= 0 && nx < w && q >= 0 && q < body.length && body[q] === -9) { body[q] = id; stack.push(q); }
        }
      }
      bodies.push({ id, n });
    }
    const edge = (map, id) => {   // walk around the shape once, clockwise from its top
      let s0 = -1;
      for (let i = 0; i < map.length; i++) if (map[i] === id) { s0 = i; break; }
      const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
      let x = s0 % w, y = (s0 / w) | 0, dir = 0, pts = [];
      const x0 = x, y0 = y;
      for (let step = 0; step < 12000; step++) {
        pts.push({ x, y });
        let moved = 0;
        for (let t = 0; t < 8; t++) {
          const nd = (dir + 6 + t) % 8, nx = x + D[nd][0], ny = y + D[nd][1];
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && map[ny * w + nx] === id) { x = nx; y = ny; dir = nd; moved = 1; break; }
        }
        if (!moved || (x === x0 && y === y0 && pts.length > 8)) break;
      }
      // even steps, softly smoothed, back to where it began
      const L = pts.length, n = Math.max(24, Math.round(L / 5)), out = [];
      for (let q = 0; q <= n; q++) {
        let sx = 0, sy = 0;
        for (let r = -3; r <= 3; r++) { const p = pts[(Math.round(q / n * L) + r + L) % L]; sx += p.x; sy += p.y; }
        out.push({ x: vb.x + (sx / 7 - pad + 0.5) / k, y: vb.y + (sy / 7 - pad + 0.5) / k });
      }
      return { pts: out, len: L };
    };
    const area = w * h, main = Math.max(1, ...bodies.map((b) => b.n));
    const outer = bodies.filter((b) => b.n > area * 0.012 && b.n > main * 0.12).sort((a, b) => b.n - a.n).slice(0, 3);
    const lines = outer.map((b) => edge(body, b.id));
    const total = Math.max(lines.length, inner + 1), near2 = Math.pow(14 / k, 2);
    const inside = shapes.filter((q) => q.n > area * 0.012 && q.n < main * 0.62).sort((a, b) => b.n - a.n).slice(0, 8);
    for (const q of inside) {
      if (lines.length >= total) break;
      const e = edge(lab, q.id);   // a shape that just hugs a line she already has would be the same line twice
      const same = e.pts.filter((a) => lines.some((l) => l.pts.some((b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < near2))).length;
      if (same < e.pts.length * 0.55) lines.push(e);
    }
    return lines;
  }

  function parseViewBox(svg) {
    const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length === 4 && vb.every((n) => isFinite(n))) return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
    const w = parseFloat(svg.getAttribute('width')) || 100;
    const h = parseFloat(svg.getAttribute('height')) || 100;
    return { x: 0, y: 0, w, h };
  }

  function loadSvg(id, level) {
    const key = id + '-L' + level;
    if (svgCache[key] && svgCache[key].img) return Promise.resolve(svgCache[key]);
    const url = fileFor(id, level);
    return fetch(url).then((r) => {
      if (!r.ok) throw new Error('svg ' + r.status);
      return r.text();
    }).then((text) => new Promise((resolve, reject) => {
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      const svg = doc.documentElement;
      if (!svg || svg.querySelector('parsererror')) { reject(new Error('bad svg')); return; }
      const vb = parseViewBox(svg);
      const blob = new Blob([text], { type: 'image/svg+xml' });
      const obj = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const entry = { img, paths: null, vb, key, url, level };   // the outline is read when she picks it, not for every little card
        svgCache[key] = entry;
        try { URL.revokeObjectURL(obj); } catch (e) {}
        resolve(entry);
      };
      img.onerror = () => { try { URL.revokeObjectURL(obj); } catch (e) {} reject(new Error('img')); };
      img.src = obj;
    })).catch((err) => {
      console.warn('[HGColor] svg load', key, err && err.message);
      return null;
    });
  }

  function mapSvgToPage(pts, vb) {
    const pad = 0.06;
    const aw = page.width * (1 - pad * 2), ah = page.height * (1 - pad * 2);
    const scale = Math.min(aw / vb.w, ah / vb.h);
    const ox = (page.width - vb.w * scale) / 2 - vb.x * scale;
    const oy = (page.height - vb.h * scale) / 2 - vb.y * scale;
    return pts.map((p) => ({ x: ox + p.x * scale, y: oy + p.y * scale }));
  }

  /** Keep dark line art; drop white/light SVG fills so paint shows underneath. */
  function stripInkFills() {
    if (!ink) return;
    const g = ink.getContext('2d');
    let img;
    try { img = g.getImageData(0, 0, ink.width, ink.height); } catch (e) { return; }
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 16) continue;
      const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      if (lum > 200) { d[i + 3] = 0; continue; }
      // Pure dark ink; the soft edge of a line stays soft, so outlines are smooth
      d[i + 3] = Math.round(d[i + 3] * Math.min(1, (200 - lum) / 120));
      d[i] = 30; d[i + 1] = 30; d[i + 2] = 30;
    }
    g.putImageData(img, 0, 0);
  }

  function drawSvgInk(full) {
    if (!ink) return;
    const g = ink.getContext('2d');
    g.clearRect(0, 0, ink.width, ink.height);
    const entry = svgCache[outlineId + '-L' + outlineLevel];
    if (!entry || !entry.img) return;
    const vb = entry.vb;
    const pad = 0.06;
    const aw = page.width * (1 - pad * 2), ah = page.height * (1 - pad * 2);
    const scale = Math.min(aw / vb.w, ah / vb.h);
    const dw = vb.w * scale, dh = vb.h * scale;
    const dx = (page.width - dw) / 2, dy = (page.height - dh) / 2;
    if (full || mode === 'color') {
      g.drawImage(entry.img, dx, dy, dw, dh);
      stripInkFills();
      return;
    }
    // Trace mode: the whole picture very pale, so she sees what it will be, then dots + her solid line
    const paleKey = entry.key + ':' + ink.width + 'x' + ink.height;
    if (!pale || pale._key !== paleKey) {   // made once per picture, not on every move of her finger
      g.drawImage(entry.img, dx, dy, dw, dh);
      stripInkFills();
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#E3E3E3'; g.fillRect(0, 0, ink.width, ink.height);
      g.globalCompositeOperation = 'source-over';
      pale = pale || document.createElement('canvas');
      pale.width = ink.width; pale.height = ink.height; pale._key = paleKey;
      pale.getContext('2d').drawImage(ink, 0, 0);
    } else g.drawImage(pale, 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const lw = Math.max(5, Math.min(page.width, page.height) * 0.014);
    tracePaths.forEach((tp, i) => {
      const pts = tp.pts;
      if (!pts.length) return;
      // remaining dotted
      g.strokeStyle = '#9E9E9E';
      g.lineWidth = lw;
      g.setLineDash([0.01, lw * 1.9]);   // round dots, the same look on every screen
      const start = Math.floor((pts.length - 1) * Math.max(0, tp.prog));
      g.beginPath();
      for (let k = start; k < pts.length; k++) {
        if (k === start) g.moveTo(pts[k].x, pts[k].y);
        else g.lineTo(pts[k].x, pts[k].y);
      }
      g.stroke();
      g.setLineDash([]);
      // traced solid
      if (tp.prog > 0.01 || i < tracePathI) {
        const end = i < tracePathI ? pts.length - 1 : Math.floor((pts.length - 1) * tp.prog);
        g.strokeStyle = '#37474F';
        g.lineWidth = Math.max(4.5, page.width * 0.016);
        g.beginPath();
        for (let k = 0; k <= end; k++) {
          if (k) g.lineTo(pts[k].x, pts[k].y); else g.moveTo(pts[k].x, pts[k].y);
        }
        g.stroke();
      }
    });
  }

  function beginTraceFromSvg(entry) {
    layoutPage();
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    strokes = [];
    if (!entry.paths) entry.paths = outlinesFromPicture(entry.img, entry.vb, Math.max(0, entry.level - 1));
    tracePaths = entry.paths.map((p) => ({
      pts: mapSvgToPage(p.pts, entry.vb),
      prog: 0
    }));
    tracePathI = 0;
    svgReady = 1;
    drawSvgInk(0);
  }

  function pushUndo() {
    if (!paint) return;
    try {
      strokes.push(paint.getContext('2d').getImageData(0, 0, paint.width, paint.height));
      marks++;
      if (strokes.length > Math.max(5, Math.min(18, Math.floor(64e6 / (paint.width * paint.height * 4))))) strokes.shift();   // an iPad runs out of memory before a child runs out of undo
    } catch (e) {}
  }
  function undo() {
    if (!strokes.length || !paint) return false;
    paint.getContext('2d').putImageData(strokes.pop(), 0, 0);
    marks = Math.max(0, marks - 1);
    return true;
  }
  function clearPage() {
    if (!paint) return;
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    strokes = []; marks = 0;
    if (mode === 'trace') {
      tracePaths.forEach((t) => { t.prog = 0; });
      tracePathI = 0;
      drawSvgInk(0);
    } else if (mode === 'color') drawSvgInk(1);
  }

  function toPage(x, y) {
    return {
      x: (x - pageBox.x) * (page.width / pageBox.w),
      y: (y - pageBox.y) * (page.height / pageBox.h)
    };
  }
  function inPage(x, y) {
    return x >= pageBox.x && x <= pageBox.x + pageBox.w && y >= pageBox.y && y <= pageBox.y + pageBox.h;
  }

  function strokeAt(x, y, continueStroke) {
    const p = toPage(x, y);
    const g = paint.getContext('2d');
    const col = CRAYONS[Math.min(crayon, CRAYONS.length - 1)];
    const r = BRUSH[brushI] * (view.W >= 700 ? 1.5 : 1) * px();
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (erasing) {
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = 'rgba(0,0,0,1)';
      g.fillStyle = 'rgba(0,0,0,1)';
    } else {
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = col.hex;
      g.fillStyle = col.hex;
    }
    g.lineWidth = r;
    if (!continueStroke) {
      g.beginPath(); g.arc(p.x, p.y, r * 0.45, 0, 7); g.fill();
    } else {
      g.beginPath(); g.moveTo(lastX, lastY); g.lineTo(p.x, p.y); g.stroke();
    }
    lastX = p.x; lastY = p.y;
  }

  function dilateWalls(id, pw, ph, src) {
    // 1px dilate of dark ink into mask
    const out = new Uint8Array(pw * ph);
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        let wall = 0;
        for (let dy = -1; dy <= 1 && !wall; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= pw || yy >= ph) continue;
            const i = (yy * pw + xx) * 4;
            if (src[i + 3] > 80 && src[i] + src[i + 1] + src[i + 2] < FILL_WALL * 3) wall = 1;
          }
        }
        out[y * pw + x] = wall;
      }
    }
    return out;
  }

  function bucketFillAt(x, y) {
    if (!paint || !ink) return false;
    const p = toPage(x, y);
    const sx = Math.round(p.x), sy = Math.round(p.y);
    if (sx < 0 || sy < 0 || sx >= paint.width || sy >= paint.height) return false;
    const pg = paint.getContext('2d');
    const ig = ink.getContext('2d');
    const pw = paint.width, ph = paint.height;
    const pdata = pg.getImageData(0, 0, pw, ph);
    const idata = ig.getImageData(0, 0, pw, ph);
    const d = pdata.data, id = idata.data;
    const walls = dilateWalls(id, pw, ph, id);
    const idx0 = sy * pw + sx;
    if (walls[idx0]) return false;
    const col = CRAYONS[Math.min(crayon, CRAYONS.length - 1)];
    const tr = parseInt(col.hex.slice(1, 3), 16);
    const tg = parseInt(col.hex.slice(3, 5), 16);
    const tb = parseInt(col.hex.slice(5, 7), 16);
    const i0 = idx0 * 4;
    const sr = d[i0], sg = d[i0 + 1], sb = d[i0 + 2], sa = d[i0 + 3];
    if (sa > 200 && Math.abs(sr - tr) < 8 && Math.abs(sg - tg) < 8 && Math.abs(sb - tb) < 8) return false;
    const match = (si) => {
      if (walls[si]) return false;
      const i = si * 4;
      const a = d[i + 3];
      if (sa < 40) return a < 40;
      return Math.abs(d[i] - sr) < 32 && Math.abs(d[i + 1] - sg) < 32
        && Math.abs(d[i + 2] - sb) < 32 && Math.abs(a - sa) < 48;
    };
    pushUndo();
    const stack = [sx, sy];
    const seen = new Uint8Array(pw * ph);
    let filled = 0;
    const max = pw * ph;
    while (stack.length && filled < max) {
      const cy = stack.pop(), cx = stack.pop();
      if (cx < 0 || cy < 0 || cx >= pw || cy >= ph) continue;
      const si = cy * pw + cx;
      if (seen[si]) continue;
      seen[si] = 1;
      if (!match(si)) continue;
      const i = si * 4;
      d[i] = tr; d[i + 1] = tg; d[i + 2] = tb; d[i + 3] = 255;
      seen[si] = 2;
      filled++;
      stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
    }
    // Carry the color a little way under the line, so no white rim is left beside it
    for (let pass = Math.round(1 + px()); pass > 0; pass--) {
      const grow = [];
      for (let y = 1; y < ph - 1; y++) for (let x = 1; x < pw - 1; x++) {
        const i = y * pw + x;
        if (seen[i] !== 2 && walls[i] && d[i * 4 + 3] < 200 && (seen[i - 1] === 2 || seen[i + 1] === 2 || seen[i - pw] === 2 || seen[i + pw] === 2)) grow.push(i);
      }
      grow.forEach((i) => { seen[i] = 2; d[i * 4] = tr; d[i * 4 + 1] = tg; d[i * 4 + 2] = tb; d[i * 4 + 3] = 255; });
    }
    pg.putImageData(pdata, 0, 0);
    return filled > 0;
  }

  function pointAlongPts(pts, t) {
    if (!pts.length) return { x: 0, y: 0 };
    if (t <= 0) return pts[0];
    if (t >= 1) return pts[pts.length - 1];
    const i = t * (pts.length - 1);
    const j = Math.floor(i), u = i - j;
    const a = pts[j], b = pts[Math.min(pts.length - 1, j + 1)];
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  }

  function advanceTrace(x, y) {
    if (tracePathI >= tracePaths.length) return;
    const tp = tracePaths[tracePathI];
    const p = toPage(x, y);
    const tol = TRACE_TOL * px();
    // Only look a little way ahead: the outline ends where it began, so the start is also the end
    let len = 0;
    for (let i = 1; i < tp.pts.length; i++) len += Math.hypot(tp.pts[i].x - tp.pts[i - 1].x, tp.pts[i].y - tp.pts[i - 1].y);
    const ahead = Math.min(0.4, tol * 3.2 / Math.max(1, len));
    let bestT = tp.prog, bestD = 1e9;
    for (let t = tp.prog; t <= Math.min(1.001, tp.prog + ahead); t += 0.004) {
      const q = pointAlongPts(tp.pts, Math.min(1, t));
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) { bestD = d; bestT = Math.min(1, t); }
    }
    if (bestD <= tol && bestT >= tp.prog - 0.03) {
      tp.prog = Math.max(tp.prog, bestT);
      const end = pointAlongPts(tp.pts, 1);
      if (tp.prog > 0.9 && Math.hypot(end.x - p.x, end.y - p.y) < tol * 1.6) tp.prog = 1;
      if (tp.prog >= 0.96) {
        tp.prog = 1;
        tracePathI += 1;
        if (tracePathI >= tracePaths.length) {
          mode = 'color';
          title = '2 · Color';
          drawSvgInk(1);
          return 'colored';
        }
      }
      drawSvgInk(0);
    }
    return null;
  }

  function startDot() {
    if (mode !== 'trace' || tracePathI >= tracePaths.length) return null;
    const tp = tracePaths[tracePathI];
    const p = pointAlongPts(tp.pts, Math.max(tp.prog, 0));
    return {
      x: pageBox.x + p.x * (pageBox.w / page.width),
      y: pageBox.y + p.y * (pageBox.h / page.height),
      next: (() => {
        const q = pointAlongPts(tp.pts, Math.min(1, tp.prog + 0.08));
        return {
          x: pageBox.x + q.x * (pageBox.w / page.width),
          y: pageBox.y + q.y * (pageBox.h / page.height)
        };
      })()
    };
  }

  function exportThumb() {
    if (mode === 'free' && window.HGFreeDraw) return HGFreeDraw.exportThumb();
    const out = document.createElement('canvas');
    out.width = 256; out.height = 220;
    const g = out.getContext('2d');
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, out.width, out.height);
    const tmp = document.createElement('canvas');
    tmp.width = page.width; tmp.height = page.height;
    const tg = tmp.getContext('2d');
    tg.fillStyle = '#ffffff';
    tg.fillRect(0, 0, tmp.width, tmp.height);
    if (paint) tg.drawImage(paint, 0, 0);
    if (ink) tg.drawImage(ink, 0, 0);
    const scale = Math.min(out.width / tmp.width, out.height / tmp.height) * 0.92;
    const dw = tmp.width * scale, dh = tmp.height * scale;
    g.drawImage(tmp, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh);
    try { return out.toDataURL('image/jpeg', 0.72); } catch (e) { return out.toDataURL('image/png'); }
  }

  function startHub() {
    mode = 'hub'; title = 'Colors'; clearAsk = 0; cheerT = 0; flyT = 0; drawing = 0; hits = {};
  }
  function startFree() {
    mode = 'free'; title = 'Free Draw'; clearAsk = 0; cheerT = 0; flyT = 0;
    crayon = 0; brushI = 1; erasing = 0; bucket = 0;
    page = null; drawing = 0; activePtr = null; nudgeT = 0;
    // Ted 202: Free Draw studio lives in HGFreeDraw (fullscreen paper, crayon tools, pan)
    if (window.HGFreeDraw) {
      HGFreeDraw.setView(view.W, view.H, view.padT, view.padB);
      HGFreeDraw.start();
    } else {
      layoutPage();
      paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
      ink.getContext('2d').clearRect(0, 0, ink.width, ink.height);
      strokes = [];
    }
  }
  function startTracePick() {
    mode = 'trace-pick'; title = 'Trace & Color'; clearAsk = 0; flyT = 0;
    pickScroll = 0; pickDrag = null;
    if (!subjectById(outlineId) || subjectById(outlineId).levels.indexOf(outlineLevel) < 0) {
      outlineLevel = 1;
    }
    // Prefetch thumbs for current level
    subjectsAtLevel(outlineLevel).forEach((s) => { loadSvg(s.id, outlineLevel); });
  }
  function startTrace(id, level) {
    const sub = subjectById(id) || subjectById('butterfly');
    outlineId = sub.id;
    let lv = Math.max(1, Math.min(3, level | 0));
    if (sub.levels.indexOf(lv) < 0) lv = sub.levels[0] || 1;
    outlineLevel = lv;
    mode = 'trace'; title = '1 · Trace'; clearAsk = 0; cheerT = 0; flyT = 0;
    crayon = 0; brushI = 1; erasing = 0; bucket = 0;
    svgReady = 0; tracePaths = []; tracePathI = 0;
    page = null; drawing = 0; activePtr = null; nudgeT = 0;
    layoutPage();
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    ink.getContext('2d').clearRect(0, 0, ink.width, ink.height);
    strokes = [];
    loadSvg(outlineId, outlineLevel).then((entry) => {
      if (!entry || mode !== 'trace') return;
      beginTraceFromSvg(entry);
    });
  }

  function subjectsAtLevel(L) {
    return catalog().filter((s) => (s.levels || []).indexOf(L) >= 0);
  }

  /** Batch S3: the game's wooden sign and wood plate, with a plain fallback when this file runs alone. */
  function plank(cx, r, label, px) {
    if (typeof drawPlankButton === 'function') { drawPlankButton(r, label, px); return; }
    cx.fillStyle = '#e8c48a'; cx.fillRect(r.x, r.y, r.w, r.h); cx.fillStyle = '#3a2a18'; cx.font = '800 ' + px + 'px Fredoka, system-ui, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  }
  function woodCard(cx, x, y, w, h, fill) {
    const fd = window.HGFreeDraw;
    if (fd && fd.woodPlate) fd.woodPlate(cx, x, y, w, h, 12, null);
    else { cx.fillStyle = '#a06a38'; cx.fillRect(x, y, w, h); }
    cx.beginPath(); if (cx.roundRect) cx.roundRect(x + 6, y + 6, w - 12, h - 12, 8); else cx.rect(x + 6, y + 6, w - 12, h - 12);
    cx.fillStyle = fill; cx.fill(); cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.6; cx.stroke();
  }

  function drawTitle(cx, W) {
    const y = contentTop() + 18;
    cx.fillStyle = '#5a4030';
    cx.font = '800 20px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(title, W / 2, y);
  }

  function drawStepStrip(cx, W) {
    const low = view.H < 520, y = contentTop() + (low ? -4 : 38);
    const bw = Math.min(320, W - 28), bh = 34;
    const bx = low ? pageBox.x + Math.max(0, (pageBox.w - bw) / 2) : (W - bw) / 2;
    if (window.HGFreeDraw && HGFreeDraw.paperPlate) HGFreeDraw.paperPlate(cx, bx - 6, y - 5, bw + 12, bh + 10, 10);
    else plank(cx, { x: bx, y: y - 1, w: bw, h: bh + 2 }, '', 12);
    const mid = bx + bw / 2;
    cx.fillStyle = mode === 'trace' ? '#c05a10' : '#7a6242';
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('1', bx + 28, y + 22);
    cx.save();
    cx.translate(bx + 48, y + 17); cx.rotate(-0.5);
    cx.fillStyle = mode === 'trace' ? '#c05a10' : '#8f7650';
    cx.fillRect(-3, -10, 6, 16);
    cx.beginPath(); cx.moveTo(-3, 6); cx.lineTo(0, 12); cx.lineTo(3, 6); cx.fill();
    cx.restore();
    cx.fillStyle = mode === 'trace' ? '#5a4030' : '#7a6242';
    cx.fillText('Trace', bx + bw * 0.28, y + 22);
    cx.fillStyle = '#8f7650';
    cx.fillText('then', mid, y + 22);
    cx.fillStyle = mode === 'color' ? '#8E24AA' : '#7a6242';
    cx.fillText('2', mid + 36, y + 22);
    cx.save();
    cx.translate(mid + 56, y + 17);
    cx.fillStyle = mode === 'color' ? '#8E24AA' : '#8f7650';
    cx.fillRect(-2, -10, 4, 12);
    cx.beginPath(); cx.ellipse(0, 6, 7, 5, 0, 0, 7); cx.fill();
    cx.restore();
    cx.fillStyle = mode === 'color' ? '#5a4030' : '#7a6242';
    cx.fillText('Color', bx + bw * 0.78, y + 22);
  }

  /** Soft meadow wash inside a round storybook port (Home-tile lighting). */
  function paintHubSky(cx, x, y, w, h) {
    const g = cx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#9fd6f5');
    g.addColorStop(0.45, '#c8e8a8');
    g.addColorStop(1, '#6db84a');
    cx.fillStyle = g;
    cx.fillRect(x, y, w, h);
    cx.fillStyle = 'rgba(255,255,255,0.55)';
    cx.beginPath();
    cx.ellipse(x + w * 0.28, y + h * 0.18, w * 0.16, h * 0.06, 0, 0, 7);
    cx.ellipse(x + w * 0.72, y + h * 0.14, w * 0.14, h * 0.05, 0, 0, 7);
    cx.fill();
  }

  function drawCrayonStick(cx, x, y, len, ang, col) {
    cx.save();
    cx.translate(x, y);
    cx.rotate(ang);
    const cw = Math.max(6, len * 0.14), ch = len;
    cx.lineJoin = 'round';
    cx.strokeStyle = '#4a2e1b'; cx.lineWidth = 2;
    cx.fillStyle = col;
    cx.beginPath();
    cx.moveTo(-cw * 0.42, -ch / 2);
    cx.lineTo(0, -ch / 2 - cw * 1.05);
    cx.lineTo(cw * 0.42, -ch / 2);
    cx.closePath();
    cx.fill(); cx.stroke();
    cx.beginPath(); cx.rect(-cw / 2, -ch / 2, cw, ch); cx.fill(); cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.45)';
    cx.fillRect(-cw / 2 + 1, -ch * 0.34, cw - 2, ch * 0.62);
    cx.restore();
  }

  function blitAsset(cx, Assets, key, cx0, cy0, hh) {
    if (!Assets || !Assets.get) return false;
    const img = Assets.get(key);
    if (!img || !img.width) return false;
    const ww = hh * (img.width / Math.max(1, img.height));
    cx.drawImage(img, cx0 - ww / 2, cy0 - hh / 2, ww, hh);
    return true;
  }

  /** Free Draw tile: painted kid picture on an easel with crayons. */
  function drawHubFreeScene(cx, x, y, w, h, Assets) {
    paintHubSky(cx, x, y, w, h);
    const easelX = x + w * 0.48, easelY = y + h * 0.58;
    cx.strokeStyle = '#8B5A3C'; cx.lineWidth = Math.max(3, w * 0.028); cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(easelX - w * 0.2, easelY + h * 0.3);
    cx.lineTo(easelX, easelY - h * 0.34);
    cx.lineTo(easelX + w * 0.2, easelY + h * 0.3);
    cx.stroke();
    cx.beginPath();
    cx.moveTo(easelX - w * 0.14, easelY + h * 0.1);
    cx.lineTo(easelX + w * 0.14, easelY + h * 0.1);
    cx.stroke();
    const pw = w * 0.48, ph = h * 0.52;
    cx.save();
    cx.translate(easelX, easelY - h * 0.08);
    cx.rotate(-0.06);
    cx.fillStyle = 'rgba(40,28,16,0.22)';
    cx.fillRect(-pw / 2 + 3, -ph / 2 + 4, pw, ph);
    cx.fillStyle = '#fffdf6';
    cx.fillRect(-pw / 2, -ph / 2, pw, ph);
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
    cx.strokeRect(-pw / 2, -ph / 2, pw, ph);
    // Painted meadow wash on the page
    const pg = cx.createLinearGradient(0, -ph / 2, 0, ph / 2);
    pg.addColorStop(0, '#B8E4F8');
    pg.addColorStop(0.55, '#D8F0B8');
    pg.addColorStop(1, '#7EC85A');
    cx.globalAlpha = 0.55;
    cx.fillStyle = pg;
    cx.fillRect(-pw / 2 + 4, -ph / 2 + 4, pw - 8, ph - 8);
    cx.globalAlpha = 1;
    // Real painted flower sprites on the paper (Home-tile weight)
    if (!blitAsset(cx, Assets, 'flowerSunflower', -pw * 0.12, ph * 0.05, ph * 0.55)) {
      cx.fillStyle = '#FFD54F';
      cx.beginPath(); cx.arc(-pw * 0.12, 0, pw * 0.12, 0, 7); cx.fill();
    }
    blitAsset(cx, Assets, 'flowerDaisy', pw * 0.18, ph * 0.12, ph * 0.32);
    blitAsset(cx, Assets, 'kitBflyOrangeComposite', pw * 0.05, -ph * 0.18, ph * 0.28)
      || blitAsset(cx, Assets, 'butterfly02', pw * 0.05, -ph * 0.18, ph * 0.28);
    cx.restore();
    drawCrayonStick(cx, x + w * 0.78, y + h * 0.7, h * 0.34, 0.4, '#ff6b6b');
    drawCrayonStick(cx, x + w * 0.88, y + h * 0.68, h * 0.32, 0.55, '#ffd63c');
    drawCrayonStick(cx, x + w * 0.96, y + h * 0.66, h * 0.3, 0.7, '#4db7ff');
    // Haven is drawn by the host beside the cards — never inside the thumb
  }

  /** Trace & Color art: painted sunflower page half-traced, crayon mid-stroke. */
  function drawHubTraceScene(cx, x, y, w, h, Assets, opts) {
    opts = opts || {};
    if (!opts.skipSky) paintHubSky(cx, x, y, w, h);
    const pw = w * 0.64, ph = h * 0.74;
    cx.save();
    cx.translate(x + w * 0.4, y + h * 0.48);
    cx.rotate(-0.04);
    cx.fillStyle = 'rgba(40,28,16,0.22)';
    cx.fillRect(-pw / 2 + 3, -ph / 2 + 4, pw, ph);
    cx.fillStyle = '#fffdf6';
    cx.fillRect(-pw / 2, -ph / 2, pw, ph);
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
    cx.strokeRect(-pw / 2, -ph / 2, pw, ph);
    // Clip left half → painted sunflower sprite; right half → dashed outline
    cx.save();
    cx.beginPath();
    cx.rect(-pw / 2, -ph / 2, pw * 0.52, ph);
    cx.clip();
    if (!blitAsset(cx, Assets, 'flowerSunflower', -pw * 0.02, ph * 0.06, ph * 0.78)) {
      const cy0 = -ph * 0.08;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        cx.fillStyle = i % 2 ? '#FFD54F' : '#FFB300';
        cx.beginPath();
        cx.ellipse(Math.cos(a) * pw * 0.16, cy0 + Math.sin(a) * pw * 0.16, pw * 0.08, pw * 0.12, a, 0, 7);
        cx.fill();
      }
      cx.fillStyle = '#6D4C41';
      cx.beginPath(); cx.arc(0, cy0, pw * 0.1, 0, 7); cx.fill();
    }
    cx.restore();
    // Right half dashed trace
    cx.save();
    cx.beginPath();
    cx.rect(0, -ph / 2, pw / 2, ph);
    cx.clip();
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4; cx.setLineDash([5, 4]); cx.lineCap = 'round';
    const cy0 = -ph * 0.08;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      if (Math.cos(a) < -0.05) continue;
      cx.beginPath();
      cx.ellipse(Math.cos(a) * pw * 0.16, cy0 + Math.sin(a) * pw * 0.16, pw * 0.08, pw * 0.12, a, 0, 7);
      cx.stroke();
    }
    cx.beginPath(); cx.arc(0, cy0, pw * 0.1, -Math.PI * 0.5, Math.PI * 0.5); cx.stroke();
    cx.setLineDash([]);
    cx.restore();
    cx.restore();
    drawCrayonStick(cx, x + w * 0.8, y + h * 0.4, h * 0.38, 0.5, '#FB8C00');
    cx.strokeStyle = '#FB8C00'; cx.lineWidth = Math.max(3.5, w * 0.022); cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(x + w * 0.58, y + h * 0.3);
    cx.quadraticCurveTo(x + w * 0.68, y + h * 0.26, x + w * 0.74, y + h * 0.34);
    cx.stroke();
  }

  /** Color-by-Numbers art: half-colored butterfly page + numbered spots + crayons. */
  function drawHubCbnScene(cx, x, y, w, h, helpers, Assets, opts) {
    opts = opts || {};
    if (!opts.skipSky) paintHubSky(cx, x, y, w, h);
    const pw = w * 0.58, ph = h * 0.7;
    const px = x + w * 0.36 - pw / 2, py = y + h * 0.48 - ph / 2;
    cx.save();
    cx.translate(px + pw / 2, py + ph / 2);
    cx.rotate(-0.05);
    cx.fillStyle = 'rgba(40,28,16,0.22)';
    cx.fillRect(-pw / 2 + 3, -ph / 2 + 4, pw, ph);
    cx.fillStyle = '#fffdf6';
    cx.fillRect(-pw / 2, -ph / 2, pw, ph);
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
    cx.strokeRect(-pw / 2, -ph / 2, pw, ph);
    cx.restore();
    // Prefer Home Colors tile art / painted CBN butterfly
    const colored = Assets && Assets.get && (Assets.get('homeTileColor') || Assets.get('cbnButterflyColored'));
    if (colored && colored.width) {
      const pad = Math.min(pw, ph) * 0.08;
      const availW = pw - pad * 2, availH = ph - pad * 2;
      const scale = Math.min(availW / colored.width, availH / colored.height);
      const dw = colored.width * scale, dh = colored.height * scale;
      cx.drawImage(colored, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    } else if (helpers && typeof helpers.drawCbnButterfly === 'function') {
      helpers.drawCbnButterfly(px + pw * 0.06, py + ph * 0.08, pw * 0.88, ph * 0.82);
    } else {
      blitAsset(cx, Assets, 'kitBflyOrangeComposite', px + pw * 0.45, py + ph * 0.48, ph * 0.55);
    }
    // Half-page white veil so it reads as half-colored + number spots
    cx.fillStyle = 'rgba(255,253,246,0.55)';
    cx.fillRect(px + pw * 0.52, py + 4, pw * 0.46, ph - 8);
    [[0.28, 0.36, '1'], [0.48, 0.3, '2'], [0.4, 0.58, '3'], [0.66, 0.42, '4']].forEach(([u, v, n]) => {
      const nx = px + pw * u, ny = py + ph * v;
      cx.fillStyle = '#FFE27A';
      cx.beginPath(); cx.arc(nx, ny, Math.max(9, w * 0.038), 0, 7); cx.fill();
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 1.8; cx.stroke();
      cx.fillStyle = '#3a2a18';
      cx.font = '800 ' + Math.round(Math.max(10, w * 0.042)) + 'px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(n, nx, ny + 1);
    });
    drawCrayonStick(cx, x + w * 0.78, y + h * 0.55, h * 0.34, 0.4, '#ff6b6b');
    drawCrayonStick(cx, x + w * 0.88, y + h * 0.52, h * 0.32, 0.55, '#c8a0ff');
    drawCrayonStick(cx, x + w * 0.96, y + h * 0.5, h * 0.28, 0.7, '#4db7ff');
  }

  /**
   * Colors menu: three Home-style gold-ring tiles on the meadow (no rounded cards / cream).
   * Haven is drawn by the host beside the tiles, never overlapping them.
   */
  function drawHub(cx, W, H, padT, padB, Assets, helpers) {
    hits = { tiles: [] };
    // Meadow is painted by the host (bgDrawn); never fall back to plain cream here.
    if (!(helpers && helpers.bgDrawn)) {
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9fd6f5');
      g.addColorStop(0.55, '#c8e8a8');
      g.addColorStop(1, '#6db84a');
      cx.fillStyle = g;
      cx.fillRect(0, 0, W, H);
    }
    drawTitle(cx, W);
    const tiles = [
      { id: 'cbn', label: 'Color by Numbers' },
      { id: 'free', label: 'Free Draw' },
      { id: 'trace', label: 'Trace & Color' }
    ];
    const gap = 14;
    const landscape = W > H * 1.05;
    const topY = contentTop() + 36;
    const botY = H - padB - (landscape ? 24 : 20);
    if (landscape) {
      const tw = Math.min(220, (W - 48 - gap * 2) / 3);
      const th = Math.min(botY - topY, 300);
      let x = (W - (tw * 3 + gap * 2)) / 2;
      tiles.forEach((t) => {
        drawHubTile(cx, x, topY, tw, th, t, helpers, Assets);
        hits.tiles.push({ id: t.id, x, y: topY, w: tw, h: th });
        x += tw + gap;
      });
    } else {
      const havenStrip = W >= 700 ? 118 : 138; // room for all of Haven at her usual size
      const big = W >= 700;
      const tw = Math.min(W - 24 - havenStrip - (big ? 60 : 0), big ? 520 : 268);
      const th = Math.min(tw * (big ? 0.55 : 0.92), (botY - topY - gap * 2) / 3);
      const x = 14;
      let y = topY;
      tiles.forEach((t) => {
        drawHubTile(cx, x, y, tw, th, t, helpers, Assets);
        hits.tiles.push({ id: t.id, x, y, w: tw, h: th });
        y += th + gap;
      });
    }
  }

  /** Home gold-ring tile + wood name sign (approved menu-tile style — not a rounded card). */
  function drawHubGoldRing(cx, cx0, cy0, rr) {
    const ringW = Math.max(2.8, Math.min(5.5, rr * 0.042));
    cx.save();
    cx.fillStyle = 'rgba(42, 26, 12, 0.16)';
    cx.beginPath();
    cx.ellipse(cx0 + rr * 0.02, cy0 + rr * 0.96, rr * 0.68, rr * 0.11, 0, 0, 7);
    cx.fill();
    cx.strokeStyle = 'rgba(255, 248, 226, 0.75)';
    cx.lineWidth = Math.max(1.2, ringW * 0.45);
    cx.beginPath(); cx.arc(cx0, cy0, rr + ringW * 0.55, 0, 7); cx.stroke();
    const gold = cx.createLinearGradient(cx0 - rr, cy0 - rr, cx0 + rr, cy0 + rr);
    gold.addColorStop(0, '#ffe9a8');
    gold.addColorStop(0.5, '#ebc24e');
    gold.addColorStop(1, '#dbac38');
    cx.strokeStyle = gold;
    cx.lineWidth = ringW;
    cx.beginPath(); cx.arc(cx0, cy0, rr, 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(255, 248, 210, 0.5)';
    cx.lineWidth = Math.max(0.7, ringW * 0.2);
    cx.beginPath(); cx.arc(cx0, cy0, rr - ringW * 0.5, 0, 7); cx.stroke();
    cx.restore();
  }

  function drawHubTile(cx, x, y, w, h, t, helpers, Assets) {
    const labH = Math.max(22, Math.min(34, h * 0.2));
    const artBox = Math.min(w - 8, h - labH - 8);
    const cx0 = x + w / 2;
    const cy0 = y + 6 + artBox / 2;
    const rr = artBox * 0.46;
    // Round scene port (Home style) — no rectangular card behind it
    cx.save();
    cx.beginPath();
    cx.arc(cx0, cy0, rr - 1.5, 0, 7);
    cx.clip();
    if (t.id === 'cbn') drawHubCbnScene(cx, cx0 - rr, cy0 - rr, rr * 2, rr * 2, helpers, Assets, {});
    else if (t.id === 'free') drawHubFreeScene(cx, cx0 - rr, cy0 - rr, rr * 2, rr * 2, Assets);
    else drawHubTraceScene(cx, cx0 - rr, cy0 - rr, rr * 2, rr * 2, Assets, {});
    cx.restore();
    drawHubGoldRing(cx, cx0, cy0, rr);

    // Wood name sign under the ring (Home plank), not text on a card
    const signY = cy0 + rr + 6;
    const signH = Math.max(20, labH - 4);
    const signW = Math.min(w - 8, Math.max(110, t.label.length * 9 + 28));
    const sx = cx0 - signW / 2;
    cx.save();
    const plank = cx.createLinearGradient(sx, signY, sx, signY + signH);
    plank.addColorStop(0, '#e8c890');
    plank.addColorStop(0.5, '#c09050');
    plank.addColorStop(1, '#8a5528');
    cx.fillStyle = plank;
    cx.strokeStyle = '#2a1608';
    cx.lineWidth = 2;
    cx.beginPath();
    const notch = Math.max(6, signW * 0.08);
    cx.moveTo(sx + notch, signY + 1);
    cx.quadraticCurveTo(sx + signW * 0.5, signY - 2, sx + signW - notch, signY + 1);
    cx.quadraticCurveTo(sx + signW + 1, signY + signH * 0.5, sx + signW - notch, signY + signH - 1);
    cx.quadraticCurveTo(sx + signW * 0.5, signY + signH + 2, sx + notch, signY + signH - 1);
    cx.quadraticCurveTo(sx - 1, signY + signH * 0.5, sx + notch, signY + 1);
    cx.closePath();
    cx.fill(); cx.stroke();
    cx.fillStyle = '#1e1814';
    cx.font = '800 ' + Math.round(Math.min(16, signH * 0.55)) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(t.label, cx0, signY + signH / 2 + 0.5);
    cx.restore();
  }

  function drawTracePick(cx, W, H, padT, padB) {
    hits = { pics: [], levels: [], scroll: null };
    drawTitle(cx, W);
    const lw = 88, lh = 44, lg = 10; // big enough for a small finger
    let lx = (W - (lw * 3 + lg * 2)) / 2;
    const ly = contentTop() + 40;
    for (let L = 1; L <= 3; L++) {
      // Batch S3: painted wooden signs; the picked one has the gold ring she knows from Home
      if (outlineLevel === L) { cx.strokeStyle = '#f2b632'; cx.lineWidth = 8; cx.beginPath(); if (cx.roundRect) cx.roundRect(lx + 3, ly + 5, lw - 6, lh - 10, 8); else cx.rect(lx + 3, ly + 5, lw - 6, lh - 10); cx.stroke(); }
      plank(cx, { x: lx, y: ly, w: lw, h: lh }, 'Level ' + L, 15);
      hits.levels.push({ L, x: lx, y: ly, w: lw, h: lh });
      lx += lw + lg;
    }
    const list = subjectsAtLevel(outlineLevel);
    const cols = W >= 700 ? 4 : 2;
    const gap = 12;
    const top = ly + 58;
    const bot = H - (W > H * 1.1 && H < 520 ? 12 : padB + 16);
    const low = W > H * 1.1 && H < 520, usableW = W - 32 - (low ? 60 : 0); // sideways phone: Home keeps its corner
    const tw = (usableW - gap * (cols - 1)) / cols;
    const th = Math.min(W >= 700 && H > 700 ? 190 : 150, tw * 0.95);
    const rows = Math.ceil(list.length / cols);
    const contentH = rows * (th + gap) - gap;
    const viewH = bot - top;
    const maxScroll = Math.max(0, contentH - viewH);
    pickScroll = Math.max(0, Math.min(maxScroll, pickScroll));
    hits.scroll = { x: 16, y: top, w: usableW, h: viewH, max: maxScroll };
    cx.save();
    cx.beginPath();
    cx.rect(0, top - 2, W, viewH + 4);
    cx.clip();
    const pastels = ['#E8D5F5', '#FFE0B2', '#C8E6C9', '#BBDEFB', '#F8BBD0', '#FFF9C4'];
    list.forEach((o, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const x = 16 + col * (tw + gap);
      const y = top + row * (th + gap) - pickScroll;
      if (y + th < top - 4 || y > top + viewH + 4) {
        hits.pics.push({ id: o.id, x, y, w: tw, h: th });
        return;
      }
      // Home-tile card: pastel rounded + round painted port + label
      woodCard(cx, x, y, tw, th, o.fill || pastels[i % pastels.length]);
      const labH = Math.max(18, th * 0.18);
      const artBox = Math.min(tw - 20, th - labH - 16);
      const ax0 = x + (tw - artBox) / 2, ay0 = y + 9;
      const rr = artBox * 0.5, cx0 = ax0 + artBox / 2, cy0 = ay0 + artBox / 2;
      cx.beginPath(); cx.arc(cx0, cy0, rr, 0, 7);
      cx.fillStyle = '#FFF8E7'; cx.fill();
      cx.strokeStyle = '#2A2218'; cx.lineWidth = 2; cx.stroke();
      cx.save();
      cx.beginPath(); cx.arc(cx0, cy0, rr - 1, 0, 7); cx.clip();
      paintHubSky(cx, cx0 - rr, cy0 - rr, rr * 2, rr * 2);
      const entry = svgCache[o.id + '-L' + outlineLevel];
      const s = artBox * 0.72;
      if (entry && entry.img) {
        const iw = entry.img.width || entry.vb.w, ih = entry.img.height || entry.vb.h;
        const sc = Math.min(s / iw, s / ih);
        const dw = iw * sc, dh = ih * sc;
        // Painted under-wash + multiply tint so line-art thumbs read colored-in
        const fills = [
          ['#F48FB1', '#CE93D8'], ['#EF5350', '#FFCDD2'], ['#FFD54F', '#FFE082'],
          ['#FFB300', '#FFF176'], ['#F48FB1', '#F8BBD0'], ['#A5D6A7', '#C8E6C9'],
          ['#64B5F6', '#BBDEFB'], ['#EF9A9A', '#FFCDD2'], ['#81C784', '#C5E1A5'],
          ['#A1887F', '#D7CCC8']
        ][i % 10];
        cx.fillStyle = fills[0];
        cx.beginPath();
        cx.ellipse(cx0, cy0 + dh * 0.02, dw * 0.42, dh * 0.42, 0, 0, 7);
        cx.fill();
        cx.fillStyle = fills[1];
        cx.globalAlpha = 0.55;
        cx.beginPath();
        cx.ellipse(cx0 - dw * 0.1, cy0 - dh * 0.08, dw * 0.22, dh * 0.22, 0, 0, 7);
        cx.fill();
        cx.globalAlpha = 1;
        cx.drawImage(entry.img, cx0 - dw / 2, cy0 - dh / 2, dw, dh);
      } else {   // Batch S3: no tinted square behind the picture any more
        cx.fillStyle = '#5a4030';
        cx.font = '700 12px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText('…', cx0, cy0);
        loadSvg(o.id, outlineLevel);
      }
      cx.restore();
      cx.fillStyle = '#3a2a18';
      cx.font = '800 13px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(o.label, x + tw / 2, y + th - 6 - labH * 0.5);
      hits.pics.push({ id: o.id, x, y, w: tw, h: th });
    });
    cx.restore();
    if (maxScroll > 4) {
      cx.fillStyle = 'rgba(90,64,48,0.35)';
      const bh = Math.max(24, viewH * (viewH / contentH));
      const by = top + (viewH - bh) * (pickScroll / maxScroll);
      cx.fillRect(W - 10, by, 4, bh);
    }
  }

  const icons = {};
  function icon(name) {
    if (!icons[name]) { icons[name] = new Image(); icons[name].src = 'assets/color-f/' + name + '.svg'; }
    return icons[name].complete && icons[name].naturalWidth ? icons[name] : null;
  }
  const rbox = (cx, x, y, w, h, r) => { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else cx.rect(x, y, w, h); };

  /**
   * Bees-style painted arrow at Trace start (Ted: no pointing hands).
   * Keeps butterfly outline + paper frame; arrow points at the numbered start.
   */
  function drawStorybookPointer(cx, x, y, ang) {
    const bob = Math.sin(performance.now() / 260) * 3;
    const tipX = x + Math.cos(ang) * 10;
    const tipY = y + Math.sin(ang) * 10 + bob;
    const shaft = 48;
    const sx = tipX - Math.cos(ang) * shaft;
    const sy = tipY - Math.sin(ang) * shaft;
    const t = performance.now() / 1000;
    cx.save();
    cx.fillStyle = 'rgba(255, 220, 120, 0.36)';
    cx.beginPath();
    cx.arc(tipX, tipY, 16, 0, 7);
    cx.fill();
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    cx.setLineDash([11, 7]);
    cx.lineDashOffset = -t * 22;
    cx.strokeStyle = '#fff8e7';
    cx.lineWidth = 12;
    cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tipX, tipY); cx.stroke();
    cx.strokeStyle = '#2a9fd8';
    cx.lineWidth = 7;
    cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tipX, tipY); cx.stroke();
    cx.setLineDash([]);
    cx.translate(tipX, tipY);
    cx.rotate(ang);
    cx.beginPath();
    cx.moveTo(5, 0);
    cx.lineTo(-20, -13);
    cx.lineTo(-20, 13);
    cx.closePath();
    cx.strokeStyle = '#fff8e7';
    cx.lineWidth = 4.5;
    cx.stroke();
    cx.fillStyle = '#2a9fd8';
    cx.fill();
    cx.restore();
  }

  /** A wax crayon standing in the box; the one she picked stands taller. */
  function drawCrayon(cx, x, y, w, h, hex, on) {
    const tip = w * 0.62, line = '#4a2e1b';
    cx.save();
    cx.lineJoin = 'round'; cx.strokeStyle = line; cx.lineWidth = on ? 3 : 2.2; cx.fillStyle = hex;
    if (on) { cx.shadowColor = '#ffcf3f'; cx.shadowBlur = 14; }
    cx.beginPath(); cx.moveTo(x + w * 0.2, y + tip); cx.lineTo(x + w * 0.38, y + 2); cx.lineTo(x + w * 0.62, y + 2); cx.lineTo(x + w * 0.8, y + tip); cx.closePath(); cx.fill(); cx.stroke();
    rbox(cx, x + w * 0.06, y + tip, w * 0.88, h - tip, 5); cx.fill(); cx.shadowBlur = 0; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.32)'; cx.fillRect(x + w * 0.18, y + tip + 4, w * 0.13, h - tip - 8);
    cx.fillStyle = hex === '#212121' ? 'rgba(255,255,255,0.3)' : 'rgba(40,24,10,0.28)';
    cx.fillRect(x + w * 0.1, y + tip + (h - tip) * 0.2, w * 0.8, 3); cx.fillRect(x + w * 0.1, y + tip + (h - tip) * 0.72, w * 0.8, 3);
    cx.restore();
  }

  function drawTools(cx) {
    const T = tools, n = CRAYONS.length, big = view.W >= 700 && view.H >= 700;
    const cols = T.side ? n / 2 : n, gap = T.side ? 6 : big ? 10 : 3;
    const cw = Math.min(big ? 48 : 40, (T.w - gap * (cols - 1)) / cols), ch = T.low ? 52 : big ? 82 : 60, lift = T.low ? 6 : 10;
    const x0 = T.x + (T.w - cw * cols - gap * (cols - 1)) / 2;
    let y = T.y + lift + 2;
    hits.crayons = CRAYONS.map((c, i) => {
      const x = x0 + (i % cols) * (cw + gap), yy = y + ((i / cols) | 0) * (ch + lift);
      const hop = nudgeT > 0 ? Math.abs(Math.sin(nudgeT * 9 + i * 0.7)) * 9 : 0;
      const on = i === crayon && !erasing;
      drawCrayon(cx, x, yy - (on ? lift : 0) - hop, cw, ch, c.hex, on);
      return { i, x: x - gap / 2, y: yy - lift, w: cw + gap, h: ch + lift };
    });
    y += (ch + lift) * Math.ceil(n / cols) + 2;
    const per = T.side ? 3 : 6, sg = T.side || big ? 14 : 8;
    const s = Math.min(T.low ? 58 : big ? 70 : 54, (T.w - sg * (per - 1)) / per);
    const bx = T.x + (T.w - s * per - sg * (per - 1)) / 2;
    const plain = !erasing && !bucket;
    [['brush', plain], ['bucket', bucket], ['eraser', erasing], ['undo', 0], ['clear', 0], ['done', 0]].forEach(([id, on], i) => {
      const x = bx + (i % per) * (s + sg), yy = y + ((i / per) | 0) * (s + (T.low ? 6 : 12)), im = icon(id), q = s * 0.7;
      cx.save();
      if (!strokes.length && id === 'undo') cx.globalAlpha = 0.45;
      rbox(cx, x, yy, s, s, 14);
      cx.fillStyle = id === 'done' ? '#5ecf7a' : on ? '#ffe082' : '#FFF8E7'; cx.fill();
      cx.strokeStyle = '#5a4030'; cx.lineWidth = on ? 4 : 2.4; cx.stroke();
      if (im) cx.drawImage(im, x + (s - q) / 2, yy + (s - q) / 2 - (id === 'brush' ? 3 : 0), q, q);
      if (id === 'brush') for (let k = 0; k < 3; k++) { cx.beginPath(); cx.arc(x + s * (0.3 + k * 0.2), yy + s * 0.88, k === brushI ? 4 : 2.4, 0, 7); cx.fillStyle = k === brushI ? CRAYONS[crayon].hex : '#c9b79c'; cx.fill(); }
      cx.restore();
      hits[id] = { x, y: yy, w: s, h: s };
    });
  }

  function drawStudio(cx, W, H, padT, padB, helpers) {
    const kept = hits; hits = {};
    layoutPage();
    if (!(helpers && helpers.bgDrawn)) {
      cx.fillStyle = '#FFF6E5';
      cx.fillRect(0, 0, W, H);
    }
    if (H >= 520) drawTitle(cx, W);
    if (mode === 'trace' || mode === 'color') drawStepStrip(cx, W);

    cx.fillStyle = '#ffffff';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.6;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(pageBox.x, pageBox.y, pageBox.w, pageBox.h, 12);
    else cx.rect(pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    cx.fill(); cx.stroke();
    if (paint) cx.drawImage(paint, pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    if (ink) cx.drawImage(ink, pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    hits.page = Object.assign({}, pageBox);

    if (mode === 'trace') {
      if (!svgReady) {
        cx.fillStyle = '#5a4030';
        cx.font = '700 16px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'center';
        cx.fillText('Loading picture…', W / 2, pageBox.y + pageBox.h / 2);
      }
      const d = startDot();
      if (d) {
        const pulse = 1 + 0.12 * Math.sin(performance.now() / 180), k = W >= 700 ? 1.35 : 1;
        if (d.next) {
          const ang = Math.atan2(d.next.y - d.y, d.next.x - d.x);
          cx.save(); cx.translate(d.x, d.y); cx.rotate(ang); cx.scale(k, k);
          cx.fillStyle = '#E65100'; cx.strokeStyle = '#FFF8E7'; cx.lineWidth = 2;
          cx.beginPath(); cx.moveTo(30, 0); cx.lineTo(16, -9); cx.lineTo(16, 9); cx.closePath(); cx.stroke(); cx.fill();
          cx.restore();
        }
        // Numbered start: 1, then 2, then 3
        cx.fillStyle = '#FFD54F'; cx.strokeStyle = '#E65100'; cx.lineWidth = 3;
        cx.beginPath(); cx.arc(d.x, d.y, 14 * k * pulse, 0, 7); cx.fill(); cx.stroke();
        cx.fillStyle = '#3a2a18'; cx.font = '800 ' + Math.round(17 * k) + 'px Fredoka, system-ui, sans-serif'; cx.textAlign = 'center';
        cx.fillText(String(tracePathI + 1), d.x, d.y + 6 * k);
        // Until she touches it, an arrow points at the start (Ted: arrows, no pointing hands)
        if (!drawing && tracePaths[tracePathI].prog < 0.02) {
          const ang = d.next ? Math.atan2(d.next.y - d.y, d.next.x - d.x) : 0;
          drawStorybookPointer(cx, d.x - Math.cos(ang) * 30 * k, d.y - Math.sin(ang) * 30 * k, ang);
        }
      }
      cx.fillStyle = '#5a4030';
      cx.font = '800 ' + (W >= 700 ? 26 : 19) + 'px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      if (tools.side) cx.fillText('Follow the dots!', tools.x + tools.w / 2, tools.y + 30);
      else cx.fillText('Follow the dots!', W / 2, tools.y + 26);
    }

    if (mode === 'free' || mode === 'color') { if (flyT <= 0) drawTools(cx); else hits = Object.assign({}, kept, hits); } // put away while Haven cheers

    if (clearAsk) {
      cx.fillStyle = 'rgba(30,24,18,0.4)'; cx.fillRect(0, 0, W, H);
      const bw = Math.min(330, W - 40), bh = 196;
      const bx = (W - bw) / 2, by = (H - bh) / 2;
      const card = (x, y, w, h, r, fill, line) => { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h); cx.fillStyle = fill; cx.fill(); cx.strokeStyle = '#5a4030'; cx.lineWidth = line; cx.stroke(); };
      card(bx, by, bw, bh, 14, '#FFF8E7', 2.6);
      // Two pictures to tap: her drawing (keep it) and an empty page (start fresh)
      const pw = (bw - 48) / 2, ph = bh - 32;
      const no = { x: bx + 16, y: by + 16, w: pw, h: ph }, yes = { x: bx + 32 + pw, y: by + 16, w: pw, h: ph };
      card(no.x, no.y, pw, ph, 12, '#CDEFC9', 2.4); card(yes.x, yes.y, pw, ph, 12, '#FFE3C2', 2.4);
      const sh = ph - 52, sw = Math.min(pw - 28, sh * 0.86);
      [no, yes].forEach((q, i) => {
        const sx = q.x + (pw - sw) / 2, sy = q.y + 12;
        card(sx, sy, sw, sh, 5, '#ffffff', 2.2);
        if (!i) [paint, ink].forEach((m) => { if (m) cx.drawImage(m, sx + 2, sy + 2, sw - 4, sh - 4); });
        cx.fillStyle = '#3a2a18'; cx.font = '800 17px Fredoka, system-ui, sans-serif'; cx.textAlign = 'center';
        cx.fillText(i ? 'New page' : 'Keep it', q.x + pw / 2, q.y + ph - 14);
      });
      hits.clearYes = yes; hits.clearNo = no;
    }

    drawCheer(cx, W, H);
  }

  /** Done: sparkles, and the picture flies off to the gallery wall. */
  function drawCheer(cx, W, H) {
    if (cheerT > 0 || flyT > 0) {
      const t = cheerT > 0 ? cheerT : flyT;
      cx.fillStyle = 'rgba(255, 220, 80, ' + Math.min(0.85, t) + ')';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + t * 4;
        const rad = 50 + (1 - Math.min(1, t)) * 40;
        cx.beginPath();
        cx.arc(W * 0.5 + Math.cos(a) * rad, H * 0.38 + Math.sin(a) * rad * 0.65, 5, 0, 7);
        cx.fill();
      }
    }
    if (flyT > 0 && flyThumb) {
      if (!flyImg || flyImg._src !== flyThumb) {
        flyImg = new Image();
        flyImg._src = flyThumb;
        flyImg.src = flyThumb;
      }
      const u = 1 - Math.min(1, flyT / 1.6);
      const x = pageBox.x + pageBox.w / 2 + (W * 0.72 - pageBox.x - pageBox.w / 2) * u;
      const y = pageBox.y + pageBox.h / 2 + (view.padT + 160 - pageBox.y) * u;
      const sc = 1 - 0.55 * u;
      if (flyImg.complete && flyImg.width) {
        const dw = 120 * sc, dh = 100 * sc;
        const fx = x - dw / 2, fy = y - dh / 2;
        const m = Math.max(10, 14 * sc); // painted ornate frame depth
        cx.save();
        const rx = fx - m, ry = fy - m, rw = dw + m * 2, rh = dh + m * 2;
        // Soft shadow under the flying frame
        cx.fillStyle = 'rgba(40,22,8,0.22)';
        cx.beginPath();
        cx.ellipse(x, fy + dh + m * 0.7, rw * 0.42, 7 * sc, 0, 0, 7);
        cx.fill();
        // Outer carved molding (bowed — painted picture frame, not a plain brown box)
        const og = cx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        og.addColorStop(0, '#f0d8a0');
        og.addColorStop(0.35, '#d4a060');
        og.addColorStop(0.7, '#a06838');
        og.addColorStop(1, '#6a3814');
        cx.fillStyle = og;
        cx.strokeStyle = '#2a1608';
        cx.lineWidth = Math.max(2.2, 2.6 * sc);
        cx.beginPath();
        const notch = Math.max(6, 9 * sc);
        cx.moveTo(rx + notch, ry + 2);
        cx.quadraticCurveTo(rx + rw * 0.5, ry - 4 * sc, rx + rw - notch, ry + 2);
        cx.quadraticCurveTo(rx + rw + 3 * sc, ry + rh * 0.5, rx + rw - notch, ry + rh - 2);
        cx.quadraticCurveTo(rx + rw * 0.5, ry + rh + 4 * sc, rx + notch, ry + rh - 2);
        cx.quadraticCurveTo(rx - 3 * sc, ry + rh * 0.5, rx + notch, ry + 2);
        cx.closePath();
        cx.fill(); cx.stroke();
        // Mid gold fillet
        cx.strokeStyle = '#f0d060';
        cx.lineWidth = Math.max(2.4, 3.2 * sc);
        const gx = fx - m * 0.55, gy = fy - m * 0.55, gw = dw + m * 1.1, gh = dh + m * 1.1;
        cx.strokeRect(gx, gy, gw, gh);
        // Bright highlight on top edge of molding
        cx.strokeStyle = 'rgba(255,248,210,0.55)';
        cx.lineWidth = Math.max(1.2, 1.6 * sc);
        cx.beginPath();
        cx.moveTo(rx + notch + 2, ry + 4 * sc);
        cx.quadraticCurveTo(rx + rw * 0.5, ry + 1, rx + rw - notch - 2, ry + 4 * sc);
        cx.stroke();
        // Cream mat
        cx.fillStyle = '#fff6e4';
        cx.fillRect(fx - m * 0.28, fy - m * 0.28, dw + m * 0.56, dh + m * 0.56);
        // Inner picture edge
        cx.strokeStyle = '#5a3418';
        cx.lineWidth = Math.max(1.4, 1.8 * sc);
        cx.strokeRect(fx - 1, fy - 1, dw + 2, dh + 2);
        cx.drawImage(flyImg, fx, fy, dw, dh);
        // Daisy corner pins
        [[rx + 7 * sc, ry + 7 * sc], [rx + rw - 7 * sc, ry + 7 * sc],
         [rx + 7 * sc, ry + rh - 7 * sc], [rx + rw - 7 * sc, ry + rh - 7 * sc]].forEach(([px, py]) => {
          for (let i = 0; i < 5; i++) {
            const a = i * Math.PI * 0.4;
            cx.fillStyle = '#fff8e8';
            cx.beginPath();
            cx.ellipse(px + Math.cos(a) * 3.2 * sc, py + Math.sin(a) * 3.2 * sc, 2.2 * sc, 1.4 * sc, a, 0, 7);
            cx.fill();
          }
          cx.fillStyle = '#f0c040';
          cx.beginPath(); cx.arc(px, py, Math.max(1.2, 1.6 * sc), 0, 7); cx.fill();
        });
        cx.restore();
      }
    }
  }

  function draw(cx, Assets, helpers) {
    const { W, H, padT, padB } = view;
    const help = helpers || {};
    if (mode === 'hub') drawHub(cx, W, H, padT, padB, Assets, help);
    else if (mode === 'trace-pick') {
      if (!help.bgDrawn) { cx.fillStyle = '#FFF6E5'; cx.fillRect(0, 0, W, H); }
      drawTracePick(cx, W, H, padT, padB);
    } else if (mode === 'free' && window.HGFreeDraw) {
      // Meadow/cream already painted by host; studio fills edge-to-edge under banner
      HGFreeDraw.setView(W, H, padT, padB);
      HGFreeDraw.draw(cx);
      drawCheer(cx, W, H);
    } else drawStudio(cx, W, H, padT, padB, help);
  }

  function inHit(p, r) {
    return !!(r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  }

  function press(x, y, ptrId) {
    if (mode === 'free' && window.HGFreeDraw) {
      if (flyT > 0) return { type: 'ui' };
      const r = HGFreeDraw.press(x, y, ptrId);
      if (r && r.type === 'done' && r.thumb) {   // the same happy ending as Trace: then the Greenhouse wall
        cheerT = 1.4; flyT = 1.6; flyThumb = r.thumb; flyImg = null;
        pageBox = { x: view.W * 0.1, y: view.padT + 90, w: view.W * 0.8, h: Math.max(160, view.H * 0.5) };
      }
      return r;
    }
    const p = { x, y };
    if (clearAsk) {
      if (inHit(p, hits.clearYes)) { clearPage(); clearAsk = 0; return { type: 'cleared' }; }
      if (inHit(p, hits.clearNo)) { clearAsk = 0; return { type: 'ui' }; }
      return { type: 'ui' };
    }
    if (flyT > 0) return { type: 'ui' };
    if (mode === 'hub') {
      const t = (hits.tiles || []).find((r) => inHit(p, r));
      if (t) return { type: 'hub', id: t.id };
      return null;
    }
    if (mode === 'trace-pick') {
      const L = (hits.levels || []).find((r) => p.x >= r.x - 2 && p.x <= r.x + r.w + 2 && p.y >= r.y - 2 && p.y <= r.y + r.h + 2); // 48 px for a small finger
      if (L) {
        outlineLevel = L.L;
        pickScroll = 0;
        subjectsAtLevel(outlineLevel).forEach((s) => { loadSvg(s.id, outlineLevel); });
        return { type: 'ui' };
      }
      if (hits.scroll && inHit(p, hits.scroll)) {
        pickDrag = { y0: y, s0: pickScroll, moved: 0 };
      }
      const pic = (hits.pics || []).find((r) => inHit(p, r));
      if (pic && !(pickDrag && pickDrag.moved)) {
        // defer start until release if scrolling
        pickDrag = pickDrag || { y0: y, s0: pickScroll, moved: 0 };
        pickDrag.pic = pic; // the scroll area is under every picture: without this a tap opened nothing
        return { type: 'ui' };
      }
      return null;
    }
    // A second finger or a resting hand never pulls the line away from the finger that is drawing
    if (drawing && activePtr != null && ptrId != null && ptrId !== activePtr && performance.now() - moveAt < 2500) return null;
    if (hits.brush && inHit(p, hits.brush)) {
      if (!erasing && !bucket) brushI = (brushI + 1) % BRUSH.length;   // first tap: back to the brush; next taps: its size
      erasing = 0; bucket = 0; return { type: 'ui' };
    }
    if (hits.bucket && inHit(p, hits.bucket)) {
      bucket = bucket ? 0 : 1; erasing = 0; return { type: 'ui' };
    }
    if (hits.eraser && inHit(p, hits.eraser)) {
      erasing = erasing ? 0 : 1; bucket = 0; return { type: 'ui' };
    }
    if (hits.undo && inHit(p, hits.undo)) { undo(); return { type: 'ui' }; }
    if (hits.clear && inHit(p, hits.clear)) { clearAsk = 1; return { type: 'ui' }; }
    if (hits.done && inHit(p, hits.done)) {
      if (!marks) { nudgeT = 1.2; return { type: 'ui' }; }   // an empty page is not a picture yet: the crayons hop instead
      const thumb = exportThumb();
      cheerT = 1.4; flyT = 1.6; flyThumb = thumb; flyImg = null;
      return { type: 'done', kind: mode === 'free' ? 'free' : 'trace', thumb, outlineId };
    }
    const cr = (hits.crayons || []).find((r) => inHit(p, r));
    if (cr) { crayon = cr.i; erasing = 0; return { type: 'ui' }; }

    if (hits.page && inHit(p, hits.page)) {
      activePtr = ptrId == null ? 1 : ptrId;
      drawing = 1; away = 0; moveAt = performance.now();
      if (mode === 'trace') {
        advanceTrace(x, y);
        return { type: 'draw' };
      }
      if (mode === 'free' || mode === 'color') {
        if (bucket && !erasing) {
          bucketFillAt(x, y);
          drawing = 0;
          return { type: 'draw' };
        }
        pushUndo();
        strokeAt(x, y, 0);
        return { type: 'draw' };
      }
    }
    return null;
  }

  function move(x, y, ptrId) {
    if (mode === 'free' && window.HGFreeDraw) return HGFreeDraw.move(x, y, ptrId);
    if (mode === 'trace-pick' && pickDrag) {
      const dy = pickDrag.y0 - y;
      if (Math.abs(dy) > 6) pickDrag.moved = 1;
      if (hits.scroll) {
        pickScroll = Math.max(0, Math.min(hits.scroll.max, pickDrag.s0 + dy));
      }
      return { type: 'ui' };
    }
    if (!drawing) return null;
    if (activePtr != null && ptrId != null && ptrId !== activePtr) return null;
    moveAt = performance.now();
    if (mode === 'trace') {
      const r = advanceTrace(x, y);
      if (r === 'colored') { drawing = 0; activePtr = null; } // the tracing finger must not leave a crayon line
      return r === 'colored' ? { type: 'trace-done' } : { type: 'draw' };
    }
    if ((mode === 'free' || mode === 'color') && !bucket) {
      if (!inPage(x, y)) { away = 1; return null; }
      strokeAt(x, y, !away);   // back from outside the paper: a new line, not one straight across
      away = 0;
      return { type: 'draw' };
    }
    return null;
  }

  function release(ptrId) {
    if (mode === 'free' && window.HGFreeDraw) return HGFreeDraw.release(ptrId);
    if (mode === 'trace-pick' && pickDrag) {
      const pic = pickDrag.pic;
      const moved = pickDrag.moved;
      pickDrag = null;
      if (!moved && pic) {
        startTrace(pic.id, outlineLevel);
        return { type: 'trace-start', id: pic.id };
      }
      return { type: 'ui' };
    }
    if (activePtr != null && ptrId != null && ptrId !== activePtr) return;
    drawing = 0; activePtr = null;
  }

  function tick(dt) {
    if (mode === 'free' && window.HGFreeDraw && flyT <= 0) return HGFreeDraw.tick(dt);
    if (nudgeT > 0) nudgeT = Math.max(0, nudgeT - dt);
    if (cheerT > 0) cheerT = Math.max(0, cheerT - dt);
    if (flyT > 0) {
      flyT = Math.max(0, flyT - dt);
      if (flyT <= 0) return { flyDone: 1 };
    }
    return null;
  }

  function debugCompleteTrace() {
    if (mode !== 'trace') return false;
    tracePaths.forEach((t) => { t.prog = 1; });
    tracePathI = tracePaths.length;
    mode = 'color';
    title = '2 · Color';
    drawSvgInk(1);
    return true;
  }

  function peek() {
    if (mode === 'free' && window.HGFreeDraw) {
      const p = HGFreeDraw.peek();
      return Object.assign({
        crayon: 0, brushI: 1, erasing: 0, bucket: 0, clearAsk: 0,
        cheerT, flyT, // Batch R1b: real cheer while the picture flies to My Art
        pageBox: { x: 0, y: 0, w: view.W, h: view.H },
        outlineId, outlineLevel, title, pickScroll, svgReady,
        tracePathI: 0, tracePathCount: 0, traceProg: [],
        outlines: catalog().map((o) => o.id)
      }, p);
    }
    return {
      mode, marks, crayon, brushI, erasing, bucket, clearAsk, cheerT, flyT, pageBox,
      outlineId, outlineLevel, title, pickScroll, svgReady,
      tracePathI, tracePathCount: tracePaths.length,
      traceProg: tracePaths.map((t) => t.prog),
      outlines: catalog().map((o) => o.id),
      hits: JSON.parse(JSON.stringify(hits))
    };
  }

  /** Screen-space guide polyline for the active (or given) trace path. */
  function getTraceGuide(pathIndex) {
    const i = pathIndex == null ? tracePathI : (pathIndex | 0);
    const tp = tracePaths[i];
    if (!tp || !tp.pts.length) return null;
    return {
      pathIndex: i,
      prog: tp.prog,
      pts: tp.pts.map((p) => ({
        x: pageBox.x + p.x * (pageBox.w / page.width),
        y: pageBox.y + p.y * (pageBox.h / page.height)
      }))
    };
  }

  /** Map SVG viewBox point → screen coords for the current outline. */
  function svgPointToScreen(sx, sy) {
    const entry = svgCache[outlineId + '-L' + outlineLevel];
    if (!entry || !page) return null;
    const mapped = mapSvgToPage([{ x: sx, y: sy }], entry.vb)[0];
    return {
      x: pageBox.x + mapped.x * (pageBox.w / page.width),
      y: pageBox.y + mapped.y * (pageBox.h / page.height)
    };
  }

  function setCrayonById(id) {
    const i = CRAYONS.findIndex((c) => c.id === id);
    if (i >= 0) { crayon = i; erasing = 0; return true; }
    return false;
  }

  function setBucket(on) { bucket = on ? 1 : 0; erasing = 0; }

  return {
    CRAYONS, MAX_GALLERY,
    get OUTLINES() { return catalog().map((o) => ({ id: o.id, label: o.label, levels: o.levels })); },
    setView, startHub, startFree, startTracePick, startTrace,
    draw, press, move, release, tick, peek, exportThumb, undo, clearPage,
    debugCompleteTrace, contentTop, loadSvg, getTraceGuide, svgPointToScreen,
    setCrayonById, setBucket, bucketFillAt,
    get mode() { return mode; }
  };
})();
if (typeof window !== 'undefined') window.HGColorStudio = HGColorStudio;
