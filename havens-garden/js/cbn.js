'use strict';
/**
 * Haven's Garden — toddler Color-by-Number engine/UI.
 * Art comes from Franz SVG packs (see scripts/cbn-import-franz.mjs).
 * PLACEHOLDER pics are labeled until Franz delivers.
 */
const HGCbn = (() => {
  const LIB_URL = './assets/cbn-vec/library.json';
  const THUMB_BASE = './assets/cbn-vec/thumbs/';
  const MIN_HIT = 56;
  const SWATCH_R = 30;
  const TOOL_H = 52;
  const PAL_ROW_H = 78;

  let ready = false;
  let lib = null;
  let loadErr = null;
  let probeCx = null;

  let mode = 'gallery'; // gallery | color | art
  let catFilter = 'all';
  let scrollY = 0;
  let palScrollX = 0;
  let pic = null;
  let fills = {};
  let undoStack = [];
  let selected = 1;
  let cam = { x: 0, y: 0, s: 1 };
  let pinch = null;
  let pan = null;
  let palPan = null;
  let hintPulse = 0;
  let fillFx = [];
  let wiggle = null;
  let celebrateT = 0;
  /** Dot markers: reveal number on tap (region index → remaining seconds). */
  let revealDots = Object.create(null);
  /** Celebration — butterflies only (no confetti ribbons). */
  let butterflies = [];
  let toast = '';
  let toastT = 0;
  let confirmReset = 0;
  let thumbCache = Object.create(null);

  let W = 390, H = 844, padT = 48, padB = 24;
  let hits = {};
  let onReward = null;
  let onPersist = null;
  let getSave = null;
  let onWrong = null;

  const pointers = new Map();
  const labelCache = Object.create(null);

  function setHooks(h) {
    onReward = h.onReward || null;
    onPersist = h.onPersist || null;
    getSave = h.getSave || null;
    onWrong = h.onWrong || null;
  }

  function getProbe() {
    if (probeCx) return probeCx;
    const c = document.createElement('canvas');
    c.width = 8; c.height = 8;
    probeCx = c.getContext('2d');
    return probeCx;
  }

  async function load() {
    if (ready) return lib;
    try {
      const res = await fetch(LIB_URL + '?t=' + Date.now());
      lib = await res.json();
      ready = true;
      return lib;
    } catch (e) {
      loadErr = String(e);
      lib = { ver: 0, cats: [], pics: [] };
      ready = true;
      return lib;
    }
  }

  function extras() {
    const s = getSave ? getSave() : null;
    if (!s) return {};
    if (!s.extras) s.extras = {};
    if (!s.extras.cbnV) s.extras.cbnV = { progress: {}, done: [], art: [] };
    return s.extras.cbnV;
  }

  function progressOf(id) {
    return extras().progress[id] || { fills: {}, selected: 1 };
  }

  function saveProgress() {
    if (!pic) return;
    const ex = extras();
    ex.progress[pic.id] = {
      fills: Object.assign({}, fills),
      selected,
      done: isComplete(pic, fills) ? 1 : 0,
      at: Date.now()
    };
    if (isComplete(pic, fills) && ex.done.indexOf(pic.id) < 0) {
      ex.done.push(pic.id);
      if (ex.art.indexOf(pic.id) < 0) ex.art.push(pic.id);
    }
    if (typeof onPersist === 'function') onPersist();
  }

  function isComplete(p, f) {
    if (!p) return false;
    for (let i = 0; i < p.r.length; i++) if (!f[i]) return false;
    return p.r.length > 0;
  }

  function filledCount(p, f) {
    let n = 0;
    for (let i = 0; i < p.r.length; i++) if (f[i]) n++;
    return n;
  }

  function remainingForColor(n) {
    if (!pic) return 0;
    let left = 0;
    pic.r.forEach((r, i) => { if (r[0] === n && !fills[i]) left++; });
    return left;
  }

  function colorDone(n) {
    return remainingForColor(n) === 0 && pic && pic.r.some((r) => r[0] === n);
  }

  function paletteNums() {
    if (!pic) return [];
    const set = {};
    pic.r.forEach((r) => {
      const n = r[0] | 0;
      if (n > 0) set[n] = 1; // never expose sky/bg color 0 as a kid swatch
    });
    return Object.keys(set).map(Number).sort((a, b) => a - b);
  }

  function openGallery(filter) {
    mode = 'gallery';
    catFilter = filter || 'all';
    scrollY = 0;
    pic = null;
    celebrateT = 0;
    confirmReset = 0;
    palScrollX = 0;
  }

  function openArtAlbum() {
    mode = 'art';
    scrollY = 0;
  }

  function openPic(id) {
    if (!lib) return;
    const p = lib.pics.find((x) => x.id === id);
    if (!p) return;
    pic = p;
    const pr = progressOf(id);
    fills = Object.assign({}, pr.fills || {});
    // Coerce fill keys to numbers
    const next = {};
    Object.keys(fills).forEach((k) => { if (fills[k]) next[k | 0] = 1; });
    fills = next;
    selected = pr.selected || paletteNums()[0] || 1;
    undoStack = [];
    cam = { x: 0, y: 0, s: 1 };
    fillFx = [];
    wiggle = null;
    celebrateT = 0;
    butterflies = [];
    toast = '';
    toastT = 0;
    confirmReset = 0;
    revealDots = Object.create(null);
    mode = 'color';
    hintPulse = 0;
    palScrollX = 0;
    // Warm Franz thumb if any
    if (p.thumb && !thumbCache[p.id]) {
      const img = new Image();
      img.onload = () => { thumbCache[p.id] = img; };
      img.src = THUMB_BASE + p.id + '.webp';
    }
  }

  function pathAt(i) {
    return new Path2D(pic.r[i][1]);
  }

  function dockH() {
    return TOOL_H + PAL_ROW_H + padB + 16;
  }

  function picFrame() {
    const top = padT + 48;
    const bot = H - dockH() - 4;
    // Inset so the full picture (incl. Franz stroke spill past the viewBox) opens
    // fully visible + centered on phone; pinch/zoom-in still multiplies cam.s.
    const inset = Math.max(16, Math.min(28, W * 0.04));
    const boxW = Math.max(80, W - inset * 2);
    const boxH = Math.max(120, bot - top);
    const spill = Math.max(28, (Number(pic.inkW) || 12) * 0.6);
    const fitW = pic.w + spill * 2;
    const fitH = pic.h + spill * 2;
    const scale = Math.min(boxW / fitW, boxH / fitH) * cam.s;
    const dx = (W - pic.w * scale) / 2 + cam.x;
    const dy = top + (boxH - pic.h * scale) / 2 + cam.y;
    return { top, bot, scale, dx, dy, boxW, boxH };
  }

  function screenToPic(x, y) {
    const f = picFrame();
    return { x: (x - f.dx) / f.scale, y: (y - f.dy) / f.scale, f };
  }

  function hitRegion(x, y) {
    if (!pic) return -1;
    const p = screenToPic(x, y);
    if (p.x < -4 || p.y < -4 || p.x > pic.w + 4 || p.y > pic.h + 4) return -1;
    const cx = getProbe();
    for (let i = pic.r.length - 1; i >= 0; i--) {
      if (cx.isPointInPath(pathAt(i), p.x, p.y)) return i;
    }
    return -1;
  }

  /** Rough path bbox — used to hide numbers on petal-sized regions. */
  function regionBBox(d) {
    let x = 0, y = 0, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const mark = (px, py) => {
      if (!Number.isFinite(px) || !Number.isFinite(py)) return;
      minX = Math.min(minX, px); minY = Math.min(minY, py);
      maxX = Math.max(maxX, px); maxY = Math.max(maxY, py);
    };
    const tokens = String(d).replace(/,/g, ' ').match(/[MmLlHhVvCcSsQqTtAaZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
    let i = 0, cmd = 'M';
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
          mark(rel ? x + x1 : x1, rel ? y + y1 : y1);
          mark(rel ? x + x2 : x2, rel ? y + y2 : y2);
          x = rel ? x + nx : nx; y = rel ? y + ny : ny; mark(x, y); break;
        }
        case 'Q': {
          const x1 = num(), y1 = num(), nx = num(), ny = num();
          mark(rel ? x + x1 : x1, rel ? y + y1 : y1);
          x = rel ? x + nx : nx; y = rel ? y + ny : ny; mark(x, y); break;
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
    if (!Number.isFinite(minX)) return { w: 0, h: 0, area: 0 };
    const w = maxX - minX, h = maxY - minY;
    return { w, h, area: w * h, minX, minY, maxX, maxY };
  }

  /** Every region gets a number (down to ~9px) or a tiny reveal-dot — never blank. */
  const LABEL_FS_MIN = 9;
  const LABEL_FS_MAX = 28;
  /** Below this side length even 9px won't fit cleanly → dot marker. */
  const LABEL_DOT_SIDE = 22;

  function labelFontForBox(box) {
    const side = Math.min(box.w || 0, box.h || 0);
    return Math.max(LABEL_FS_MIN, Math.min(LABEL_FS_MAX, side * 0.30));
  }

  function labelModeForBox(box, fs) {
    const side = Math.min(box.w || 0, box.h || 0);
    if (side < LABEL_DOT_SIDE || box.area < fs * fs * 2.2) return 'dot';
    return 'num';
  }

  function labelPoint(i) {
    if (!pic) return null;
    const key = pic.id + ':' + i;
    if (labelCache[key]) return labelCache[key];
    const box = regionBBox(pic.r[i][1]);
    // Franz optional labels.json — explicit number placement per region
    const franz = pic.lbl && pic.lbl[i];
    if (franz && franz.length >= 2 && Number.isFinite(franz[0]) && Number.isFinite(franz[1])) {
      const fs = labelFontForBox(box);
      labelCache[key] = {
        x: franz[0], y: franz[1], fs, src: 'franz',
        mode: labelModeForBox(box, fs), area: box.area, side: Math.min(box.w, box.h)
      };
      return labelCache[key];
    }
    const path = pathAt(i);
    const cx = getProbe();
    // Coarse scan in picture space (identity probe — never under game transform)
    const step = Math.max(8, Math.min(24, (pic.w / 20) | 0));
    let found = null;
    let bestArea = 0;
    for (let y = step; y < pic.h; y += step) {
      for (let x = step; x < pic.w; x += step) {
        if (!cx.isPointInPath(path, x, y)) continue;
        // Prefer points with neighbors also inside (more central)
        let area = 0;
        for (let dy = -step; dy <= step; dy += step) {
          for (let dx = -step; dx <= step; dx += step) {
            if (cx.isPointInPath(path, x + dx, y + dy)) area++;
          }
        }
        if (area > bestArea) {
          bestArea = area;
          found = { x, y, area };
        }
      }
    }
    if (!found) found = { x: pic.w / 2, y: pic.h / 2, area: 1 };
    const fsScan = Math.max(LABEL_FS_MIN, Math.min(LABEL_FS_MAX, 8 + Math.sqrt(bestArea) * (step / 3)));
    const fs = Math.min(fsScan, labelFontForBox(box));
    labelCache[key] = {
      x: found.x, y: found.y, fs, src: 'scan',
      mode: labelModeForBox(box, fs), area: box.area, side: Math.min(box.w, box.h)
    };
    return labelCache[key];
  }

  function labelRadius(pt) {
    if (!pt) return 6;
    if (pt.mode === 'dot') return 5.5;
    // Collision pad tracks drawn halo (~fs*0.55) so labels don't claim more space than they paint
    return Math.max(5.5, (pt.fs || 12) * 0.55);
  }

  /** Keep a nudged point inside its region path when possible. */
  function clampLabelInPath(i, pt, ox, oy) {
    const path = pathAt(i);
    const cxp = getProbe();
    if (cxp.isPointInPath(path, pt.x, pt.y)) return;
    // Walk back toward origin; if nothing sticks, restore origin
    for (let t = 0.85; t >= 0.15; t -= 0.14) {
      const x = ox + (pt.x - ox) * t;
      const y = oy + (pt.y - oy) * t;
      if (cxp.isPointInPath(path, x, y)) { pt.x = x; pt.y = y; return; }
    }
    pt.x = ox; pt.y = oy;
  }

  /** Nudge overlapping markers apart; demote to dots rather than blanking. */
  function deconflictLabels() {
    if (!pic) return;
    const pts = [];
    for (let i = 0; i < pic.r.length; i++) {
      if (fills[i]) continue;
      if ((pic.r[i][0] | 0) <= 0) continue;
      const pt = labelPoint(i);
      if (!pt) continue;
      pts.push({ i, pt, r: labelRadius(pt), area: pt.area || 0, ox: pt.x, oy: pt.y });
    }
    for (let pass = 0; pass < 6; pass++) {
      for (let a = 0; a < pts.length; a++) {
        for (let b = a + 1; b < pts.length; b++) {
          const A = pts[a], B = pts[b];
          const dx = B.pt.x - A.pt.x;
          const dy = B.pt.y - A.pt.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const min = A.r + B.r + 1.5;
          if (dist >= min) continue;
          const push = (min - dist) * 0.55;
          const ux = dx / dist, uy = dy / dist;
          // Prefer moving the smaller region; Franz anchors can still nudge slightly
          const preferA = (A.area || 0) <= (B.area || 0);
          if (preferA) {
            A.pt.x -= ux * push; A.pt.y -= uy * push;
            B.pt.x += ux * push * 0.25; B.pt.y += uy * push * 0.25;
          } else {
            B.pt.x += ux * push; B.pt.y += uy * push;
            A.pt.x -= ux * push * 0.25; A.pt.y -= uy * push * 0.25;
          }
        }
      }
      // Keep nudged points inside their own region
      for (let k = 0; k < pts.length; k++) {
        clampLabelInPath(pts[k].i, pts[k].pt, pts[k].ox, pts[k].oy);
        pts[k].r = labelRadius(pts[k].pt);
      }
    }
    // Still overlapping → shrink font, then demote smaller marker to a dot (never blank)
    for (let round = 0; round < 3; round++) {
      let hit = 0;
      for (let a = 0; a < pts.length; a++) {
        for (let b = a + 1; b < pts.length; b++) {
          const A = pts[a], B = pts[b];
          const dist = Math.hypot(B.pt.x - A.pt.x, B.pt.y - A.pt.y) || 0.001;
          const need = A.r + B.r;
          if (dist >= need * 0.96) continue;
          hit++;
          const loser = (A.area || 0) <= (B.area || 0) ? A : B;
          if (loser.pt.mode === 'num' && (loser.pt.fs || 12) > LABEL_FS_MIN) {
            loser.pt.fs = LABEL_FS_MIN;
            loser.r = labelRadius(loser.pt);
          } else if (loser.pt.mode === 'num') {
            loser.pt.mode = 'dot';
            loser.r = labelRadius(loser.pt);
            // Snap dots back to their natural center so kids tap the region
            loser.pt.x = loser.ox; loser.pt.y = loser.oy;
            // Concentric Franz anchors (e.g. flower petals+center at same x,y):
            // nudge the reveal-dot so it does not sit under the remaining number.
            const twin = loser === A ? B : A;
            if (Math.hypot(loser.pt.x - twin.pt.x, loser.pt.y - twin.pt.y) < 2.5) {
              const ang = Math.atan2((loser.oy - twin.pt.y) || 1, (loser.ox - twin.pt.x) || 1);
              loser.pt.x += Math.cos(ang) * 16;
              loser.pt.y += Math.sin(ang) * 16;
              clampLabelInPath(loser.i, loser.pt, loser.ox, loser.oy);
              loser.r = labelRadius(loser.pt);
            }
          }
        }
      }
      if (!hit) break;
    }
    // Final separation pass for any remaining overlaps (incl. coincident dots)
    for (let pass = 0; pass < 4; pass++) {
      let hit = 0;
      for (let a = 0; a < pts.length; a++) {
        for (let b = a + 1; b < pts.length; b++) {
          const A = pts[a], B = pts[b];
          const dx = B.pt.x - A.pt.x;
          const dy = B.pt.y - A.pt.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const min = A.r + B.r + 1;
          if (dist >= min) continue;
          hit++;
          const push = (min - dist) * 0.6;
          const ux = dx / dist, uy = dy / dist;
          const preferA = (A.area || 0) <= (B.area || 0);
          if (preferA) {
            A.pt.x -= ux * push; A.pt.y -= uy * push;
          } else {
            B.pt.x += ux * push; B.pt.y += uy * push;
          }
          clampLabelInPath(A.i, A.pt, A.ox, A.oy);
          clampLabelInPath(B.i, B.pt, B.ox, B.oy);
          A.r = labelRadius(A.pt);
          B.r = labelRadius(B.pt);
        }
      }
      if (!hit) break;
    }
  }

  function tryFill(i) {
    if (i < 0 || !pic || fills[i]) return false;
    const need = pic.r[i][0];
    if (need !== selected) {
      wiggle = { i, t: 0.45 };
      toast = 'Try color ' + need;
      toastT = 1.4;
      if (typeof onWrong === 'function') { try { onWrong(need); } catch (e) {} }
      return false;
    }
    undoStack.push(i);
    if (undoStack.length > 80) undoStack.shift();
    fills[i] = 1;
    const f = picFrame();
    const lp = labelPoint(i);
    // One brief burst on the region just filled — never a field of speckles
    fillFx = [{
      i, t: 0.28,
      x: f.dx + (lp ? lp.x : pic.w / 2) * f.scale,
      y: f.dy + (lp ? lp.y : pic.h / 2) * f.scale
    }];
    const firstComplete = isComplete(pic, fills) && (extras().done || []).indexOf(pic.id) < 0;
    saveProgress();
    if (isComplete(pic, fills)) {
      celebrateT = 2.4;
      spawnButterflies();
      toast = 'You finished it!';
      toastT = 2;
      if (firstComplete && typeof onReward === 'function') {
        try { onReward({ coins: 5, seeds: 1, picId: pic.id }); } catch (e) {}
      }
      saveProgress();
    }
    return true;
  }

  function undo() {
    const i = undoStack.pop();
    if (i == null) return;
    delete fills[i];
    saveProgress();
  }

  function resetPic() {
    fills = {};
    undoStack = [];
    confirmReset = 0;
    saveProgress();
    toast = 'Fresh start';
    toastT = 1;
  }

  function hint() {
    if (!pic) return;
    let idx = pic.r.findIndex((r, i) => r[0] === selected && !fills[i]);
    if (idx < 0) idx = pic.r.findIndex((r, i) => !fills[i]);
    if (idx < 0) return;
    selected = pic.r[idx][0];
    hintPulse = 1.2;
    toast = 'Here!';
    toastT = 0.9;
  }

  function spawnButterflies() {
    butterflies = [];
    // Ted L: no dress-pink butterflies
    const cols = ['#FFD400', '#4DB7FF', '#A56BFF', '#FF8A3A', '#2EC4B6', '#3DBE5A', '#6B8CFF', '#FFF56A'];
    const n = 8 + ((Math.random() * 5) | 0);
    for (let i = 0; i < n; i++) {
      butterflies.push({
        x: W * 0.25 + Math.random() * W * 0.5,
        y: H * 0.45 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 50,
        vy: -35 - Math.random() * 55,
        life: 1.5 + Math.random(),
        t: 0,
        flap: Math.random() * 6,
        flapSp: 10 + Math.random() * 8,
        col: cols[i % cols.length],
        col2: cols[(i + 3) % cols.length],
        s: 0.75 + Math.random() * 0.45,
        drift: (Math.random() - 0.5) * 16
      });
    }
  }
  /** @deprecated */
  function spawnConfetti() { spawnButterflies(); }

  function setViewport(w, h, top, bot) {
    W = w; H = h; padT = top; padB = bot;
  }

  function update(dt) {
    if (hintPulse > 0) hintPulse = Math.max(0, hintPulse - dt);
    if (toastT > 0) toastT = Math.max(0, toastT - dt);
    if (celebrateT > 0) celebrateT = Math.max(0, celebrateT - dt);
    if (wiggle) { wiggle.t -= dt; if (wiggle.t <= 0) wiggle = null; }
    Object.keys(revealDots).forEach((k) => {
      revealDots[k] -= dt;
      if (revealDots[k] <= 0) delete revealDots[k];
    });
    fillFx.forEach((f) => { f.t -= dt; });
    fillFx = fillFx.filter((f) => f.t > 0);
    butterflies.forEach((b) => {
      b.t += dt;
      b.life -= dt;
      b.flap += b.flapSp * dt;
      b.x += (b.vx + Math.sin(b.flap * 0.5) * b.drift) * dt;
      b.y += b.vy * dt;
      b.vy -= 16 * dt;
    });
    butterflies = butterflies.filter((b) => b.life > 0 && b.y > -60);
  }

  function roundRect(cx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    cx.beginPath();
    cx.moveTo(x + rr, y);
    cx.arcTo(x + w, y, x + w, y + h, rr);
    cx.arcTo(x + w, y + h, x, y + h, rr);
    cx.arcTo(x, y + h, x, y, rr);
    cx.arcTo(x, y, x + w, y, rr);
    cx.closePath();
  }

  /** Draw Franz SVG ink layer: [d, strokeWidth, strokeHex, fillHex]. */
  function drawInk(cx, p) {
    const rows = p && p.ink;
    if (!rows || !rows.length) return;
    rows.forEach((row) => {
      const d = row[0] || row.d;
      if (!d) return;
      const sw = Number(row[1] != null ? row[1] : row.sw) || 0;
      const stroke = row[2] != null ? row[2] : (row.s || '');
      const fill = row[3] != null ? row[3] : (row.f || '');
      const path = new Path2D(d);
      if (fill) {
        cx.fillStyle = fill;
        cx.fill(path);
      }
      if (stroke && sw > 0) {
        cx.strokeStyle = stroke;
        cx.lineWidth = sw;
        cx.lineCap = 'round';
        cx.lineJoin = 'round';
        cx.stroke(path);
      }
    });
  }

  function drawThumb(cx, p, x, y, s, prog) {
    cx.save();
    cx.translate(x, y);
    // Franz colored thumb
    if (thumbCache[p.id]) {
      cx.drawImage(thumbCache[p.id], 0, 0, s, s);
      cx.restore();
      return;
    }
    cx.scale(s / p.w, s / p.h);
    cx.fillStyle = '#fffaf0';
    cx.fillRect(0, 0, p.w, p.h);
    const inkW = Number(p.inkW) || 0;
    p.r.forEach((r, i) => {
      const filled = prog && prog.fills && (prog.fills[i] || prog.fills[String(i)]);
      cx.fillStyle = filled ? (p.p[r[0]] || '#ccc') : '#f0ebe3';
      const path = new Path2D(r[1]);
      cx.fill(path);
      cx.strokeStyle = '#1a1a1a';
      cx.lineWidth = inkW > 0 ? inkW : Math.max(1.5, p.w / 120);
      cx.lineCap = 'round';
      cx.lineJoin = 'round';
      cx.stroke(path);
    });
    drawInk(cx, p);
    cx.restore();
  }

  /** Done badge only — hide hollow ring on untouched tiles so it never covers art. */
  function drawDoneBadge(cx, x, y) {
    const r = 11;
    cx.beginPath();
    cx.arc(x, y, r, 0, Math.PI * 2);
    cx.fillStyle = '#FFD400';
    cx.fill();
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2;
    cx.stroke();
    cx.fillStyle = '#2A2218';
    cx.font = '800 13px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('★', x, y + 1);
  }

  function drawGallery(cx) {
    hits = { tiles: [], cats: [], back: null, art: null };
    // Colorful chrome
    const g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#5EC8FF');
    g.addColorStop(0.45, '#9BE7FF');
    g.addColorStop(0.55, '#7ED957');
    g.addColorStop(1, '#3DBE5A');
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);

    roundRect(cx, 10, padT + 6, W - 20, 46, 16);
    cx.fillStyle = 'rgba(255,250,240,0.96)';
    cx.fill();
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.5;
    cx.stroke();
    cx.fillStyle = '#2A2218';
    cx.font = '800 20px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText(mode === 'art' ? 'My Art' : 'Color Book', W / 2, padT + 36);

    const back = { x: 16, y: padT + 10, w: 52, h: 38 };
    hits.back = back;
    roundRect(cx, back.x, back.y, back.w, back.h, 12);
    cx.fillStyle = '#4DB7FF';
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#2A2218';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.fillText('←', back.x + back.w / 2, back.y + 26);

    if (mode === 'gallery') {
      const artBtn = { x: W - 68, y: padT + 10, w: 52, h: 38 };
      hits.art = artBtn;
      roundRect(cx, artBtn.x, artBtn.y, artBtn.w, artBtn.h, 12);
      cx.fillStyle = '#FFD400';
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2.5;
      cx.stroke();
      // Dark star on yellow — was invisible (yellow-on-yellow)
      cx.fillStyle = '#2A2218';
      cx.font = '800 20px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText('★', artBtn.x + artBtn.w / 2, artBtn.y + artBtn.h / 2 + 1);
    }

    const cats = [{ id: 'all', label: 'All' }].concat((lib && lib.cats) || []);
    let cx0 = 12;
    const cy0 = padT + 62;
    cats.forEach((c) => {
      const label = c.label || c.id;
      cx.font = '800 13px Fredoka, system-ui, sans-serif';
      const tw = Math.max(52, cx.measureText(label).width + 24);
      const chip = { id: c.id, x: cx0, y: cy0, w: tw, h: 36 };
      if (mode === 'gallery') hits.cats.push(chip);
      roundRect(cx, chip.x, chip.y, chip.w, chip.h, 14);
      cx.fillStyle = (catFilter === c.id) ? '#FFD400' : 'rgba(255,250,240,0.94)';
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2;
      cx.stroke();
      cx.fillStyle = '#2A2218';
      cx.textAlign = 'center';
      cx.fillText(label, chip.x + chip.w / 2, chip.y + 24);
      cx0 += tw + 8;
    });

    const pics = !lib ? [] : lib.pics.filter((p) => {
      if (mode === 'art') return (extras().art || []).indexOf(p.id) >= 0;
      return catFilter === 'all' || p.c === catFilter;
    });
    const cols = 2;
    const gap = 10;
    const tileW = (W - 24 - gap) / cols;
    const tileH = tileW + 40;
    const gridTop = padT + 108;
    // Real Franz pics only — never PLACEHOLDER tiles
    const realPics = pics.filter((p) => !p.ph);
    realPics.forEach((p, i) => {
      const col = i % cols;
      const row = (i / cols) | 0;
      const x = 12 + col * (tileW + gap);
      const y = gridTop + row * (tileH + gap) - scrollY;
      if (y > H || y + tileH < 0) return;
      const tile = { id: p.id, x, y, w: tileW, h: tileH };
      hits.tiles.push(tile);
      roundRect(cx, x, y, tileW, tileH, 18);
      cx.fillStyle = 'rgba(255,250,240,0.97)';
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2.5;
      cx.stroke();
      const prog = progressOf(p.id);
      const thumbS = tileW - 18;
      drawThumb(cx, p, x + 9, y + 10, thumbS, prog);
      const fc = filledCount(p, prog.fills || {});
      const done = fc >= p.r.length && p.r.length > 0;
      // Star sits on the tile chrome corner, clear of the lineart
      if (done) drawDoneBadge(cx, x + tileW - 16, y + 16);
      cx.fillStyle = '#2A2218';
      cx.font = '800 11px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      const label = String(p.t || p.id);
      const short = label.length > 22 ? label.slice(0, 20) + '…' : label;
      cx.fillText(short, x + tileW / 2, y + tileH - 14);
    });

    // Tidy "More pictures coming" tile (gallery only) — no placeholder art
    if (mode === 'gallery') {
      const i = realPics.length;
      const col = i % cols;
      const row = (i / cols) | 0;
      const x = 12 + col * (tileW + gap);
      const y = gridTop + row * (tileH + gap) - scrollY;
      if (y + tileH > 0 && y < H) {
        roundRect(cx, x, y, tileW, tileH, 18);
        cx.fillStyle = 'rgba(232, 246, 255, 0.96)';
        cx.fill();
        cx.strokeStyle = '#2A2218';
        cx.lineWidth = 2.5;
        cx.setLineDash([6, 5]);
        cx.stroke();
        cx.setLineDash([]);
        cx.fillStyle = '#2A2218';
        cx.font = '800 13px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText('More pictures', x + tileW / 2, y + tileH * 0.42);
        cx.font = '700 12px Fredoka, system-ui, sans-serif';
        cx.fillText('coming', x + tileW / 2, y + tileH * 0.55);
      }
    } else if (!realPics.length) {
      roundRect(cx, 28, H * 0.38, W - 56, 120, 20);
      cx.fillStyle = 'rgba(255,250,240,0.96)';
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2.5;
      cx.stroke();
      cx.fillStyle = '#2A2218';
      cx.font = '800 20px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText('Finish a picture!', W / 2, H * 0.38 + 48);
      cx.font = '700 13px Fredoka, system-ui, sans-serif';
      cx.fillText('Your art will show up here', W / 2, H * 0.38 + 78);
    }
  }

  function drawColor(cx) {
    hits = { back: null, undo: null, reset: null, hint: null, swatches: [], yes: null, no: null, palTrack: null };
    cx.fillStyle = '#7FD0FF';
    cx.fillRect(0, 0, W, H);

    // Header
    roundRect(cx, 8, padT + 4, W - 16, 40, 14);
    cx.fillStyle = 'rgba(255,250,240,0.96)';
    cx.fill();
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2;
    cx.stroke();
    const back = { x: 12, y: padT + 6, w: 48, h: 36 };
    hits.back = back;
    roundRect(cx, back.x, back.y, back.w, back.h, 12);
    cx.fillStyle = '#4DB7FF';
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#2A2218';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('←', back.x + back.w / 2, back.y + 24);
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    const title = String(pic.t || '').replace(/^PLACEHOLDER\s*·\s*/i, '');
    cx.fillText(title.length > 22 ? title.slice(0, 20) + '…' : title, W / 2, padT + 30);
    if (pic.ph) {
      cx.font = '700 9px Fredoka, system-ui, sans-serif';
      cx.fillStyle = '#FF6B4A';
      cx.fillText('PLACEHOLDER', W - 54, padT + 30);
    }

    // Picture — fills space above dock
    const f = picFrame();
    cx.save();
    cx.beginPath();
    cx.rect(0, f.top, W, f.bot - f.top);
    cx.clip();
    cx.save();
    cx.translate(f.dx, f.dy);
    cx.scale(f.scale, f.scale);
    cx.fillStyle = '#FFF8E7';
    cx.fillRect(0, 0, pic.w, pic.h);
    const inkW = Number(pic.inkW) || 0;
    const hasExtraInk = Array.isArray(pic.ink) && pic.ink.length > 0;
    pic.r.forEach((r, i) => {
      const filled = !!fills[i];
      let shake = 0;
      if (wiggle && wiggle.i === i) shake = Math.sin(wiggle.t * 40) * 3;
      cx.save();
      cx.translate(shake, 0);
      const path = pathAt(i);
      cx.fillStyle = filled ? (pic.p[r[0]] || '#ccc') : '#F4EEE4';
      cx.fill(path);
      if (!filled && r[0] === selected) {
        cx.fillStyle = 'rgba(255,212,0,0.32)';
        cx.fill(path);
      }
      if (hintPulse > 0 && !filled && r[0] === selected) {
        const a = 0.4 + 0.4 * Math.sin(hintPulse * 14);
        cx.strokeStyle = `rgba(255,100,40,${a})`;
        cx.lineWidth = Math.max(3, pic.w / 80);
        cx.stroke(path);
      }
      // Franz lineart weight (replaces omitted outline-* clones); else thin fallback
      cx.strokeStyle = '#1a1a1a';
      cx.lineWidth = inkW > 0 ? inkW : Math.max(1.8, pic.w / 140);
      cx.lineCap = 'round';
      cx.lineJoin = 'round';
      cx.stroke(path);
      cx.restore();
    });
    // Extra stroke/fill ink: antennae, legs, midribs, pupils, smiles, …
    if (hasExtraInk) drawInk(cx, pic);
    // Every unfilled region: number (down to ~9px) or tiny reveal-dot — never blank
    deconflictLabels();
    const zoomReveal = cam.s >= 1.35;
    pic.r.forEach((r, i) => {
      if (fills[i]) return;
      if ((r[0] | 0) <= 0) return; // never label sky/bg color 0
      const pt = labelPoint(i);
      if (!pt) return;
      const showNum = pt.mode !== 'dot' || zoomReveal || (revealDots[i] > 0);
      if (!showNum) {
        // Tiny marker — tap or zoom reveals the number
        cx.fillStyle = '#FFD400';
        cx.beginPath();
        cx.arc(pt.x, pt.y, 5.5, 0, 7);
        cx.fill();
        cx.strokeStyle = '#2A2218';
        cx.lineWidth = 1.6;
        cx.stroke();
        cx.fillStyle = '#2A2218';
        cx.beginPath();
        cx.arc(pt.x, pt.y, 2.2, 0, 7);
        cx.fill();
        return;
      }
      const fs = Math.max(LABEL_FS_MIN, pt.fs || LABEL_FS_MIN);
      cx.fillStyle = 'rgba(255,250,240,0.78)';
      cx.beginPath();
      cx.arc(pt.x, pt.y, Math.max(5.5, fs * 0.55), 0, 7);
      cx.fill();
      cx.fillStyle = '#2A2218';
      cx.font = '800 ' + fs + 'px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(String(r[0]), pt.x, pt.y + 1);
    });
    cx.restore();
    cx.restore();

    // Brief sparkle only around the region just filled (screen space)
    fillFx.forEach((fx) => {
      const life = 0.28;
      const a = Math.max(0, Math.min(1, fx.t / life));
      cx.globalAlpha = a * 0.9;
      cx.fillStyle = '#FFD400';
      for (let k = 0; k < 4; k++) {
        const ang = k * (Math.PI / 2) + (1 - a) * 2.2;
        const rad = 10 + (1 - a) * 16;
        cx.beginPath();
        cx.arc(fx.x + Math.cos(ang) * rad, fx.y + Math.sin(ang) * rad, 2.4, 0, 7);
        cx.fill();
      }
      cx.globalAlpha = 1;
    });

    // ===== Dock: toolbar row + scrollable palette row (no overlap) =====
    const dockTop = H - dockH();
    roundRect(cx, 6, dockTop, W - 12, dockH() - 4, 18);
    cx.fillStyle = 'rgba(255,250,240,0.98)';
    cx.fill();
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.5;
    cx.stroke();

    // Row 1 — tools
    const toolsY = dockTop + 8;
    const tools = [
      { id: 'undo', label: '↶', x: 16 },
      { id: 'hint', label: '?', x: 16 + 60 },
      { id: 'reset', label: '↺', x: 16 + 120 }
    ];
    tools.forEach((t) => {
      const hit = { x: t.x, y: toolsY, w: 52, h: TOOL_H - 8 };
      hits[t.id] = hit;
      roundRect(cx, hit.x, hit.y, hit.w, hit.h, 14);
      cx.fillStyle = '#E8F6FF';
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2;
      cx.stroke();
      cx.fillStyle = '#2A2218';
      cx.font = '800 22px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(t.label, hit.x + hit.w / 2, hit.y + hit.h / 2);
    });

    // Row 2 — horizontally scrollable palette
    const palY = toolsY + TOOL_H;
    const track = { x: 12, y: palY, w: W - 24, h: PAL_ROW_H - 8 };
    hits.palTrack = track;
    cx.save();
    cx.beginPath();
    cx.rect(track.x, track.y, track.w, track.h);
    cx.clip();

    const nums = paletteNums();
    const gap = 14;
    const cell = SWATCH_R * 2 + 8;
    const totalW = nums.length * (cell + gap) - gap;
    const maxScroll = Math.max(0, totalW - track.w + 8);
    palScrollX = Math.max(0, Math.min(maxScroll, palScrollX));

    nums.forEach((n, i) => {
      const x = track.x + 10 + i * (cell + gap) - palScrollX + SWATCH_R;
      const y = track.y + track.h / 2 + 4;
      const hit = { n, x: x - SWATCH_R, y: y - SWATCH_R, w: SWATCH_R * 2, h: SWATCH_R * 2 };
      hits.swatches.push(hit);
      // Remaining badge (readable)
      const left = remainingForColor(n);
      const done = colorDone(n);
      roundRect(cx, x + SWATCH_R - 18, y - SWATCH_R - 6, 28, 18, 9);
      cx.fillStyle = done ? '#2A6A38' : '#FF8C22';
      cx.fill();
      cx.fillStyle = '#fffaf0';
      cx.font = '800 12px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(done ? '✓' : String(left), x + SWATCH_R - 4, y - SWATCH_R + 3);

      cx.beginPath();
      cx.arc(x, y, SWATCH_R - 1, 0, 7);
      cx.fillStyle = pic.p[n] || '#ccc';
      cx.fill();
      cx.lineWidth = selected === n ? 5 : 2.5;
      cx.strokeStyle = selected === n ? '#2A2218' : '#5a4838';
      cx.stroke();
      // Number on swatch
      cx.fillStyle = '#2A2218';
      cx.font = '800 18px Fredoka, system-ui, sans-serif';
      cx.fillText(String(n), x, y + 1);
    });
    cx.restore();

    // Scroll hint dots if overflow
    if (maxScroll > 4) {
      cx.fillStyle = '#2A2218';
      cx.font = '700 11px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'right';
      cx.fillText('⟶', W - 16, palY + 14);
    }

    if (toastT > 0 && toast) {
      cx.globalAlpha = Math.min(1, toastT * 2);
      roundRect(cx, W / 2 - 100, padT + 50, 200, 34, 12);
      cx.fillStyle = 'rgba(42,34,24,0.88)';
      cx.fill();
      cx.fillStyle = '#fffaf0';
      cx.font = '800 14px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(toast, W / 2, padT + 67);
      cx.globalAlpha = 1;
    }

    butterflies.forEach((b) => {
      const u = Math.max(0, Math.min(1, b.life));
      const wing = 0.35 + 0.65 * Math.abs(Math.sin(b.flap));
      const s = b.s * 11;
      cx.save();
      cx.translate(b.x, b.y);
      cx.globalAlpha = u;
      cx.save();
      cx.scale(-wing, 1);
      cx.beginPath();
      cx.ellipse(-s * 0.15, 0, s * 0.55, s * 0.38, -0.25, 0, 7);
      cx.fillStyle = b.col;
      cx.fill();
      cx.restore();
      cx.save();
      cx.scale(wing, 1);
      cx.beginPath();
      cx.ellipse(s * 0.15, 0, s * 0.55, s * 0.38, 0.25, 0, 7);
      cx.fillStyle = b.col2 || b.col;
      cx.fill();
      cx.restore();
      cx.fillStyle = '#2A2218';
      cx.beginPath();
      cx.ellipse(0, 0, s * 0.1, s * 0.3, 0, 0, 7);
      cx.fill();
      cx.restore();
      cx.globalAlpha = 1;
    });

    if (confirmReset) {
      cx.fillStyle = 'rgba(20,18,28,0.45)';
      cx.fillRect(0, 0, W, H);
      roundRect(cx, 36, H / 2 - 80, W - 72, 160, 20);
      cx.fillStyle = '#fffaf0';
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2.5;
      cx.stroke();
      cx.fillStyle = '#2A2218';
      cx.font = '800 18px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Start over?', W / 2, H / 2 - 30);
      cx.font = '700 13px Fredoka, system-ui, sans-serif';
      cx.fillText('Your colors will clear', W / 2, H / 2);
      const yes = { x: W / 2 - 100, y: H / 2 + 30, w: 90, h: 48 };
      const no = { x: W / 2 + 10, y: H / 2 + 30, w: 90, h: 48 };
      hits.yes = yes; hits.no = no;
      roundRect(cx, yes.x, yes.y, yes.w, yes.h, 14);
      cx.fillStyle = '#FF6B4A';
      cx.fill();
      cx.stroke();
      cx.fillStyle = '#2A2218';
      cx.font = '800 16px Fredoka, system-ui, sans-serif';
      cx.fillText('Yes', yes.x + yes.w / 2, yes.y + 30);
      roundRect(cx, no.x, no.y, no.w, no.h, 14);
      cx.fillStyle = '#4DB7FF';
      cx.fill();
      cx.stroke();
      cx.fillText('No', no.x + no.w / 2, no.y + 30);
    }
  }

  function draw(cx) {
    if (!ready) {
      cx.fillStyle = '#7FD0FF';
      cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#2A2218';
      cx.font = '800 16px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Getting crayons…', W / 2, H / 2);
      return;
    }
    if (mode === 'gallery' || mode === 'art') drawGallery(cx);
    else drawColor(cx);
  }

  function inHit(p, h) {
    return h && p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h;
  }

  function onPointerDown(x, y, id) {
    const pid = id == null ? 0 : id;
    pointers.set(pid, { x, y });
    if (mode === 'color' && !confirmReset) {
      if (pointers.size >= 2) {
        const pts = Array.from(pointers.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        pinch = { dist: d, s0: cam.s };
        pan = null;
        palPan = null;
      } else if (hits.palTrack && inHit({ x, y }, hits.palTrack)) {
        palPan = { x0: x, scroll0: palScrollX, moved: 0 };
        pan = null;
      } else {
        pan = { x0: x, y0: y, camX: cam.x, camY: cam.y, moved: 0 };
        palPan = null;
      }
    } else if (mode === 'gallery' || mode === 'art') {
      pan = { x0: x, y0: y, scroll0: scrollY, moved: 0 };
    }
    return null;
  }

  function onPointerMove(x, y, id) {
    const pid = id == null ? 0 : id;
    if (pointers.has(pid)) pointers.set(pid, { x, y });
    if (mode === 'gallery' || mode === 'art') {
      if (pan) {
        const dy = y - pan.y0;
        pan.moved = Math.abs(dy);
        if (pan.moved > 8) scrollY = Math.max(0, pan.scroll0 - dy);
      }
      return;
    }
    if (mode !== 'color') return;
    if (pinch && pointers.size >= 2) {
      const pts = Array.from(pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      cam.s = Math.max(1, Math.min(2.8, pinch.s0 * (d / pinch.dist)));
      if (cam.s === 1) { cam.x = 0; cam.y = 0; }
      return;
    }
    if (palPan) {
      const dx = x - palPan.x0;
      palPan.moved = Math.abs(dx);
      palScrollX = Math.max(0, palPan.scroll0 - dx);
      return;
    }
    if (pan && cam.s > 1.02) {
      const dx = x - pan.x0;
      const dy = y - pan.y0;
      pan.moved = Math.hypot(dx, dy);
      if (pan.moved > 10) {
        cam.x = pan.camX + dx;
        cam.y = pan.camY + dy;
      }
    }
  }

  function onPointerUp(x, y, id) {
    const pid = id == null ? 0 : id;
    pointers.delete(pid);
    if (pointers.size < 2) pinch = null;
    const p = { x, y };

    if (confirmReset) {
      if (inHit(p, hits.yes)) resetPic();
      else if (inHit(p, hits.no)) confirmReset = 0;
      pan = null; palPan = null;
      return null;
    }

    if (mode === 'gallery' || mode === 'art') {
      if (pan && pan.moved > 12) { pan = null; return null; }
      pan = null;
      if (inHit(p, hits.back)) return 'back';
      if (inHit(p, hits.art)) { openArtAlbum(); return null; }
      for (const c of hits.cats || []) {
        if (inHit(p, c)) { catFilter = c.id; scrollY = 0; return null; }
      }
      for (const t of hits.tiles || []) {
        if (inHit(p, t)) { openPic(t.id); return null; }
      }
      return null;
    }

    if (inHit(p, hits.back)) { saveProgress(); openGallery(catFilter); return null; }
    if (inHit(p, hits.undo)) { undo(); pan = null; palPan = null; return null; }
    if (inHit(p, hits.hint)) { hint(); pan = null; palPan = null; return null; }
    if (inHit(p, hits.reset)) { confirmReset = 1; pan = null; palPan = null; return null; }
    for (const s of hits.swatches || []) {
      if (inHit(p, s)) { selected = s.n; pan = null; palPan = null; return null; }
    }
    if ((pan && pan.moved > 12) || (palPan && palPan.moved > 12) || pinch) {
      pan = null; palPan = null;
      return null;
    }
    pan = null; palPan = null;
    const i = hitRegion(x, y);
    if (i >= 0) {
      const pt = labelPoint(i);
      if (pt && pt.mode === 'dot' && !fills[i]) {
        revealDots[i] = 2.4; // tap reveals number; zoom also reveals
        toast = String(pic.r[i][0]);
        toastT = 0.9;
      }
      tryFill(i);
    }
    return null;
  }

  function onWheel(dy) {
    if (mode === 'gallery' || mode === 'art') {
      scrollY = Math.max(0, scrollY + dy);
      return;
    }
    if (mode === 'color') {
      cam.s = Math.max(1, Math.min(2.8, cam.s * (dy > 0 ? 0.9 : 1.1)));
      if (cam.s === 1) { cam.x = 0; cam.y = 0; }
    }
  }

  function getState() {
    return {
      ready, mode, catFilter, picId: pic && pic.id,
      selected, filled: pic ? filledCount(pic, fills) : 0,
      total: pic ? pic.r.length : 0,
      complete: pic ? isComplete(pic, fills) : false,
      libCount: lib ? lib.pics.length : 0,
      celebrateT, toast, loadErr,
      placeholder: !!(pic && pic.ph)
    };
  }

  function getHits() { return hits; }

  function debugOpen(id) { openPic(id || (lib && lib.pics[0] && lib.pics[0].id)); }
  function debugScroll(y) { scrollY = Math.max(0, y | 0); }
  function debugSetZoom(s) {
    cam.s = Math.max(1, Math.min(2.8, Number(s) || 1));
    if (cam.s === 1) { cam.x = 0; cam.y = 0; }
  }
  /** Test/report helper: zoom + pan (CSS px) so bee/detail labels stay in frame. */
  function debugSetCam(s, x, y) {
    cam.s = Math.max(1, Math.min(2.8, Number(s) || 1));
    if (cam.s <= 1.02) { cam.x = 0; cam.y = 0; return; }
    cam.x = Number(x) || 0;
    cam.y = Number(y) || 0;
  }
  /** Coverage for one open pic (or all library pics when none open). */
  function debugLabelCoverage(picId) {
    const runOne = (p) => {
      const prev = pic;
      pic = p;
      // Fresh cache for this pic
      Object.keys(labelCache).forEach((k) => {
        if (k.indexOf(p.id + ':') === 0) delete labelCache[k];
      });
      const fillsPrev = fills;
      fills = {};
      deconflictLabels();
      let labeled = 0, dotted = 0, missing = 0, overlaps = 0;
      const rows = [];
      const marks = [];
      p.r.forEach((r, i) => {
        if ((r[0] | 0) <= 0) return;
        const pt = labelPoint(i);
        if (!pt) { missing++; rows.push({ i, n: r[0], mark: 'missing' }); return; }
        const mark = pt.mode === 'dot' ? 'dot' : 'num';
        if (mark === 'dot') dotted++; else labeled++;
        rows.push({ i, n: r[0], mark, fs: pt.fs, x: pt.x, y: pt.y });
        marks.push({ i, x: pt.x, y: pt.y, r: labelRadius(pt) });
      });
      for (let a = 0; a < marks.length; a++) {
        for (let b = a + 1; b < marks.length; b++) {
          const d = Math.hypot(marks[b].x - marks[a].x, marks[b].y - marks[a].y);
          if (d < marks[a].r + marks[b].r - 0.5) overlaps++;
        }
      }
      fills = fillsPrev;
      pic = prev;
      return { id: p.id, total: labeled + dotted + missing, labeled, dotted, missing, overlaps, rows };
    };
    if (picId) {
      const p = (lib && lib.pics || []).find((x) => x.id === picId) || (pic && pic.id === picId ? pic : null);
      return p ? runOne(p) : { id: picId, missing: -1 };
    }
    if (pic) return runOne(pic);
    return (lib && lib.pics || []).filter((p) => !p.ph).map(runOne);
  }
  function debugLabelFlags() {
    const cov = debugLabelCoverage();
    return Array.isArray(cov) ? cov : (cov.rows || []);
  }
  function debugFillCorrect() {
    if (!pic) return 0;
    let n = 0;
    pic.r.forEach((r, i) => {
      if (!fills[i]) {
        selected = r[0];
        if (tryFill(i)) n++;
      }
    });
    return n;
  }
  /** Fill exactly one unfilled region (correct color). Returns 1 or 0. */
  function debugFillOne() {
    if (!pic) return 0;
    const i = pic.r.findIndex((r, idx) => !fills[idx]);
    if (i < 0) return 0;
    selected = pic.r[i][0];
    return tryFill(i) ? 1 : 0;
  }
  function debugSelect(n) { selected = n; }
  /**
   * Test-only: inject a Franz-shaped pic into the in-memory library (never ships).
   * Use scripts/fixtures/cbn-daisy via import for real pack validation.
   */
  function debugInjectPic(p) {
    if (!lib) lib = { ver: 3, cats: [], pics: [] };
    if (!p || !p.id || !Array.isArray(p.r)) return false;
    const picObj = Object.assign({
      t: p.t || p.id,
      c: p.c || 'franz',
      w: p.w || 1000,
      h: p.h || 1000,
      p: p.p || ['#ccc', '#FFD400', '#3DBE5A', '#4DB7FF', '#FF6BA8', '#FF8C22', '#7FD0FF'],
      ph: 0,
      thumb: 0
    }, p, { ph: 0 });
    const i = lib.pics.findIndex((x) => x.id === picObj.id);
    if (i >= 0) lib.pics[i] = picObj;
    else lib.pics.push(picObj);
    openPic(picObj.id);
    return true;
  }

  /**
   * Confirm Franz stroke/line ink paints on the coloring surface.
   * Draws region borders at Franz inkW plus extra ink (antennae etc.) on cream.
   */
  function debugInkCoverage(picId) {
    const list = (lib && lib.pics || []).filter((p) => !p.ph);
    const one = picId ? list.find((p) => p.id === picId) : null;
    const run = (p) => {
      const ink = p.ink || [];
      const strokes = ink.filter((row) => row[2] && Number(row[1]) > 0);
      const fillsOnly = ink.filter((row) => row[3]);
      const thick = strokes.filter((row) => Number(row[1]) >= 8);
      const inkW = Number(p.inkW) || 0;
      const size = 220;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const ox = off.getContext('2d', { willReadFrequently: true });
      ox.fillStyle = '#FFF8E7';
      ox.fillRect(0, 0, size, size);
      ox.save();
      ox.scale(size / (p.w || 1000), size / (p.h || 1000));
      // Region lineart (stands in for outline-* clones)
      (p.r || []).forEach((r) => {
        const path = new Path2D(r[1]);
        ox.fillStyle = '#FFF8E7';
        ox.fill(path);
        ox.strokeStyle = '#1a1a1a';
        ox.lineWidth = inkW > 0 ? inkW : Math.max(1.8, (p.w || 1000) / 140);
        ox.lineCap = 'round';
        ox.lineJoin = 'round';
        ox.stroke(path);
      });
      drawInk(ox, p);
      ox.restore();
      const data = ox.getImageData(0, 0, size, size).data;
      let dark = 0;
      for (let i = 0; i < data.length; i += 16) { // stride sample
        if (data[i] + data[i + 1] + data[i + 2] < 140) dark++;
      }
      return {
        id: p.id,
        ink: ink.length,
        strokes: strokes.length,
        fills: fillsOnly.length,
        thick: thick.length,
        inkW,
        darkPixels: dark,
        // Missing if no Franz weight AND no extra strokes
        missingInk: inkW <= 0 && ink.length === 0
      };
    };
    if (one) return run(one);
    return list.map(run);
  }

  return {
    load, ready: () => ready, setHooks, setViewport, update, draw,
    openGallery, openArtAlbum, openPic,
    onPointerDown, onPointerMove, onPointerUp, onWheel,
    getState, getHits, extras, undo, resetPic, hint, tryFill, hitRegion,
    debugOpen, debugFillCorrect, debugFillOne, debugSelect, debugInjectPic, debugScroll, debugSetZoom, debugSetCam,
    debugLabelFlags, debugLabelCoverage, debugInkCoverage,
    MIN_HIT
  };
})();

window.HGCbn = HGCbn;
