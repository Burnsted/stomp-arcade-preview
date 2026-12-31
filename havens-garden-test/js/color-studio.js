'use strict';
/**
 * Haven's Garden — Color chapter Free Draw + Trace & Color (Ted concept polish).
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
    { id: 'pink', hex: '#F48FB1' }
  ];
  const BRUSH = [10, 18, 28];
  const MAX_GALLERY = 12;
  const TRACE_TOL = 40;

  function pt(x, y) { return { x, y }; }
  function sampleEllipse(cx, cy, rx, ry, n, a0, a1) {
    const out = [];
    const A0 = a0 == null ? 0 : a0;
    const A1 = a1 == null ? Math.PI * 2 : a1;
    for (let i = 0; i <= n; i++) {
      const t = A0 + (A1 - A0) * (i / n);
      out.push(pt(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry));
    }
    return out;
  }
  function sampleBezier(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push(pt(
        u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
        u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y
      ));
    }
    return out;
  }
  function joinSegs(segs) {
    const out = [];
    segs.forEach((s, i) => {
      if (i && s.length) out.push(...s.slice(1));
      else out.push(...s);
    });
    return out;
  }

  /** Closed petal / lobe helper (attach near body). */
  function lobe(cx0, cy0, tipX, tipY, bulge, n) {
    const mx = (cx0 + tipX) / 2, my = (cy0 + tipY) / 2;
    const dx = tipX - cx0, dy = tipY - cy0;
    const px = -dy * bulge, py = dx * bulge;
    return joinSegs([
      sampleBezier(pt(cx0, cy0), pt(mx + px, my + py), pt(tipX + px * 0.35, tipY + py * 0.35), pt(tipX, tipY), n),
      sampleBezier(pt(tipX, tipY), pt(tipX - px * 0.35, tipY - py * 0.35), pt(mx - px, my - py), pt(cx0, cy0), n)
    ]);
  }

  /** Smooth storybook cartoon outlines — L1 simple, L2 detail, L3 more. */
  function butterflySegs(detail) {
    // Plump rounded body (clear oval — never a stick)
    const body = sampleEllipse(0.5, 0.5, 0.085, 0.2, 26);
    // Four separated wing lobes (upper larger, lower smaller)
    const UL = joinSegs([
      sampleBezier(pt(0.46, 0.38), pt(0.32, 0.22), pt(0.14, 0.2), pt(0.12, 0.36), 14),
      sampleBezier(pt(0.12, 0.36), pt(0.18, 0.48), pt(0.34, 0.5), pt(0.46, 0.42), 12)
    ]);
    const UR = joinSegs([
      sampleBezier(pt(0.54, 0.38), pt(0.68, 0.22), pt(0.86, 0.2), pt(0.88, 0.36), 14),
      sampleBezier(pt(0.88, 0.36), pt(0.82, 0.48), pt(0.66, 0.5), pt(0.54, 0.42), 12)
    ]);
    const LL = joinSegs([
      sampleBezier(pt(0.46, 0.52), pt(0.34, 0.58), pt(0.2, 0.68), pt(0.22, 0.8), 12),
      sampleBezier(pt(0.22, 0.8), pt(0.34, 0.78), pt(0.44, 0.68), pt(0.48, 0.56), 12)
    ]);
    const LR = joinSegs([
      sampleBezier(pt(0.54, 0.52), pt(0.66, 0.58), pt(0.8, 0.68), pt(0.78, 0.8), 12),
      sampleBezier(pt(0.78, 0.8), pt(0.66, 0.78), pt(0.56, 0.68), pt(0.52, 0.56), 12)
    ]);
    const out = [body, UL, UR, LL, LR];
    if (detail <= 1) return out;
    // Curled antennae with tip dots
    const antL = sampleBezier(pt(0.48, 0.32), pt(0.4, 0.2), pt(0.3, 0.12), pt(0.22, 0.1), 12);
    const antR = sampleBezier(pt(0.52, 0.32), pt(0.6, 0.2), pt(0.7, 0.12), pt(0.78, 0.1), 12);
    out.push(antL, antR, sampleEllipse(0.22, 0.1, 0.028, 0.028, 10), sampleEllipse(0.78, 0.1, 0.028, 0.028, 10));
    if (detail === 2) return out;
    // Inner wing spots (L3)
    out.push(
      sampleEllipse(0.26, 0.34, 0.055, 0.06, 12),
      sampleEllipse(0.74, 0.34, 0.055, 0.06, 12),
      sampleEllipse(0.3, 0.68, 0.04, 0.045, 10),
      sampleEllipse(0.7, 0.68, 0.04, 0.045, 10)
    );
    return out;
  }
  function ladybugSegs(detail) {
    const shell = sampleEllipse(0.5, 0.56, 0.3, 0.3, 32);
    const head = sampleEllipse(0.5, 0.28, 0.15, 0.12, 20);
    const split = sampleBezier(pt(0.5, 0.32), pt(0.5, 0.48), pt(0.5, 0.68), pt(0.5, 0.84), 10);
    const out = [shell, head, split];
    if (detail <= 1) return out;
    // Spots + short legs
    const spots = [
      sampleEllipse(0.36, 0.48, 0.05, 0.055, 12),
      sampleEllipse(0.64, 0.48, 0.05, 0.055, 12),
      sampleEllipse(0.4, 0.68, 0.045, 0.05, 12),
      sampleEllipse(0.6, 0.68, 0.045, 0.05, 12)
    ];
    const legs = [
      sampleBezier(pt(0.28, 0.58), pt(0.18, 0.62), pt(0.12, 0.7), pt(0.1, 0.78), 8),
      sampleBezier(pt(0.72, 0.58), pt(0.82, 0.62), pt(0.88, 0.7), pt(0.9, 0.78), 8),
      sampleBezier(pt(0.32, 0.72), pt(0.22, 0.78), pt(0.16, 0.84), pt(0.14, 0.9), 8),
      sampleBezier(pt(0.68, 0.72), pt(0.78, 0.78), pt(0.84, 0.84), pt(0.86, 0.9), 8)
    ];
    out.push(...spots.slice(0, 3), legs[0], legs[1]);
    if (detail === 2) return out;
    const antL = sampleBezier(pt(0.42, 0.2), pt(0.34, 0.12), pt(0.28, 0.08), pt(0.24, 0.06), 8);
    const antR = sampleBezier(pt(0.58, 0.2), pt(0.66, 0.12), pt(0.72, 0.08), pt(0.76, 0.06), 8);
    out.push(spots[3], legs[2], legs[3], antL, antR,
      sampleEllipse(0.5, 0.58, 0.04, 0.045, 10));
    return out;
  }
  function sunflowerSegs(detail) {
    const center = sampleEllipse(0.5, 0.36, 0.13, 0.13, 24);
    const stem = sampleBezier(pt(0.5, 0.5), pt(0.5, 0.62), pt(0.52, 0.76), pt(0.5, 0.9), 12);
    const n = detail <= 1 ? 6 : (detail === 2 ? 8 : 10);
    const petals = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const ox = Math.cos(a), oy = Math.sin(a);
      const base = pt(0.5 + ox * 0.13, 0.36 + oy * 0.13);
      const tip = pt(0.5 + ox * 0.32, 0.36 + oy * 0.32);
      petals.push(lobe(base.x, base.y, tip.x, tip.y, 0.45, 12));
    }
    const out = [center, stem, ...petals];
    if (detail <= 1) return out;
    const leafL = joinSegs([
      sampleBezier(pt(0.5, 0.68), pt(0.36, 0.64), pt(0.24, 0.7), pt(0.28, 0.82), 12),
      sampleBezier(pt(0.28, 0.82), pt(0.38, 0.78), pt(0.46, 0.74), pt(0.5, 0.72), 10)
    ]);
    out.push(leafL);
    if (detail === 2) return out;
    const leafR = joinSegs([
      sampleBezier(pt(0.5, 0.7), pt(0.64, 0.66), pt(0.76, 0.72), pt(0.72, 0.84), 12),
      sampleBezier(pt(0.72, 0.84), pt(0.62, 0.8), pt(0.54, 0.76), pt(0.5, 0.74), 10)
    ]);
    // Seed dots ring in center
    out.push(leafR,
      sampleEllipse(0.46, 0.34, 0.02, 0.02, 8),
      sampleEllipse(0.54, 0.34, 0.02, 0.02, 8),
      sampleEllipse(0.5, 0.4, 0.02, 0.02, 8));
    return out;
  }
  function beeSegs(detail) {
    const body = sampleEllipse(0.5, 0.52, 0.24, 0.15, 28);
    const head = sampleEllipse(0.28, 0.5, 0.1, 0.1, 18);
    // Curved belly stripes (not straight sticks)
    const stripe1 = sampleBezier(pt(0.4, 0.4), pt(0.38, 0.5), pt(0.38, 0.56), pt(0.4, 0.64), 10);
    const stripe2 = sampleBezier(pt(0.5, 0.38), pt(0.48, 0.5), pt(0.48, 0.56), pt(0.5, 0.66), 10);
    const out = [body, head, stripe1, stripe2];
    if (detail <= 1) return out;
    const stripe3 = sampleBezier(pt(0.58, 0.4), pt(0.56, 0.5), pt(0.56, 0.56), pt(0.58, 0.64), 10);
    const wingL = sampleBezier(pt(0.42, 0.4), pt(0.28, 0.18), pt(0.48, 0.14), pt(0.52, 0.38), 16);
    const wingR = sampleBezier(pt(0.52, 0.4), pt(0.66, 0.18), pt(0.46, 0.14), pt(0.48, 0.38), 16);
    out.push(stripe3, wingL, wingR);
    if (detail === 2) return out;
    const stinger = joinSegs([
      sampleBezier(pt(0.72, 0.5), pt(0.78, 0.48), pt(0.84, 0.5), pt(0.88, 0.52), 8),
      sampleBezier(pt(0.88, 0.52), pt(0.84, 0.54), pt(0.78, 0.56), pt(0.72, 0.54), 8)
    ]);
    const antL = sampleBezier(pt(0.22, 0.44), pt(0.16, 0.34), pt(0.12, 0.28), pt(0.1, 0.26), 8);
    const antR = sampleBezier(pt(0.22, 0.56), pt(0.16, 0.64), pt(0.12, 0.7), pt(0.1, 0.72), 8);
    const tipL = sampleEllipse(0.1, 0.26, 0.018, 0.018, 8);
    const tipR = sampleEllipse(0.1, 0.72, 0.018, 0.018, 8);
    out.push(stinger, antL, antR, tipL, tipR);
    return out;
  }
  function tulipSegs(detail) {
    const stem = sampleBezier(pt(0.5, 0.52), pt(0.5, 0.64), pt(0.5, 0.78), pt(0.5, 0.9), 12);
    // Cup with three petal tips
    const cup = joinSegs([
      sampleBezier(pt(0.5, 0.52), pt(0.3, 0.48), pt(0.26, 0.28), pt(0.36, 0.16), 14),
      sampleBezier(pt(0.36, 0.16), pt(0.42, 0.26), pt(0.48, 0.22), pt(0.5, 0.14), 10),
      sampleBezier(pt(0.5, 0.14), pt(0.52, 0.22), pt(0.58, 0.26), pt(0.64, 0.16), 10),
      sampleBezier(pt(0.64, 0.16), pt(0.74, 0.28), pt(0.7, 0.48), pt(0.5, 0.52), 14)
    ]);
    const out = [stem, cup];
    if (detail <= 1) return out;
    const leafL = joinSegs([
      sampleBezier(pt(0.5, 0.7), pt(0.36, 0.66), pt(0.24, 0.74), pt(0.3, 0.86), 12),
      sampleBezier(pt(0.3, 0.86), pt(0.4, 0.8), pt(0.46, 0.76), pt(0.5, 0.74), 10)
    ]);
    out.push(leafL);
    if (detail === 2) return out;
    const leafR = joinSegs([
      sampleBezier(pt(0.5, 0.72), pt(0.64, 0.68), pt(0.76, 0.76), pt(0.7, 0.88), 12),
      sampleBezier(pt(0.7, 0.88), pt(0.6, 0.82), pt(0.54, 0.78), pt(0.5, 0.76), 10)
    ]);
    // Mid petal crease
    out.push(leafR, sampleBezier(pt(0.5, 0.22), pt(0.5, 0.32), pt(0.5, 0.42), pt(0.5, 0.5), 8));
    return out;
  }
  function snailSegs(detail) {
    const body = joinSegs([
      sampleBezier(pt(0.72, 0.6), pt(0.55, 0.68), pt(0.32, 0.74), pt(0.2, 0.8), 14),
      sampleBezier(pt(0.2, 0.8), pt(0.38, 0.88), pt(0.68, 0.88), pt(0.84, 0.78), 14),
      sampleBezier(pt(0.84, 0.78), pt(0.8, 0.68), pt(0.76, 0.62), pt(0.72, 0.6), 10)
    ]);
    const shell = sampleEllipse(0.52, 0.46, 0.2, 0.2, 28);
    const out = [body, shell];
    if (detail <= 1) return out;
    // Spiral into shell
    const spiral = joinSegs([
      sampleBezier(pt(0.52, 0.46), pt(0.62, 0.4), pt(0.6, 0.32), pt(0.5, 0.34), 12),
      sampleBezier(pt(0.5, 0.34), pt(0.42, 0.38), pt(0.44, 0.48), pt(0.52, 0.5), 12),
      sampleBezier(pt(0.52, 0.5), pt(0.56, 0.46), pt(0.54, 0.42), pt(0.5, 0.44), 10)
    ]);
    const eyeL = sampleBezier(pt(0.74, 0.58), pt(0.8, 0.48), pt(0.84, 0.38), pt(0.82, 0.32), 10);
    out.push(spiral, eyeL, sampleEllipse(0.82, 0.32, 0.025, 0.025, 8));
    if (detail === 2) return out;
    const eyeR = sampleBezier(pt(0.76, 0.62), pt(0.86, 0.54), pt(0.9, 0.44), pt(0.88, 0.38), 10);
    out.push(eyeR, sampleEllipse(0.88, 0.38, 0.025, 0.025, 8),
      sampleBezier(pt(0.22, 0.82), pt(0.16, 0.84), pt(0.12, 0.86), pt(0.1, 0.88), 6));
    return out;
  }
  function canSegs(detail) {
    // Rounded tank — no sharp corner sticks
    const tank = joinSegs([
      sampleBezier(pt(0.3, 0.4), pt(0.28, 0.52), pt(0.28, 0.68), pt(0.32, 0.8), 12),
      sampleBezier(pt(0.32, 0.8), pt(0.42, 0.86), pt(0.58, 0.86), pt(0.68, 0.8), 12),
      sampleBezier(pt(0.68, 0.8), pt(0.72, 0.68), pt(0.72, 0.52), pt(0.7, 0.4), 12),
      sampleBezier(pt(0.7, 0.4), pt(0.58, 0.34), pt(0.42, 0.34), pt(0.3, 0.4), 12)
    ]);
    const spout = joinSegs([
      sampleBezier(pt(0.7, 0.5), pt(0.82, 0.4), pt(0.9, 0.36), pt(0.94, 0.46), 12),
      sampleBezier(pt(0.94, 0.46), pt(0.9, 0.52), pt(0.82, 0.56), pt(0.72, 0.56), 10)
    ]);
    const handle = sampleBezier(pt(0.4, 0.38), pt(0.38, 0.22), pt(0.62, 0.22), pt(0.64, 0.38), 14);
    const out = [tank, spout, handle];
    if (detail <= 1) return out;
    const rose = sampleEllipse(0.94, 0.46, 0.04, 0.045, 12);
    out.push(rose);
    if (detail === 2) return out;
    out.push(
      sampleBezier(pt(0.34, 0.58), pt(0.44, 0.56), pt(0.56, 0.56), pt(0.66, 0.58), 10),
      sampleEllipse(0.5, 0.48, 0.06, 0.04, 10),
      sampleBezier(pt(0.94, 0.42), pt(0.98, 0.4), pt(1.0, 0.44), pt(0.98, 0.48), 6)
    );
    return out;
  }
  function heartSegs(detail) {
    const heart = joinSegs([
      sampleBezier(pt(0.5, 0.82), pt(0.18, 0.58), pt(0.14, 0.28), pt(0.34, 0.18), 16),
      sampleBezier(pt(0.34, 0.18), pt(0.44, 0.12), pt(0.5, 0.24), pt(0.5, 0.34), 12),
      sampleBezier(pt(0.5, 0.34), pt(0.5, 0.24), pt(0.56, 0.12), pt(0.66, 0.18), 12),
      sampleBezier(pt(0.66, 0.18), pt(0.86, 0.28), pt(0.82, 0.58), pt(0.5, 0.82), 16)
    ]);
    const out = [heart];
    if (detail <= 1) return out;
    const shine = sampleBezier(pt(0.36, 0.34), pt(0.32, 0.28), pt(0.36, 0.24), pt(0.42, 0.3), 10);
    out.push(shine);
    if (detail === 2) return out;
    out.push(
      sampleBezier(pt(0.58, 0.3), pt(0.62, 0.24), pt(0.68, 0.28), pt(0.64, 0.34), 10),
      sampleEllipse(0.42, 0.42, 0.03, 0.035, 8)
    );
    return out;
  }

  const OUTLINES = [
    { id: 'butterfly', label: 'Butterfly', fill: '#CE93D8', make: butterflySegs },
    { id: 'ladybug', label: 'Ladybug', fill: '#EF5350', make: ladybugSegs },
    { id: 'sunflower', label: 'Sunflower', fill: '#FFD54F', make: sunflowerSegs },
    { id: 'bee', label: 'Bee', fill: '#FFCA28', make: beeSegs },
    { id: 'tulip', label: 'Tulip', fill: '#F48FB1', make: tulipSegs },
    { id: 'snail', label: 'Snail', fill: '#A5D6A7', make: snailSegs },
    { id: 'can', label: 'Watering can', fill: '#81D4FA', make: canSegs },
    { id: 'heart', label: 'Heart', fill: '#F06292', make: heartSegs }
  ];

  let mode = 'hub';
  let view = { W: 390, H: 844, padT: 40, padB: 20 };
  let crayon = 0, brushI = 1, erasing = 0, bucket = 0;
  let page = null, paint = null, ink = null;
  let pageBox = { x: 0, y: 0, w: 100, h: 100 };
  let strokes = [];
  let drawing = 0, lastX = 0, lastY = 0, activePtr = null;
  let clearAsk = 0;
  let cheerT = 0;
  let flyT = 0; // 0 idle, >0 flying thumb to gallery
  let flyThumb = null;
  let flyImg = null;
  let hits = {};
  let outlineId = 'butterfly', outlineLevel = 1;
  let segI = 0, segProg = 0, traced = [];
  let title = 'Colors';

  function contentTop() {
    // Below standard icon chrome (padT + TOP_NAV≈44) with clear gap so titles never clip the bar
    return view.padT + 64;
  }

  function outlineById(id) {
    return OUTLINES.find((o) => o.id === id) || OUTLINES[0];
  }
  function segsFor(id, level) {
    const o = outlineById(id);
    return o.make(Math.max(1, Math.min(3, level | 0)));
  }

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
    // Title (~22px below contentTop) + optional step strip (34px) must sit fully above canvas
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
    if (mode === 'trace') { segI = 0; segProg = 0; traced = []; redrawInk(); }
    else if (mode === 'color') redrawInk();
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

  /** Flood-fill paint under outlines — ink dark pixels are walls. */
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
    const idx0 = (py * pw + px) * 4;
    // Don't fill on dark ink
    if (id[idx0 + 3] > 80 && id[idx0] + id[idx0 + 1] + id[idx0 + 2] < 420) return false;
    const col = CRAYONS[Math.min(crayon, CRAYONS.length - 1)];
    const hex = col.hex;
    const tr = parseInt(hex.slice(1, 3), 16);
    const tg = parseInt(hex.slice(3, 5), 16);
    const tb = parseInt(hex.slice(5, 7), 16);
    const sr = d[idx0], sg = d[idx0 + 1], sb = d[idx0 + 2], sa = d[idx0 + 3];
    // Already this color
    if (sa > 200 && Math.abs(sr - tr) < 8 && Math.abs(sg - tg) < 8 && Math.abs(sb - tb) < 8) return false;
    const match = (i) => {
      if (id[i + 3] > 80 && id[i] + id[i + 1] + id[i + 2] < 420) return false;
      const a = d[i + 3];
      if (sa < 40) return a < 40; // empty → empty
      return Math.abs(d[i] - sr) < 28 && Math.abs(d[i + 1] - sg) < 28 && Math.abs(d[i + 2] - sb) < 28 && Math.abs(a - sa) < 40;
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
      const i = si * 4;
      if (!match(i)) continue;
      d[i] = tr; d[i + 1] = tg; d[i + 2] = tb; d[i + 3] = 255;
      filled++;
      stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
    }
    pg.putImageData(pdata, 0, 0);
    return filled > 0;
  }

  function segLen(seg) {
    let L = 0;
    for (let i = 1; i < seg.length; i++) L += Math.hypot(seg[i].x - seg[i - 1].x, seg[i].y - seg[i - 1].y);
    return Math.max(1e-6, L);
  }
  function pointAlong(seg, t) {
    const total = segLen(seg);
    let d = t * total;
    for (let i = 1; i < seg.length; i++) {
      const a = seg[i - 1], b = seg[i];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= L) {
        const u = L < 1e-6 ? 0 : d / L;
        return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
      }
      d -= L;
    }
    const last = seg[seg.length - 1];
    return { x: last.x, y: last.y };
  }
  function pageSegs() {
    return segsFor(outlineId, outlineLevel).map((seg) =>
      seg.map((p) => ({ x: p.x * page.width, y: p.y * page.height }))
    );
  }

  function strokeSeg(g, seg) {
    if (!seg || !seg.length) return;
    g.beginPath();
    seg.forEach((p, j) => { if (j) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
    g.stroke();
  }

  function redrawInk() {
    if (!ink) return;
    const g = ink.getContext('2d');
    g.clearRect(0, 0, ink.width, ink.height);
    const segs = pageSegs();
    const lw = Math.max(3.5, page.width * 0.014);
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    // Remaining dotted gray
    g.strokeStyle = '#9E9E9E';
    g.lineWidth = lw;
    g.setLineDash([5, 7]);
    segs.forEach((seg, i) => {
      if (i < segI) return;
      if (i === segI && segProg > 0.02) {
        // draw only untraced tail
        const n = Math.max(8, (seg.length * 6) | 0);
        const start = Math.floor(n * segProg);
        g.beginPath();
        for (let k = start; k <= n; k++) {
          const p = pointAlong(seg, k / n);
          if (k === start) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
        }
        g.stroke();
      } else strokeSeg(g, seg);
    });
    g.setLineDash([]);
    // Traced dark solid (and current progress)
    g.strokeStyle = '#37474F';
    g.lineWidth = Math.max(4.5, page.width * 0.018);
    traced.forEach((seg) => strokeSeg(g, seg));
    if (mode === 'trace' && segI < segs.length && segProg > 0.02) {
      const seg = segs[segI];
      const n = Math.max(8, (seg.length * 6) | 0);
      g.beginPath();
      for (let i = 0; i <= Math.floor(n * segProg); i++) {
        const p = pointAlong(seg, i / n);
        if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
      }
      g.stroke();
    }
    // In color mode: full outline solid on ink layer (drawn ABOVE paint in drawStudio)
    if (mode === 'color') {
      g.strokeStyle = '#37474F';
      g.lineWidth = Math.max(5.5, page.width * 0.022);
      segs.forEach((seg) => strokeSeg(g, seg));
      // Second pass slightly darker for crisp edge over fills
      g.strokeStyle = '#263238';
      g.lineWidth = Math.max(3.2, page.width * 0.012);
      segs.forEach((seg) => strokeSeg(g, seg));
    }
    g.restore();
  }

  function startDot() {
    if (mode !== 'trace') return null;
    const segs = pageSegs();
    if (segI >= segs.length) return null;
    const p = pointAlong(segs[segI], Math.max(segProg, 0));
    return {
      x: pageBox.x + p.x * (pageBox.w / page.width),
      y: pageBox.y + p.y * (pageBox.h / page.height)
    };
  }

  function advanceTrace(x, y) {
    const segs = pageSegs();
    if (segI >= segs.length) return;
    const p = toPage(x, y);
    const seg = segs[segI];
    const tol = TRACE_TOL * (page.width / Math.max(220, pageBox.w));
    if (seg.length < 2 || segLen(seg) < 6) {
      const q = seg[0] || { x: 0, y: 0 };
      if (Math.hypot(q.x - p.x, q.y - p.y) <= tol * 1.3) {
        traced.push(seg.map((s) => ({ x: s.x, y: s.y })));
        segI += 1; segProg = 0;
        if (segI >= segs.length) { mode = 'color'; title = '2 · Color'; redrawInk(); return 'colored'; }
        redrawInk();
      }
      return null;
    }
    let bestT = segProg, bestD = 1e9;
    for (let t = segProg; t <= 1.001; t += 0.015) {
      const q = pointAlong(seg, Math.min(1, t));
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) { bestD = d; bestT = Math.min(1, t); }
    }
    if (bestD <= tol && bestT >= segProg - 0.02) {
      segProg = Math.max(segProg, bestT);
      const end = pointAlong(seg, 1);
      if (segProg > 0.7 && Math.hypot(end.x - p.x, end.y - p.y) < tol * 1.5) segProg = 1;
      if (segProg >= 0.97) {
        traced.push(seg.map((q) => ({ x: q.x, y: q.y })));
        segI += 1; segProg = 0;
        if (segI >= segs.length) { mode = 'color'; title = '2 · Color'; redrawInk(); return 'colored'; }
      }
      redrawInk();
    }
    return null;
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
    mode = 'trace-pick'; title = 'Trace & Color'; clearAsk = 0; outlineLevel = 1; flyT = 0;
  }
  function startTrace(id, level) {
    outlineId = id || 'butterfly';
    outlineLevel = Math.max(1, Math.min(3, level | 0 || 1));
    mode = 'trace'; title = '1 · Trace'; clearAsk = 0; cheerT = 0; flyT = 0;
    crayon = 0; brushI = 1; erasing = 0; bucket = 0;
    segI = 0; segProg = 0; traced = [];
    layoutPage();
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    redrawInk();
    strokes = [];
  }

  function drawTitle(cx, W) {
    // Below icon chrome — never overlapping the top bar
    const y = contentTop() + 18;
    cx.fillStyle = '#5a4030';
    cx.font = '800 20px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(title, W / 2, y);
    return y + 16;
  }

  function drawStepStrip(cx, W) {
    // Fully above the canvas (layoutPage reserves headerH for title + strip)
    const y = contentTop() + 38;
    const bw = Math.min(320, W - 28), bh = 34;
    const bx = (W - bw) / 2;
    cx.fillStyle = '#FFF8E7';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(bx, y, bw, bh, 10); else cx.rect(bx, y, bw, bh);
    cx.fill(); cx.stroke();
    // pencil + brush icons
    const mid = bx + bw / 2;
    cx.fillStyle = mode === 'trace' ? '#F9A825' : '#9e9e9e';
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('1', bx + 28, y + 22);
    // pencil
    cx.save();
    cx.translate(bx + 48, y + 17);
    cx.rotate(-0.5);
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
    // brush
    cx.save();
    cx.translate(mid + 56, y + 17);
    cx.fillStyle = mode === 'color' ? '#8E24AA' : '#BDBDBD';
    cx.fillRect(-2, -10, 4, 12);
    cx.beginPath(); cx.ellipse(0, 6, 7, 5, 0, 0, 7); cx.fill();
    cx.restore();
    cx.fillStyle = mode === 'color' ? '#5a4030' : '#9e9e9e';
    cx.fillText('Color', bx + bw * 0.78, y + 22);
    return y + bh + 6;
  }

  function drawCuteThumb(cx, id, x, y, s, filled) {
    const o = outlineById(id);
    const detail = Math.max(1, Math.min(3, outlineLevel | 0));
    const segs = o.make(detail);
    cx.save();
    cx.translate(x, y);
    if (filled) {
      // Soft fill blob
      cx.fillStyle = o.fill;
      cx.globalAlpha = 0.85;
      cx.beginPath();
      cx.ellipse(0, 0, s * 0.42, s * 0.42, 0, 0, 7);
      cx.fill();
      cx.globalAlpha = 1;
      if (id === 'ladybug') {
        cx.fillStyle = '#C62828';
        cx.beginPath(); cx.ellipse(0, 4, s * 0.32, s * 0.28, 0, 0, 7); cx.fill();
        cx.fillStyle = '#1e1814';
        cx.beginPath(); cx.ellipse(0, -s * 0.18, s * 0.14, s * 0.1, 0, 0, 7); cx.fill();
        [[-0.12, -0.02], [0.12, 0.02], [-0.08, 0.14], [0.1, 0.14]].forEach(([ox, oy]) => {
          cx.beginPath(); cx.arc(ox * s, oy * s, s * 0.045, 0, 7); cx.fill();
        });
      } else if (id === 'bee') {
        cx.fillStyle = '#FFCA28';
        cx.beginPath(); cx.ellipse(0, 2, s * 0.3, s * 0.18, 0, 0, 7); cx.fill();
        cx.fillStyle = '#FFE082';
        cx.beginPath(); cx.arc(-s * 0.22, 0, s * 0.09, 0, 7); cx.fill();
        cx.strokeStyle = '#1e1814'; cx.lineWidth = 2.4; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(-s * 0.06, -s * 0.12); cx.quadraticCurveTo(-s * 0.08, 0, -s * 0.06, s * 0.14); cx.stroke();
        cx.beginPath(); cx.moveTo(s * 0.08, -s * 0.12); cx.quadraticCurveTo(s * 0.06, 0, s * 0.08, s * 0.14); cx.stroke();
        cx.fillStyle = 'rgba(255,255,255,0.7)';
        cx.beginPath(); cx.ellipse(-s * 0.02, -s * 0.22, s * 0.12, s * 0.08, -0.4, 0, 7); cx.fill();
        cx.beginPath(); cx.ellipse(s * 0.1, -s * 0.22, s * 0.12, s * 0.08, 0.4, 0, 7); cx.fill();
      } else if (id === 'sunflower') {
        cx.fillStyle = '#FFD54F';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          cx.beginPath();
          cx.ellipse(Math.cos(a) * s * 0.22, Math.sin(a) * s * 0.22, s * 0.1, s * 0.16, a, 0, 7);
          cx.fill();
        }
        cx.fillStyle = '#6D4C41';
        cx.beginPath(); cx.arc(0, 0, s * 0.12, 0, 7); cx.fill();
      } else if (id === 'butterfly') {
        // Four painted wing lobes + plump body
        cx.fillStyle = '#CE93D8';
        cx.beginPath(); cx.ellipse(-s * 0.2, -s * 0.08, s * 0.2, s * 0.22, -0.4, 0, 7); cx.fill();
        cx.beginPath(); cx.ellipse(s * 0.2, -s * 0.08, s * 0.2, s * 0.22, 0.4, 0, 7); cx.fill();
        cx.fillStyle = '#F48FB1';
        cx.beginPath(); cx.ellipse(-s * 0.16, s * 0.16, s * 0.12, s * 0.14, -0.25, 0, 7); cx.fill();
        cx.beginPath(); cx.ellipse(s * 0.16, s * 0.16, s * 0.12, s * 0.14, 0.25, 0, 7); cx.fill();
        cx.fillStyle = '#7E57C2';
        cx.beginPath(); cx.ellipse(0, s * 0.02, s * 0.07, s * 0.18, 0, 0, 7); cx.fill();
        if (detail >= 2) {
          cx.strokeStyle = '#5a4030'; cx.lineWidth = 1.8; cx.lineCap = 'round';
          cx.beginPath(); cx.moveTo(0, -s * 0.14); cx.quadraticCurveTo(-s * 0.12, -s * 0.28, -s * 0.22, -s * 0.3); cx.stroke();
          cx.beginPath(); cx.moveTo(0, -s * 0.14); cx.quadraticCurveTo(s * 0.12, -s * 0.28, s * 0.22, -s * 0.3); cx.stroke();
          cx.fillStyle = '#5a4030';
          cx.beginPath(); cx.arc(-s * 0.22, -s * 0.3, s * 0.03, 0, 7); cx.fill();
          cx.beginPath(); cx.arc(s * 0.22, -s * 0.3, s * 0.03, 0, 7); cx.fill();
        }
        if (detail >= 3) {
          cx.fillStyle = '#FFD54F';
          cx.beginPath(); cx.arc(-s * 0.2, -s * 0.08, s * 0.05, 0, 7); cx.fill();
          cx.beginPath(); cx.arc(s * 0.2, -s * 0.08, s * 0.05, 0, 7); cx.fill();
        }
      } else if (id === 'heart') {
        cx.fillStyle = '#F06292';
        cx.beginPath();
        cx.moveTo(0, s * 0.28);
        cx.bezierCurveTo(-s * 0.4, s * 0.02, -s * 0.35, -s * 0.28, 0, -s * 0.08);
        cx.bezierCurveTo(s * 0.35, -s * 0.28, s * 0.4, s * 0.02, 0, s * 0.28);
        cx.fill();
      } else if (id === 'tulip') {
        cx.fillStyle = '#F48FB1';
        cx.beginPath();
        cx.moveTo(0, s * 0.1);
        cx.bezierCurveTo(-s * 0.28, 0, -s * 0.22, -s * 0.32, 0, -s * 0.18);
        cx.bezierCurveTo(s * 0.22, -s * 0.32, s * 0.28, 0, 0, s * 0.1);
        cx.fill();
        cx.strokeStyle = '#66BB6A'; cx.lineWidth = 3;
        cx.beginPath(); cx.moveTo(0, s * 0.1); cx.lineTo(0, s * 0.38); cx.stroke();
      } else if (id === 'can') {
        cx.fillStyle = '#81D4FA';
        cx.beginPath(); if (cx.roundRect) cx.roundRect(-s * 0.22, -s * 0.08, s * 0.4, s * 0.32, 4); else cx.rect(-s * 0.22, -s * 0.08, s * 0.4, s * 0.32);
        cx.fill();
      } else if (id === 'snail') {
        cx.fillStyle = '#A5D6A7';
        cx.beginPath(); cx.arc(0, 0, s * 0.22, 0, 7); cx.fill();
        cx.fillStyle = '#FFE082';
        cx.beginPath(); cx.ellipse(s * 0.18, s * 0.12, s * 0.2, s * 0.1, 0.2, 0, 7); cx.fill();
      }
    }
    // Dotted outline on top
    cx.strokeStyle = filled ? '#5a4030' : '#9E9E9E';
    cx.lineWidth = filled ? 2 : 2.4;
    cx.setLineDash(filled ? [] : [3, 4]);
    cx.lineCap = 'round';
    segs.forEach((seg) => {
      cx.beginPath();
      seg.forEach((p, j) => {
        const px = (p.x - 0.5) * s, py = (p.y - 0.5) * s;
        if (j) cx.lineTo(px, py); else cx.moveTo(px, py);
      });
      cx.stroke();
    });
    cx.setLineDash([]);
    cx.restore();
  }

  function drawHubScribble(cx, x, y, s) {
    cx.save();
    cx.translate(x, y);
    // Paper card
    cx.fillStyle = '#FFFDE7';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(-s * 0.48, -s * 0.38, s * 0.96, s * 0.76, 10);
    else cx.rect(-s * 0.48, -s * 0.38, s * 0.96, s * 0.76);
    cx.fill(); cx.stroke();
    // Thick multi-color crayon W scribble
    [
      [-0.12, '#FB8C00', 0.16],
      [0.0, '#43A047', 0.15],
      [0.12, '#1E88E5', 0.14]
    ].forEach(([oy, col, lw], i) => {
      cx.strokeStyle = col; cx.lineWidth = s * lw; cx.lineCap = 'round'; cx.lineJoin = 'round';
      cx.beginPath();
      cx.moveTo(-s * 0.34, oy * s + s * 0.06);
      cx.bezierCurveTo(-s * 0.18, oy * s - s * 0.28, -s * 0.02, oy * s + s * 0.3, s * 0.08, oy * s - s * 0.04);
      cx.bezierCurveTo(s * 0.18, oy * s - s * 0.28, s * 0.28, oy * s + s * 0.22, s * 0.36, oy * s + s * 0.02);
      cx.stroke();
    });
    cx.restore();
  }

  /** Chooser Trace tile: painted half + dotted half sunflower (clear, not faint gray). */
  function drawHubTraceSunflower(cx, x, y, s) {
    cx.save();
    cx.translate(x, y);
    // Paper card
    cx.fillStyle = '#FFFDE7';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(-s * 0.48, -s * 0.42, s * 0.96, s * 0.84, 10);
    else cx.rect(-s * 0.48, -s * 0.42, s * 0.96, s * 0.84);
    cx.fill(); cx.stroke();

    const cy0 = -s * 0.06;
    const petals = 8;
    // Left/bottom half: painted yellow petals
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
      // Paint petals on left and bottom (angles ~90° to 270°)
      const painted = Math.cos(a) < 0.15;
      const px = Math.cos(a) * s * 0.28;
      const py = cy0 + Math.sin(a) * s * 0.28;
      if (painted) {
        cx.fillStyle = '#FFD54F';
        cx.beginPath();
        cx.ellipse(px * 0.55, cy0 + (py - cy0) * 0.55, s * 0.1, s * 0.16, a, 0, 7);
        cx.fill();
        cx.strokeStyle = '#F9A825';
        cx.lineWidth = 1.5;
        cx.stroke();
      }
    }
    // Painted brown center (left half emphasis) + green stem leaf
    cx.fillStyle = '#6D4C41';
    cx.beginPath(); cx.arc(0, cy0, s * 0.12, 0, 7); cx.fill();
    cx.fillStyle = '#8D6E63';
    cx.beginPath(); cx.arc(-s * 0.02, cy0 - s * 0.02, s * 0.05, 0, 7); cx.fill();
    cx.strokeStyle = '#66BB6A'; cx.lineWidth = Math.max(3, s * 0.04); cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(0, cy0 + s * 0.12); cx.quadraticCurveTo(s * 0.02, cy0 + s * 0.28, 0, cy0 + s * 0.38); cx.stroke();
    cx.fillStyle = '#81C784';
    cx.beginPath();
    cx.ellipse(-s * 0.14, cy0 + s * 0.28, s * 0.1, s * 0.05, -0.6, 0, 7);
    cx.fill();

    // Right/top half: clear dotted outline (trace remaining)
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.setLineDash([4, 4]);
    cx.lineCap = 'round';
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
      if (Math.cos(a) < 0.15) continue; // skip painted side
      const px = Math.cos(a) * s * 0.28;
      const py = cy0 + Math.sin(a) * s * 0.28;
      cx.beginPath();
      cx.ellipse(px * 0.55, cy0 + (py - cy0) * 0.55, s * 0.1, s * 0.16, a, 0, 7);
      cx.stroke();
    }
    // Dotted arc of center + stem tip on trace side
    cx.beginPath();
    cx.arc(0, cy0, s * 0.12, -Math.PI * 0.35, Math.PI * 0.55);
    cx.stroke();
    cx.setLineDash([]);
    // Soft yellow wash under painted half so it reads “colored”
    cx.restore();
  }

  function drawHub(cx, W, H, padT, padB, Assets, helpers) {
    hits = { tiles: [] };
    // Background drawn by game (home cream). Soft panel if none.
    if (!(helpers && helpers.bgDrawn)) {
      cx.fillStyle = '#FFF6E5';
      cx.fillRect(0, 0, W, H);
    }
    drawTitle(cx, W);

    const tiles = [
      { id: 'cbn', label: 'Color by Numbers', fill: '#E8D5F5' },
      { id: 'free', label: 'Free Draw', fill: '#FFE0B2' },
      { id: 'trace', label: 'Trace & Color', fill: '#C8E6C9' }
    ];
    const gap = 14;
    const landscape = W > H * 1.05;
    const topY = contentTop() + 40;
    const botY = H - padB - (landscape ? 24 : 20);
    if (landscape) {
      const tw = Math.min(220, (W - 48 - gap * 2) / 3);
      const th = Math.min(botY - topY, 300);
      let x = (W - (tw * 3 + gap * 2)) / 2;
      tiles.forEach((t) => {
        drawHubTile(cx, x, topY, tw, th, t, Assets, helpers);
        hits.tiles.push({ id: t.id, x, y: topY, w: tw, h: th });
        x += tw + gap;
      });
    } else {
      // Leave a right strip for standing Haven (~28% width)
      const havenStrip = Math.min(118, W * 0.28);
      const tw = Math.min(W - 24 - havenStrip, 268);
      const th = Math.min(142, (botY - topY - gap * 2) / 3);
      const x = 14;
      let y = topY;
      tiles.forEach((t) => {
        drawHubTile(cx, x, y, tw, th, t, Assets, helpers);
        hits.tiles.push({ id: t.id, x, y, w: tw, h: th });
        y += th + gap;
      });
    }
  }

  function drawHubTile(cx, x, y, w, h, t, Assets, helpers) {
    cx.fillStyle = t.fill;
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.6;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, 14); else cx.rect(x, y, w, h);
    cx.fill(); cx.stroke();
    const artS = Math.min(w, h) * 0.72;
    const ax = x + w / 2, ay = y + h * 0.40;
    if (t.id === 'cbn' && helpers && typeof helpers.drawCbnButterfly === 'function') {
      helpers.drawCbnButterfly(ax - artS / 2, ay - artS / 2, artS, artS);
    } else if (t.id === 'cbn') {
      drawCuteThumb(cx, 'butterfly', ax, ay, artS, true);
    } else if (t.id === 'free') {
      drawHubScribble(cx, ax, ay, artS);
    } else {
      drawHubTraceSunflower(cx, ax, ay, artS);
    }
    cx.fillStyle = '#3a2a18';
    cx.font = '800 ' + Math.round(Math.min(18, w * 0.08)) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(t.label, x + w / 2, y + h - 20);
  }

  function drawTracePick(cx, W, H, padT, padB) {
    hits = { pics: [], levels: [] };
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
    const cols = W >= 700 ? 4 : 2;
    const gap = 12;
    const top = ly + 44;
    const bot = H - padB - 16;
    const rows = Math.ceil(OUTLINES.length / cols);
    // Leave a right strip for standing Haven on phone
    const havenStrip = (W >= 700 || W > H * 1.05) ? 0 : Math.min(88, W * 0.2);
    const usableW = W - 32 - havenStrip;
    const tw = (usableW - gap * (cols - 1)) / cols;
    const th = Math.min(130, (bot - top - gap * (rows - 1)) / rows);
    OUTLINES.forEach((o, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const x = 16 + col * (tw + gap), y = top + row * (th + gap);
      cx.fillStyle = '#FFF8E7';
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.2;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, tw, th, 12); else cx.rect(x, y, tw, th);
      cx.fill(); cx.stroke();
      drawCuteThumb(cx, o.id, x + tw / 2, y + th * 0.4, Math.min(tw, th) * 0.62, true);
      cx.fillStyle = '#3a2a18';
      cx.font = '800 13px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText(o.label, x + tw / 2, y + th - 14);
      hits.pics.push({ id: o.id, x, y, w: tw, h: th });
    });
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
    // Brush size — paintbrush with size dot
    hits.brush = toolBtn(cx, x, y, s, '#E57373', (c, cx0, cy0, sz) => {
      c.fillStyle = '#fff';
      c.fillRect(cx0 - 2, cy0 - sz * 0.22, 4, sz * 0.28);
      c.beginPath(); c.ellipse(cx0, cy0 + sz * 0.12, sz * 0.14, sz * 0.1, 0, 0, 7); c.fill();
      const dr = [0.08, 0.12, 0.17][brushI] * sz;
      c.fillStyle = '#FFECB3';
      c.beginPath(); c.arc(cx0 + sz * 0.18, cy0 - sz * 0.18, dr, 0, 7); c.fill();
      c.strokeStyle = '#5a4030'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(cx0 + sz * 0.18, cy0 - sz * 0.18, dr, 0, 7); c.stroke();
    });
    x += s + gap;
    // Bucket fill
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
      c.strokeStyle = '#01579B'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(cx0 + sz * 0.14, cy0 - sz * 0.02); c.lineTo(cx0 + sz * 0.22, cy0 + sz * 0.08); c.stroke();
    });
    x += s + gap;
    // Eraser
    hits.eraser = toolBtn(cx, x, y, s, erasing ? '#BBDEFB' : '#FFF8E7', (c, cx0, cy0, sz) => {
      c.save();
      c.translate(cx0, cy0); c.rotate(-0.4);
      c.fillStyle = '#42A5F5';
      c.fillRect(-sz * 0.2, -sz * 0.1, sz * 0.4, sz * 0.22);
      c.fillStyle = '#E3F2FD';
      c.fillRect(-sz * 0.2, sz * 0.02, sz * 0.4, sz * 0.1);
      c.strokeStyle = '#1565C0'; c.lineWidth = 2;
      c.strokeRect(-sz * 0.2, -sz * 0.1, sz * 0.4, sz * 0.22);
      c.restore();
    });
    x += s + gap;
    // Undo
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
    // Trash
    hits.clear = toolBtn(cx, x, y, s, '#FFE0B2', (c, cx0, cy0, sz) => {
      c.strokeStyle = '#6D4C41'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(cx0 - sz * 0.14, cy0 - sz * 0.08); c.lineTo(cx0 + sz * 0.14, cy0 - sz * 0.08); c.stroke();
      c.beginPath(); c.moveTo(cx0 - sz * 0.08, cy0 - sz * 0.16); c.lineTo(cx0 + sz * 0.08, cy0 - sz * 0.16); c.stroke();
      c.fillStyle = '#8D6E63';
      c.beginPath();
      c.moveTo(cx0 - sz * 0.14, cy0 - sz * 0.04);
      c.lineTo(cx0 - sz * 0.1, cy0 + sz * 0.2);
      c.lineTo(cx0 + sz * 0.1, cy0 + sz * 0.2);
      c.lineTo(cx0 + sz * 0.14, cy0 - sz * 0.04);
      c.closePath(); c.fill();
    });
    x += s + gap;
    // Done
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
    // Soft cream only if game didn't already paint home pattern
    if (!(helpers && helpers.bgDrawn)) {
      cx.fillStyle = '#FFF6E5';
      cx.fillRect(0, 0, W, H);
    }
    drawTitle(cx, W);
    if (mode === 'trace' || mode === 'color') drawStepStrip(cx, W);

    // Page
    cx.fillStyle = '#ffffff';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.6;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(pageBox.x, pageBox.y, pageBox.w, pageBox.h, 12);
    else cx.rect(pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    cx.fill(); cx.stroke();
    // Paint UNDER ink
    if (paint) cx.drawImage(paint, pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    if (ink) cx.drawImage(ink, pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    hits.page = Object.assign({}, pageBox);

    if (mode === 'trace') {
      const d = startDot();
      if (d) {
        const pulse = 1 + 0.18 * Math.sin(performance.now() / 160);
        cx.fillStyle = 'rgba(255, 214, 0, 0.9)';
        cx.beginPath(); cx.arc(d.x, d.y, 13 * pulse, 0, 7); cx.fill();
        cx.strokeStyle = '#F9A825'; cx.lineWidth = 2.5;
        cx.beginPath(); cx.arc(d.x, d.y, 13 * pulse, 0, 7); cx.stroke();
        const segs = pageSegs();
        if (segI < segs.length) {
          const a = pointAlong(segs[segI], Math.min(1, segProg + 0.1));
          const ax = pageBox.x + a.x * (pageBox.w / page.width);
          const ay = pageBox.y + a.y * (pageBox.h / page.height);
          const ang = Math.atan2(ay - d.y, ax - d.x);
          cx.save(); cx.translate(d.x, d.y); cx.rotate(ang);
          cx.fillStyle = '#F9A825';
          cx.beginPath(); cx.moveTo(20, 0); cx.lineTo(8, -7); cx.lineTo(8, 7); cx.closePath(); cx.fill();
          cx.restore();
        }
      }
    }

    if (mode === 'free' || mode === 'color') drawTools(cx, W, H, padB);
    else if (mode === 'trace') {
      cx.fillStyle = '#5a4030';
      cx.font = '700 15px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Follow the dots!', W / 2, H - padB - 40);
    }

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

    // Sparkles during cheer / fly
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
    // Flying thumb toward gallery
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
      if (!help.bgDrawn) {
        cx.fillStyle = '#FFF6E5';
        cx.fillRect(0, 0, W, H);
      }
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
      const t = (hits.tiles || []).find((r) => inHit(p, r));
      if (t) return { type: 'hub', id: t.id };
      return null;
    }
    if (mode === 'trace-pick') {
      const L = (hits.levels || []).find((r) => inHit(p, r));
      if (L) { outlineLevel = L.L; return { type: 'ui' }; }
      const pic = (hits.pics || []).find((r) => inHit(p, r));
      if (pic) { startTrace(pic.id, outlineLevel); return { type: 'trace-start', id: pic.id }; }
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
      cheerT = 1.4;
      flyT = 1.6;
      flyThumb = thumb;
      flyImg = null;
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
    if (activePtr != null && ptrId != null && ptrId !== activePtr) return;
    drawing = 0; activePtr = null;
  }

  function tick(dt) {
    if (cheerT > 0) cheerT = Math.max(0, cheerT - dt);
    if (flyT > 0) {
      flyT = Math.max(0, flyT - dt);
      if (flyT <= 0) return { flyDone: 1 };
    }
    return null;
  }

  function debugCompleteTrace() {
    if (mode !== 'trace') return false;
    const segs = pageSegs();
    while (segI < segs.length) {
      traced.push(segs[segI].map((q) => ({ x: q.x, y: q.y })));
      segI += 1;
    }
    segProg = 0;
    mode = 'color';
    title = '2 · Color';
    redrawInk();
    return true;
  }

  function peek() {
    return {
      mode, crayon, brushI, erasing, bucket, clearAsk, cheerT, flyT, pageBox,
      outlineId, outlineLevel, segI, segProg, title,
      outlines: OUTLINES.map((o) => o.id),
      hits: JSON.parse(JSON.stringify(hits))
    };
  }

  return {
    CRAYONS, OUTLINES, MAX_GALLERY,
    setView, startHub, startFree, startTracePick, startTrace,
    draw, press, move, release, tick, peek, exportThumb, undo, clearPage,
    debugCompleteTrace, contentTop,
    get mode() { return mode; }
  };
})();
if (typeof window !== 'undefined') window.HGColorStudio = HGColorStudio;
