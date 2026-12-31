'use strict';
/**
 * Haven's Garden — Color chapter Free Draw + Trace & Color (Ted Dec 31 concept).
 * Offscreen canvases; pointer drawing; gallery thumbs in extras.kidArtGallery.
 */
const HGColorStudio = (() => {
  const CRAYONS = [
    { id: 'pink', hex: '#F48FB1' },
    { id: 'red', hex: '#E53935' },
    { id: 'orange', hex: '#FB8C00' },
    { id: 'yellow', hex: '#FDD835' },
    { id: 'green', hex: '#43A047' },
    { id: 'sky', hex: '#4FC3F7' },
    { id: 'blue', hex: '#1E88E5' },
    { id: 'purple', hex: '#8E24AA' },
    { id: 'brown', hex: '#8D6E63' },
    { id: 'black', hex: '#37474F' }
  ];
  const BRUSH = [10, 18, 28];
  const MAX_GALLERY = 12;
  const TRACE_TOL = 36; // kid-finger forgiveness (px on page canvas)

  /** Simple original outlines — normalized 0..1 polylines per segment. L1 fewer segs. */
  function poly(pts) { return pts.map(([x, y]) => ({ x, y })); }
  const OUTLINES = [
    {
      id: 'butterfly', label: 'Butterfly',
      L1: [poly([[0.5, 0.55], [0.5, 0.28]]), poly([[0.5, 0.4], [0.22, 0.22], [0.18, 0.45], [0.5, 0.48]]), poly([[0.5, 0.4], [0.78, 0.22], [0.82, 0.45], [0.5, 0.48]])],
      L2: [poly([[0.5, 0.58], [0.5, 0.25]]), poly([[0.5, 0.38], [0.28, 0.18], [0.12, 0.32], [0.22, 0.52], [0.5, 0.48]]), poly([[0.5, 0.38], [0.72, 0.18], [0.88, 0.32], [0.78, 0.52], [0.5, 0.48]]), poly([[0.5, 0.58], [0.42, 0.72]]), poly([[0.5, 0.58], [0.58, 0.72]])],
      L3: [poly([[0.5, 0.6], [0.5, 0.22]]), poly([[0.5, 0.36], [0.3, 0.14], [0.1, 0.28], [0.16, 0.48], [0.34, 0.54], [0.5, 0.46]]), poly([[0.5, 0.36], [0.7, 0.14], [0.9, 0.28], [0.84, 0.48], [0.66, 0.54], [0.5, 0.46]]), poly([[0.34, 0.4], [0.28, 0.34]]), poly([[0.66, 0.4], [0.72, 0.34]]), poly([[0.5, 0.6], [0.4, 0.78]]), poly([[0.5, 0.6], [0.6, 0.78]])]
    },
    {
      id: 'ladybug', label: 'Ladybug',
      L1: [poly([[0.5, 0.28], [0.28, 0.4], [0.28, 0.68], [0.5, 0.8], [0.72, 0.68], [0.72, 0.4], [0.5, 0.28]]), poly([[0.5, 0.28], [0.5, 0.8]])],
      L2: [poly([[0.5, 0.26], [0.26, 0.38], [0.26, 0.7], [0.5, 0.82], [0.74, 0.7], [0.74, 0.38], [0.5, 0.26]]), poly([[0.5, 0.26], [0.5, 0.82]]), poly([[0.36, 0.44], [0.36, 0.44]]), poly([[0.64, 0.5], [0.64, 0.5]]), poly([[0.42, 0.64], [0.42, 0.64]])],
      L3: [poly([[0.5, 0.24], [0.24, 0.36], [0.24, 0.72], [0.5, 0.84], [0.76, 0.72], [0.76, 0.36], [0.5, 0.24]]), poly([[0.5, 0.24], [0.5, 0.84]]), poly([[0.34, 0.42], [0.34, 0.42]]), poly([[0.66, 0.42], [0.66, 0.42]]), poly([[0.38, 0.6], [0.38, 0.6]]), poly([[0.62, 0.62], [0.62, 0.62]]), poly([[0.42, 0.22], [0.36, 0.1]]), poly([[0.58, 0.22], [0.64, 0.1]])]
    },
    {
      id: 'sunflower', label: 'Sunflower',
      L1: [poly([[0.5, 0.42], [0.5, 0.42]]), poly([[0.5, 0.55], [0.5, 0.88]]), poly([[0.5, 0.42], [0.28, 0.28], [0.5, 0.18], [0.72, 0.28], [0.5, 0.42]])],
      L2: [poly([[0.5, 0.44], [0.5, 0.44]]), poly([[0.5, 0.56], [0.5, 0.9]]), poly([[0.5, 0.44], [0.32, 0.22]]), poly([[0.5, 0.44], [0.68, 0.22]]), poly([[0.5, 0.44], [0.22, 0.4]]), poly([[0.5, 0.44], [0.78, 0.4]]), poly([[0.5, 0.44], [0.3, 0.58]]), poly([[0.5, 0.44], [0.7, 0.58]])],
      L3: [poly([[0.5, 0.46], [0.5, 0.46]]), poly([[0.5, 0.58], [0.5, 0.9]]), poly([[0.42, 0.72], [0.3, 0.82]]), poly([[0.58, 0.72], [0.7, 0.82]]), poly([[0.5, 0.46], [0.35, 0.2], [0.5, 0.12], [0.65, 0.2], [0.5, 0.46]]), poly([[0.5, 0.46], [0.22, 0.32], [0.28, 0.48], [0.5, 0.46]]), poly([[0.5, 0.46], [0.78, 0.32], [0.72, 0.48], [0.5, 0.46]])]
    },
    {
      id: 'bee', label: 'Bee',
      L1: [poly([[0.3, 0.5], [0.7, 0.5], [0.78, 0.42], [0.78, 0.58], [0.7, 0.5]]), poly([[0.4, 0.5], [0.4, 0.5]]), poly([[0.55, 0.5], [0.55, 0.5]])],
      L2: [poly([[0.28, 0.5], [0.72, 0.5], [0.82, 0.4], [0.82, 0.6], [0.72, 0.5]]), poly([[0.38, 0.5], [0.38, 0.5]]), poly([[0.5, 0.5], [0.5, 0.5]]), poly([[0.62, 0.5], [0.62, 0.5]]), poly([[0.45, 0.42], [0.32, 0.22], [0.55, 0.28], [0.45, 0.42]]), poly([[0.55, 0.42], [0.68, 0.22], [0.45, 0.28], [0.55, 0.42]])],
      L3: [poly([[0.26, 0.5], [0.7, 0.5], [0.84, 0.38], [0.84, 0.62], [0.7, 0.5]]), poly([[0.36, 0.5], [0.36, 0.5]]), poly([[0.48, 0.5], [0.48, 0.5]]), poly([[0.6, 0.5], [0.6, 0.5]]), poly([[0.42, 0.4], [0.28, 0.18], [0.52, 0.24], [0.42, 0.4]]), poly([[0.56, 0.4], [0.72, 0.18], [0.48, 0.24], [0.56, 0.4]]), poly([[0.3, 0.42], [0.22, 0.32]]), poly([[0.3, 0.58], [0.22, 0.68]])]
    },
    {
      id: 'tulip', label: 'Tulip',
      L1: [poly([[0.5, 0.55], [0.5, 0.88]]), poly([[0.5, 0.55], [0.32, 0.4], [0.5, 0.22], [0.68, 0.4], [0.5, 0.55]])],
      L2: [poly([[0.5, 0.56], [0.5, 0.9]]), poly([[0.5, 0.56], [0.3, 0.42], [0.38, 0.22], [0.5, 0.32], [0.62, 0.22], [0.7, 0.42], [0.5, 0.56]]), poly([[0.5, 0.7], [0.34, 0.78]])],
      L3: [poly([[0.5, 0.58], [0.5, 0.9]]), poly([[0.5, 0.58], [0.28, 0.44], [0.34, 0.2], [0.5, 0.34], [0.66, 0.2], [0.72, 0.44], [0.5, 0.58]]), poly([[0.5, 0.7], [0.32, 0.8]]), poly([[0.5, 0.72], [0.66, 0.82]]), poly([[0.42, 0.34], [0.42, 0.34]])]
    },
    {
      id: 'snail', label: 'Snail',
      L1: [poly([[0.62, 0.62], [0.28, 0.7], [0.22, 0.78], [0.78, 0.78], [0.72, 0.7], [0.62, 0.62]]), poly([[0.55, 0.55], [0.42, 0.4], [0.55, 0.28], [0.68, 0.4], [0.55, 0.55]])],
      L2: [poly([[0.65, 0.6], [0.3, 0.68], [0.2, 0.8], [0.82, 0.8], [0.74, 0.68], [0.65, 0.6]]), poly([[0.55, 0.52], [0.4, 0.36], [0.55, 0.22], [0.7, 0.36], [0.55, 0.52]]), poly([[0.62, 0.55], [0.72, 0.42]]), poly([[0.66, 0.55], [0.78, 0.45]])],
      L3: [poly([[0.66, 0.58], [0.28, 0.66], [0.18, 0.82], [0.84, 0.82], [0.76, 0.66], [0.66, 0.58]]), poly([[0.54, 0.5], [0.38, 0.34], [0.54, 0.18], [0.7, 0.34], [0.54, 0.5]]), poly([[0.54, 0.42], [0.48, 0.36]]), poly([[0.62, 0.52], [0.74, 0.38]]), poly([[0.68, 0.52], [0.8, 0.4]])]
    },
    {
      id: 'can', label: 'Watering can',
      L1: [poly([[0.35, 0.45], [0.35, 0.75], [0.7, 0.75], [0.7, 0.45], [0.35, 0.45]]), poly([[0.7, 0.52], [0.88, 0.4], [0.88, 0.48]]), poly([[0.42, 0.45], [0.42, 0.32], [0.62, 0.32], [0.62, 0.45]])],
      L2: [poly([[0.32, 0.48], [0.32, 0.78], [0.72, 0.78], [0.72, 0.48], [0.32, 0.48]]), poly([[0.72, 0.55], [0.9, 0.38], [0.9, 0.5]]), poly([[0.4, 0.48], [0.4, 0.3], [0.64, 0.3], [0.64, 0.48]]), poly([[0.48, 0.3], [0.48, 0.22]])],
      L3: [poly([[0.3, 0.5], [0.3, 0.8], [0.74, 0.8], [0.74, 0.5], [0.3, 0.5]]), poly([[0.74, 0.56], [0.92, 0.36], [0.92, 0.52]]), poly([[0.38, 0.5], [0.38, 0.28], [0.66, 0.28], [0.66, 0.5]]), poly([[0.46, 0.28], [0.46, 0.18]]), poly([[0.58, 0.28], [0.58, 0.2]]), poly([[0.4, 0.62], [0.64, 0.62]])]
    },
    {
      id: 'heart', label: 'Heart',
      L1: [poly([[0.5, 0.78], [0.22, 0.48], [0.22, 0.32], [0.38, 0.22], [0.5, 0.34], [0.62, 0.22], [0.78, 0.32], [0.78, 0.48], [0.5, 0.78]])],
      L2: [poly([[0.5, 0.8], [0.2, 0.48], [0.2, 0.3], [0.36, 0.18], [0.5, 0.32], [0.64, 0.18], [0.8, 0.3], [0.8, 0.48], [0.5, 0.8]]), poly([[0.5, 0.5], [0.5, 0.5]])],
      L3: [poly([[0.5, 0.82], [0.18, 0.48], [0.18, 0.28], [0.34, 0.16], [0.5, 0.3], [0.66, 0.16], [0.82, 0.28], [0.82, 0.48], [0.5, 0.82]]), poly([[0.38, 0.4], [0.42, 0.36]]), poly([[0.62, 0.4], [0.58, 0.36]])]
    }
  ];

  let mode = 'hub'; // hub | free | trace-pick | trace | color
  let view = { W: 390, H: 844, padT: 40, padB: 20 };
  let crayon = 0, brushI = 1, erasing = 0;
  let page = null, paint = null, ink = null; // canvases
  let pageBox = { x: 0, y: 0, w: 100, h: 100 };
  let strokes = []; // ImageData snapshots for undo (capped)
  let drawing = 0, lastX = 0, lastY = 0, activePtr = null;
  let clearAsk = 0;
  let cheerT = 0;
  let hits = {};
  let outlineId = 'butterfly', outlineLevel = 1;
  let segI = 0, segProg = 0, traced = []; // completed segment polylines in page px
  let howSeen = 0;

  function crayonsForWidth(w) {
    // Fit 8–10 chunky crayons
    return w < 360 ? CRAYONS.slice(0, 8) : CRAYONS;
  }

  function outlineById(id) {
    return OUTLINES.find((o) => o.id === id) || OUTLINES[0];
  }
  function segsFor(id, level) {
    const o = outlineById(id);
    const key = 'L' + Math.max(1, Math.min(3, level | 0));
    return (o[key] || o.L1).map((seg) => seg.map((p) => ({ x: p.x, y: p.y })));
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
    const { W, H, padT, padB } = view;
    const toolH = Math.min(168, H * 0.28);
    // Leave room under Back/Home chrome (~48px band)
    const top = padT + (mode === 'trace-pick' || mode === 'trace' || (mode === 'color' && outlineId) ? 88 : 68);
    const bot = H - padB - toolH;
    const wide = W > H * 1.05 || W >= 700;
    const rightHaven = wide ? Math.min(120, W * 0.18) : 0;
    const margin = 14;
    const w = Math.max(160, W - margin * 2 - rightHaven);
    const h = Math.max(160, bot - top);
    pageBox = { x: margin, y: top, w, h };
    ensurePages(Math.round(w), Math.round(h));
    return pageBox;
  }

  function pushUndo() {
    if (!paint) return;
    try {
      const g = paint.getContext('2d');
      strokes.push(g.getImageData(0, 0, paint.width, paint.height));
      if (strokes.length > 18) strokes.shift();
    } catch (e) {}
  }

  function undo() {
    if (!strokes.length || !paint) return false;
    const g = paint.getContext('2d');
    g.putImageData(strokes.pop(), 0, 0);
    return true;
  }

  function clearPage() {
    if (!paint) return;
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    if (ink) ink.getContext('2d').clearRect(0, 0, ink.width, ink.height);
    strokes = [];
    if (mode === 'trace' || mode === 'color') {
      // keep outline; restart trace if still tracing
      if (mode === 'trace') { segI = 0; segProg = 0; traced = []; redrawInk(); }
      else redrawInk();
    }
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
    const list = crayonsForWidth(view.W);
    const col = list[Math.min(crayon, list.length - 1)];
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
    const segs = segsFor(outlineId, outlineLevel);
    return segs.map((seg) => seg.map((p) => ({ x: p.x * page.width, y: p.y * page.height })));
  }

  function redrawInk() {
    if (!ink) return;
    const g = ink.getContext('2d');
    g.clearRect(0, 0, ink.width, ink.height);
    const segs = pageSegs();
    // dotted gray remaining outline
    g.save();
    g.strokeStyle = '#9e9e9e';
    g.lineWidth = Math.max(3, page.width * 0.012);
    g.setLineDash([6, 8]);
    g.lineCap = 'round';
    segs.forEach((seg, i) => {
      if (i < segI) return;
      g.beginPath();
      seg.forEach((p, j) => { if (j) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
      g.stroke();
    });
    g.setLineDash([]);
    // traced dark lines
    g.strokeStyle = '#37474F';
    g.lineWidth = Math.max(4, page.width * 0.016);
    traced.forEach((seg) => {
      g.beginPath();
      seg.forEach((p, j) => { if (j) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
      g.stroke();
    });
    // current partial
    if (mode === 'trace' && segI < segs.length && segProg > 0.02) {
      const seg = segs[segI];
      const n = Math.max(2, (seg.length * 8) | 0);
      g.beginPath();
      for (let i = 0; i <= Math.floor(n * segProg); i++) {
        const p = pointAlong(seg, i / n);
        if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
      }
      g.stroke();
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
    // Tiny / spot segments (ladybug dots): tap near to complete
    if (seg.length < 2 || segLen(seg) < 4) {
      const q = seg[0] || { x: 0, y: 0 };
      if (Math.hypot(q.x - p.x, q.y - p.y) <= tol * 1.2) {
        traced.push(seg.map((s) => ({ x: s.x, y: s.y })));
        segI += 1;
        segProg = 0;
        if (segI >= segs.length) {
          mode = 'color';
          redrawInk();
          return 'colored';
        }
        redrawInk();
      }
      return null;
    }
    // Sample ahead along path; accept if near any upcoming point
    let bestT = segProg, bestD = 1e9;
    for (let t = segProg; t <= 1.001; t += 0.02) {
      const q = pointAlong(seg, Math.min(1, t));
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) { bestD = d; bestT = Math.min(1, t); }
    }
    if (bestD <= tol && bestT >= segProg - 0.02) {
      segProg = Math.max(segProg, bestT);
      // auto-complete when mostly done and near end
      const end = pointAlong(seg, 1);
      if (segProg > 0.72 && Math.hypot(end.x - p.x, end.y - p.y) < tol * 1.4) segProg = 1;
      if (segProg >= 0.98) {
        traced.push(seg.map((q) => ({ x: q.x, y: q.y })));
        segI += 1;
        segProg = 0;
        if (segI >= segs.length) {
          mode = 'color';
          redrawInk();
          return 'colored';
        }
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
    // composite paint + ink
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
    mode = 'hub'; clearAsk = 0; cheerT = 0; drawing = 0; hits = {};
  }
  function startFree() {
    mode = 'free'; clearAsk = 0; cheerT = 0; crayon = 0; brushI = 1; erasing = 0;
    layoutPage();
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    ink.getContext('2d').clearRect(0, 0, ink.width, ink.height);
    strokes = [];
  }
  function startTracePick() {
    mode = 'trace-pick'; clearAsk = 0; outlineLevel = 1;
  }
  function startTrace(id, level) {
    outlineId = id || 'butterfly';
    outlineLevel = Math.max(1, Math.min(3, level | 0 || 1));
    mode = 'trace'; clearAsk = 0; cheerT = 0; crayon = 0; brushI = 1; erasing = 0;
    segI = 0; segProg = 0; traced = [];
    layoutPage();
    paint.getContext('2d').clearRect(0, 0, paint.width, paint.height);
    redrawInk();
    strokes = [];
  }

  function drawCrayonBar(cx, y, W) {
    const list = crayonsForWidth(W);
    const gap = 6;
    const n = list.length;
    const r = Math.min(22, (W - 28 - gap * (n - 1)) / (n * 2));
    const total = n * r * 2 + gap * (n - 1);
    let x = (W - total) / 2 + r;
    hits.crayons = [];
    list.forEach((c, i) => {
      cx.beginPath(); cx.arc(x, y, r, 0, 7);
      cx.fillStyle = c.hex; cx.fill();
      cx.strokeStyle = i === crayon ? '#1e1814' : '#5a4030';
      cx.lineWidth = i === crayon ? 3.2 : 1.6;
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
    const y0 = H - padB - Math.min(150, H * 0.26);
    drawCrayonBar(cx, y0 + 22, W);
    const s = Math.min(52, W * 0.14);
    const gap = 12;
    const tools = 4;
    const total = tools * s + gap * (tools - 1);
    let x = (W - total) / 2;
    const y = y0 + 48;
    hits.brush = toolBtn(cx, x, y, s, '#E57373', (c, cx0, cy0, sz) => {
      c.fillStyle = '#fff'; c.font = '800 ' + Math.round(sz * 0.28) + 'px Fredoka, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(['S', 'M', 'L'][brushI], cx0, cy0 + 1);
    });
    x += s + gap;
    hits.eraser = toolBtn(cx, x, y, s, erasing ? '#BBDEFB' : '#FFF8E7', (c, cx0, cy0, sz) => {
      c.fillStyle = '#42A5F5';
      c.fillRect(cx0 - sz * 0.22, cy0 - sz * 0.12, sz * 0.44, sz * 0.28);
      c.strokeStyle = '#1565C0'; c.lineWidth = 2;
      c.strokeRect(cx0 - sz * 0.22, cy0 - sz * 0.12, sz * 0.44, sz * 0.28);
    });
    x += s + gap;
    hits.undo = toolBtn(cx, x, y, s, '#FFF8E7', (c, cx0, cy0, sz) => {
      c.strokeStyle = '#455A64'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.arc(cx0 + sz * 0.05, cy0, sz * 0.22, 0.3, 5.2); c.stroke();
      c.beginPath(); c.moveTo(cx0 - sz * 0.2, cy0 - sz * 0.05); c.lineTo(cx0 - sz * 0.05, cy0 - sz * 0.22); c.lineTo(cx0 - sz * 0.02, cy0); c.closePath();
      c.fillStyle = '#455A64'; c.fill();
    });
    x += s + gap;
    hits.done = toolBtn(cx, x, y, s, '#66BB6A', (c, cx0, cy0, sz) => {
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(cx0 - sz * 0.18, cy0); c.lineTo(cx0 - sz * 0.04, cy0 + sz * 0.16); c.lineTo(cx0 + sz * 0.22, cy0 - sz * 0.16); c.stroke();
    });
    // Clear with confirm — small under undo row
    const cw = Math.min(120, W * 0.28), ch = 28;
    const cx0 = W / 2 - cw / 2, cy = y + s + 10;
    cx.fillStyle = '#FFE0B2';
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
    cx.beginPath(); if (cx.roundRect) cx.roundRect(cx0, cy, cw, ch, 8); else cx.rect(cx0, cy, cw, ch);
    cx.fill(); cx.stroke();
    cx.fillStyle = '#5a4030'; cx.font = '800 13px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('Clear page', W / 2, cy + ch / 2 + 1);
    hits.clear = { x: cx0, y: cy, w: cw, h: ch };
    hits.doneLabel = { x: hits.done.x, y: hits.done.y + s, w: s, h: 18 };
    cx.fillStyle = '#2e7d32'; cx.font = '800 12px Fredoka, system-ui, sans-serif';
    cx.fillText('Done', hits.done.x + s / 2, hits.done.y + s + 12);
  }

  function drawHub(cx, W, H, padT, padB, Assets) {
    hits = { tiles: [] };
    cx.fillStyle = '#F5E6C8';
    cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#5a4030';
    cx.font = '800 ' + Math.round(Math.min(W, H) >= 700 ? 34 : 26) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('Colors', W / 2, padT + 64);

    const tiles = [
      { id: 'cbn', label: 'Color by Numbers', fill: '#E1BEE7', draw: (x, y, w, h) => drawHubButterfly(cx, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.42) },
      { id: 'free', label: 'Free Draw', fill: '#FFE0B2', draw: (x, y, w, h) => drawHubScribble(cx, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.38) },
      { id: 'trace', label: 'Trace & Color', fill: '#C8E6C9', draw: (x, y, w, h) => drawHubDottedFlower(cx, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.4) }
    ];
    const gap = 12;
    const landscape = W > H * 1.05;
    const tw = landscape
      ? Math.min(220, (W - 48 - gap * 2) / 3)
      : Math.min(W - 48, 280);
    const th = landscape ? Math.min(H - padT - padB - 100, 320) : Math.min((H - padT - padB - 140) / 3 - gap, 160);
    if (landscape) {
      const total = tw * 3 + gap * 2;
      let x = (W - total) / 2;
      const y = (H - th) / 2 + 10;
      tiles.forEach((t) => {
        drawTile(cx, x, y, tw, th, t);
        hits.tiles.push({ id: t.id, x, y, w: tw, h: th });
        x += tw + gap;
      });
    } else {
      let y = padT + 86;
      const x = (W - tw) / 2;
      tiles.forEach((t) => {
        drawTile(cx, x, y, tw, th, t);
        hits.tiles.push({ id: t.id, x, y, w: tw, h: th });
        y += th + gap;
      });
    }
  }

  function drawTile(cx, x, y, w, h, t) {
    cx.fillStyle = t.fill;
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, 14); else cx.rect(x, y, w, h);
    cx.fill(); cx.stroke();
    t.draw(x, y, w, h);
    cx.fillStyle = '#3a2a18';
    cx.font = '800 ' + Math.round(Math.min(18, w * 0.09)) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(t.label, x + w / 2, y + h - 22);
  }
  function drawHubButterfly(cx, x, y, s) {
    cx.fillStyle = '#CE93D8';
    cx.beginPath(); cx.ellipse(x - s * 0.28, y, s * 0.32, s * 0.42, -0.4, 0, 7); cx.fill();
    cx.beginPath(); cx.ellipse(x + s * 0.28, y, s * 0.32, s * 0.42, 0.4, 0, 7); cx.fill();
    cx.fillStyle = '#F48FB1';
    cx.beginPath(); cx.ellipse(x - s * 0.22, y + s * 0.08, s * 0.18, s * 0.22, -0.3, 0, 7); cx.fill();
    cx.beginPath(); cx.ellipse(x + s * 0.22, y + s * 0.08, s * 0.18, s * 0.22, 0.3, 0, 7); cx.fill();
    cx.fillStyle = '#5a4030';
    cx.fillRect(x - 2, y - s * 0.4, 4, s * 0.8);
  }
  function drawHubScribble(cx, x, y, s) {
    [[-0.2, '#FB8C00'], [0, '#43A047'], [0.2, '#1E88E5']].forEach(([ox, col], i) => {
      cx.strokeStyle = col; cx.lineWidth = s * 0.14; cx.lineCap = 'round';
      cx.beginPath();
      cx.moveTo(x - s * 0.4, y + ox * s);
      cx.bezierCurveTo(x - s * 0.1, y - s * 0.4 + i * 4, x + s * 0.1, y + s * 0.4 - i * 4, x + s * 0.4, y + ox * s * 0.5);
      cx.stroke();
    });
  }
  function drawHubDottedFlower(cx, x, y, s) {
    cx.strokeStyle = '#9e9e9e'; cx.lineWidth = 3; cx.setLineDash([5, 6]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      cx.beginPath(); cx.ellipse(x + Math.cos(a) * s * 0.28, y + Math.sin(a) * s * 0.28, s * 0.16, s * 0.22, a, 0, 7); cx.stroke();
    }
    cx.beginPath(); cx.arc(x, y, s * 0.14, 0, 7); cx.stroke();
    cx.setLineDash([]);
  }

  function drawTracePick(cx, W, H, padT, padB) {
    hits = { pics: [], levels: [], back: null };
    cx.fillStyle = '#F5E6C8'; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#5a4030';
    cx.font = '800 24px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('Trace & Color', W / 2, padT + 40);
    // Level chips
    const lw = 54, lh = 32, lg = 8;
    let lx = (W - (lw * 3 + lg * 2)) / 2;
    for (let L = 1; L <= 3; L++) {
      cx.fillStyle = outlineLevel === L ? '#FFE082' : '#FFF8E7';
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(lx, padT + 56, lw, lh, 8); else cx.rect(lx, padT + 56, lw, lh);
      cx.fill(); cx.stroke();
      cx.fillStyle = '#3a2a18'; cx.font = '800 14px Fredoka, system-ui, sans-serif';
      cx.fillText('L' + L, lx + lw / 2, padT + 56 + lh / 2 + 1);
      hits.levels.push({ L, x: lx, y: padT + 56, w: lw, h: lh });
      lx += lw + lg;
    }
    const cols = W >= 700 ? 4 : 2;
    const gap = 12;
    const top = padT + 110;
    const bot = H - padB - 24;
    const rows = Math.ceil(OUTLINES.length / cols);
    const tw = (W - 32 - gap * (cols - 1)) / cols;
    const th = Math.min(140, (bot - top - gap * (rows - 1)) / rows);
    OUTLINES.forEach((o, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const x = 16 + col * (tw + gap), y = top + row * (th + gap);
      cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.2;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, tw, th, 12); else cx.rect(x, y, tw, th);
      cx.fill(); cx.stroke();
      // mini outline
      const segs = segsFor(o.id, outlineLevel);
      cx.save();
      cx.translate(x + tw / 2, y + th * 0.42);
      const sc = Math.min(tw, th) * 0.55;
      cx.strokeStyle = '#9e9e9e'; cx.lineWidth = 2; cx.setLineDash([4, 5]);
      segs.forEach((seg) => {
        cx.beginPath();
        seg.forEach((p, j) => {
          const px = (p.x - 0.5) * sc, py = (p.y - 0.5) * sc;
          if (j) cx.lineTo(px, py); else cx.moveTo(px, py);
        });
        cx.stroke();
      });
      cx.setLineDash([]);
      cx.restore();
      cx.fillStyle = '#3a2a18'; cx.font = '800 13px Fredoka, system-ui, sans-serif';
      cx.fillText(o.label, x + tw / 2, y + th - 16);
      hits.pics.push({ id: o.id, x, y, w: tw, h: th });
    });
  }

  function drawStudio(cx, W, H, padT, padB) {
    hits = {};
    layoutPage();
    cx.fillStyle = '#F5E6C8';
    cx.fillRect(0, 0, W, H);
    // title sits under Back/Home chrome
    cx.fillStyle = '#5a4030';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText(mode === 'free' ? 'Free Draw' : (mode === 'trace' ? '1 · Trace' : '2 · Color'), W / 2, padT + 58);

    // step strip for trace/color
    if (mode === 'trace' || mode === 'color') {
      const sy = padT + 68;
      cx.fillStyle = '#FFF8E7';
      cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(W * 0.12, sy, W * 0.76, 28, 8); else cx.rect(W * 0.12, sy, W * 0.76, 28);
      cx.fill(); cx.stroke();
      cx.fillStyle = mode === 'trace' ? '#F9A825' : '#8E24AA';
      cx.font = '800 13px Fredoka, system-ui, sans-serif';
      cx.fillText(mode === 'trace' ? '1  ✎  Trace' : '1 Trace', W * 0.32, sy + 19);
      cx.fillStyle = mode === 'color' ? '#8E24AA' : '#9e9e9e';
      cx.fillText(mode === 'color' ? '2  🖌  Color' : '2 Color', W * 0.68, sy + 19);
    }

    // page
    cx.fillStyle = '#ffffff';
    cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(pageBox.x, pageBox.y, pageBox.w, pageBox.h, 12);
    else cx.rect(pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    cx.fill(); cx.stroke();
    // paint under ink
    if (paint) cx.drawImage(paint, pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    if (ink) cx.drawImage(ink, pageBox.x, pageBox.y, pageBox.w, pageBox.h);
    hits.page = Object.assign({}, pageBox);

    // start dot + arrow
    if (mode === 'trace') {
      const d = startDot();
      if (d) {
        const pulse = 1 + 0.15 * Math.sin(performance.now() / 180);
        cx.fillStyle = 'rgba(255, 214, 0, 0.85)';
        cx.beginPath(); cx.arc(d.x, d.y, 12 * pulse, 0, 7); cx.fill();
        cx.strokeStyle = '#F9A825'; cx.lineWidth = 2;
        cx.beginPath(); cx.arc(d.x, d.y, 12 * pulse, 0, 7); cx.stroke();
        // direction arrow along path
        const segs = pageSegs();
        if (segI < segs.length) {
          const a = pointAlong(segs[segI], Math.min(1, segProg + 0.08));
          const ax = pageBox.x + a.x * (pageBox.w / page.width);
          const ay = pageBox.y + a.y * (pageBox.h / page.height);
          const ang = Math.atan2(ay - d.y, ax - d.x);
          cx.save(); cx.translate(d.x, d.y); cx.rotate(ang);
          cx.fillStyle = '#F9A825';
          cx.beginPath(); cx.moveTo(18, 0); cx.lineTo(8, -6); cx.lineTo(8, 6); cx.closePath(); cx.fill();
          cx.restore();
        }
      }
    }

    if (mode === 'free' || mode === 'color') drawTools(cx, W, H, padB);
    else if (mode === 'trace') {
      // minimal tools while tracing — just show tip
      cx.fillStyle = '#5a4030';
      cx.font = '700 14px Fredoka, system-ui, sans-serif';
      cx.fillText('Follow the dots!', W / 2, H - padB - 36);
    }

    if (clearAsk) {
      cx.fillStyle = 'rgba(30,24,18,0.35)'; cx.fillRect(0, 0, W, H);
      const bw = Math.min(300, W - 40), bh = 140;
      const bx = (W - bw) / 2, by = (H - bh) / 2;
      cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.6;
      cx.beginPath(); if (cx.roundRect) cx.roundRect(bx, by, bw, bh, 12); else cx.rect(bx, by, bw, bh);
      cx.fill(); cx.stroke();
      cx.fillStyle = '#3a2a18'; cx.font = '800 18px Fredoka, system-ui, sans-serif';
      cx.fillText('Clear the page?', W / 2, by + 40);
      const yes = { x: bx + 24, y: by + bh - 56, w: (bw - 60) / 2, h: 40 };
      const no = { x: bx + bw / 2 + 6, y: by + bh - 56, w: (bw - 60) / 2, h: 40 };
      cx.fillStyle = '#EF9A9A'; cx.beginPath(); if (cx.roundRect) cx.roundRect(yes.x, yes.y, yes.w, yes.h, 8); else cx.rect(yes.x, yes.y, yes.w, yes.h); cx.fill();
      cx.fillStyle = '#A5D6A7'; cx.beginPath(); if (cx.roundRect) cx.roundRect(no.x, no.y, no.w, no.h, 8); else cx.rect(no.x, no.y, no.w, no.h); cx.fill();
      cx.fillStyle = '#3a2a18'; cx.font = '800 16px Fredoka, system-ui, sans-serif';
      cx.fillText('Yes, clear', yes.x + yes.w / 2, yes.y + 26);
      cx.fillText('Keep it', no.x + no.w / 2, no.y + 26);
      hits.clearYes = yes; hits.clearNo = no;
    }

    if (cheerT > 0) {
      cx.fillStyle = 'rgba(255, 220, 80, ' + Math.min(0.7, cheerT) + ')';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + cheerT * 3;
        cx.beginPath();
        cx.arc(W * 0.5 + Math.cos(a) * 60, H * 0.35 + Math.sin(a) * 40, 5, 0, 7);
        cx.fill();
      }
    }
  }

  function draw(cx, Assets) {
    const { W, H, padT, padB } = view;
    if (mode === 'hub') drawHub(cx, W, H, padT, padB, Assets);
    else if (mode === 'trace-pick') drawTracePick(cx, W, H, padT, padB);
    else drawStudio(cx, W, H, padT, padB);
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
    if (hits.brush && inHit(p, hits.brush)) { brushI = (brushI + 1) % BRUSH.length; erasing = 0; return { type: 'ui' }; }
    if (hits.eraser && inHit(p, hits.eraser)) { erasing = erasing ? 0 : 1; return { type: 'ui' }; }
    if (hits.undo && inHit(p, hits.undo)) { undo(); return { type: 'ui' }; }
    if (hits.clear && inHit(p, hits.clear)) { clearAsk = 1; return { type: 'ui' }; }
    if (hits.done && inHit(p, hits.done)) {
      const thumb = exportThumb();
      cheerT = 1.6;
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
    if ((mode === 'free' || mode === 'color') && inPage(x, y)) {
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
  }

  function peek() {
    return {
      mode, crayon, brushI, erasing, clearAsk, cheerT, pageBox, outlineId, outlineLevel,
      segI, segProg, outlines: OUTLINES.map((o) => o.id),
      hits: JSON.parse(JSON.stringify(hits))
    };
  }

  /** Test helper: finish remaining trace segments → color mode. */
  function debugCompleteTrace() {
    if (mode !== 'trace') return false;
    const segs = pageSegs();
    while (segI < segs.length) {
      traced.push(segs[segI].map((q) => ({ x: q.x, y: q.y })));
      segI += 1;
    }
    segProg = 0;
    mode = 'color';
    redrawInk();
    return true;
  }

  return {
    CRAYONS, OUTLINES, MAX_GALLERY,
    setView, startHub, startFree, startTracePick, startTrace,
    draw, press, move, release, tick, peek, exportThumb, undo, clearPage,
    debugCompleteTrace,
    get mode() { return mode; }
  };
})();
if (typeof window !== 'undefined') window.HGColorStudio = HGColorStudio;
