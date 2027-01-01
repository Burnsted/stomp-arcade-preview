'use strict';
/**
 * Haven's Garden — Free Draw art studio (v0.1.202).
 * Full-screen paper under banner A, wax crayon + kid tools, pan/scroll, My Drawings.
 * Trace / Color-by-Numbers stay in color-studio.js / cbn.js — untouched here.
 */
const HGFreeDraw = (() => {
  const MAX_GALLERY = 10;
  const PAPER_SCALE = 2; // paper is 2× viewport each way
  const MAX_PIXELS = 2.2e6;
  const COLORS = [
    { id: 'red', hex: '#E53935' }, { id: 'orange', hex: '#FB8C00' }, { id: 'yellow', hex: '#FDD835' },
    { id: 'lime', hex: '#C0CA33' }, { id: 'green', hex: '#43A047' }, { id: 'teal', hex: '#26A69A' },
    { id: 'sky', hex: '#4FC3F7' }, { id: 'blue', hex: '#1E88E5' }, { id: 'indigo', hex: '#5C6BC0' },
    { id: 'purple', hex: '#8E24AA' }, { id: 'pink', hex: '#EC407A' }, { id: 'brown', hex: '#8D5524' },
    { id: 'black', hex: '#212121' }, { id: 'white', hex: '#FFF8E7' },
    { id: 'skin1', hex: '#FFDBAC' }, { id: 'skin2', hex: '#E0AC69' }, { id: 'skin3', hex: '#8D5524' },
    { id: 'hair1', hex: '#3E2723' }, { id: 'hair2', hex: '#F9A825' }, { id: 'hair3', hex: '#EF5350' }
  ];
  const PAPERS = [
    { id: 'white', hex: '#FFFFFF', label: 'White' },
    { id: 'cream', hex: '#FFF6E5', label: 'Cream' },
    { id: 'sky', hex: '#D7F0FF', label: 'Sky' },
    { id: 'grass', hex: '#E4F5D8', label: 'Grass' },
    { id: 'night', hex: '#1A2450', label: 'Night' }
  ];
  const SIZES = [8, 16, 28];
  const TOOLS = ['crayon', 'marker', 'brush', 'glitter', 'rainbow', 'eraser', 'move'];
  const STICKERS = [
    { id: 'bee', key: 'bee01' },
    { id: 'bfly', key: 'kitBflyOrangeComposite', alt: 'kitBflyYellowComposite' },
    { id: 'bfly2', key: 'kitBflyBlueComposite', alt: 'kitBflyYellowComposite' },
    { id: 'lady', key: 'bugLadybug' },
    { id: 'daisy', key: 'flowerDaisy' },
    { id: 'tulip', key: 'flowerTulip' },
    { id: 'sun', key: 'flowerSunflower' },
    { id: 'haven', key: 'havenFront' },
    { id: 'moth', key: 'moth1', alt: 'moth2' },
    { id: 'fire', key: 'firefly1', alt: 'firefly2' }
  ];

  let view = { W: 390, H: 844, padT: 40, padB: 20 };
  let paper = null, overlay = null; // paint + sticker composite buffer
  let paperCss = { w: 100, h: 100 }; // world size in CSS px
  let pan = { x: 0, y: 0 }; // top-left of viewport on paper (CSS)
  let colorI = 0, sizeI = 1, tool = 'crayon';
  let paperI = 1; // cream default
  let trayOpen = 1, drawer = null; // null | 'stickers' | 'paper' | 'gallery'
  let stickers = []; // {id,key,x,y,s,rot} in paper CSS space
  let activeSticker = -1, stickerDrag = null, pinch = null;
  let undoStack = [], redoStack = [];
  let drawing = 0, last = null, activePtr = null, pointers = new Map();
  let panDrag = null, rainbowT = 0, scribbleT = 0;
  let clearAsk = 0, newAsk = 0, galleryOpen = 0;
  let hits = {};
  let dirty = 0, draftId = null;
  let grain = null; // cached noise tile for crayon

  function contentTop() { return view.padT + 8; }
  function setView(W, H, padT, padB) {
    view = { W: W | 0, H: H | 0, padT: padT | 0, padB: padB | 0 };
  }

  /** Full content area (tray overlays; paper size must not change when tray opens). */
  function paperBase() {
    const top = contentTop();
    return { x: 0, y: top, w: view.W, h: Math.max(120, view.H - view.padB - top) };
  }

  function ensureGrain() {
    if (grain) return grain;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const d = g.createImageData(64, 64);
    for (let i = 0; i < d.data.length; i += 4) {
      const n = (Math.random() * 255) | 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = n;
      d.data[i + 3] = 40 + (Math.random() * 80) | 0;
    }
    g.putImageData(d, 0, 0);
    grain = c;
    return grain;
  }

  function dprCap(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let k = dpr;
    if (w * h * k * k > MAX_PIXELS) k = Math.sqrt(MAX_PIXELS / (w * h));
    return Math.max(1, k);
  }

  function viewportRect() {
    const base = paperBase();
    const sideTray = view.W > view.H * 1.05;
    if (sideTray) {
      const tw = trayOpen ? Math.min(176, view.W * 0.30) : 48;
      return {
        x: base.x, y: base.y, w: Math.max(120, base.w - tw), h: base.h,
        tray: { side: 1, x: view.W - tw, y: base.y, w: tw, h: base.h }
      };
    }
    // Portrait: compact tray tall enough for tools + crayons + actions (no overlap)
    const trayH = trayOpen ? Math.min(248, Math.max(168, view.H * 0.30)) : 44;
    return {
      x: base.x, y: base.y, w: base.w, h: Math.max(100, base.h - trayH),
      tray: { side: 0, x: 0, y: view.H - view.padB - trayH, w: view.W, h: trayH }
    };
  }

  function ensurePaper(force) {
    const base = paperBase();
    const cw = Math.max(200, Math.round(base.w * PAPER_SCALE));
    const ch = Math.max(280, Math.round(base.h * PAPER_SCALE));
    if (!force && paper && paperCss.w === cw && paperCss.h === ch) return;
    const k = dprCap(cw, ch);
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(cw * k);
      c.height = Math.round(ch * k);
      return c;
    };
    const old = paper;
    const oldCss = { ...paperCss };
    paper = mk();
    overlay = mk();
    paperCss = { w: cw, h: ch };
    const g = paper.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAPERS[paperI].hex;
    g.fillRect(0, 0, paper.width, paper.height);
    if (old && oldCss.w) {
      // Preserve prior art when rotating / resizing (letterbox into new paper)
      const sx = paper.width / Math.max(1, old.width);
      const sy = paper.height / Math.max(1, old.height);
      const s = Math.min(sx, sy);
      const dw = old.width * s, dh = old.height * s;
      g.drawImage(old, (paper.width - dw) / 2, (paper.height - dh) / 2, dw, dh);
    }
    clampPan();
    // Only clear undo on brand-new paper (start), not on rotate
    if (!old || force) { undoStack = []; redoStack = []; }
  }

  function px() { return paper.width / paperCss.w; }

  function screenToPaper(x, y) {
    const vp = viewportRect();
    return {
      x: pan.x + (x - vp.x),
      y: pan.y + (y - vp.y)
    };
  }

  function inViewport(x, y) {
    const vp = viewportRect();
    return x >= vp.x && x <= vp.x + vp.w && y >= vp.y && y <= vp.y + vp.h;
  }

  function clampPan() {
    const vp = viewportRect();
    pan.x = Math.max(0, Math.min(Math.max(0, paperCss.w - vp.w), pan.x));
    pan.y = Math.max(0, Math.min(Math.max(0, paperCss.h - vp.h), pan.y));
  }

  function pushUndo() {
    if (!paper) return;
    try {
      // Downscale snapshot for memory — restore by stretch (acceptable for kids undo)
      const snap = document.createElement('canvas');
      const k = 0.45;
      snap.width = Math.max(64, (paper.width * k) | 0);
      snap.height = Math.max(64, (paper.height * k) | 0);
      snap.getContext('2d').drawImage(paper, 0, 0, snap.width, snap.height);
      const stick = JSON.parse(JSON.stringify(stickers));
      undoStack.push({ snap, stick, paperI });
      if (undoStack.length > 12) undoStack.shift();
      redoStack = [];
      dirty = 1;
    } catch (e) {}
  }

  function restoreSnap(entry) {
    if (!entry || !paper) return;
    const g = paper.getContext('2d');
    paperI = entry.paperI | 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAPERS[paperI].hex;
    g.fillRect(0, 0, paper.width, paper.height);
    g.imageSmoothingEnabled = true;
    g.drawImage(entry.snap, 0, 0, paper.width, paper.height);
    stickers = entry.stick || [];
    dirty = 1;
  }

  function undo() {
    if (!undoStack.length) return false;
    const cur = { snap: null, stick: JSON.parse(JSON.stringify(stickers)), paperI };
    try {
      const s = document.createElement('canvas');
      s.width = Math.max(64, (paper.width * 0.45) | 0);
      s.height = Math.max(64, (paper.height * 0.45) | 0);
      s.getContext('2d').drawImage(paper, 0, 0, s.width, s.height);
      cur.snap = s;
      redoStack.push(cur);
    } catch (e) {}
    restoreSnap(undoStack.pop());
    return true;
  }

  function redo() {
    if (!redoStack.length) return false;
    const cur = { snap: null, stick: JSON.parse(JSON.stringify(stickers)), paperI };
    try {
      const s = document.createElement('canvas');
      s.width = Math.max(64, (paper.width * 0.45) | 0);
      s.height = Math.max(64, (paper.height * 0.45) | 0);
      s.getContext('2d').drawImage(paper, 0, 0, s.width, s.height);
      cur.snap = s;
      undoStack.push(cur);
    } catch (e) {}
    restoreSnap(redoStack.pop());
    return true;
  }

  function hexToRgb(hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16)
    };
  }

  function activeColor() {
    if (tool === 'rainbow') {
      const hue = (rainbowT * 40) % 360;
      return { hex: 'hsl(' + hue + ',85%,55%)', rgb: null, rainbow: 1 };
    }
    return COLORS[Math.min(colorI, COLORS.length - 1)];
  }

  function strokeSegment(x0, y0, x1, y1, speed) {
    if (!paper) return;
    const g = paper.getContext('2d');
    const scale = px();
    const base = SIZES[sizeI] * scale;
    const col = activeColor();
    // Interpolate for smooth fast strokes
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1.2, base * 0.22)));
    const pressure = Math.max(0.55, Math.min(1.35, 1.15 - Math.min(1.2, speed / 900)));

    g.save();
    if (tool === 'eraser') {
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = 'rgba(0,0,0,1)';
      g.fillStyle = 'rgba(0,0,0,1)';
      g.lineWidth = base * 1.2 * pressure;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x0 * scale, y0 * scale); g.lineTo(x1 * scale, y1 * scale); g.stroke();
      g.restore();
      return;
    }

    g.globalCompositeOperation = tool === 'brush' ? 'source-over' : 'source-over';
    const hex = col.hex;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = (x0 + dx * t) * scale;
      const y = (y0 + dy * t) * scale;
      if (tool === 'crayon' || tool === 'glitter' || tool === 'rainbow') {
        const r = base * 0.5 * pressure * (0.85 + Math.random() * 0.3);
        g.globalAlpha = tool === 'crayon' ? 0.38 : 0.5;
        g.fillStyle = hex;
        g.beginPath();
        g.ellipse(x + (Math.random() - 0.5) * r * 0.35, y + (Math.random() - 0.5) * r * 0.35, r * (0.9 + Math.random() * 0.25), r * (0.75 + Math.random() * 0.3), Math.random(), 0, 7);
        g.fill();
        // Paper tooth
        g.globalAlpha = 0.18;
        g.drawImage(ensureGrain(), x - r, y - r, r * 2, r * 2);
        if (tool === 'glitter' && Math.random() < 0.35) {
          g.globalAlpha = 0.85;
          g.fillStyle = '#fff8dc';
          g.beginPath();
          g.arc(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, Math.max(0.8, r * 0.12), 0, 7);
          g.fill();
        }
      } else if (tool === 'marker') {
        g.globalAlpha = 0.92;
        g.strokeStyle = hex;
        g.lineWidth = base * 0.85 * pressure;
        g.lineCap = 'round'; g.lineJoin = 'round';
        if (i === 0) { g.beginPath(); g.moveTo(x, y); }
        else g.lineTo(x, y);
        if (i === steps) g.stroke();
      } else if (tool === 'brush') {
        const r = base * 0.7 * pressure;
        g.globalAlpha = 0.22;
        g.fillStyle = hex;
        g.beginPath();
        g.arc(x, y, r * (1.1 + Math.random() * 0.25), 0, 7);
        g.fill();
      }
    }
    if (tool === 'marker') {
      // ensure stroke if short
      g.globalAlpha = 0.92;
      g.strokeStyle = hex;
      g.lineWidth = base * 0.85 * pressure;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0 * scale, y0 * scale); g.lineTo(x1 * scale, y1 * scale); g.stroke();
    }
    g.restore();
    if (tool === 'rainbow') rainbowT += dist * 0.04;
    dirty = 1;
  }

  function scribbleSound(speed) {
    if (!window.AudioFX || AudioFX.isMuted()) return;
    const now = performance.now();
    if (now - scribbleT < 55) return;
    scribbleT = now;
    try {
      if (AudioFX.scribble) AudioFX.scribble(speed);
      else AudioFX.rustle();
    } catch (e) {}
  }

  function sparkleSound() {
    try {
      if (window.AudioFX && !AudioFX.isMuted()) {
        if (AudioFX.sparkle) AudioFX.sparkle();
        else AudioFX.pick(3);
      }
    } catch (e) {}
  }

  function flattenStickersOntoPaper() {
    if (!stickers.length || !paper) return;
    const g = paper.getContext('2d');
    const scale = px();
    stickers.forEach((s) => blitSticker(g, s, scale));
    stickers = [];
    activeSticker = -1;
  }

  function blitSticker(g, s, scale) {
    const Assets = window.Assets;
    if (!Assets || !Assets.get) return;
    const img = Assets.get(s.key) || (s.alt && Assets.get(s.alt));
    if (!img || !img.width) return;
    const hh = s.s * scale;
    const ww = hh * (img.width / Math.max(1, img.height));
    g.save();
    g.translate(s.x * scale, s.y * scale);
    g.rotate(s.rot || 0);
    g.drawImage(img, -ww / 2, -hh / 2, ww, hh);
    g.restore();
  }

  function serializeDrawing() {
    if (!paper) return null;
    // Composite stickers for save
    const tmp = document.createElement('canvas');
    tmp.width = paper.width; tmp.height = paper.height;
    const g = tmp.getContext('2d');
    g.drawImage(paper, 0, 0);
    const scale = px();
    stickers.forEach((s) => blitSticker(g, s, scale));
    let data = '';
    try { data = tmp.toDataURL('image/jpeg', 0.72); } catch (e) {
      try { data = tmp.toDataURL('image/png'); } catch (e2) { return null; }
    }
    return {
      id: draftId || ('fd-' + Date.now()),
      at: Date.now(),
      paperI, pan: { x: pan.x, y: pan.y },
      paperCss: { w: paperCss.w, h: paperCss.h },
      stickers: JSON.parse(JSON.stringify(stickers)),
      data
    };
  }

  function loadDrawing(entry) {
    if (!entry || !entry.data) return false;
    ensurePaper(1);
    draftId = entry.id;
    paperI = entry.paperI | 0;
    const g = paper.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAPERS[paperI].hex;
    g.fillRect(0, 0, paper.width, paper.height);
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 0, 0, paper.width, paper.height);
      dirty = 0;
    };
    img.src = entry.data;
    stickers = Array.isArray(entry.stickers) ? entry.stickers : [];
    if (entry.pan) { pan.x = entry.pan.x || 0; pan.y = entry.pan.y || 0; }
    clampPan();
    undoStack = []; redoStack = [];
    return true;
  }

  function persistDraft(force) {
    if (!dirty && !force) return;
    const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
      || (typeof EX === 'function' ? EX() : null);
    if (!ex) return;
    const packed = serializeDrawing();
    if (!packed) return;
    ex.freeDrawDraft = packed;
    dirty = 0;
    try {
      if (typeof persist === 'function') persist('free-draw-draft');
      else if (window.HavensGarden && HavensGarden.persist) HavensGarden.persist('free-draw-draft');
    } catch (e) {}
  }

  function galleryList() {
    const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
      || (typeof EX === 'function' ? EX() : null)
      || {};
    if (!Array.isArray(ex.freeDrawGallery)) ex.freeDrawGallery = [];
    return ex.freeDrawGallery;
  }

  function saveToGallery() {
    flattenStickersOntoPaper();
    const packed = serializeDrawing();
    if (!packed) return null;
    const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
      || (typeof EX === 'function' ? EX() : null);
    if (!ex) return null;
    if (!Array.isArray(ex.freeDrawGallery)) ex.freeDrawGallery = [];
    const i = ex.freeDrawGallery.findIndex((d) => d && d.id === packed.id);
    if (i >= 0) ex.freeDrawGallery[i] = packed;
    else ex.freeDrawGallery.unshift(packed);
    while (ex.freeDrawGallery.length > MAX_GALLERY) ex.freeDrawGallery.pop();
    // Bug Book art sticker + greenhouse wall is handled by game.js on type:'done'
    ex.freeDrawDraft = packed;
    try {
      if (typeof persist === 'function') persist('free-draw-gallery');
      else if (window.HavensGarden && HavensGarden.persist) HavensGarden.persist('free-draw-gallery');
    } catch (e) {}
    dirty = 0;
    return packed;
  }

  function start() {
    tool = 'crayon'; colorI = 0; sizeI = 1; paperI = 1;
    trayOpen = 1; drawer = null; galleryOpen = 0;
    clearAsk = 0; newAsk = 0; drawing = 0; activePtr = null;
    pointers.clear(); panDrag = null; stickerDrag = null; pinch = null;
    activeSticker = -1; rainbowT = 0;
    hits = {};
    const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
      || (typeof EX === 'function' ? EX() : null);
    const draft = ex && ex.freeDrawDraft;
    paper = null; stickers = []; pan = { x: 0, y: 0 }; draftId = null;
    ensurePaper(1);
    if (draft && draft.data) loadDrawing(draft);
    else {
      draftId = 'fd-' + Date.now();
      dirty = 0;
    }
    try {
      if (window.Assets && Assets.loadKeys) {
        const keys = STICKERS.map((s) => s.key)
          .concat(STICKERS.map((s) => s.alt).filter(Boolean))
          .concat(['kitBflyYellowComposite', 'flowerTulip', 'flowerSunflower', 'havenFront']);
        Assets.loadKeys(keys);
      }
    } catch (e) {}
  }

  function rbox(cx, x, y, w, h, r) {
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, r);
    else cx.rect(x, y, w, h);
  }

  function drawArrowIcon(cx, x, y, s, dir) {
    cx.save();
    cx.translate(x + s / 2, y + s / 2);
    if (dir < 0) cx.scale(-1, 1);
    cx.fillStyle = '#5a4030';
    cx.beginPath();
    cx.moveTo(s * 0.28, 0);
    cx.lineTo(-s * 0.22, -s * 0.28);
    cx.lineTo(-s * 0.22, -s * 0.1);
    cx.lineTo(-s * 0.38, -s * 0.1);
    cx.lineTo(-s * 0.38, s * 0.1);
    cx.lineTo(-s * 0.22, s * 0.1);
    cx.lineTo(-s * 0.22, s * 0.28);
    cx.closePath();
    cx.fill();
    cx.restore();
  }

  function drawCrayonLift(cx, x, y, w, h, hex, on) {
    const lift = on ? 10 : 0;
    cx.save();
    cx.translate(0, -lift);
    const tip = w * 0.55;
    cx.lineJoin = 'round';
    cx.strokeStyle = '#4a2e1b';
    cx.lineWidth = on ? 2.8 : 2;
    cx.fillStyle = hex;
    if (on) { cx.shadowColor = 'rgba(255,200,80,0.55)'; cx.shadowBlur = 10; }
    cx.beginPath();
    cx.moveTo(x + w * 0.2, y + tip);
    cx.lineTo(x + w * 0.5, y + 2);
    cx.lineTo(x + w * 0.8, y + tip);
    cx.closePath();
    cx.fill(); cx.stroke();
    rbox(cx, x + w * 0.08, y + tip, w * 0.84, h - tip, 5);
    cx.fill(); cx.shadowBlur = 0; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.35)';
    cx.fillRect(x + w * 0.18, y + tip + 4, w * 0.12, h - tip - 10);
    cx.restore();
  }

  function drawMinimap(cx, vp) {
    const mw = Math.min(72, vp.w * 0.18), mh = mw * (paperCss.h / paperCss.w);
    const mx = vp.x + vp.w - mw - 8, my = vp.y + 8;
    cx.save();
    cx.globalAlpha = 0.82;
    rbox(cx, mx, my, mw, mh, 6);
    cx.fillStyle = PAPERS[paperI].hex;
    cx.fill();
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 1.6;
    cx.stroke();
    // viewport rect
    const rx = mx + (pan.x / paperCss.w) * mw;
    const ry = my + (pan.y / paperCss.h) * mh;
    const rw = (vp.w / paperCss.w) * mw;
    const rh = (vp.h / paperCss.h) * mh;
    cx.strokeStyle = '#E07820';
    cx.lineWidth = 2;
    rbox(cx, rx, ry, rw, rh, 2);
    cx.stroke();
    cx.restore();
    hits.minimap = { x: mx, y: my, w: mw, h: mh };
  }

  function drawTray(cx, vp) {
    const T = vp.tray;
    hits.tray = T;
    cx.save();
    // Painted wood tray
    const g = cx.createLinearGradient(T.x, T.y, T.x, T.y + T.h);
    g.addColorStop(0, '#E8C48A');
    g.addColorStop(1, '#C48A48');
    cx.fillStyle = g;
    rbox(cx, T.x, T.y, T.w, T.h, T.side ? 12 : 14);
    cx.fill();
    cx.strokeStyle = '#5a3418';
    cx.lineWidth = 2.2;
    cx.stroke();

    // Toggle tuck arrow
    const tuck = T.side
      ? { x: T.x + 6, y: T.y + T.h / 2 - 18, w: 36, h: 36 }
      : { x: T.x + T.w / 2 - 22, y: T.y + 4, w: 44, h: 28 };
    rbox(cx, tuck.x, tuck.y, tuck.w, tuck.h, 8);
    cx.fillStyle = '#FFF8E7';
    cx.fill();
    cx.strokeStyle = '#5a4030';
    cx.stroke();
    drawArrowIcon(cx, tuck.x, tuck.y, Math.min(tuck.w, tuck.h), T.side ? (trayOpen ? 1 : -1) : 0);
    // vertical tuck uses up/down chevron
    if (!T.side) {
      cx.fillStyle = '#5a4030';
      cx.beginPath();
      if (trayOpen) {
        cx.moveTo(tuck.x + tuck.w / 2, tuck.y + tuck.h * 0.65);
        cx.lineTo(tuck.x + tuck.w * 0.28, tuck.y + tuck.h * 0.35);
        cx.lineTo(tuck.x + tuck.w * 0.72, tuck.y + tuck.h * 0.35);
      } else {
        cx.moveTo(tuck.x + tuck.w / 2, tuck.y + tuck.h * 0.35);
        cx.lineTo(tuck.x + tuck.w * 0.28, tuck.y + tuck.h * 0.65);
        cx.lineTo(tuck.x + tuck.w * 0.72, tuck.y + tuck.h * 0.65);
      }
      cx.closePath();
      cx.fill();
    }
    hits.tuck = tuck;
    if (!trayOpen) { cx.restore(); return; }

    let x = T.x + 8;
    let y = T.y + (T.side ? 10 : 34);

    // Tools row — big tap targets
    hits.tools = [];
    const toolW = T.side
      ? Math.min(52, (T.w - 28) / 2)
      : Math.min(48, (T.w - 16) / TOOLS.length - 4);
    TOOLS.forEach((id, i) => {
      const bx = T.side ? T.x + 10 + (i % 2) * (toolW + 8) : x + i * (toolW + 4);
      const by = T.side ? y + ((i / 2) | 0) * (toolW + 6) : y;
      const on = tool === id;
      rbox(cx, bx, by, toolW, toolW, 10);
      cx.fillStyle = on ? '#FFE082' : '#FFF8E7';
      cx.fill();
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = on ? 3 : 1.8;
      cx.stroke();
      if (id === 'crayon') {
        cx.fillStyle = COLORS[colorI].hex;
        cx.fillRect(bx + toolW * 0.35, by + toolW * 0.2, toolW * 0.3, toolW * 0.55);
        cx.beginPath();
        cx.moveTo(bx + toolW * 0.35, by + toolW * 0.2);
        cx.lineTo(bx + toolW * 0.5, by + toolW * 0.08);
        cx.lineTo(bx + toolW * 0.65, by + toolW * 0.2);
        cx.fill();
      } else if (id === 'marker') {
        cx.fillStyle = '#1E88E5';
        cx.fillRect(bx + toolW * 0.38, by + toolW * 0.15, toolW * 0.24, toolW * 0.6);
        cx.fillRect(bx + toolW * 0.32, by + toolW * 0.12, toolW * 0.36, toolW * 0.12);
      } else if (id === 'brush') {
        cx.fillStyle = '#8D5524';
        cx.fillRect(bx + toolW * 0.45, by + toolW * 0.35, toolW * 0.1, toolW * 0.4);
        cx.fillStyle = '#43A047';
        cx.beginPath(); cx.ellipse(bx + toolW * 0.5, by + toolW * 0.28, toolW * 0.18, toolW * 0.14, 0, 0, 7); cx.fill();
      } else if (id === 'glitter') {
        cx.fillStyle = '#EC407A';
        cx.beginPath(); cx.arc(bx + toolW * 0.5, by + toolW * 0.5, toolW * 0.22, 0, 7); cx.fill();
        cx.fillStyle = '#FFF8E7';
        for (let k = 0; k < 4; k++) {
          cx.beginPath();
          cx.arc(bx + toolW * (0.35 + (k % 2) * 0.3), by + toolW * (0.35 + ((k / 2) | 0) * 0.28), 2, 0, 7);
          cx.fill();
        }
      } else if (id === 'rainbow') {
        ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA'].forEach((c, k) => {
          cx.strokeStyle = c; cx.lineWidth = 2;
          cx.beginPath();
          cx.arc(bx + toolW * 0.5, by + toolW * 0.55, toolW * (0.12 + k * 0.04), Math.PI, 0);
          cx.stroke();
        });
      } else if (id === 'eraser') {
        cx.fillStyle = '#F48FB1';
        rbox(cx, bx + toolW * 0.22, by + toolW * 0.3, toolW * 0.56, toolW * 0.36, 4);
        cx.fill();
      } else if (id === 'move') {
        drawArrowIcon(cx, bx + 2, by + toolW * 0.28, toolW * 0.45, 1);
        drawArrowIcon(cx, bx + toolW * 0.5, by + toolW * 0.28, toolW * 0.45, -1);
      }
      hits.tools.push({ id, x: bx, y: by, w: toolW, h: toolW });
    });

    y = T.side ? y + Math.ceil(TOOLS.length / 2) * (toolW + 6) + 6 : y + toolW + 6;

    // Sizes + Undo/Redo on one painted row
    hits.sizes = [];
    SIZES.forEach((sz, i) => {
      const bx = T.side ? T.x + 12 + i * 48 : x + i * 42;
      const by = y;
      const on = sizeI === i;
      const r = 7 + i * 4;
      cx.beginPath();
      cx.arc(bx + 18, by + 18, r, 0, 7);
      cx.fillStyle = on ? COLORS[colorI].hex : '#c9b79c';
      cx.fill();
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = on ? 2.6 : 1.6;
      cx.stroke();
      hits.sizes.push({ i, x: bx, y: by, w: 40, h: 40 });
    });
    const ux = T.side ? T.x + 12 : x + 140;
    const uy = y;
    [['undo', -1], ['redo', 1]].forEach(([id, dir], i) => {
      const bx = ux + i * 46, by = uy;
      rbox(cx, bx, by, 42, 38, 8);
      cx.fillStyle = '#FFF8E7';
      cx.fill();
      cx.strokeStyle = '#5a4030';
      cx.stroke();
      const disabled = id === 'undo' ? !undoStack.length : !redoStack.length;
      cx.globalAlpha = disabled ? 0.4 : 1;
      drawArrowIcon(cx, bx, by, 42, dir);
      cx.globalAlpha = 1;
      hits[id] = { x: bx, y: by, w: 42, h: 38 };
    });

    y += T.side ? 48 : 44;

    // Painted crayon box — compact grid, selected crayon lifts
    hits.crayons = [];
    const cols = T.side ? 4 : 10;
    const cw = Math.min(T.side ? 32 : 30, (T.w - 20) / cols - 2);
    const ch = T.side ? 36 : 40;
    // box plate
    const rows = Math.ceil(COLORS.length / cols);
    const boxH = rows * (ch + 2) + 8;
    rbox(cx, T.x + 6, y - 4, T.w - 12, boxH, 10);
    cx.fillStyle = '#8B5A2B';
    cx.fill();
    cx.strokeStyle = '#4a2e1b';
    cx.lineWidth = 2;
    cx.stroke();
    COLORS.forEach((c, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const bx = T.x + 12 + col * (cw + 2);
      const by = y + row * (ch + 2);
      drawCrayonLift(cx, bx, by, cw, ch - 4, c.hex, i === colorI && tool !== 'eraser' && tool !== 'move');
      hits.crayons.push({ i, x: bx - 2, y: by - 10, w: cw + 4, h: ch + 10 });
    });
    y += boxH + 4;

    // Actions: Stickers / Paper / My Drawings / New / Done
    const actions = [
      { id: 'stickers', label: 'Stickers' },
      { id: 'paper', label: 'Paper' },
      { id: 'gallery', label: 'My Drawings' },
      { id: 'new', label: 'New' },
      { id: 'done', label: 'Done' }
    ];
    hits.actions = [];
    const aw = Math.min(74, (T.w - 16) / (T.side ? 1 : actions.length) - 3);
    actions.forEach((a, i) => {
      const bx = T.side ? T.x + 10 : T.x + 8 + i * (aw + 3);
      const by = T.side ? Math.min(y + i * 38, T.y + T.h - 40 - (actions.length - 1 - i) * 38) : Math.min(y, T.y + T.h - 40);
      rbox(cx, bx, by, T.side ? T.w - 20 : aw, 34, 8);
      cx.fillStyle = a.id === 'done' ? '#5ecf7a' : (drawer === a.id || (a.id === 'gallery' && galleryOpen) ? '#FFE082' : '#FFF8E7');
      cx.fill();
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 1.8;
      cx.stroke();
      cx.fillStyle = '#3a2a18';
      cx.font = '700 11px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(a.label, bx + (T.side ? (T.w - 20) : aw) / 2, by + 18);
      hits.actions.push({ id: a.id, x: bx, y: by, w: T.side ? T.w - 20 : aw, h: 34 });
    });
    cx.restore();
  }

  function drawDrawer(cx, vp) {
    if (!drawer && !galleryOpen) return;
    const kind = galleryOpen ? 'gallery' : drawer;
    const bw = Math.min(view.W - 24, 340);
    const bh = Math.min(view.H * 0.48, kind === 'gallery' ? 320 : 220);
    const bx = (view.W - bw) / 2, by = Math.max(vp.y + 20, (view.H - bh) / 2 - 20);
    cx.fillStyle = 'rgba(30,24,18,0.35)';
    cx.fillRect(0, 0, view.W, view.H);
    rbox(cx, bx, by, bw, bh, 14);
    cx.fillStyle = '#FFF8E7';
    cx.fill();
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.4;
    cx.stroke();
    cx.fillStyle = '#3a2a18';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText(kind === 'stickers' ? 'Stickers' : kind === 'paper' ? 'Paper' : 'My Drawings', bx + bw / 2, by + 28);

    hits.drawerClose = { x: bx + bw - 44, y: by + 10, w: 34, h: 34 };
    rbox(cx, hits.drawerClose.x, hits.drawerClose.y, 34, 34, 8);
    cx.fillStyle = '#FFE3C2';
    cx.fill();
    cx.stroke();
    // X as two strokes (not emoji)
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 3;
    cx.beginPath();
    cx.moveTo(hits.drawerClose.x + 10, hits.drawerClose.y + 10);
    cx.lineTo(hits.drawerClose.x + 24, hits.drawerClose.y + 24);
    cx.moveTo(hits.drawerClose.x + 24, hits.drawerClose.y + 10);
    cx.lineTo(hits.drawerClose.x + 10, hits.drawerClose.y + 24);
    cx.stroke();

    if (kind === 'stickers') {
      hits.stickers = [];
      STICKERS.forEach((s, i) => {
        const cell = 64, gap = 10, cols = Math.floor((bw - 24) / (cell + gap));
        const col = i % cols, row = (i / cols) | 0;
        const x = bx + 16 + col * (cell + gap), y = by + 48 + row * (cell + gap);
        rbox(cx, x, y, cell, cell, 10);
        cx.fillStyle = '#fff';
        cx.fill();
        cx.strokeStyle = '#5a4030';
        cx.stroke();
        const Assets = window.Assets;
        const img = Assets && (Assets.get(s.key) || (s.alt && Assets.get(s.alt)));
        if (img && img.width) {
          const hh = cell * 0.72;
          const ww = hh * (img.width / img.height);
          cx.drawImage(img, x + (cell - ww) / 2, y + (cell - hh) / 2, ww, hh);
        }
        hits.stickers.push({ i, id: s.id, key: s.key, alt: s.alt, x, y, w: cell, h: cell });
      });
    } else if (kind === 'paper') {
      hits.papers = [];
      PAPERS.forEach((p, i) => {
        const cell = 56, gap = 12;
        const x = bx + 24 + i * (cell + gap), y = by + 70;
        rbox(cx, x, y, cell, cell, 10);
        cx.fillStyle = p.hex;
        cx.fill();
        cx.strokeStyle = i === paperI ? '#E07820' : '#5a4030';
        cx.lineWidth = i === paperI ? 3.5 : 1.8;
        cx.stroke();
        hits.papers.push({ i, x, y, w: cell, h: cell });
      });
    } else if (kind === 'gallery') {
      hits.gallery = [];
      const list = galleryList();
      if (!list.length) {
        // Empty painted page icon
        rbox(cx, bx + bw / 2 - 40, by + 90, 80, 100, 8);
        cx.fillStyle = '#fff';
        cx.fill();
        cx.strokeStyle = '#5a4030';
        cx.stroke();
      }
      list.slice(0, 6).forEach((d, i) => {
        const cellW = (bw - 40) / 3 - 8, cellH = cellW * 0.85;
        const col = i % 3, row = (i / 3) | 0;
        const x = bx + 16 + col * (cellW + 10), y = by + 50 + row * (cellH + 12);
        rbox(cx, x, y, cellW, cellH, 8);
        cx.fillStyle = '#fff';
        cx.fill();
        cx.stroke();
        if (d.thumbImg && d.thumbImg.complete) {
          cx.drawImage(d.thumbImg, x + 2, y + 2, cellW - 4, cellH - 4);
        } else if (d.data) {
          const img = new Image();
          img.onload = () => { d.thumbImg = img; };
          img.src = d.data;
        }
        hits.gallery.push({ i, id: d.id, x, y, w: cellW, h: cellH });
      });
    }
  }

  function drawConfirm(cx) {
    if (!clearAsk && !newAsk) return;
    cx.fillStyle = 'rgba(30,24,18,0.4)';
    cx.fillRect(0, 0, view.W, view.H);
    const bw = Math.min(320, view.W - 36), bh = 180;
    const bx = (view.W - bw) / 2, by = (view.H - bh) / 2;
    rbox(cx, bx, by, bw, bh, 14);
    cx.fillStyle = '#FFF8E7';
    cx.fill();
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.4;
    cx.stroke();
    // Keep vs New as picture cards
    const pw = (bw - 48) / 2, ph = bh - 36;
    const no = { x: bx + 16, y: by + 18, w: pw, h: ph };
    const yes = { x: bx + 32 + pw, y: by + 18, w: pw, h: ph };
    rbox(cx, no.x, no.y, pw, ph, 12); cx.fillStyle = '#CDEFC9'; cx.fill(); cx.stroke();
    rbox(cx, yes.x, yes.y, pw, ph, 12); cx.fillStyle = '#FFE3C2'; cx.fill(); cx.stroke();
    // mini preview
    if (paper) {
      const sw = pw - 28, sh = ph - 48;
      rbox(cx, no.x + 14, no.y + 12, sw, sh, 4); cx.fillStyle = '#fff'; cx.fill(); cx.stroke();
      cx.drawImage(paper, no.x + 16, no.y + 14, sw - 4, sh - 4);
    }
    rbox(cx, yes.x + 14, yes.y + 12, pw - 28, ph - 48, 4); cx.fillStyle = PAPERS[paperI].hex; cx.fill(); cx.stroke();
    cx.fillStyle = '#3a2a18';
    cx.font = '800 16px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('Keep it', no.x + pw / 2, no.y + ph - 14);
    cx.fillText('New page', yes.x + pw / 2, yes.y + ph - 14);
    hits.clearNo = no;
    hits.clearYes = yes;
  }

  function draw(cx) {
    hits = {};
    ensurePaper(0);
    const vp = viewportRect();
    hits.page = { x: vp.x, y: vp.y, w: vp.w, h: vp.h };

    // Paper (clipped to viewport, edge to edge under banner)
    cx.save();
    cx.beginPath();
    cx.rect(vp.x, vp.y, vp.w, vp.h);
    cx.clip();
    cx.drawImage(
      paper,
      pan.x * px(), pan.y * px(), vp.w * px(), vp.h * px(),
      vp.x, vp.y, vp.w, vp.h
    );
    // Live stickers
    stickers.forEach((s, i) => {
      const Assets = window.Assets;
      const img = Assets && (Assets.get(s.key) || (s.alt && Assets.get(s.alt)));
      if (!img || !img.width) return;
      const sx = vp.x + (s.x - pan.x);
      const sy = vp.y + (s.y - pan.y);
      const hh = s.s;
      const ww = hh * (img.width / img.height);
      cx.save();
      cx.translate(sx, sy);
      cx.rotate(s.rot || 0);
      if (i === activeSticker) {
        cx.strokeStyle = '#E07820';
        cx.lineWidth = 2;
        cx.strokeRect(-ww / 2 - 3, -hh / 2 - 3, ww + 6, hh + 6);
      }
      cx.drawImage(img, -ww / 2, -hh / 2, ww, hh);
      cx.restore();
    });
    cx.restore();

    drawMinimap(cx, vp);
    drawTray(cx, vp);
    drawDrawer(cx, vp);
    drawConfirm(cx);

    // Move-tool hint arrows at edges (painted)
    if (tool === 'move') {
      cx.save();
      cx.globalAlpha = 0.55;
      [[vp.x + 8, vp.y + vp.h / 2 - 16, -1], [vp.x + vp.w - 40, vp.y + vp.h / 2 - 16, 1]].forEach(([x, y, d]) => {
        rbox(cx, x, y, 32, 32, 8);
        cx.fillStyle = '#FFF8E7';
        cx.fill();
        drawArrowIcon(cx, x, y, 32, d);
      });
      cx.restore();
    }
  }

  function hitStickerAt(pxCss, pyCss) {
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      if (Math.hypot(pxCss - s.x, pyCss - s.y) < s.s * 0.55) return i;
    }
    return -1;
  }

  function press(x, y, ptrId) {
    const p = { x, y };
    pointers.set(ptrId == null ? 1 : ptrId, p);

    if (clearAsk || newAsk) {
      if (hits.clearYes && x >= hits.clearYes.x && x <= hits.clearYes.x + hits.clearYes.w && y >= hits.clearYes.y && y <= hits.clearYes.y + hits.clearYes.h) {
        // New page
        pushUndo();
        const g = paper.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = PAPERS[paperI].hex;
        g.fillRect(0, 0, paper.width, paper.height);
        stickers = [];
        draftId = 'fd-' + Date.now();
        dirty = 1;
        clearAsk = 0; newAsk = 0;
        persistDraft(1);
        return { type: 'cleared' };
      }
      if (hits.clearNo && x >= hits.clearNo.x && x <= hits.clearNo.x + hits.clearNo.w && y >= hits.clearNo.y && y <= hits.clearNo.y + hits.clearNo.h) {
        clearAsk = 0; newAsk = 0;
        return { type: 'ui' };
      }
      return { type: 'ui' };
    }

    if (drawer || galleryOpen) {
      if (hits.drawerClose && inHit(p, hits.drawerClose)) {
        drawer = null; galleryOpen = 0; return { type: 'ui' };
      }
      if (drawer === 'stickers') {
        const s = (hits.stickers || []).find((r) => inHit(p, r));
        if (s) {
          const vp = viewportRect();
          pushUndo();
          stickers.push({
            id: s.id, key: s.key, alt: s.alt,
            x: pan.x + vp.w * 0.5, y: pan.y + vp.h * 0.45,
            s: Math.min(vp.w, vp.h) * 0.22, rot: 0
          });
          activeSticker = stickers.length - 1;
          drawer = null;
          sparkleSound();
          dirty = 1;
          return { type: 'sticker' };
        }
      }
      if (drawer === 'paper') {
        const s = (hits.papers || []).find((r) => inHit(p, r));
        if (s) {
          pushUndo();
          paperI = s.i;
          // recolor background under art: draw paper then previous content with multiply? simpler: fill then redraw jpeg snapshot
          const snap = document.createElement('canvas');
          snap.width = paper.width; snap.height = paper.height;
          snap.getContext('2d').drawImage(paper, 0, 0);
          const g = paper.getContext('2d');
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.fillStyle = PAPERS[paperI].hex;
          g.fillRect(0, 0, paper.width, paper.height);
          g.drawImage(snap, 0, 0);
          drawer = null;
          dirty = 1;
          return { type: 'ui' };
        }
      }
      if (galleryOpen) {
        const g = (hits.gallery || []).find((r) => inHit(p, r));
        if (g) {
          const list = galleryList();
          if (list[g.i]) {
            persistDraft(1);
            loadDrawing(list[g.i]);
            galleryOpen = 0;
            return { type: 'ui' };
          }
        }
      }
      return { type: 'ui' };
    }

    // Two-finger pan starts when second pointer lands
    if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      panDrag = { x0: (pts[0].x + pts[1].x) / 2, y0: (pts[0].y + pts[1].y) / 2, panX: pan.x, panY: pan.y };
      drawing = 0;
      return { type: 'pan' };
    }

    if (hits.tuck && inHit(p, hits.tuck)) {
      trayOpen = trayOpen ? 0 : 1;
      return { type: 'ui' };
    }
    if (hits.undo && inHit(p, hits.undo)) { undo(); return { type: 'ui' }; }
    if (hits.redo && inHit(p, hits.redo)) { redo(); return { type: 'ui' }; }
    const t = (hits.tools || []).find((r) => inHit(p, r));
    if (t) { tool = t.id; activeSticker = -1; return { type: 'ui' }; }
    const sz = (hits.sizes || []).find((r) => inHit(p, r));
    if (sz) { sizeI = sz.i; return { type: 'ui' }; }
    const cr = (hits.crayons || []).find((r) => inHit(p, r));
    if (cr) { colorI = cr.i; if (tool === 'eraser' || tool === 'move') tool = 'crayon'; return { type: 'ui' }; }
    const act = (hits.actions || []).find((r) => inHit(p, r));
    if (act) {
      if (act.id === 'stickers') { drawer = 'stickers'; galleryOpen = 0; }
      else if (act.id === 'paper') { drawer = 'paper'; galleryOpen = 0; }
      else if (act.id === 'gallery') { galleryOpen = 1; drawer = null; persistDraft(1); }
      else if (act.id === 'new') { newAsk = 1; }
      else if (act.id === 'done') {
        const packed = saveToGallery();
        const thumb = packed && packed.data;
        return { type: 'done', kind: 'free', thumb };
      }
      return { type: 'ui' };
    }

    if (hits.minimap && inHit(p, hits.minimap)) {
      const m = hits.minimap;
      const vp = viewportRect();
      pan.x = ((x - m.x) / m.w) * paperCss.w - vp.w / 2;
      pan.y = ((y - m.y) / m.h) * paperCss.h - vp.h / 2;
      clampPan();
      return { type: 'pan' };
    }

    if (!inViewport(x, y)) return null;

    // Sticker interact
    const pp = screenToPaper(x, y);
    const si = hitStickerAt(pp.x, pp.y);
    if (si >= 0 && tool !== 'eraser') {
      activeSticker = si;
      stickerDrag = { i: si, ox: pp.x - stickers[si].x, oy: pp.y - stickers[si].y };
      return { type: 'sticker' };
    }

    if (tool === 'move') {
      panDrag = { x0: x, y0: y, panX: pan.x, panY: pan.y, single: 1 };
      return { type: 'pan' };
    }

    // Draw — stickers stay editable until she draws over them
    if (hitStickerAt(pp.x, pp.y) >= 0) flattenStickersOntoPaper();
    activePtr = ptrId == null ? 1 : ptrId;
    drawing = 1;
    pushUndo();
    last = pp;
    strokeSegment(pp.x, pp.y, pp.x, pp.y, 0);
    scribbleSound(0);
    return { type: 'draw' };
  }

  function inHit(p, r) {
    return !!(r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  }

  function move(x, y, ptrId) {
    const id = ptrId == null ? 1 : ptrId;
    pointers.set(id, { x, y });

    // Pinch resize active sticker
    if (pointers.size >= 2 && activeSticker >= 0 && stickers[activeSticker]) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (!pinch) pinch = { dist, s: stickers[activeSticker].s };
      else stickers[activeSticker].s = Math.max(28, Math.min(220, pinch.s * (dist / Math.max(1, pinch.dist))));
      dirty = 1;
      return { type: 'sticker' };
    }

    if (panDrag) {
      if (panDrag.single || pointers.size >= 2) {
        let cx0 = x, cy0 = y;
        if (!panDrag.single && pointers.size >= 2) {
          const pts = [...pointers.values()];
          cx0 = (pts[0].x + pts[1].x) / 2;
          cy0 = (pts[0].y + pts[1].y) / 2;
        }
        pan.x = panDrag.panX - (cx0 - panDrag.x0);
        pan.y = panDrag.panY - (cy0 - panDrag.y0);
        clampPan();
        return { type: 'pan' };
      }
    }

    if (stickerDrag && stickers[stickerDrag.i]) {
      const pp = screenToPaper(x, y);
      stickers[stickerDrag.i].x = pp.x - stickerDrag.ox;
      stickers[stickerDrag.i].y = pp.y - stickerDrag.oy;
      dirty = 1;
      return { type: 'sticker' };
    }

    if (!drawing || (activePtr != null && ptrId != null && ptrId !== activePtr)) return null;
    if (!inViewport(x, y)) return null;
    const pp = screenToPaper(x, y);
    if (!last) last = pp;
    if (stickers.length && hitStickerAt(pp.x, pp.y) >= 0) flattenStickersOntoPaper();
    const speed = Math.hypot(pp.x - last.x, pp.y - last.y) * 60;
    strokeSegment(last.x, last.y, pp.x, pp.y, speed);
    last = pp;
    scribbleSound(speed);
    return { type: 'draw' };
  }

  function release(ptrId) {
    const id = ptrId == null ? 1 : ptrId;
    pointers.delete(id);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      panDrag = null;
      stickerDrag = null;
      drawing = 0;
      activePtr = null;
      last = null;
      persistDraft(0);
    } else if (panDrag && pointers.size === 1) {
      const pts = [...pointers.values()];
      panDrag = { x0: pts[0].x, y0: pts[0].y, panX: pan.x, panY: pan.y, single: tool === 'move' ? 1 : 0 };
    }
  }

  function tick() {
    if (dirty) persistDraft(0);
    return null;
  }

  function peek() {
    return {
      mode: 'free',
      tool, colorI, sizeI, paperI, trayOpen, drawer, galleryOpen,
      pan: { ...pan }, paperCss: { ...paperCss },
      stickers: stickers.length, undo: undoStack.length, redo: redoStack.length,
      hits: JSON.parse(JSON.stringify(hits)),
      marks: undoStack.length + stickers.length
    };
  }

  function exportThumb() {
    const packed = serializeDrawing();
    return packed && packed.data;
  }

  return {
    MAX_GALLERY, COLORS, PAPERS, TOOLS,
    setView, start, draw, press, move, release, tick, peek, exportThumb,
    undo, redo, persistDraft, loadDrawing, saveToGallery,
    get mode() { return 'free'; }
  };
})();
if (typeof window !== 'undefined') window.HGFreeDraw = HGFreeDraw;
