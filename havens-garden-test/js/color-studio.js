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
  let strokes = [];
  let drawing = 0, lastX = 0, lastY = 0, activePtr = null;
  let clearAsk = 0;
  let cheerT = 0, flyT = 0, flyThumb = null, flyImg = null;
  let hits = {};
  let outlineId = 'butterfly', outlineLevel = 1;
  let title = 'Colors';
  let pickScroll = 0, pickDrag = null;
  let svgCache = Object.create(null); // key -> { img, paths:[{pts,len}], outerIdx, vb }
  let tracePaths = []; // array of { pts:[{x,y}], prog }
  let tracePathI = 0;
  let svgReady = 0;
  let hideHost = null;
  let hubIdleT = 0;
  let hubTransition = null; // { id, t, life, rect }
  let havenLayout = null; // { feetX, feetY, h, crayon } for host Haven draw

  function contentTop() { return view.padT + 64; }

  function setView(W, H, padT, padB) {
    view = { W: W | 0, H: H | 0, padT: padT | 0, padB: padB | 0 };
  }

  function ensurePages(pw, ph) {
    if (!page || page.width !== pw || page.height !== ph) {
      page = document.createElement('canvas');
      page.width = pw; page.height = ph;
      paint = document.createElement('canvas');
      paint.width = pw; paint.height = ph;
      ink = document.createElement('canvas');
      ink.width = pw; ink.height = ph;
      strokes = [];
    }
  }

  function layoutPage() {
    const { W, H, padB } = view;
    const toolH = Math.min(178, H * 0.3);
    const headerH = (mode === 'trace' || mode === 'color') ? 86 : 40;
    const top = contentTop() + headerH;
    const bot = H - padB - toolH;
    const wide = W > H * 1.05 || W >= 700;
    const rightHaven = wide ? Math.min(110, W * 0.16) : 0;
    const margin = 14;
    const w = Math.max(160, W - margin * 2 - rightHaven);
    const h = Math.max(150, bot - top);
    pageBox = { x: margin, y: top, w, h };
    ensurePages(Math.round(w), Math.round(h));
    return pageBox;
  }

  function fileFor(id, level) { return ASSET_BASE + id + '-L' + level + '.svg'; }

  function ensureHideHost() {
    if (hideHost && hideHost.isConnected) return hideHost;
    hideHost = document.createElement('div');
    hideHost.setAttribute('aria-hidden', 'true');
    hideHost.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;overflow:hidden;pointer-events:none;opacity:0';
    document.body.appendChild(hideHost);
    return hideHost;
  }

  function sampleGeom(el, n) {
    const tag = (el.tagName || '').toLowerCase();
    const pts = [];
    if (tag === 'circle') {
      const cx = +el.getAttribute('cx') || 0, cy = +el.getAttribute('cy') || 0, r = +el.getAttribute('r') || 0;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      return pts;
    }
    if (tag === 'ellipse') {
      const cx = +el.getAttribute('cx') || 0, cy = +el.getAttribute('cy') || 0;
      const rx = +el.getAttribute('rx') || 0, ry = +el.getAttribute('ry') || 0;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
      }
      return pts;
    }
    if (typeof el.getTotalLength === 'function') {
      try {
        const L = el.getTotalLength();
        if (!(L > 2)) return pts;
        const steps = Math.max(n, Math.min(80, (L / 4) | 0));
        for (let i = 0; i <= steps; i++) {
          const p = el.getPointAtLength((i / steps) * L);
          pts.push({ x: p.x, y: p.y });
        }
        return pts;
      } catch (e) { return pts; }
    }
    return pts;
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
      const host = ensureHideHost();
      const clone = svg.cloneNode(true);
      clone.setAttribute('width', String(vb.w));
      clone.setAttribute('height', String(vb.h));
      host.innerHTML = '';
      host.appendChild(clone);
      const els = [...clone.querySelectorAll('path,circle,ellipse,line,polyline,polygon')];
      const pathLens = [];
      els.forEach((el) => {
        let len = 0;
        try { if (typeof el.getTotalLength === 'function') len = el.getTotalLength(); } catch (e) {}
        if (!(len > 8)) {
          // rough length for circles
          const tag = (el.tagName || '').toLowerCase();
          if (tag === 'circle') len = 2 * Math.PI * (+el.getAttribute('r') || 0);
          else if (tag === 'ellipse') {
            const rx = +el.getAttribute('rx') || 0, ry = +el.getAttribute('ry') || 0;
            len = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
          }
        }
        if (len > 8) pathLens.push({ el, len });
      });
      pathLens.sort((a, b) => b.len - a.len);
      // How many outer/main paths to trace
      let take = level >= 3 ? 1 : (level === 2 ? Math.min(3, pathLens.length) : Math.min(2, pathLens.length));
      if (pathLens.length && level >= 3) {
        // include 2nd if nearly as long (split silhouette)
        if (pathLens[1] && pathLens[1].len > pathLens[0].len * 0.55) take = 2;
      }
      const chosen = pathLens.slice(0, Math.max(1, take));
      const paths = chosen.map((c) => {
        const raw = sampleGeom(c.el, 48);
        return { pts: raw, len: c.len };
      }).filter((p) => p.pts.length > 2);

      const blob = new Blob([text], { type: 'image/svg+xml' });
      const obj = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const entry = { img, paths, vb, key, url };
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
      if (lum > 168) { d[i + 3] = 0; continue; }
      // Force pure dark ink for clean outlines + flood walls
      d[i] = 30; d[i + 1] = 30; d[i + 2] = 30; d[i + 3] = 255;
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
    // Trace mode: dotted remaining + solid traced
    g.lineCap = 'round'; g.lineJoin = 'round';
    const lw = Math.max(3.5, page.width * 0.012);
    tracePaths.forEach((tp, i) => {
      const pts = tp.pts;
      if (!pts.length) return;
      // remaining dotted
      g.strokeStyle = '#9E9E9E';
      g.lineWidth = lw;
      g.setLineDash([5, 7]);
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
    tracePaths = (entry.paths || []).map((p) => ({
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
      if (strokes.length > 18) strokes.shift();
    } catch (e) {}
  }
  function undo() {
    if (!strokes.length || !paint) return false;
    paint.getContext('2d').putImageData(strokes.pop(), 0, 0);
    return true;
  }
  function clearPage() {
    if (!paint) return;
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    strokes = [];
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
    const r = BRUSH[brushI] * (page.width / Math.max(220, pageBox.w));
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
    const px = Math.round(p.x), py = Math.round(p.y);
    if (px < 0 || py < 0 || px >= paint.width || py >= paint.height) return false;
    const pg = paint.getContext('2d');
    const ig = ink.getContext('2d');
    const pw = paint.width, ph = paint.height;
    const pdata = pg.getImageData(0, 0, pw, ph);
    const idata = ig.getImageData(0, 0, pw, ph);
    const d = pdata.data, id = idata.data;
    const walls = dilateWalls(id, pw, ph, id);
    const idx0 = py * pw + px;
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
    const stack = [px, py];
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
      filled++;
      stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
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
    const tol = TRACE_TOL * (page.width / Math.max(220, pageBox.w));
    let bestT = tp.prog, bestD = 1e9;
    for (let t = tp.prog; t <= 1.001; t += 0.012) {
      const q = pointAlongPts(tp.pts, Math.min(1, t));
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) { bestD = d; bestT = Math.min(1, t); }
    }
    if (bestD <= tol && bestT >= tp.prog - 0.03) {
      tp.prog = Math.max(tp.prog, bestT);
      const end = pointAlongPts(tp.pts, 1);
      if (tp.prog > 0.65 && Math.hypot(end.x - p.x, end.y - p.y) < tol * 1.6) tp.prog = 1;
      if (tp.prog >= 0.85) {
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
    hubTransition = null;
    havenLayout = null;
    mode = 'hub'; title = 'Colors'; clearAsk = 0; cheerT = 0; flyT = 0; drawing = 0; hits = {};
  }
  function startFree() {
    mode = 'free'; title = 'Free Draw'; clearAsk = 0; cheerT = 0; flyT = 0;
    crayon = 0; brushI = 1; erasing = 0; bucket = 0;
    layoutPage();
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    ink.getContext('2d').clearRect(0, 0, ink.width, ink.height);
    strokes = [];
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

  function drawTitle(cx, W) {
    const y = contentTop() + 18;
    cx.fillStyle = '#5a4030';
    cx.font = '800 20px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(title, W / 2, y);
  }

  function drawStepStrip(cx, W) {
    const y = contentTop() + 38;
    const bw = Math.min(320, W - 28), bh = 34;
    const bx = (W - bw) / 2;
    cx.fillStyle = '#FFF8E7';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(bx, y, bw, bh, 10); else cx.rect(bx, y, bw, bh);
    cx.fill(); cx.stroke();
    const mid = bx + bw / 2;
    cx.fillStyle = mode === 'trace' ? '#F9A825' : '#9e9e9e';
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('1', bx + 28, y + 22);
    cx.save();
    cx.translate(bx + 48, y + 17); cx.rotate(-0.5);
    cx.fillStyle = mode === 'trace' ? '#F9A825' : '#BDBDBD';
    cx.fillRect(-3, -10, 6, 16);
    cx.beginPath(); cx.moveTo(-3, 6); cx.lineTo(0, 12); cx.lineTo(3, 6); cx.fill();
    cx.restore();
    cx.fillStyle = mode === 'trace' ? '#5a4030' : '#9e9e9e';
    cx.fillText('Trace', bx + bw * 0.28, y + 22);
    cx.fillStyle = '#BDBDBD';
    cx.fillText('then', mid, y + 22);
    cx.fillStyle = mode === 'color' ? '#8E24AA' : '#9e9e9e';
    cx.fillText('2', mid + 36, y + 22);
    cx.save();
    cx.translate(mid + 56, y + 17);
    cx.fillStyle = mode === 'color' ? '#8E24AA' : '#BDBDBD';
    cx.fillRect(-2, -10, 4, 12);
    cx.beginPath(); cx.ellipse(0, 6, 7, 5, 0, 0, 7); cx.fill();
    cx.restore();
    cx.fillStyle = mode === 'color' ? '#5a4030' : '#9e9e9e';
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
    // Haven beside the easel (painted sprite)
    const haven = Assets && Assets.get && (Assets.get('havenFront') || Assets.get('havenColor'));
    if (haven && haven.width) {
      const hh = h * 0.55, hw = hh * (haven.width / haven.height);
      cx.drawImage(haven, x + w * 0.02, y + h - hh - 2, hw, hh);
    }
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

  /** Cozy art-studio room wash — original painted place (Home-tile lighting). */
  function paintStudioPlace(cx, W, H, padT, padB) {
    // Soft wall → warm floor
    const wall = cx.createLinearGradient(0, padT + 48, 0, H);
    wall.addColorStop(0, '#F3E4C8');
    wall.addColorStop(0.42, '#E8D4B0');
    wall.addColorStop(0.55, '#C8A070');
    wall.addColorStop(1, '#A87848');
    cx.fillStyle = wall;
    cx.fillRect(0, padT + 48, W, H - padT - 48);
    // Window light from left
    const glow = cx.createRadialGradient(W * 0.08, padT + 120, 10, W * 0.08, padT + 120, W * 0.55);
    glow.addColorStop(0, 'rgba(255,248,220,0.55)');
    glow.addColorStop(1, 'rgba(255,248,220,0)');
    cx.fillStyle = glow;
    cx.fillRect(0, padT + 48, W, H * 0.55);
    // Window panes
    const wx = 10, wy = padT + 70, ww = Math.min(78, W * 0.2), wh = Math.min(110, H * 0.16);
    cx.fillStyle = '#9FD6F5';
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(wx, wy, ww, wh, 6); else cx.rect(wx, wy, ww, wh);
    cx.fill(); cx.stroke();
    cx.strokeStyle = 'rgba(90,64,48,0.55)'; cx.lineWidth = 1.6;
    cx.beginPath();
    cx.moveTo(wx + ww / 2, wy); cx.lineTo(wx + ww / 2, wy + wh);
    cx.moveTo(wx, wy + wh / 2); cx.lineTo(wx + ww, wy + wh / 2);
    cx.stroke();
    // Curtain soft
    cx.fillStyle = 'rgba(240,120,154,0.35)';
    cx.fillRect(wx - 4, wy, 10, wh);
    cx.fillRect(wx + ww - 6, wy, 10, wh);
    // Shelf strip
    cx.fillStyle = '#8B5A3C';
    cx.fillRect(W * 0.28, padT + 78, W * 0.62, 8);
    cx.fillStyle = '#A07040';
    cx.fillRect(W * 0.28, padT + 86, W * 0.62, 4);
    // Tiny jars on shelf
    [['#F48FB1', 0.34], ['#FFD54F', 0.42], ['#81C784', 0.5], ['#64B5F6', 0.58]].forEach(([c, u]) => {
      cx.fillStyle = c;
      cx.beginPath(); cx.ellipse(W * u, padT + 70, 7, 10, 0, 0, 7); cx.fill();
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 1.4; cx.stroke();
    });
    // Floor boards
    cx.strokeStyle = 'rgba(90,64,48,0.18)'; cx.lineWidth = 1.2;
    const floorY = H * 0.55;
    for (let i = 0; i < 8; i++) {
      const y = floorY + i * ((H - padB - floorY) / 8);
      cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke();
    }
  }

  function drawPropLabel(cx, x, y, w, text) {
    cx.fillStyle = '#FFF8E7';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2;
    const tw = Math.min(w - 4, Math.max(56, text.length * 11 + 18));
    const th = 26;
    const lx = x + (w - tw) / 2, ly = y;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(lx, ly, tw, th, 8); else cx.rect(lx, ly, tw, th);
    cx.fill(); cx.stroke();
    cx.fillStyle = '#3a2a18';
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(text, lx + tw / 2, ly + th / 2 + 1);
  }

  function sparkles(cx, x, y, n, t) {
    for (let i = 0; i < n; i++) {
      const a = t * 1.7 + i * 1.3;
      const r = 10 + (i % 3) * 8;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a * 1.3) * r * 0.6;
      const s = 2 + (Math.sin(a * 2) * 0.5 + 0.5) * 2.5;
      cx.fillStyle = 'rgba(255,230,120,' + (0.45 + 0.4 * Math.sin(a)) + ')';
      cx.beginPath();
      cx.moveTo(px, py - s);
      cx.lineTo(px + s * 0.35, py);
      cx.lineTo(px, py + s);
      cx.lineTo(px - s * 0.35, py);
      cx.closePath();
      cx.fill();
    }
  }

  /**
   * Colors PLACE: cozy art-studio corner.
   * Three big tappable painted props fill the room — not icons-in-boxes.
   * Labels: Numbers / Draw / Trace. Haven stands at the easel (host draws her).
   */
  function drawHub(cx, W, H, padT, padB, Assets, helpers) {
    hits = { tiles: [] };
    havenLayout = null;
    if (!(helpers && helpers.bgDrawn)) {
      cx.fillStyle = '#FFF6E5';
      cx.fillRect(0, 0, W, H);
    }
    paintStudioPlace(cx, W, H, padT, padB);
    // Shared place title
    cx.fillStyle = '#3a2a18';
    cx.font = '800 24px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('Colors', W / 2, padT + 72);

    const landscape = W > H * 1.05;
    const bob = Math.sin(hubIdleT * 2.2) * 3;
    const top = contentTop() + 28;
    const bot = H - padB - 8;

    // Layout: big easel (Numbers) left-center, paper+cup (Draw) mid-right,
    // tracing page (Trace) lower-right / bottom. Haven feet near easel.
    let props;
    if (landscape) {
      const ph = Math.min(bot - top - 20, H * 0.62);
      const pw = Math.min(200, (W - 48) / 3.2);
      const y0 = top + 10 + bob * 0.3;
      props = [
        { id: 'cbn', label: 'Numbers', x: 24, y: y0, w: pw * 1.15, h: ph },
        { id: 'free', label: 'Draw', x: 24 + pw * 1.25, y: y0 + 12, w: pw, h: ph * 0.85 },
        { id: 'trace', label: 'Trace', x: 24 + pw * 2.35, y: y0 + 20, w: pw, h: ph * 0.8 }
      ];
    } else {
      const easelW = Math.min(168, W * 0.44);
      const easelH = Math.min(280, (bot - top) * 0.72);
      const easelX = 12;
      const easelY = top + 8 + bob;
      const drawW = Math.min(130, W * 0.34);
      const drawH = Math.min(160, easelH * 0.55);
      const drawX = W - drawW - 14;
      const drawY = top + 18 + bob * 0.6;
      const traceW = Math.min(150, W * 0.4);
      const traceH = Math.min(150, (bot - top) * 0.38);
      const traceX = W - traceW - 18;
      const traceY = bot - traceH - 36 + bob * 0.4;
      props = [
        { id: 'cbn', label: 'Numbers', x: easelX, y: easelY, w: easelW, h: easelH },
        { id: 'free', label: 'Draw', x: drawX, y: drawY, w: drawW, h: drawH },
        { id: 'trace', label: 'Trace', x: traceX, y: traceY, w: traceW, h: traceH }
      ];
    }

    // Expanding tap transition overlay target
    const expandId = hubTransition && hubTransition.t < hubTransition.life ? hubTransition.id : null;
    const expandU = expandId
      ? Math.min(1, hubTransition.t / Math.max(0.05, hubTransition.life))
      : 0;

    props.forEach((p) => {
      let x = p.x, y = p.y, w = p.w, h = p.h;
      if (expandId === p.id) {
        // Expand toward full screen
        x = p.x + (8 - p.x) * expandU;
        y = p.y + (padT + 56 - p.y) * expandU;
        w = p.w + (W - 16 - p.w) * expandU;
        h = p.h + (H - padT - padB - 80 - p.h) * expandU;
      } else if (expandId) {
        // Others fade/slide away
        cx.save();
        cx.globalAlpha = Math.max(0, 1 - expandU * 1.4);
        y += expandU * 40;
      }
      drawStudioProp(cx, x, y, w, h, p, helpers, Assets, bob);
      if (!(expandId && expandId !== p.id)) {
        hits.tiles.push({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h });
      }
      if (expandId && expandId !== p.id) cx.restore();
    });

    // Haven stands full-size at the Numbers easel (clear of Trace/Draw props)
    const easel = props[0];
    const drawP = props[1];
    const feetY = Math.min(bot - 4, easel.y + easel.h * 0.98);
    const hh = Math.min(H * 0.40, Math.max(H * 0.34, easel.h * 0.78));
    // Plant her just right of the easel, left of the Draw paper
    let feetX = easel.x + easel.w * 0.92;
    feetX = Math.min(feetX, (drawP ? drawP.x - hh * 0.15 : W * 0.5));
    feetX = Math.max(easel.x + easel.w * 0.55, feetX);
    havenLayout = {
      feetX, feetY, h: hh,
      crayon: 1,
      arm: 'paint',
      clearOf: hits.tiles.slice()
    };
    sparkles(cx, easel.x + easel.w * 0.55, easel.y + 20, 4, hubIdleT);
  }

  /** One complete painted prop scene that fills its rect (not a small icon). */
  function drawStudioProp(cx, x, y, w, h, p, helpers, Assets, bob) {
    cx.save();
    // Soft shadow on floor
    cx.fillStyle = 'rgba(60,40,20,0.18)';
    cx.beginPath();
    cx.ellipse(x + w / 2, y + h - 4, w * 0.42, 8, 0, 0, 7);
    cx.fill();
    if (p.id === 'cbn') {
      // Wooden easel + number page filling the prop
      cx.strokeStyle = '#8B5A3C'; cx.lineWidth = Math.max(4, w * 0.04); cx.lineCap = 'round';
      cx.beginPath();
      cx.moveTo(x + w * 0.12, y + h * 0.95);
      cx.lineTo(x + w * 0.5, y + h * 0.08);
      cx.lineTo(x + w * 0.88, y + h * 0.95);
      cx.stroke();
      cx.beginPath();
      cx.moveTo(x + w * 0.22, y + h * 0.58);
      cx.lineTo(x + w * 0.78, y + h * 0.58);
      cx.stroke();
      const pw = w * 0.72, ph = h * 0.58;
      const px = x + (w - pw) / 2, py = y + h * 0.12;
      cx.fillStyle = 'rgba(40,28,16,0.2)';
      cx.fillRect(px + 3, py + 4, pw, ph);
      cx.fillStyle = '#fffdf6';
      cx.fillRect(px, py, pw, ph);
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
      cx.strokeRect(px, py, pw, ph);
      cx.save();
      cx.beginPath(); cx.rect(px + 2, py + 2, pw - 4, ph - 4); cx.clip();
      drawHubCbnScene(cx, px, py, pw, ph, helpers, Assets, { skipSky: 1 });
      cx.restore();
    } else if (p.id === 'free') {
      // Blank paper pad + crayon cup — fills the prop
      const padX = x + w * 0.08, padY = y + h * 0.08, padW = w * 0.55, padH = h * 0.7;
      cx.fillStyle = 'rgba(40,28,16,0.18)';
      cx.fillRect(padX + 3, padY + 4, padW, padH);
      cx.fillStyle = '#fffdf6';
      cx.fillRect(padX, padY, padW, padH);
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
      cx.strokeRect(padX, padY, padW, padH);
      // Faint kid sketch start
      cx.strokeStyle = 'rgba(90,64,48,0.25)'; cx.lineWidth = 2; cx.lineCap = 'round';
      cx.beginPath();
      cx.moveTo(padX + padW * 0.2, padY + padH * 0.55);
      cx.quadraticCurveTo(padX + padW * 0.45, padY + padH * 0.2, padX + padW * 0.75, padY + padH * 0.5);
      cx.stroke();
      // Crayon cup
      const cupX = x + w * 0.68, cupY = y + h * 0.45, cupW = w * 0.26, cupH = h * 0.38;
      cx.fillStyle = '#C48A5A';
      cx.beginPath();
      cx.moveTo(cupX, cupY);
      cx.lineTo(cupX + cupW, cupY);
      cx.lineTo(cupX + cupW * 0.9, cupY + cupH);
      cx.lineTo(cupX + cupW * 0.1, cupY + cupH);
      cx.closePath(); cx.fill();
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2; cx.stroke();
      ['#ff6b6b', '#ffd63c', '#4db7ff', '#c8a0ff'].forEach((c, i) => {
        drawCrayonStick(cx, cupX + cupW * (0.25 + i * 0.18), cupY + 4 + (i % 2) * 3, cupH * 0.7, -0.15 + i * 0.08, c);
      });
      // Tiny daisy sticker on paper corner (painted)
      blitAsset(cx, Assets, 'flowerDaisy', padX + padW * 0.7, padY + padH * 0.75, padH * 0.28);
    } else {
      // Sunflower tracing page on a low table — fills prop
      cx.fillStyle = '#A87848';
      cx.fillRect(x + 4, y + h * 0.72, w - 8, h * 0.16);
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
      cx.strokeRect(x + 4, y + h * 0.72, w - 8, h * 0.16);
      const pw = w * 0.86, ph = h * 0.68;
      const px = x + (w - pw) / 2, py = y + h * 0.04;
      cx.fillStyle = 'rgba(40,28,16,0.2)';
      cx.fillRect(px + 3, py + 4, pw, ph);
      cx.fillStyle = '#fffdf6';
      cx.fillRect(px, py, pw, ph);
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
      cx.strokeRect(px, py, pw, ph);
      cx.save();
      cx.beginPath(); cx.rect(px + 2, py + 2, pw - 4, ph - 4); cx.clip();
      drawHubTraceScene(cx, px, py, pw, ph, Assets, { skipSky: 1 });
      cx.restore();
    }
    drawPropLabel(cx, x, y + h - 22 + Math.sin(hubIdleT * 2 + (p.id === 'cbn' ? 0 : 1)) * 1.5, w, p.label);
    // Gentle idle sparkle near prop
    if (p.id !== 'cbn') sparkles(cx, x + w * 0.85, y + 16, 2, hubIdleT + 1);
    cx.restore();
  }

  function drawTracePick(cx, W, H, padT, padB) {
    hits = { pics: [], levels: [], scroll: null };
    drawTitle(cx, W);
    const lw = 52, lh = 30, lg = 8;
    let lx = (W - (lw * 3 + lg * 2)) / 2;
    const ly = contentTop() + 40;
    for (let L = 1; L <= 3; L++) {
      cx.fillStyle = outlineLevel === L ? '#FFE082' : '#FFF8E7';
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(lx, ly, lw, lh, 8); else cx.rect(lx, ly, lw, lh);
      cx.fill(); cx.stroke();
      cx.fillStyle = '#3a2a18'; cx.font = '800 14px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText('L' + L, lx + lw / 2, ly + lh / 2 + 1);
      hits.levels.push({ L, x: lx, y: ly, w: lw, h: lh });
      lx += lw + lg;
    }
    const list = subjectsAtLevel(outlineLevel);
    const cols = W >= 700 ? 4 : 2;
    const gap = 12;
    const top = ly + 44;
    const bot = H - padB - 16;
    const havenStrip = (W >= 700 || W > H * 1.05) ? 0 : Math.min(88, W * 0.2);
    const usableW = W - 32 - havenStrip;
    const tw = (usableW - gap * (cols - 1)) / cols;
    const th = Math.min(118, tw * 0.95);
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
      cx.fillStyle = o.fill || pastels[i % pastels.length];
      cx.strokeStyle = '#2A2218'; cx.lineWidth = 2.2;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, tw, th, 12); else cx.rect(x, y, tw, th);
      cx.fill(); cx.stroke();
      const labH = Math.max(16, th * 0.18);
      const artBox = Math.min(tw - 10, th - labH - 4);
      const ax0 = x + (tw - artBox) / 2, ay0 = y + 4;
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
        cx.globalCompositeOperation = 'multiply';
        cx.globalAlpha = 0.35;
        cx.fillStyle = fills[0];
        cx.fillRect(cx0 - dw / 2, cy0 - dh / 2, dw, dh);
        cx.globalCompositeOperation = 'source-over';
        cx.globalAlpha = 1;
      } else {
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
      cx.fillText(o.label, x + tw / 2, y + th - labH * 0.4);
      hits.pics.push({ id: o.id, x, y, w: tw, h: th });
    });
    cx.restore();
    if (maxScroll > 4) {
      cx.fillStyle = 'rgba(90,64,48,0.35)';
      const bh = Math.max(24, viewH * (viewH / contentH));
      const by = top + (viewH - bh) * (pickScroll / maxScroll);
      cx.fillRect(W - havenStrip - 10, by, 4, bh);
    }
  }

  function drawCrayonBar(cx, y, W) {
    const gap = 7;
    const n = CRAYONS.length;
    const r = Math.min(20, (W - 28 - gap * (n - 1)) / (n * 2));
    const total = n * r * 2 + gap * (n - 1);
    let x = (W - total) / 2 + r;
    hits.crayons = [];
    CRAYONS.forEach((c, i) => {
      cx.beginPath(); cx.arc(x, y, r, 0, 7);
      cx.fillStyle = c.hex; cx.fill();
      cx.strokeStyle = i === crayon ? '#1e1814' : '#5a4030';
      cx.lineWidth = i === crayon ? 3.2 : 1.5;
      cx.stroke();
      hits.crayons.push({ i, x: x - r - 2, y: y - r - 2, w: r * 2 + 4, h: r * 2 + 4 });
      x += r * 2 + gap;
    });
  }

  function toolBtn(cx, x, y, s, fill, drawIcon) {
    cx.fillStyle = fill;
    cx.beginPath(); cx.arc(x + s / 2, y + s / 2, s / 2, 0, 7); cx.fill();
    cx.strokeStyle = '#3a2a18'; cx.lineWidth = 2.2;
    cx.beginPath(); cx.arc(x + s / 2, y + s / 2, s / 2, 0, 7); cx.stroke();
    drawIcon(cx, x + s / 2, y + s / 2, s);
    return { x, y, w: s, h: s };
  }

  function drawTools(cx, W, H, padB) {
    const y0 = H - padB - Math.min(160, H * 0.27);
    drawCrayonBar(cx, y0 + 18, W);
    const s = Math.min(48, W * 0.12);
    const gap = 8;
    const tools = 6;
    const total = tools * s + gap * (tools - 1);
    let x = Math.max(8, (W - total) / 2);
    const y = y0 + 42;
    hits.brush = toolBtn(cx, x, y, s, '#E57373', (c, cx0, cy0, sz) => {
      c.fillStyle = '#fff';
      c.fillRect(cx0 - 2, cy0 - sz * 0.22, 4, sz * 0.28);
      c.beginPath(); c.ellipse(cx0, cy0 + sz * 0.12, sz * 0.14, sz * 0.1, 0, 0, 7); c.fill();
      const dr = [0.08, 0.12, 0.17][brushI] * sz;
      c.fillStyle = '#FFECB3';
      c.beginPath(); c.arc(cx0 + sz * 0.18, cy0 - sz * 0.18, dr, 0, 7); c.fill();
    });
    x += s + gap;
    hits.bucket = toolBtn(cx, x, y, s, bucket ? '#B3E5FC' : '#FFF8E7', (c, cx0, cy0, sz) => {
      c.fillStyle = '#29B6F6';
      c.beginPath();
      c.moveTo(cx0 - sz * 0.16, cy0 - sz * 0.08);
      c.lineTo(cx0 + sz * 0.16, cy0 - sz * 0.08);
      c.lineTo(cx0 + sz * 0.12, cy0 + sz * 0.18);
      c.lineTo(cx0 - sz * 0.12, cy0 + sz * 0.18);
      c.closePath(); c.fill();
      c.fillStyle = '#0288D1';
      c.fillRect(cx0 - sz * 0.06, cy0 - sz * 0.2, sz * 0.12, sz * 0.1);
    });
    x += s + gap;
    hits.eraser = toolBtn(cx, x, y, s, erasing ? '#BBDEFB' : '#FFF8E7', (c, cx0, cy0, sz) => {
      c.save(); c.translate(cx0, cy0); c.rotate(-0.4);
      c.fillStyle = '#42A5F5'; c.fillRect(-sz * 0.2, -sz * 0.1, sz * 0.4, sz * 0.22);
      c.fillStyle = '#E3F2FD'; c.fillRect(-sz * 0.2, sz * 0.02, sz * 0.4, sz * 0.1);
      c.restore();
    });
    x += s + gap;
    hits.undo = toolBtn(cx, x, y, s, '#FFF8E7', (c, cx0, cy0, sz) => {
      c.strokeStyle = '#455A64'; c.lineWidth = 3.2; c.lineCap = 'round';
      c.beginPath(); c.arc(cx0 + sz * 0.04, cy0, sz * 0.2, 0.4, 5.4); c.stroke();
      c.fillStyle = '#455A64';
      c.beginPath();
      c.moveTo(cx0 - sz * 0.2, cy0 - sz * 0.02);
      c.lineTo(cx0 - sz * 0.02, cy0 - sz * 0.2);
      c.lineTo(cx0 + sz * 0.02, cy0 + sz * 0.02);
      c.closePath(); c.fill();
    });
    x += s + gap;
    hits.clear = toolBtn(cx, x, y, s, '#FFE0B2', (c, cx0, cy0, sz) => {
      c.strokeStyle = '#6D4C41'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(cx0 - sz * 0.14, cy0 - sz * 0.08); c.lineTo(cx0 + sz * 0.14, cy0 - sz * 0.08); c.stroke();
      c.fillStyle = '#8D6E63';
      c.beginPath();
      c.moveTo(cx0 - sz * 0.14, cy0 - sz * 0.04);
      c.lineTo(cx0 - sz * 0.1, cy0 + sz * 0.2);
      c.lineTo(cx0 + sz * 0.1, cy0 + sz * 0.2);
      c.lineTo(cx0 + sz * 0.14, cy0 - sz * 0.04);
      c.closePath(); c.fill();
    });
    x += s + gap;
    hits.done = toolBtn(cx, x, y, s, '#66BB6A', (c, cx0, cy0, sz) => {
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(cx0 - sz * 0.16, cy0);
      c.lineTo(cx0 - sz * 0.02, cy0 + sz * 0.14);
      c.lineTo(cx0 + sz * 0.2, cy0 - sz * 0.14);
      c.stroke();
    });
    cx.fillStyle = '#2e7d32';
    cx.font = '800 12px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('Done', hits.done.x + s / 2, hits.done.y + s + 12);
  }

  function drawStudio(cx, W, H, padT, padB, helpers) {
    hits = {};
    layoutPage();
    if (!(helpers && helpers.bgDrawn)) {
      cx.fillStyle = '#FFF6E5';
      cx.fillRect(0, 0, W, H);
    }
    drawTitle(cx, W);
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
        const pulse = 1 + 0.18 * Math.sin(performance.now() / 160);
        cx.fillStyle = 'rgba(255, 214, 0, 0.9)';
        cx.beginPath(); cx.arc(d.x, d.y, 13 * pulse, 0, 7); cx.fill();
        cx.strokeStyle = '#F9A825'; cx.lineWidth = 2.5;
        cx.beginPath(); cx.arc(d.x, d.y, 13 * pulse, 0, 7); cx.stroke();
        if (d.next) {
          const ang = Math.atan2(d.next.y - d.y, d.next.x - d.x);
          cx.save(); cx.translate(d.x, d.y); cx.rotate(ang);
          cx.fillStyle = '#F9A825';
          cx.beginPath(); cx.moveTo(20, 0); cx.lineTo(8, -7); cx.lineTo(8, 7); cx.closePath(); cx.fill();
          cx.restore();
        }
      }
      cx.fillStyle = '#5a4030';
      cx.font = '700 15px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Follow the dots!', W / 2, H - padB - 40);
    }

    if (mode === 'free' || mode === 'color') drawTools(cx, W, H, padB);

    if (clearAsk) {
      cx.fillStyle = 'rgba(30,24,18,0.4)'; cx.fillRect(0, 0, W, H);
      const bw = Math.min(300, W - 40), bh = 140;
      const bx = (W - bw) / 2, by = (H - bh) / 2;
      cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.6;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(bx, by, bw, bh, 12); else cx.rect(bx, by, bw, bh);
      cx.fill(); cx.stroke();
      cx.fillStyle = '#3a2a18'; cx.font = '800 18px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Clear the page?', W / 2, by + 42);
      const yes = { x: bx + 24, y: by + bh - 56, w: (bw - 60) / 2, h: 40 };
      const no = { x: bx + bw / 2 + 6, y: by + bh - 56, w: (bw - 60) / 2, h: 40 };
      cx.fillStyle = '#EF9A9A';
      cx.beginPath(); if (cx.roundRect) cx.roundRect(yes.x, yes.y, yes.w, yes.h, 8); else cx.rect(yes.x, yes.y, yes.w, yes.h); cx.fill();
      cx.fillStyle = '#A5D6A7';
      cx.beginPath(); if (cx.roundRect) cx.roundRect(no.x, no.y, no.w, no.h, 8); else cx.rect(no.x, no.y, no.w, no.h); cx.fill();
      cx.fillStyle = '#3a2a18'; cx.font = '800 16px Fredoka, system-ui, sans-serif';
      cx.fillText('Yes, clear', yes.x + yes.w / 2, yes.y + 26);
      cx.fillText('Keep it', no.x + no.w / 2, no.y + 26);
      hits.clearYes = yes; hits.clearNo = no;
    }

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
        cx.save();
        cx.strokeStyle = '#6b4428'; cx.lineWidth = 3;
        cx.strokeRect(x - dw / 2 - 3, y - dh / 2 - 3, dw + 6, dh + 6);
        cx.drawImage(flyImg, x - dw / 2, y - dh / 2, dw, dh);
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
    } else drawStudio(cx, W, H, padT, padB, help);
  }

  function inHit(p, r) {
    return !!(r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  }

  function press(x, y, ptrId) {
    const p = { x, y };
    if (clearAsk) {
      if (inHit(p, hits.clearYes)) { clearPage(); clearAsk = 0; return { type: 'cleared' }; }
      if (inHit(p, hits.clearNo)) { clearAsk = 0; return { type: 'ui' }; }
      return { type: 'ui' };
    }
    if (flyT > 0) return { type: 'ui' };
    if (mode === 'hub') {
      if (hubTransition) return { type: 'ui' };
      const t = (hits.tiles || []).find((r) => inHit(p, r));
      if (t) {
        hubTransition = { id: t.id, t: 0, life: 0.38, rect: { x: t.x, y: t.y, w: t.w, h: t.h } };
        return { type: 'hub-pending', id: t.id };
      }
      return null;
    }
    if (mode === 'trace-pick') {
      const L = (hits.levels || []).find((r) => inHit(p, r));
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
        pickDrag = pickDrag || { y0: y, s0: pickScroll, moved: 0, pic };
        return { type: 'ui' };
      }
      return null;
    }
    if (hits.brush && inHit(p, hits.brush)) {
      brushI = (brushI + 1) % BRUSH.length; erasing = 0; bucket = 0; return { type: 'ui' };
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
      const thumb = exportThumb();
      cheerT = 1.4; flyT = 1.6; flyThumb = thumb; flyImg = null;
      return { type: 'done', kind: mode === 'free' ? 'free' : 'trace', thumb, outlineId };
    }
    const cr = (hits.crayons || []).find((r) => inHit(p, r));
    if (cr) { crayon = cr.i; erasing = 0; return { type: 'ui' }; }

    if (hits.page && inHit(p, hits.page)) {
      activePtr = ptrId == null ? 1 : ptrId;
      drawing = 1;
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
    if (mode === 'trace') {
      const r = advanceTrace(x, y);
      return r === 'colored' ? { type: 'trace-done' } : { type: 'draw' };
    }
    if ((mode === 'free' || mode === 'color') && !bucket && inPage(x, y)) {
      strokeAt(x, y, 1);
      return { type: 'draw' };
    }
    return null;
  }

  function release(ptrId) {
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
    hubIdleT += dt;
    if (cheerT > 0) cheerT = Math.max(0, cheerT - dt);
    if (flyT > 0) {
      flyT = Math.max(0, flyT - dt);
      if (flyT <= 0) return { flyDone: 1 };
    }
    if (hubTransition) {
      hubTransition.t += dt;
      if (hubTransition.t >= hubTransition.life) {
        const id = hubTransition.id;
        hubTransition = null;
        return { hubGo: id };
      }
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
    return {
      mode, crayon, brushI, erasing, bucket, clearAsk, cheerT, flyT, pageBox,
      outlineId, outlineLevel, title, pickScroll, svgReady,
      tracePathI, tracePathCount: tracePaths.length,
      traceProg: tracePaths.map((t) => t.prog),
      outlines: catalog().map((o) => o.id),
      hits: JSON.parse(JSON.stringify(hits)),
      havenLayout: havenLayout ? Object.assign({}, havenLayout) : null,
      hubTransition: hubTransition ? { id: hubTransition.id, t: hubTransition.t, life: hubTransition.life } : null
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
