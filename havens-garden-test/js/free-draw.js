'use strict';
/**
 * Haven's Garden — Free Draw art studio (v0.1.208).
 * Full-screen paper under banner A; painted tuckable tray (storybook art).
 * Square sheet so rotate keeps the drawing; pixel undo; draft survives reopen.
 * Trace / Color-by-Numbers stay in color-studio.js / cbn.js — untouched here.
 */
const HGFreeDraw = (() => {
  const MAX_GALLERY = 10;
  const PAPER_SCALE = 1.5; // square sheet, 1.5× the long side — rotate never reshapes it
  const MAX_DATA = 240000; // one saved drawing so ten never fill the save
  const MAX_PIXELS = 2.2e6;
  const DRAW_TOOLS = { crayon: 1, marker: 1, brush: 1, glitter: 1, rainbow: 1, eraser: 1 };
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
  const BASE_TOOLS = ['crayon', 'marker', 'brush', 'eraser', 'move'];
  /** Ted 216 / Claude P2: glitter + rainbow after Glitter Crayons; pastel row at crayonSet ≥ 3. */
  function crayonStep() {
    try {
      if (typeof window.tedCrayonSet === 'function') return window.tedCrayonSet() | 0;
      const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
        || (typeof EX === 'function' ? EX() : null);
      return Math.max((ex && ex.owned && ex.owned.crayonSet) | 0, (ex && ex.owned && ex.owned.crayonSpecial) ? 1 : 0);
    } catch (e) { return 0; }
  }
  function hasSpecialCrayons() { return crayonStep() >= 1; }
  function toolsNow() {
    return hasSpecialCrayons()
      ? ['crayon', 'marker', 'brush', 'glitter', 'rainbow', 'eraser', 'move']
      : BASE_TOOLS.slice();
  }
  const TOOLS = ['crayon', 'marker', 'brush', 'glitter', 'rainbow', 'eraser', 'move']; // legacy export; UI uses toolsNow()
  const PASTEL = [
    { id: 'pRose', hex: '#FFC9C9' }, { id: 'pPeach', hex: '#FFD8B8' }, { id: 'pButter', hex: '#FFF0B5' },
    { id: 'pMint', hex: '#C4EBC8' }, { id: 'pSky', hex: '#C3E4FA' }, { id: 'pLilac', hex: '#DECBF7' }
  ];
  /** Rainbow Crayons (Shop step 2): ten bright crayons. */
  const BRIGHT = ['#FF1744', '#FF6D00', '#FFAB00', '#FFEA00', '#AEEA00', '#00E676', '#00E5FF', '#2979FF', '#651FFF', '#F500E0']
    .map((hex, i) => ({ id: 'bright' + i, hex }));
  const BASE_STICKERS = [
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
  // Garden / Glasshouse / Moonlight packs (Claude P2) — only once she owns the sticker pack step
  const PACK_STICKERS = [
    [{ id: 'stkChick', key: 'sbLostChick', alt: 'sbBunny' }, { id: 'stkHive', key: 'sbBeehive' }],
    [{ id: 'stkPaper', key: 'kitBflyYellowComposite' }, { id: 'stkOrchid', key: 'flowerBluebell', alt: 'flowerTulip' }],
    [{ id: 'stkMoon', key: 'moth2', alt: 'moth1' }, { id: 'stkGlow', key: 'firefly2', alt: 'firefly1' }]
  ];
  function stickerPackStep() {
    try {
      if (typeof window.tedStickerPack === 'function') return window.tedStickerPack() | 0;
      const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
        || (typeof EX === 'function' ? EX() : null);
      return (ex && ex.owned && ex.owned.stickerPack) | 0;
    } catch (e) { return 0; }
  }
  function stickersNow() {
    const out = BASE_STICKERS.slice();
    const n = stickerPackStep();
    for (let i = 0; i < n && i < PACK_STICKERS.length; i++) out.push.apply(out, PACK_STICKERS[i]);
    return out;
  }
  function colorsNow() {
    const n = crayonStep();
    return n >= 3 ? COLORS.concat(BRIGHT, PASTEL) : n >= 2 ? COLORS.concat(BRIGHT) : COLORS;
  }
  const STICKERS = BASE_STICKERS; // legacy export; UI uses stickersNow()

  let view = { W: 390, H: 844, padT: 40, padB: 20 };
  let paper = null; // her drawing only — see-through where she has not drawn
  let paperCss = { w: 100, h: 100 }; // world size in CSS px
  let pan = { x: 0, y: 0 }; // top-left of viewport on paper (CSS)
  let colorI = 0, sizeI = 1, tool = 'crayon';
  let lastDrawTool = 'crayon'; // restore after Move-tool scroll so one finger draws again
  let paperI = 0; // white paper first (Ted: drawing paper is white)
  let trayOpen = 1, drawer = null; // null | 'stickers' | 'paper' | 'colors' | 'gallery'
  let stickers = []; // {id,key,x,y,s,rot} in paper CSS space
  let activeSticker = -1, stickerDrag = null, pinch = null;
  let undoStack = [], redoStack = [];
  let drawing = 0, last = null, activePtr = null, pointers = new Map();
  let panDrag = null, rainbowT = 0, scribbleT = 0;
  let clearAsk = 0, newAsk = 0, galleryOpen = 0;
  let hits = {};
  let doneId = null, dirty = 0, draftId = null, loading = null, savedAt = 0;
  let grain = null; // cached noise tile for crayon
  let strokeCount = 0; // uncapped draw counter (undo stack caps by pixel budget)
  let didScroll = 0; // has she panned at least once
  let minimapShowT = 0; // seconds left to show minimap (fades after scroll)

  function contentTop() { return view.padT + 8; }
  function setView(W, H, padT, padB) {
    view = { W: W | 0, H: H | 0, padT: padT | 0, padB: padB | 0 };
  }

  /** Where a side tray may stand: under the banner as painted (and Worlds, if it is above the tray), over the Home button. Asked every frame, so turning the screen moves it. */
  function trayRoom(x, w) {
    const G = window.HavensGarden, c = (G && G.chromeRects && G.chromeRects()) || null;
    const over = (r) => !!(r && r.w && r.x < x + w + 4 && r.x + r.w > x - 4);
    let top = c && c.banner ? c.banner : view.padT + 64, bot = view.H - view.padB;
    if (c && over(c.worlds)) top = Math.max(top, c.worlds.y + c.worlds.h);
    if (c && over(c.home)) bot = Math.min(bot, c.home.y - 2);
    return { y: top + 8, h: Math.max(60, bot - 6 - top - 8) };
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
    // Paper fills the content plane; tray overlays so the sheet reads edge-to-edge.
    if (sideTray) {
      const low = base.h < 420; // a phone held sideways: a wide, short tray that stays below the banner
      const tw = trayOpen ? (low ? 192 : Math.min(118, Math.max(96, view.W * 0.20))) : 44;
      if (low) {
        const r = trayRoom(view.W - tw, tw);
        return { x: base.x, y: base.y, w: base.w, h: base.h, tray: { side: 1, low: 1, x: view.W - tw, y: r.y, w: tw, h: trayOpen ? Math.min(262, r.h) : 60 } };
      }
      const r = trayRoom(view.W - tw, tw);
      return {
        x: base.x, y: base.y, w: base.w, h: base.h,
        tray: { side: 1, x: view.W - tw, y: r.y, w: tw, h: Math.max(160, r.h) }
      };
    }
    // Portrait: tools · sizes/undo · painted actions (≥48px). Tablet gets a taller tray + Haven strip.
    const big = view.W >= 700;
    // Ted 236 Woz: taller tray so ~1.5× tools + Haven (~130px) fit without shrinking her
    const trayH = trayOpen
      ? (big ? Math.min(300, Math.max(268, view.H * 0.24)) : Math.min(236, Math.max(210, view.H * 0.24)))
      : 42;
    return {
      x: base.x, y: base.y, w: base.w, h: base.h,
      tray: { side: 0, big: big ? 1 : 0, x: 0, y: view.H - view.padB - trayH, w: view.W, h: trayH }
    };
  }

  function ensurePaper(force) {
    const base = paperBase();
    // Square sheet from the long side — turning the tablet keeps the same sheet
    const cw = Math.max(280, Math.round(Math.max(view.W, view.H) * PAPER_SCALE));
    const ch = cw;
    if (!force && paper && paperCss.w >= base.w && paperCss.h >= base.h) { clampPan(); return; }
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
    paperCss = { w: cw, h: ch };
    const g = paper.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); // sheet holds only ink; paper color paints under it
    g.clearRect(0, 0, paper.width, paper.height);
    if (old && oldCss.w) {
      // Bigger screen: same drawing stays put at the same size
      placeOnPaper(old, oldCss);
    }
    clampPan();
    // Only clear undo on brand-new paper (start), not on rotate
    if (!old || force) { undoStack = []; redoStack = []; before = null; box = null; whole = 0; }
  }

  /** Put a whole drawing on the sheet where it was made; only shrink if bigger than the sheet. */
  function placeOnPaper(img, css) {
    const w = (css && css.w) || paperCss.w, h = (css && css.h) || paperCss.h;
    const s = Math.min(1, paperCss.w / w, paperCss.h / h) * px();
    const g = paper.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(img, 0, 0, w * s, h * s);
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
    if (x < vp.x || x > vp.x + vp.w || y < vp.y || y > vp.y + vp.h) return false;
    // Tray overlays paper — taps on the tray are UI, not drawing
    const T = vp.tray;
    if (T && x >= T.x && x <= T.x + T.w && y >= T.y && y <= T.y + T.h) return false;
    return true;
  }

  function clampPan() {
    const vp = viewportRect();
    pan.x = Math.max(0, Math.min(Math.max(0, paperCss.w - vp.w), pan.x));
    pan.y = Math.max(0, Math.min(Math.max(0, paperCss.h - vp.h), pan.y));
  }

  /* Undo keeps exact pixels of the part that changed — no downscale blur. */
  const UNDO_PIXELS = 9e6;
  let before = null, box = null, whole = 0;
  const copyOf = (src, b) => {
    const c = document.createElement('canvas');
    c.width = b.w; c.height = b.h;
    c.getContext('2d').drawImage(src, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    return c;
  };
  const allOf = () => ({ x: 0, y: 0, w: paper.width, h: paper.height });
  function pushUndo(stroke) {
    if (!paper) return;
    endStroke();
    try {
      if (!before || before.width !== paper.width) {
        before = document.createElement('canvas');
        before.width = paper.width; before.height = paper.height;
      }
      const g = before.getContext('2d');
      g.globalCompositeOperation = 'copy'; g.drawImage(paper, 0, 0);
      undoStack.push({ snap: null, box: null, stick: JSON.parse(JSON.stringify(stickers)), paperI });
      box = null; whole = stroke ? 0 : 1;
      if (undoStack.length > 20) undoStack.shift();
      redoStack = [];
      dirty = 1;
    } catch (e) {}
  }
  function touchBox(x0, y0, x1, y1, pad) {
    const a = Math.min(x0, x1) - pad, b = Math.min(y0, y1) - pad;
    const c = Math.max(x0, x1) + pad, d = Math.max(y0, y1) + pad;
    box = box
      ? { a: Math.min(box.a, a), b: Math.min(box.b, b), c: Math.max(box.c, c), d: Math.max(box.d, d) }
      : { a, b, c, d };
  }
  /** The last change is over: keep only the part of `before` that it touched. */
  function endStroke() {
    const e = undoStack[undoStack.length - 1];
    if (!e || e.snap || !before) return;
    let b = allOf();
    if (!whole) {
      if (!box) b = { x: 0, y: 0, w: 1, h: 1 };
      else {
        const x = Math.max(0, Math.floor(box.a)), y = Math.max(0, Math.floor(box.b));
        b = {
          x, y,
          w: Math.max(1, Math.min(paper.width, Math.ceil(box.c)) - x),
          h: Math.max(1, Math.min(paper.height, Math.ceil(box.d)) - y)
        };
      }
    }
    e.box = b; e.snap = copyOf(before, b);
    let n = 0, k = undoStack.length;
    while (k > 0 && (n += undoStack[k - 1].box.w * undoStack[k - 1].box.h) <= UNDO_PIXELS) k--;
    if (k > 0) undoStack.splice(0, Math.min(k, undoStack.length - 1));
  }
  /** Put a kept part back, and hand over what was there. */
  function swapSnap(e) {
    const cur = { snap: copyOf(paper, e.box), box: e.box, stick: JSON.parse(JSON.stringify(stickers)), paperI };
    const g = paper.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(e.box.x, e.box.y, e.box.w, e.box.h);
    g.drawImage(e.snap, e.box.x, e.box.y);
    paperI = e.paperI | 0;
    stickers = e.stick || [];
    activeSticker = -1;
    dirty = 1;
    return cur;
  }
  function undo() {
    if (!undoStack.length || !paper) return false;
    endStroke();
    redoStack.push(swapSnap(undoStack.pop()));
    return true;
  }
  function redo() {
    if (!redoStack.length || !paper) return false;
    undoStack.push(swapSnap(redoStack.pop()));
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
    const list = colorsNow();
    return list[Math.min(colorI, list.length - 1)];
  }

  function strokeSegment(x0, y0, x1, y1, speed) {
    if (!paper) return;
    const g = paper.getContext('2d');
    const scale = px();
    const base = SIZES[sizeI] * scale;
    const col = activeColor();
    touchBox(x0 * scale, y0 * scale, x1 * scale, y1 * scale, base * 1.6 + 4);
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
      dirty = 1;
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
    whole = 1;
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

  /** The part of the sheet she drew on — thumbs crop to the art, not empty page. */
  function inkBox() {
    const n = 128, c = document.createElement('canvas');
    c.width = n; c.height = n;
    const g = c.getContext('2d'); g.drawImage(paper, 0, 0, n, n);
    let a = n, b = n, e = -1, h = -1;
    try {
      const d = g.getImageData(0, 0, n, n).data;
      for (let i = 0; i < n * n; i++) {
        if (d[i * 4 + 3] > 20) {
          const x = i % n, y = (i / n) | 0;
          a = Math.min(a, x); e = Math.max(e, x);
          b = Math.min(b, y); h = Math.max(h, y);
        }
      }
    } catch (err) {}
    const k = paperCss.w / n;
    let x0 = a * k, y0 = b * k, x1 = (e + 1) * k, y1 = (h + 1) * k;
    stickers.forEach((s) => {
      x0 = Math.min(x0, s.x - s.s / 2); x1 = Math.max(x1, s.x + s.s / 2);
      y0 = Math.min(y0, s.y - s.s / 2); y1 = Math.max(y1, s.y + s.s / 2);
    });
    if (x1 <= x0 || y1 <= y0) return null;
    const w = Math.min(paperCss.w, Math.max(x1 - x0, (y1 - y0) / 0.85, paperCss.w * 0.3) * 1.12);
    const hh = Math.min(paperCss.h, w * 0.85);
    return {
      x: Math.max(0, Math.min(paperCss.w - w, (x0 + x1 - w) / 2)),
      y: Math.max(0, Math.min(paperCss.h - hh, (y0 + y1 - hh) / 2)),
      w, h: hh
    };
  }

  /** A small picture of what she made, for the Bug Book and the wall. */
  function smallPicture() {
    const b = inkBox() || { x: 0, y: 0, w: paperCss.w, h: paperCss.w * 0.85 }, c = document.createElement('canvas'), k = 640 / b.w, s = px();
    c.width = 640; c.height = Math.round(b.h * k);
    const g = c.getContext('2d'); g.fillStyle = PAPERS[paperI].hex; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(paper, b.x * s, b.y * s, b.w * s, b.h * s, 0, 0, c.width, c.height);
    g.translate(-b.x * k, -b.y * k); stickers.forEach((q) => blitSticker(g, q, k));
    try { return c.toDataURL('image/jpeg', 0.8); } catch (e) { return ''; }
  }
  /** Stickers she can still move stay beside the drawing — not baked in (or they come back twice). */
  function serializeDrawing(withStickers) {
    if (!paper) return null;
    let data = '';
    for (const k of [1, 0.8, 0.62, 0.48, 0.36]) {
      const tmp = document.createElement('canvas');
      tmp.width = Math.round(paper.width * k); tmp.height = Math.round(paper.height * k);
      const g = tmp.getContext('2d');
      g.fillStyle = PAPERS[paperI].hex; g.fillRect(0, 0, tmp.width, tmp.height);
      g.drawImage(paper, 0, 0, tmp.width, tmp.height);
      if (withStickers) stickers.forEach((s) => blitSticker(g, s, px() * k));
      try { data = tmp.toDataURL('image/jpeg', 0.72); } catch (err) { return null; }
      if (data.length <= MAX_DATA) break;
    }
    return {
      id: draftId || ('fd-' + Date.now()),
      at: Date.now(),
      paperI, pan: { x: pan.x, y: pan.y },
      paperCss: { w: paperCss.w, h: paperCss.h }, ink: inkBox(),
      stickers: JSON.parse(JSON.stringify(stickers)),
      data
    };
  }

  /** Saved JPEG has paper color baked in — lift it so eraser / new paper color still work. */
  function liftPaper() {
    try {
      const g = paper.getContext('2d');
      const c = hexToRgb(PAPERS[paperI].hex);
      const q = g.getImageData(0, 0, paper.width, paper.height);
      const d = q.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] && Math.abs(d[i] - c.r) + Math.abs(d[i + 1] - c.g) + Math.abs(d[i + 2] - c.b) < 15) {
          d[i + 3] = 0;
        }
      }
      g.putImageData(q, 0, 0);
    } catch (e) {}
  }

  function loadDrawing(entry) {
    if (!entry || !entry.data) return false;
    ensurePaper(1);
    draftId = entry.id;
    paperI = entry.paperI | 0;
    const g = paper.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, paper.width, paper.height);
    const img = new Image(), id = entry.id;
    loading = id;
    const ready = () => { if (loading === id) loading = null; };
    img.onload = () => {
      // Sheet may have been remade (first frame / rotate): always use the one on screen
      if (loading === id && draftId === id) { placeOnPaper(img, entry.paperCss); liftPaper(); }
      ready();
    };
    img.onerror = ready;
    img.src = entry.data;
    // New drafts keep moveable stickers beside the JPEG (`ink` marks the new format).
    // Older drafts baked stickers into the picture — don't stack them again on reopen.
    stickers = (entry.ink && Array.isArray(entry.stickers))
      ? JSON.parse(JSON.stringify(entry.stickers))
      : [];
    activeSticker = -1; strokeCount = 0; dirty = 0;
    if (entry.pan) { pan.x = entry.pan.x || 0; pan.y = entry.pan.y || 0; }
    clampPan();
    undoStack = []; redoStack = []; before = null; box = null; whole = 0;
    return true;
  }

  function persistDraft(force) {
    if (loading) return; // never save an empty sheet over a drawing still opening
    if (!dirty && !force) return;
    if (!dirty && draftId && draftId === doneId) return; // finished and already in My Art
    const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
      || (typeof EX === 'function' ? EX() : null);
    if (!ex) return;
    const packed = serializeDrawing(false);
    if (!packed) return;
    ex.freeDrawDraft = packed;
    dirty = 0; savedAt = Date.now();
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
    ex.freeDrawDraft = packed; doneId = packed.id;
    try {
      if (typeof persist === 'function') persist('free-draw-gallery');
      else if (window.HavensGarden && HavensGarden.persist) HavensGarden.persist('free-draw-gallery');
    } catch (e) {}
    dirty = 0;
    return packed;
  }

  function start() {
    tool = 'crayon'; lastDrawTool = 'crayon'; colorI = 0; sizeI = 1; paperI = 0; // from Ted: white paper default
    trayOpen = 1; drawer = null; galleryOpen = 0;
    clearAsk = 0; newAsk = 0; drawing = 0; activePtr = null;
    pointers.clear(); panDrag = null; stickerDrag = null; pinch = null;
    activeSticker = -1; rainbowT = 0;
    strokeCount = 0; didScroll = 0; minimapShowT = 0;
    hits = {};
    const ex = (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras())
      || (typeof EX === 'function' ? EX() : null);
    const draft = ex && ex.freeDrawDraft;
    paper = null; stickers = []; pan = { x: 0, y: 0 }; draftId = null; loading = null;
    ensurePaper(1);
    // Done means done: a finished picture stays safe in My Art and she gets a clean page. One she left open comes back.
    // from Ted: Done stays safe — if this draft id is already in My Art, start a new id (never overwrite)
    const gal = galleryList();
    const idTaken = draft && gal.some((d) => d && d.id === draft.id);
    const finished = draft && gal.some((d) => d && d.id === draft.id && d.at === draft.at);
    if (draft && draft.data && !finished && !idTaken) loadDrawing(draft);
    else if (draft && draft.data && !finished && idTaken) {
      loadDrawing(draft);
      draftId = 'fd-' + Date.now() + '-' + ((Math.random() * 1e6) | 0);
      dirty = 1;
    } else {
      draftId = 'fd-' + Date.now();
      dirty = 0;
    }
    try {
      if (window.Assets && Assets.loadKeys) {
        const pack = stickersNow();
        const keys = pack.map((s) => s.key)
          .concat(pack.map((s) => s.alt).filter(Boolean))
          .concat([
            'kitBflyYellowComposite', 'flowerTulip', 'flowerSunflower', 'havenFront',
            'fdToolCrayon', 'fdToolCrayon2', 'fdToolGlitter', 'fdToolRainbow',
            'fdToolCrayonGold', 'fdToolCrayonStars', 'fdToolCrayonBox', 'bhShopItemCrayon'
          ]);
        Assets.loadKeys(keys);
      }
    } catch (e) {}
  }

  function toolSprite(keys) {
    const A = window.Assets;
    if (!A || !A.get) return null;
    for (const k of keys) {
      const im = A.get(k);
      if (im && im.width) return im;
    }
    return null;
  }

  function drawSpriteFit(cx, img, x, y, w, h) {
    if (!img || !img.width) return false;
    const sc = Math.min(w / img.width, h / img.height);
    const dw = img.width * sc, dh = img.height * sc;
    cx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  }

  function rbox(cx, x, y, w, h, r) {
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, r);
    else cx.rect(x, y, w, h);
  }

  /** Painted wood plate — matches Shop 197/198 story buttons (not flat white boxes). */
  function drawWoodPlate(cx, x, y, w, h, rad, tint) {
    const r = Math.min(rad != null ? rad : 6, w / 2, h / 2);
    const wood = cx.createLinearGradient(x, y, x + w, y + h);
    wood.addColorStop(0, '#a06a38');
    wood.addColorStop(0.35, '#c08a50');
    wood.addColorStop(0.7, '#956030');
    wood.addColorStop(1, '#6e421c');
    cx.fillStyle = wood;
    rbox(cx, x, y, w, h, r); cx.fill();
    cx.save();
    rbox(cx, x, y, w, h, r); cx.clip();
    cx.strokeStyle = 'rgba(45, 22, 8, 0.32)';
    cx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const gy = y + 3 + i * ((h - 4) / 4);
      cx.beginPath();
      cx.moveTo(x + 2, gy);
      cx.quadraticCurveTo(x + w * 0.45, gy + (i % 2 ? 2.2 : -2), x + w - 2, gy + (i % 2 ? -1 : 1.2));
      cx.stroke();
    }
    if (tint) {
      cx.fillStyle = tint;
      rbox(cx, x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 1)); cx.fill();
    }
    cx.fillStyle = 'rgba(255, 230, 180, 0.26)';
    rbox(cx, x + 2, y + 2, w - 4, Math.max(3, h * 0.22), Math.max(2, r - 1)); cx.fill();
    cx.restore();
    cx.strokeStyle = '#2e1808';
    cx.lineWidth = 2.4;
    rbox(cx, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r); cx.stroke();
    cx.strokeStyle = 'rgba(255, 205, 130, 0.45)';
    cx.lineWidth = 1.2;
    rbox(cx, x + 2.5, y + 2.5, w - 5, h - 5, Math.max(2, r - 1)); cx.stroke();
  }

  function drawParchmentPlate(cx, x, y, w, h, rad) {
    const r = Math.min(rad != null ? rad : 8, w / 2, h / 2);
    // Outer wood frame
    const wood = cx.createLinearGradient(x, y, x + w * 0.2, y + h);
    wood.addColorStop(0, '#7a4a22');
    wood.addColorStop(0.5, '#a86a34');
    wood.addColorStop(1, '#5e3818');
    cx.fillStyle = wood;
    rbox(cx, x, y, w, h, r); cx.fill();
    const pad = Math.max(5, Math.min(10, w * 0.04));
    const ix = x + pad, iy = y + pad, iw = w - pad * 2, ih = h - pad * 2;
    const ir = Math.max(3, r - 2);
    const parch = cx.createLinearGradient(ix, iy, ix, iy + ih);
    parch.addColorStop(0, '#f0dcb6');
    parch.addColorStop(0.5, '#e6c99a');
    parch.addColorStop(1, '#d4b078');
    cx.fillStyle = parch;
    rbox(cx, ix, iy, iw, ih, ir); cx.fill();
    cx.save();
    rbox(cx, ix, iy, iw, ih, ir); cx.clip();
    cx.strokeStyle = 'rgba(140, 100, 50, 0.16)';
    cx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const gy = iy + 5 + i * ((ih - 8) / 4);
      cx.beginPath(); cx.moveTo(ix + 3, gy); cx.lineTo(ix + iw - 3, gy + (i % 2 ? 1 : -1)); cx.stroke();
    }
    cx.restore();
    cx.strokeStyle = '#3a200e';
    cx.lineWidth = 2.6;
    rbox(cx, x + 1, y + 1, w - 2, h - 2, r); cx.stroke();
  }

  /** Soft glow under a selected painted tool — no square wood box. */
  function drawToolGlow(cx, x, y, w, h, on) {
    if (!on) return;
    cx.save();
    cx.fillStyle = 'rgba(255, 200, 80, 0.28)';
    cx.beginPath();
    cx.ellipse(x + w / 2, y + h * 0.78, w * 0.42, h * 0.18, 0, 0, 7);
    cx.fill();
    cx.restore();
  }

  function drawPaintedArrow(cx, x, y, s, dir) {
    cx.save();
    cx.translate(x + s / 2, y + s / 2);
    if (dir < 0) cx.scale(-1, 1);
    // from Ted: painted storybook undo/redo (wood disc + carved arrow), not a flat icon
    cx.fillStyle = 'rgba(40, 22, 8, 0.16)';
    cx.beginPath();
    cx.ellipse(1.5, s * 0.28, s * 0.34, s * 0.1, 0, 0, 7);
    cx.fill();
    const disc = cx.createRadialGradient(-s * 0.08, -s * 0.1, s * 0.04, 0, 0, s * 0.42);
    disc.addColorStop(0, '#f0d8a0');
    disc.addColorStop(1, '#c4924a');
    cx.fillStyle = disc;
    cx.strokeStyle = '#2e1808';
    cx.lineWidth = 1.6;
    cx.beginPath();
    cx.arc(0, 0, s * 0.40, 0, 7);
    cx.fill();
    cx.stroke();
    // Carved wood arrow with paint fill (standalone object)
    const g = cx.createLinearGradient(-s * 0.35, -s * 0.2, s * 0.3, s * 0.2);
    g.addColorStop(0, '#c07838');
    g.addColorStop(1, '#7a4218');
    cx.fillStyle = g;
    cx.strokeStyle = '#2e1808';
    cx.lineWidth = 1.8;
    cx.beginPath();
    cx.moveTo(s * 0.30, 0);
    cx.lineTo(-s * 0.18, -s * 0.28);
    cx.lineTo(-s * 0.18, -s * 0.1);
    cx.lineTo(-s * 0.38, -s * 0.1);
    cx.lineTo(-s * 0.38, s * 0.1);
    cx.lineTo(-s * 0.18, s * 0.1);
    cx.lineTo(-s * 0.18, s * 0.28);
    cx.closePath();
    cx.fill(); cx.stroke();
    cx.fillStyle = 'rgba(255, 220, 140, 0.35)';
    cx.beginPath();
    cx.moveTo(s * 0.18, -s * 0.04);
    cx.lineTo(-s * 0.12, -s * 0.18);
    cx.lineTo(-s * 0.12, -s * 0.04);
    cx.closePath();
    cx.fill();
    cx.restore();
  }

  /** Wax crayon with grain — keep box colors, painted texture. */
  function drawCrayonLift(cx, x, y, w, h, hex, on) {
    const lift = on ? 8 : 0;
    cx.save();
    cx.translate(0, -lift);
    const tip = w * 0.52;
    cx.lineJoin = 'round';
    cx.strokeStyle = '#3a2010';
    cx.lineWidth = on ? 2.6 : 2;
    const tipG = cx.createLinearGradient(x, y, x + w, y + tip);
    tipG.addColorStop(0, hex);
    tipG.addColorStop(1, shadeHex(hex, -28));
    cx.fillStyle = tipG;
    if (on) { cx.shadowColor = 'rgba(255,190,70,0.5)'; cx.shadowBlur = 8; }
    cx.beginPath();
    cx.moveTo(x + w * 0.18, y + tip);
    cx.lineTo(x + w * 0.38, y + 2);
    cx.lineTo(x + w * 0.62, y + 2);
    cx.lineTo(x + w * 0.82, y + tip);
    cx.closePath();
    cx.fill(); cx.stroke();
    const bodyG = cx.createLinearGradient(x, y + tip, x + w, y + h);
    bodyG.addColorStop(0, shadeHex(hex, 18));
    bodyG.addColorStop(0.45, hex);
    bodyG.addColorStop(1, shadeHex(hex, -22));
    cx.fillStyle = bodyG;
    rbox(cx, x + w * 0.08, y + tip, w * 0.84, h - tip, 5);
    cx.fill(); cx.shadowBlur = 0; cx.stroke();
    // Wax highlight + paper wrap bands
    cx.fillStyle = 'rgba(255,255,255,0.32)';
    cx.fillRect(x + w * 0.18, y + tip + 3, w * 0.12, Math.max(4, h - tip - 10));
    cx.fillStyle = hex === '#212121' ? 'rgba(255,255,255,0.22)' : 'rgba(40,24,10,0.22)';
    cx.fillRect(x + w * 0.1, y + tip + (h - tip) * 0.22, w * 0.8, 2.5);
    cx.fillRect(x + w * 0.1, y + tip + (h - tip) * 0.7, w * 0.8, 2.5);
    // Soft wax grain
    cx.globalAlpha = 0.18;
    const gr = ensureGrain();
    cx.drawImage(gr, x + w * 0.1, y + tip + 2, w * 0.8, Math.max(4, h - tip - 6));
    cx.globalAlpha = 1;
    cx.restore();
  }

  function shadeHex(hex, delta) {
    const n = parseInt((hex || '#888888').slice(1), 16);
    const clamp = (v) => Math.max(0, Math.min(255, v + delta));
    const r = clamp((n >> 16) & 255), g = clamp((n >> 8) & 255), b = clamp(n & 255);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  /** Storybook painted tool glyphs — wax / wood / pigment, never flat emoji. */
  function drawPaintedTool(cx, id, x, y, s, on) {
    const pad = s * 0.06;
    const ix = x + pad, iy = y + pad, is = s - pad * 2;
    const col = COLORS[colorI].hex;
    cx.save();
    cx.lineJoin = 'round';
    cx.lineCap = 'round';
    if (id === 'crayon') {
      const spr = toolSprite(['fdToolCrayon', 'fdToolCrayonGold', 'fdToolCrayon2']);
      if (!drawSpriteFit(cx, spr, ix, iy, is, is)) {
        drawCrayonLift(cx, ix + is * 0.18, iy + is * 0.04, is * 0.64, is * 0.92, col, on);
      } else {
        // Current-color tip chip so the painted crayon still shows her pick
        drawPaintBlob(cx, ix + is * 0.78, iy + is * 0.18, is * 0.12, col, 1);
      }
    } else if (id === 'marker') {
      // Fat painted marker — barrel, soft highlight, felt tip
      const bx = ix + is * 0.28, by = iy + is * 0.08, bw = is * 0.44, bh = is * 0.78;
      const g = cx.createLinearGradient(bx, by, bx + bw, by);
      g.addColorStop(0, shadeHex(col, -45));
      g.addColorStop(0.35, shadeHex(col, 35));
      g.addColorStop(0.7, col);
      g.addColorStop(1, shadeHex(col, -30));
      cx.fillStyle = g;
      rbox(cx, bx, by + is * 0.2, bw, bh - is * 0.2, 5); cx.fill();
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 2; cx.stroke();
      // Cap with seam
      const cg = cx.createLinearGradient(bx - 3, by, bx + bw + 3, by + is * 0.22);
      cg.addColorStop(0, shadeHex(col, 20)); cg.addColorStop(1, shadeHex(col, -50));
      cx.fillStyle = cg;
      rbox(cx, bx - 3, by, bw + 6, is * 0.22, 4); cx.fill(); cx.stroke();
      cx.strokeStyle = 'rgba(40,20,8,0.35)'; cx.lineWidth = 1;
      cx.beginPath(); cx.moveTo(bx - 1, by + is * 0.11); cx.lineTo(bx + bw + 1, by + is * 0.11); cx.stroke();
      // Felt tip
      cx.fillStyle = shadeHex(col, -15);
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.6;
      cx.beginPath();
      cx.moveTo(bx + 4, by + is * 0.2);
      cx.lineTo(bx + bw * 0.5, by + 1);
      cx.lineTo(bx + bw - 4, by + is * 0.2);
      cx.closePath(); cx.fill(); cx.stroke();
      cx.fillStyle = 'rgba(255,255,255,0.4)';
      cx.fillRect(bx + 5, by + is * 0.32, 4, bh * 0.4);
      // Speckle grain
      cx.globalAlpha = 0.2;
      cx.drawImage(ensureGrain(), bx, by + is * 0.22, bw, bh * 0.55);
      cx.globalAlpha = 1;
    } else if (id === 'brush') {
      // Storybook paintbrush — tapered wood handle, brass ferrule, wet bristles
      const hx = ix + is * 0.4, hy = iy + is * 0.4, hw = is * 0.2, hh = is * 0.5;
      const hg = cx.createLinearGradient(hx, hy, hx + hw, hy + hh);
      hg.addColorStop(0, '#e0b878'); hg.addColorStop(0.5, '#a06830'); hg.addColorStop(1, '#5a3010');
      cx.fillStyle = hg;
      cx.beginPath();
      cx.moveTo(hx + hw * 0.2, hy);
      cx.lineTo(hx + hw * 0.8, hy);
      cx.lineTo(hx + hw, hy + hh);
      cx.lineTo(hx, hy + hh);
      cx.closePath(); cx.fill();
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.8; cx.stroke();
      // Ferrule bands
      cx.fillStyle = '#d4b878';
      rbox(cx, hx - 3, hy - 4, hw + 6, 10, 2); cx.fill(); cx.stroke();
      cx.strokeStyle = 'rgba(80,50,10,0.45)';
      cx.beginPath(); cx.moveTo(hx - 2, hy + 1); cx.lineTo(hx + hw + 2, hy + 1); cx.stroke();
      // Wet bristle tuft with pigment drip
      const tip = col;
      const tg = cx.createRadialGradient(ix + is * 0.5, iy + is * 0.18, 1, ix + is * 0.5, iy + is * 0.28, is * 0.32);
      tg.addColorStop(0, '#fff6e0');
      tg.addColorStop(0.35, shadeHex(tip, 25));
      tg.addColorStop(0.75, tip);
      tg.addColorStop(1, shadeHex(tip, -45));
      cx.fillStyle = tg;
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.8;
      cx.beginPath();
      cx.moveTo(ix + is * 0.26, iy + is * 0.4);
      cx.bezierCurveTo(ix + is * 0.3, iy + is * 0.08, ix + is * 0.7, iy + is * 0.08, ix + is * 0.74, iy + is * 0.4);
      cx.quadraticCurveTo(ix + is * 0.55, iy + is * 0.5, ix + is * 0.26, iy + is * 0.4);
      cx.fill(); cx.stroke();
      cx.fillStyle = shadeHex(tip, -20);
      cx.beginPath();
      cx.ellipse(ix + is * 0.5, iy + is * 0.42, is * 0.07, is * 0.05, 0, 0, 7);
      cx.fill();
    } else if (id === 'glitter') {
      const spr = toolSprite(['fdToolGlitter', 'fdToolCrayonStars']);
      if (drawSpriteFit(cx, spr, ix, iy, is, is)) { cx.restore(); return; }
      // Painted glitter wand — tapered stick, gem, spark trails
      const sg = cx.createLinearGradient(ix + is * 0.2, iy + is * 0.8, ix + is * 0.65, iy + is * 0.2);
      sg.addColorStop(0, '#6a3810'); sg.addColorStop(0.5, '#c08848'); sg.addColorStop(1, '#8a5020');
      cx.strokeStyle = sg;
      cx.lineWidth = Math.max(4, is * 0.12);
      cx.beginPath();
      cx.moveTo(ix + is * 0.22, iy + is * 0.82);
      cx.quadraticCurveTo(ix + is * 0.4, iy + is * 0.55, ix + is * 0.58, iy + is * 0.3);
      cx.stroke();
      cx.strokeStyle = 'rgba(255,230,160,0.35)';
      cx.lineWidth = Math.max(1.5, is * 0.04);
      cx.beginPath();
      cx.moveTo(ix + is * 0.26, iy + is * 0.78);
      cx.lineTo(ix + is * 0.55, iy + is * 0.34);
      cx.stroke();
      const jx = ix + is * 0.68, jy = iy + is * 0.2;
      const jg = cx.createRadialGradient(jx - 2, jy - 2, 1, jx, jy, is * 0.2);
      jg.addColorStop(0, '#fff8d0');
      jg.addColorStop(0.35, '#ff8ec8');
      jg.addColorStop(0.7, '#EC407A');
      jg.addColorStop(1, '#6a1b9a');
      cx.fillStyle = jg;
      cx.beginPath();
      // Faceted gem (not a flat circle)
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + k * Math.PI / 3;
        const r = is * (k % 2 ? 0.14 : 0.2);
        const px = jx + Math.cos(a) * r, py = jy + Math.sin(a) * r;
        if (k === 0) cx.moveTo(px, py); else cx.lineTo(px, py);
      }
      cx.closePath(); cx.fill();
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.6; cx.stroke();
      [[0.38, 0.12], [0.86, 0.28], [0.5, 0.38], [0.78, 0.08], [0.9, 0.16]].forEach(([px, py], k) => {
        const sx = ix + is * px, sy = iy + is * py, r = 1.8 + (k % 3);
        cx.fillStyle = k % 2 ? '#FFE082' : '#FFF8E7';
        cx.beginPath();
        cx.moveTo(sx, sy - r);
        cx.lineTo(sx + r * 0.3, sy - r * 0.3); cx.lineTo(sx + r, sy);
        cx.lineTo(sx + r * 0.3, sy + r * 0.3); cx.lineTo(sx, sy + r);
        cx.lineTo(sx - r * 0.3, sy + r * 0.3); cx.lineTo(sx - r, sy);
        cx.lineTo(sx - r * 0.3, sy - r * 0.3);
        cx.closePath(); cx.fill();
      });
    } else if (id === 'rainbow') {
      const spr = toolSprite(['fdToolRainbow']);
      if (drawSpriteFit(cx, spr, ix, iy, is, is)) { cx.restore(); return; }
      // Thick painted rainbow crayon with visible wax bands wrapping the stick
      drawCrayonLift(cx, ix + is * 0.18, iy + is * 0.06, is * 0.64, is * 0.88, '#FDD835', on);
      const bands = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA'];
      cx.save();
      cx.beginPath();
      rbox(cx, ix + is * 0.26, iy + is * 0.4, is * 0.48, is * 0.42, 3); cx.clip();
      bands.forEach((c, k) => {
        const yy = iy + is * (0.4 + k * 0.07);
        const bg = cx.createLinearGradient(ix + is * 0.26, yy, ix + is * 0.74, yy);
        bg.addColorStop(0, shadeHex(c, -25));
        bg.addColorStop(0.4, shadeHex(c, 20));
        bg.addColorStop(1, shadeHex(c, -15));
        cx.fillStyle = bg;
        cx.fillRect(ix + is * 0.26, yy, is * 0.48, is * 0.065);
      });
      cx.restore();
    } else if (id === 'eraser') {
      // Chunky painted rubber eraser with wood sleeve + soft bevel
      const eg = cx.createLinearGradient(ix + is * 0.15, iy + is * 0.2, ix + is * 0.85, iy + is * 0.75);
      eg.addColorStop(0, '#ffe0ea');
      eg.addColorStop(0.4, '#F48FB1');
      eg.addColorStop(0.75, '#e06090');
      eg.addColorStop(1, '#a03860');
      cx.fillStyle = eg;
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(ix + is * 0.14, iy + is * 0.48);
      cx.lineTo(ix + is * 0.48, iy + is * 0.16);
      cx.lineTo(ix + is * 0.86, iy + is * 0.36);
      cx.lineTo(ix + is * 0.52, iy + is * 0.78);
      cx.closePath();
      cx.fill(); cx.stroke();
      // Wood sleeve
      const wg = cx.createLinearGradient(ix + is * 0.1, iy + is * 0.45, ix + is * 0.5, iy + is * 0.8);
      wg.addColorStop(0, '#e0b878'); wg.addColorStop(1, '#7a4820');
      cx.fillStyle = wg;
      cx.beginPath();
      cx.moveTo(ix + is * 0.14, iy + is * 0.48);
      cx.lineTo(ix + is * 0.52, iy + is * 0.78);
      cx.lineTo(ix + is * 0.44, iy + is * 0.86);
      cx.lineTo(ix + is * 0.06, iy + is * 0.56);
      cx.closePath();
      cx.fill(); cx.stroke();
      // Soft rubber sheen
      cx.fillStyle = 'rgba(255,255,255,0.4)';
      cx.beginPath();
      cx.moveTo(ix + is * 0.28, iy + is * 0.42);
      cx.lineTo(ix + is * 0.48, iy + is * 0.26);
      cx.lineTo(ix + is * 0.54, iy + is * 0.3);
      cx.lineTo(ix + is * 0.34, iy + is * 0.46);
      cx.closePath(); cx.fill();
      cx.globalAlpha = 0.15;
      cx.drawImage(ensureGrain(), ix + is * 0.2, iy + is * 0.25, is * 0.5, is * 0.4);
      cx.globalAlpha = 1;
    } else if (id === 'move') {
      // Twin carved scroll arrows on a little parchment oval
      cx.fillStyle = 'rgba(240, 220, 180, 0.35)';
      cx.beginPath();
      cx.ellipse(ix + is * 0.5, iy + is * 0.52, is * 0.4, is * 0.28, 0, 0, 7);
      cx.fill();
      drawPaintedArrow(cx, ix - 2, iy + is * 0.2, is * 0.55, -1);
      drawPaintedArrow(cx, ix + is * 0.42, iy + is * 0.2, is * 0.55, 1);
    }
    cx.restore();
  }

  function drawPaintBlob(cx, cx0, cy0, r, hex, on) {
    const g = cx.createRadialGradient(cx0 - r * 0.3, cy0 - r * 0.35, 1, cx0, cy0, r);
    g.addColorStop(0, shadeHex(hex, 40));
    g.addColorStop(0.55, hex);
    g.addColorStop(1, shadeHex(hex, -35));
    cx.fillStyle = g;
    cx.beginPath();
    cx.moveTo(cx0 + r * 0.9, cy0);
    cx.bezierCurveTo(cx0 + r, cy0 - r * 0.7, cx0 + r * 0.3, cy0 - r * 1.05, cx0, cy0 - r * 0.85);
    cx.bezierCurveTo(cx0 - r * 0.4, cy0 - r * 1.1, cx0 - r * 1.05, cy0 - r * 0.4, cx0 - r * 0.9, cy0);
    cx.bezierCurveTo(cx0 - r * 1.05, cy0 + r * 0.55, cx0 - r * 0.35, cy0 + r * 0.95, cx0, cy0 + r * 0.8);
    cx.bezierCurveTo(cx0 + r * 0.4, cy0 + r * 1.0, cx0 + r * 1.0, cy0 + r * 0.45, cx0 + r * 0.9, cy0);
    cx.closePath();
    cx.fill();
    cx.strokeStyle = '#2e1808';
    cx.lineWidth = on ? 2.4 : 1.6;
    cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.35)';
    cx.beginPath();
    cx.ellipse(cx0 - r * 0.25, cy0 - r * 0.35, r * 0.28, r * 0.16, -0.4, 0, 7);
    cx.fill();
  }

  function drawMinimap(cx, vp) {
    // Fade in only while / just after scrolling — never a big empty box
    hits.minimap = null;
    if (!didScroll || minimapShowT <= 0) return;
    const alpha = Math.min(1, minimapShowT / 0.35);
    const trayReserve = vp.tray ? (vp.tray.side ? 8 : vp.tray.h + 6) : 8;
    const mw = 56, mh = 80;
    const mx = vp.x + 8;
    const my = vp.y + vp.h - trayReserve - mh - 6;
    cx.save();
    cx.globalAlpha = alpha;
    drawParchmentPlate(cx, mx, my, mw, mh, 6);
    const pad = 6;
    const ix = mx + pad, iy = my + pad, iw = mw - pad * 2, ih = mh - pad * 2;
    cx.save();
    rbox(cx, ix, iy, iw, ih, 2); cx.clip();
    // Parchment wash first so empty paper never reads as a blank white box
    const parch = cx.createLinearGradient(ix, iy, ix, iy + ih);
    parch.addColorStop(0, '#f0dcb6');
    parch.addColorStop(0.5, '#e8cda0');
    parch.addColorStop(1, '#d9b888');
    cx.fillStyle = parch;
    cx.fillRect(ix, iy, iw, ih);
    // Soft paper tint only for non-cream sheets — cream/white keep parchment look
    if (paperI > 1) {
      cx.globalAlpha = alpha * 0.55;
      cx.fillStyle = PAPERS[paperI].hex;
      cx.fillRect(ix, iy, iw, ih);
      cx.globalAlpha = alpha;
    }
    if (paper) {
      cx.save();
      // Transparent ink sheet: source-over so crayons/stickers read as a real thumbnail
      cx.globalCompositeOperation = 'source-over';
      cx.globalAlpha = alpha * 0.95;
      cx.imageSmoothingEnabled = true;
      cx.drawImage(paper, 0, 0, paper.width, paper.height, ix, iy, iw, ih);
      cx.restore();
      cx.globalAlpha = alpha;
      stickers.forEach((s) => {
        const Assets = window.Assets;
        const img = Assets && (Assets.get(s.key) || (s.alt && Assets.get(s.alt)));
        if (!img || !img.width) return;
        const sx = ix + (s.x / paperCss.w) * iw;
        const sy = iy + (s.y / paperCss.h) * ih;
        const hh = Math.max(3, (s.s / paperCss.h) * ih);
        const ww = hh * (img.width / img.height);
        cx.drawImage(img, sx - ww / 2, sy - hh / 2, ww, hh);
      });
    }
    cx.strokeStyle = 'rgba(100, 70, 35, 0.22)';
    cx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const gy = iy + 5 + i * ((ih - 8) / 4);
      cx.beginPath(); cx.moveTo(ix + 2, gy); cx.lineTo(ix + iw - 2, gy + (i % 2 ? 1 : -1)); cx.stroke();
    }
    cx.restore();
    const visW = vp.w, visH = Math.max(40, vp.h - (vp.tray && !vp.tray.side ? vp.tray.h : 0));
    const rx = ix + (pan.x / paperCss.w) * iw;
    const ry = iy + (pan.y / paperCss.h) * ih;
    const rw = Math.max(6, (visW / paperCss.w) * iw);
    const rh = Math.max(6, (visH / paperCss.h) * ih);
    cx.strokeStyle = '#E07820';
    cx.lineWidth = 2;
    rbox(cx, rx, ry, rw, rh, 1.5); cx.stroke();
    cx.fillStyle = 'rgba(224,120,32,0.2)';
    rbox(cx, rx, ry, rw, rh, 1.5); cx.fill();
    cx.restore();
    hits.minimap = { x: mx, y: my, w: mw, h: mh };
  }

  /** Tiny painted ornate picture-frame for My Art (not a plain brown box). */
  function drawFrameGlyph(cx, x, y, s) {
    cx.save();
    // Outer carved molding with bowed sides
    const g = cx.createLinearGradient(x, y, x + s, y + s);
    g.addColorStop(0, '#e2c090');
    g.addColorStop(0.45, '#b07840');
    g.addColorStop(1, '#6a3814');
    cx.fillStyle = g;
    cx.strokeStyle = '#2a1608';
    cx.lineWidth = 1.5;
    cx.beginPath();
    const n = Math.max(2, s * 0.08);
    cx.moveTo(x + n, y + 1);
    cx.quadraticCurveTo(x + s * 0.5, y - 2, x + s - n, y + 1);
    cx.quadraticCurveTo(x + s + 1.5, y + s * 0.5, x + s - n, y + s - 1);
    cx.quadraticCurveTo(x + s * 0.5, y + s + 2, x + n, y + s - 1);
    cx.quadraticCurveTo(x - 1.5, y + s * 0.5, x + n, y + 1);
    cx.closePath();
    cx.fill(); cx.stroke();
    // Gold inner lip
    cx.strokeStyle = '#ebc24e';
    cx.lineWidth = Math.max(1.2, s * 0.06);
    rbox(cx, x + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72, 2); cx.stroke();
    // Cream mat + mini meadow picture
    cx.fillStyle = '#fff6e4';
    rbox(cx, x + s * 0.2, y + s * 0.2, s * 0.6, s * 0.6, 1.5); cx.fill();
    cx.fillStyle = '#6a9e4a';
    cx.beginPath();
    cx.moveTo(x + s * 0.24, y + s * 0.72);
    cx.lineTo(x + s * 0.42, y + s * 0.48);
    cx.lineTo(x + s * 0.55, y + s * 0.58);
    cx.lineTo(x + s * 0.76, y + s * 0.34);
    cx.lineTo(x + s * 0.76, y + s * 0.72);
    cx.closePath();
    cx.fill();
    cx.fillStyle = '#e07820';
    cx.beginPath();
    cx.arc(x + s * 0.62, y + s * 0.38, s * 0.07, 0, Math.PI * 2);
    cx.fill();
    // Daisy corner pins
    [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]].forEach(([ux, uy]) => {
      cx.fillStyle = '#fff8e8';
      cx.beginPath(); cx.arc(x + s * ux, y + s * uy, Math.max(1.4, s * 0.05), 0, 7); cx.fill();
      cx.fillStyle = '#f0c040';
      cx.beginPath(); cx.arc(x + s * ux, y + s * uy, Math.max(0.7, s * 0.025), 0, 7); cx.fill();
    });
    cx.restore();
  }

  /** Bold outlined chip label — dark letters + cream halo for wood chips. */
  function drawChipLabel(cx, text, x, y, fs) {
    cx.font = '700 ' + fs + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    cx.miterLimit = 2;
    // Thinner halo so wide words don't visually spill past the wood edge
    cx.strokeStyle = 'rgba(255, 246, 225, 0.92)';
    cx.lineWidth = Math.max(1.6, Math.min(2.2, fs * 0.16));
    cx.strokeText(text, x, y);
    cx.fillStyle = '#1e1208';
    cx.fillText(text, x, y);
  }

  /** Ted 235/236: painted scene objects for tray actions (crayon box, paper pad, palette, frame, page, Done sign). */
  function drawActionScene(cx, id, x, y, w, h, on) {
    const cx0 = x + w / 2, cy0 = y + h * 0.32;
    const s = Math.min(w * 0.9, h * 0.82);
    cx.save();
    if (on) {
      cx.fillStyle = 'rgba(255, 200, 80, 0.22)';
      cx.beginPath();
      cx.ellipse(cx0, cy0 + s * 0.12, s * 0.55, s * 0.34, 0, 0, 7);
      cx.fill();
    }
    if (id === 'stickers') {
      // Open crayon tin with crayons + daisy sticker peeking (object, not a wood button)
      const bx = cx0 - s * 0.38, by = cy0 - s * 0.08, bw = s * 0.76, bh = s * 0.42;
      const lid = cx.createLinearGradient(bx, by - s * 0.32, bx, by);
      lid.addColorStop(0, '#f6d090'); lid.addColorStop(1, '#c88840');
      cx.fillStyle = lid; cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.5;
      cx.beginPath();
      cx.ellipse(cx0, by - s * 0.02, bw * 0.5, bh * 0.42, 0, Math.PI, 0);
      cx.lineTo(bx + bw, by); cx.lineTo(bx, by); cx.closePath();
      cx.fill(); cx.stroke();
      const tin = cx.createLinearGradient(bx, by, bx, by + bh);
      tin.addColorStop(0, '#e8b868'); tin.addColorStop(1, '#8a5020');
      cx.fillStyle = tin;
      rbox(cx, bx, by, bw, bh, 4); cx.fill(); cx.stroke();
      // Crayon tips
      ['#e53935', '#43a047', '#1e88e5', '#fdd835'].forEach((c, i) => {
        const px = bx + bw * 0.18 + i * bw * 0.18;
        cx.fillStyle = c;
        cx.beginPath();
        cx.moveTo(px - 3, by + bh * 0.15);
        cx.lineTo(px + 3, by + bh * 0.15);
        cx.lineTo(px + 2, by + bh * 0.78);
        cx.lineTo(px - 2, by + bh * 0.78);
        cx.closePath(); cx.fill();
        cx.fillStyle = '#fff6e0';
        cx.beginPath(); cx.moveTo(px - 3, by + bh * 0.15); cx.lineTo(px, by + 2); cx.lineTo(px + 3, by + bh * 0.15); cx.fill();
      });
      // Daisy sticker floating above
      const dx = cx0 + s * 0.22, dy = cy0 - s * 0.28;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        cx.fillStyle = '#fff8e8';
        cx.beginPath();
        cx.ellipse(dx + Math.cos(a) * s * 0.12, dy + Math.sin(a) * s * 0.12, s * 0.07, s * 0.045, a, 0, 7);
        cx.fill();
      }
      cx.fillStyle = '#f0c040';
      cx.beginPath(); cx.arc(dx, dy, s * 0.06, 0, 7); cx.fill();
    } else if (id === 'paper') {
      // Storybook spiral sketch pad with wood cover + soft shadow (not flat clip-art)
      cx.fillStyle = 'rgba(40,22,8,0.18)';
      cx.beginPath();
      cx.ellipse(cx0 + s * 0.04, cy0 + s * 0.34, s * 0.36, s * 0.08, 0, 0, 7);
      cx.fill();
      const px = cx0 - s * 0.32, py = cy0 - s * 0.32, pw = s * 0.64, ph = s * 0.6;
      // Back pages
      [[0.07, 0.08, '#e8d4a8'], [0.035, 0.04, '#f2e4c0']].forEach(([ox, oy, fill]) => {
        cx.fillStyle = fill; cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.5;
        rbox(cx, px + s * ox, py + s * oy, pw, ph, 4); cx.fill(); cx.stroke();
      });
      // Top sheet
      cx.fillStyle = '#fffdf6';
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.6;
      rbox(cx, px, py, pw, ph, 4); cx.fill(); cx.stroke();
      // Wood spiral binder bar
      const bg = cx.createLinearGradient(px - 4, py, px + 6, py + ph);
      bg.addColorStop(0, '#d4a060'); bg.addColorStop(1, '#7a4218');
      cx.fillStyle = bg;
      rbox(cx, px - 5, py + 2, 10, ph - 4, 3); cx.fill();
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.3; cx.stroke();
      for (let i = 0; i < 5; i++) {
        const sy = py + ph * 0.14 + i * ph * 0.16;
        cx.fillStyle = '#c0c8d0';
        cx.beginPath(); cx.arc(px + 1, sy, 3.4, 0, 7); cx.fill();
        cx.strokeStyle = '#2e1808'; cx.lineWidth = 1; cx.stroke();
      }
      cx.strokeStyle = 'rgba(90,60,30,0.32)'; cx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const ly = py + ph * 0.32 + i * ph * 0.16;
        cx.beginPath(); cx.moveTo(px + pw * 0.22, ly); cx.lineTo(px + pw * 0.9, ly); cx.stroke();
      }
      // Tiny daisy doodle on the pad
      const dx = px + pw * 0.72, dy = py + ph * 0.28;
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4;
        cx.fillStyle = '#fff0c8';
        cx.beginPath();
        cx.ellipse(dx + Math.cos(a) * 5, dy + Math.sin(a) * 5, 3.2, 2, a, 0, 7);
        cx.fill();
      }
      cx.fillStyle = '#f0c040';
      cx.beginPath(); cx.arc(dx, dy, 2.2, 0, 7); cx.fill();
    } else if (id === 'colors') {
      // Kidney painter's palette + brush
      cx.fillStyle = '#e8c090';
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.7;
      cx.beginPath();
      cx.ellipse(cx0 - s * 0.06, cy0, s * 0.4, s * 0.28, -0.25, 0, 7);
      cx.fill(); cx.stroke();
      cx.beginPath();
      cx.arc(cx0 + s * 0.2, cy0 + s * 0.02, s * 0.1, 0, 7);
      cx.fillStyle = '#fff6e0'; cx.fill(); cx.stroke();
      ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#8e24aa'].forEach((c, i) => {
        const a = -1.0 + i * 0.48;
        cx.fillStyle = c;
        cx.beginPath();
        cx.arc(cx0 - s * 0.1 + Math.cos(a) * s * 0.2, cy0 + Math.sin(a) * s * 0.14, s * 0.065, 0, 7);
        cx.fill();
      });
      // Little brush resting on palette
      cx.strokeStyle = '#5a3418'; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(cx0 + s * 0.05, cy0 - s * 0.22); cx.lineTo(cx0 + s * 0.32, cy0 + s * 0.18); cx.stroke();
      cx.fillStyle = '#e53935';
      cx.beginPath(); cx.ellipse(cx0 + s * 0.05, cy0 - s * 0.22, s * 0.06, s * 0.04, -0.6, 0, 7); cx.fill();
    } else if (id === 'gallery') {
      drawFrameGlyph(cx, cx0 - s * 0.34, cy0 - s * 0.34, s * 0.68);
    } else if (id === 'new') {
      // Fresh blank page stack with folded corner + sparkle (dimensional, not flat clip-art)
      cx.fillStyle = 'rgba(40,22,8,0.16)';
      cx.beginPath();
      cx.ellipse(cx0 + s * 0.02, cy0 + s * 0.36, s * 0.3, s * 0.07, 0, 0, 7);
      cx.fill();
      const px = cx0 - s * 0.3, py = cy0 - s * 0.36, pw = s * 0.58, ph = s * 0.64;
      // Under-sheets
      cx.fillStyle = '#e8d4a8'; cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.4;
      rbox(cx, px + 5, py + 5, pw, ph, 3); cx.fill(); cx.stroke();
      cx.fillStyle = '#f4e6c4';
      rbox(cx, px + 2.5, py + 2.5, pw, ph, 3); cx.fill(); cx.stroke();
      // Top blank page with dog-ear
      cx.fillStyle = '#fffdf6';
      cx.strokeStyle = '#2e1808'; cx.lineWidth = 1.7;
      cx.beginPath();
      cx.moveTo(px, py); cx.lineTo(px + pw * 0.68, py); cx.lineTo(px + pw, py + ph * 0.3);
      cx.lineTo(px + pw, py + ph); cx.lineTo(px, py + ph); cx.closePath();
      cx.fill(); cx.stroke();
      const fold = cx.createLinearGradient(px + pw * 0.68, py, px + pw, py + ph * 0.3);
      fold.addColorStop(0, '#fff8e8'); fold.addColorStop(1, '#e0c090');
      cx.fillStyle = fold;
      cx.beginPath();
      cx.moveTo(px + pw * 0.68, py); cx.lineTo(px + pw, py + ph * 0.3); cx.lineTo(px + pw * 0.68, py + ph * 0.3);
      cx.closePath(); cx.fill(); cx.stroke();
      // Sparkle
      cx.fillStyle = '#f0c040';
      cx.beginPath();
      cx.moveTo(cx0 + s * 0.26, cy0 - s * 0.34);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 0.4;
        const r = i % 2 ? s * 0.055 : s * 0.12;
        cx.lineTo(cx0 + s * 0.26 + Math.cos(a) * r, cy0 - s * 0.34 + Math.sin(a) * r);
      }
      cx.closePath(); cx.fill();
    } else if (id === 'done') {
      // Compact Done plaque — daisy + visible "Done" (phone chips are too narrow for hang-sign text)
      const px = x + 2, py = y + 3, pw = w - 4, ph = h - 6;
      const g = cx.createLinearGradient(px, py, px + pw, py + ph);
      g.addColorStop(0, '#e8d0a0');
      g.addColorStop(0.45, '#c09050');
      g.addColorStop(1, '#8a5528');
      cx.fillStyle = g;
      cx.strokeStyle = '#2e1808';
      cx.lineWidth = 1.8;
      cx.beginPath();
      const notch = Math.max(5, pw * 0.08);
      cx.moveTo(px + notch, py + 2);
      cx.quadraticCurveTo(px + pw * 0.5, py - 2, px + pw - notch, py + 2);
      cx.quadraticCurveTo(px + pw + 1, py + ph * 0.5, px + pw - notch, py + ph - 2);
      cx.quadraticCurveTo(px + pw * 0.5, py + ph + 3, px + notch, py + ph - 2);
      cx.quadraticCurveTo(px - 1, py + ph * 0.5, px + notch, py + 2);
      cx.closePath();
      cx.fill(); cx.stroke();
      if (on) {
        cx.fillStyle = 'rgba(120, 190, 70, 0.28)';
        cx.fill();
      }
      const daisyR = Math.min(10, ph * 0.28, pw * 0.18);
      const dx = px + Math.max(10, daisyR + 4);
      const dy = py + ph / 2;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        cx.fillStyle = '#fff8e8';
        cx.beginPath();
        cx.ellipse(dx + Math.cos(a) * daisyR * 0.7, dy + Math.sin(a) * daisyR * 0.7, daisyR * 0.45, daisyR * 0.28, a, 0, 7);
        cx.fill();
      }
      cx.fillStyle = '#f0c040';
      cx.beginPath(); cx.arc(dx, dy, daisyR * 0.35, 0, 7); cx.fill();
      const textX = (dx + daisyR + 2 + px + pw - 4) / 2;
      const maxFs = Math.max(11, Math.min(16, ph * 0.48));
      let fs = maxFs;
      cx.font = '800 ' + fs + 'px Fredoka, system-ui, sans-serif';
      const room = Math.max(18, px + pw - 4 - (dx + daisyR + 2));
      while (fs > 10 && cx.measureText('Done').width > room) {
        fs -= 0.5;
        cx.font = '800 ' + fs + 'px Fredoka, system-ui, sans-serif';
      }
      cx.fillStyle = '#1e1208';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText('Done', textX, dy + 0.5);
      cx.restore();
      return true;
    }
    cx.restore();
    return false;
  }

  function drawActionChip(cx, a, bx, by, aw, rowH) {
    const on = drawer === a.id || (a.id === 'gallery' && galleryOpen) || (a.id === 'colors' && drawer === 'colors');
    const labeled = drawActionScene(cx, a.id, bx, by, aw, rowH, on);
    if (!labeled) {
      let label = a.label;
      if (a.id === 'stickers' && aw < 68) label = 'Sticker';
      if (a.id === 'gallery' && aw < 58) label = 'Art';
      let fs = Math.min(aw < 70 ? 11 : 12.5, Math.max(9, rowH * 0.26));
      const maxW = Math.max(10, aw - 8);
      const fits = () => {
        cx.font = '700 ' + fs + 'px Fredoka, system-ui, sans-serif';
        const halo = Math.max(1.6, Math.min(2.2, fs * 0.16));
        return cx.measureText(label).width + halo * 2 <= maxW;
      };
      while (fs > 8 && !fits()) fs -= 0.5;
      if (a.id === 'stickers' && !fits()) {
        label = 'Sticker';
        while (fs > 8 && !fits()) fs -= 0.5;
      }
      // Label under the painted object so it never reads as a boxed button
      drawChipLabel(cx, label, bx + aw / 2, by + rowH - Math.max(8, rowH * 0.18), fs);
    }
    hits.actions.push({ id: a.id, x: bx, y: by, w: aw, h: rowH });
  }

  function drawTray(cx, vp) {
    const T = vp.tray;
    hits.tray = T;
    cx.save();
    drawWoodPlate(cx, T.x, T.y, T.w, T.h, T.side ? 10 : 12, 'rgba(90, 140, 70, 0.08)');

    const tuck = T.side
      ? { x: trayOpen ? T.x - 32 : T.x + 5, y: T.y + T.h / 2 - 20, w: 34, h: 40 } // open: beside the tray, so it never sits on Undo
      : { x: T.x + T.w / 2 - 28, y: T.y + 3, w: 56, h: 26 };
    drawParchmentPlate(cx, tuck.x, tuck.y, tuck.w, tuck.h, 7);
    cx.fillStyle = '#5a3418';
    cx.beginPath();
    if (T.side) {
      const open = trayOpen;
      const cx0 = tuck.x + tuck.w * 0.55, cy0 = tuck.y + tuck.h / 2;
      if (open) {
        cx.moveTo(cx0 - 6, cy0); cx.lineTo(cx0 + 6, cy0 - 9); cx.lineTo(cx0 + 6, cy0 + 9);
      } else {
        cx.moveTo(cx0 + 6, cy0); cx.lineTo(cx0 - 6, cy0 - 9); cx.lineTo(cx0 - 6, cy0 + 9);
      }
    } else if (trayOpen) {
      cx.moveTo(tuck.x + tuck.w / 2, tuck.y + tuck.h * 0.68);
      cx.lineTo(tuck.x + tuck.w * 0.28, tuck.y + tuck.h * 0.38);
      cx.lineTo(tuck.x + tuck.w * 0.72, tuck.y + tuck.h * 0.38);
    } else {
      cx.moveTo(tuck.x + tuck.w / 2, tuck.y + tuck.h * 0.32);
      cx.lineTo(tuck.x + tuck.w * 0.28, tuck.y + tuck.h * 0.62);
      cx.lineTo(tuck.x + tuck.w * 0.72, tuck.y + tuck.h * 0.62);
    }
    cx.closePath();
    cx.fill();
    hits.tuck = tuck;
    if (!trayOpen) { cx.restore(); return; }

    hits.tools = [];
    hits.sizes = [];
    hits.actions = [];
    hits.crayons = [];

    const ACTIONS = [
      { id: 'stickers', label: 'Stickers' },
      { id: 'paper', label: 'Paper' },
      { id: 'colors', label: 'Colors' },
      { id: 'gallery', label: 'My Art', frame: 1 },
      { id: 'new', label: 'New' },
      { id: 'done', label: 'Done' }
    ];

    const TOOLS = toolsNow();
    if (tool === 'glitter' || tool === 'rainbow') {
      if (!hasSpecialCrayons()) tool = 'crayon';
    }
    if (T.low) {
      const c = 48, x0 = T.x + 8, gap = 3, at = (i) => ({ x: x0 + (i % 4) * (c + gap), y: T.y + 8 + ((i / 4) | 0) * (c + gap), w: c, h: c });
      TOOLS.forEach((id, i) => {
        const b = at(i), on = tool === id;
        drawToolGlow(cx, b.x, b.y, c, c, on);
        drawPaintedTool(cx, id, b.x, b.y, c, on);
        hits.tools.push(Object.assign({ id }, b));
      });
      ['undo', 'redo'].forEach((id, i) => {
        const b = i ? at(11) : at(7);
        cx.globalAlpha = (i ? redoStack : undoStack).length ? 1 : 0.4;
        drawPaintedArrow(cx, b.x, b.y, c, i ? 1 : -1);
        cx.globalAlpha = 1;
        hits[id] = b;
      });
      SIZES.forEach((_, i) => {
        const b = at(8 + i), on = sizeI === i;
        drawPaintBlob(cx, b.x + c / 2, b.y + c / 2, 7 + i * 3.6, on ? COLORS[colorI].hex : '#b8956a', on);
        hits.sizes.push(Object.assign({ i }, b));
      });
      ACTIONS.forEach((a, i) => {
        const w = (T.w - 12 - gap * 2) / 3, top = 8 + 3 * (c + gap), h = Math.max(48, Math.min(56, (T.h - top - 7 - gap) / 2));
        drawActionChip(cx, a, T.x + 6 + (i % 3) * (w + gap), T.y + top + ((i / 3) | 0) * (h + gap), w, h);
      });
    } else if (T.side) {
      // Landscape: ~1.5× tools (≥72 when tray is wide enough), still ≥48 tap
      let y = T.y + 10;
      const toolW = Math.max(56, Math.min(78, (T.w - 20) / 2));
      TOOLS.forEach((id, i) => {
        const bx = T.x + 6 + (i % 2) * (toolW + 4);
        const by = y + ((i / 2) | 0) * (toolW + 4);
        const on = tool === id;
        drawToolGlow(cx, bx, by, toolW, toolW, on);
        drawPaintedTool(cx, id, bx, by, toolW, on);
        hits.tools.push({ id, x: bx, y: by, w: toolW, h: toolW });
      });
      y += Math.ceil(TOOLS.length / 2) * (toolW + 4) + 4;
      SIZES.forEach((_, i) => {
        const bx = T.x + 10 + i * 38, by = y, on = sizeI === i;
        drawPaintBlob(cx, bx + 16, by + 16, 7 + i * 3.4, on ? COLORS[colorI].hex : '#b8956a', on);
        hits.sizes.push({ i, x: bx, y: by, w: 34, h: 34 });
      });
      y += 38;
      [['undo', -1], ['redo', 1]].forEach(([id, dir], i) => {
        const bx = T.x + 8 + i * 56, by = y;
        const disabled = id === 'undo' ? !undoStack.length : !redoStack.length;
        cx.globalAlpha = disabled ? 0.4 : 1;
        drawPaintedArrow(cx, bx, by, 52, dir);
        cx.globalAlpha = 1;
        hits[id] = { x: bx, y: by, w: 52, h: 52 };
      });
      y += 56;
      ACTIONS.forEach((a, i) => {
        const step = Math.max(48, Math.min(58, (T.y + T.h - 6 - y) / ACTIONS.length));
        drawActionChip(cx, a, T.x + 8, y + i * step, T.w - 16, step - 3);
      });
    } else {
      // Portrait / tablet: ~1.5× tools spread across tray; Haven ~130px (phone LEFT, tablet RIGHT).
      // Haven is never shrunk or dropped to make room.
      // Phone: Haven stands at left with feet on the tray lip (body above tools) so the tool row
      // can use the full tray width. Tablet: right strip reserved beside the tools.
      const big = !!T.big || view.W >= 700;
      // from Ted: Haven approved size, fully on screen — pencil never clipped at left
      const havenW = big ? Math.min(176, Math.max(150, T.w * 0.19)) : Math.min(128, Math.max(112, T.w * 0.30));
      const usableW = big ? (T.w - havenW) : T.w;
      const usableX = T.x;
      if (big) {
        hits.havenPad = {
          x: T.x + usableW + 2,
          y: T.y + 2,
          w: havenW - 4,
          h: T.h - 6,
          side: 'right',
          wantH: 150
        };
      } else {
        // Feet on the tray lip — body rises into the paper; inset so pencil stays on-screen
        hits.havenPad = {
          x: Math.max(10, T.x + 10),
          y: T.y - 118,
          w: havenW,
          h: 126,
          side: 'left',
          wantH: 138
        };
      }
      const topPad = big ? 16 : 14;
      const actH = big ? 72 : 58;
      const midH = big ? 40 : 36;
      const bottomPad = 5;
      const yAct = T.y + T.h - bottomPad - actH;
      const yMid = yAct - 5 - midH;
      // ~1.5× prior ~54–60px → aim ~80–90px, spread across usable tray
      const toolRowH = Math.max(72, Math.min(big ? 94 : 82, yMid - (T.y + topPad) - 4));
      const y1 = T.y + topPad;
      const pad = big ? 6 : 10;
      const idealTool = toolRowH; // square tools matching the row height
      let toolGap = Math.max(6, Math.min(big ? 18 : 12, (usableW - pad * 2 - idealTool * TOOLS.length) / Math.max(1, TOOLS.length - 1)));
      let toolW = Math.min(toolRowH, (usableW - pad * 2 - toolGap * (TOOLS.length - 1)) / TOOLS.length);
      toolW = Math.max(48, toolW);
      // Prefer drawing at row height when width is close (phone full-bleed row)
      const drawS = Math.max(toolW, Math.min(toolRowH, toolW + 8));
      const toolsW = TOOLS.length * toolW + toolGap * (TOOLS.length - 1);
      let x0 = usableX + Math.max(pad, (usableW - toolsW) / 2);

      TOOLS.forEach((id, i) => {
        const bx = x0 + i * (toolW + toolGap);
        const on = tool === id;
        const hitW = Math.max(48, toolW);
        const hitH = Math.max(48, toolRowH);
        drawToolGlow(cx, bx, y1, toolW, toolRowH, on);
        drawPaintedTool(cx, id, bx + (toolW - drawS) / 2, y1 + (toolRowH - drawS) / 2, drawS, on);
        hits.tools.push({ id, x: bx - (hitW - toolW) / 2, y: y1, w: hitW, h: hitH });
      });

      // Mid row: sizes + undo/redo (painted arrows)
      const blobSlot = big ? 40 : 36;
      const arrowW = 56;
      const midGap = 10;
      const midW = SIZES.length * blobSlot + midGap + 2 * (arrowW + 4);
      let mx0 = usableX + Math.max(pad, (usableW - midW) / 2);
      SIZES.forEach((_, i) => {
        const bx = mx0 + i * blobSlot, on = sizeI === i;
        drawPaintBlob(cx, bx + blobSlot / 2, yMid + midH / 2, 6 + i * 3.4, on ? COLORS[colorI].hex : '#b8956a', on);
        hits.sizes.push({ i, x: bx, y: yMid, w: blobSlot, h: Math.max(midH, 48) });
      });
      mx0 += SIZES.length * blobSlot + midGap;
      [['undo', -1], ['redo', 1]].forEach(([id, dir], i) => {
        const bx = mx0 + i * (arrowW + 4);
        const disabled = id === 'undo' ? !undoStack.length : !redoStack.length;
        cx.globalAlpha = disabled ? 0.4 : 1;
        drawPaintedArrow(cx, bx, yMid + (midH - arrowW) / 2, arrowW, dir);
        cx.globalAlpha = 1;
        hits[id] = { x: bx, y: yMid, w: arrowW, h: Math.max(midH, arrowW) };
      });

      // Actions: give Done a bit more width on phone so "Done" isn't clipped
      const actGap = big ? 8 : 3;
      const actPad = big ? 4 : 4;
      const baseAw = Math.max(48, (usableW - actPad * 2 - actGap * (ACTIONS.length - 1)) / ACTIONS.length);
      const doneExtra = big ? 0 : Math.min(18, Math.max(0, usableW - actPad * 2 - actGap * (ACTIONS.length - 1) - baseAw * ACTIONS.length));
      let xAct = usableX + actPad;
      ACTIONS.forEach((a, i) => {
        const aw = a.id === 'done' ? baseAw + doneExtra : baseAw;
        // On phone, shrink non-done slightly if we stole width for Done
        const adj = (!big && a.id !== 'done' && doneExtra > 0)
          ? baseAw - doneExtra / Math.max(1, ACTIONS.length - 1)
          : aw;
        const wChip = a.id === 'done' ? baseAw + doneExtra : Math.max(48, adj);
        drawActionChip(cx, a, xAct, yAct, wChip, actH);
        xAct += wChip + actGap;
      });
    }
    cx.restore();
  }

  function drawDrawer(cx, vp) {
    if (!drawer && !galleryOpen) return;
    const kind = galleryOpen ? 'gallery' : drawer;
    const bw = Math.min(view.W - 24, kind === 'colors' ? (view.H < 600 && colorsNow().length > 20 ? 660 : 360) : kind === 'stickers' && view.H < 600 ? (stickersNow().length > 10 ? 690 : 404) : 340);
    const bh = Math.min(view.H * 0.52, kind === 'gallery' ? 320 : kind === 'colors' ? Math.max(260, 84 + Math.ceil(colorsNow().length / 10) * 54) : kind === 'stickers' ? Math.max(bw < 380 && view.H > 600 ? 284 : 220, 56 + Math.ceil(stickersNow().length / Math.floor((bw - 24) / 74)) * 74) : 220);
    const bx = (view.W - bw) / 2, by = Math.max(vp.y + 16, (view.H - bh) / 2 - 24);
    cx.fillStyle = 'rgba(30,24,18,0.38)';
    cx.fillRect(0, 0, view.W, view.H);
    drawParchmentPlate(cx, bx, by, bw, bh, 12);
    cx.fillStyle = '#2a1808';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const title = kind === 'stickers' ? 'Stickers'
      : kind === 'paper' ? 'Paper'
        : kind === 'colors' ? 'Crayon Box'
          : 'My Drawings';
    cx.fillStyle = 'rgba(255, 236, 200, 0.7)';
    cx.fillText(title, bx + bw / 2 + 0.8, by + 30 + 0.8);
    cx.fillStyle = '#2a1808';
    cx.fillText(title, bx + bw / 2, by + 30);

    hits.drawerClose = { x: bx + bw - 44, y: by + 12, w: 34, h: 34 };
    drawWoodPlate(cx, hits.drawerClose.x, hits.drawerClose.y, 34, 34, 6, null);
    cx.strokeStyle = '#2a1808';
    cx.lineWidth = 3;
    cx.beginPath();
    cx.moveTo(hits.drawerClose.x + 10, hits.drawerClose.y + 10);
    cx.lineTo(hits.drawerClose.x + 24, hits.drawerClose.y + 24);
    cx.moveTo(hits.drawerClose.x + 24, hits.drawerClose.y + 10);
    cx.lineTo(hits.drawerClose.x + 10, hits.drawerClose.y + 24);
    cx.stroke();

    if (kind === 'stickers') {
      hits.stickers = [];
      stickersNow().forEach((s, i) => {
        const cell = 64, gap = 10, cols = Math.floor((bw - 24) / (cell + gap));
        const col = i % cols, row = (i / cols) | 0;
        const x = bx + 16 + col * (cell + gap), y = by + 48 + row * (cell + gap);
        drawWoodPlate(cx, x, y, cell, cell, 8, 'rgba(255,248,230,0.2)');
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
      // Batch S6: five papers fit inside the frame (the last one hung over its edge)
      const gap = 12, cell = Math.min(56, (bw - 48 - gap * (PAPERS.length - 1)) / PAPERS.length), px0 = bx + (bw - PAPERS.length * cell - gap * (PAPERS.length - 1)) / 2;
      PAPERS.forEach((p, i) => {
        const x = px0 + i * (cell + gap), y = by + 70;
        drawWoodPlate(cx, x - 4, y - 4, cell + 8, cell + 8, 8, i === paperI ? 'rgba(255,180,60,0.3)' : null);
        rbox(cx, x, y, cell, cell, 6);
        cx.fillStyle = p.hex;
        cx.fill();
        cx.strokeStyle = '#2e1808';
        cx.lineWidth = i === paperI ? 3 : 1.6;
        cx.stroke();
        hits.papers.push({ i, x: x - 4, y: y - 4, w: cell + 8, h: cell + 8 });
      });
    } else if (kind === 'colors') {
      // Painted crayon box — keep colors, wax texture (+ pastel row from Shop Pastel Crayons)
      hits.crayons = [];
      const palette = colorsNow();
      const cols = bw > 400 ? 20 : 10;
      const cw = Math.min(28, (bw - 36) / cols - 2);
      const ch = 48;
      const boxX = bx + 14, boxY = by + 52;
      const rows = Math.ceil(palette.length / cols);
      const boxH = rows * (ch + 6) + 16;
      drawWoodPlate(cx, boxX, boxY, bw - 28, boxH, 10, 'rgba(80, 45, 18, 0.15)');
      palette.forEach((c, i) => {
        const col = i % cols, row = (i / cols) | 0;
        const x = boxX + 10 + col * (cw + 2);
        const y = boxY + 10 + row * (ch + 6);
        drawCrayonLift(cx, x, y, cw, ch - 4, c.hex, i === colorI && tool !== 'eraser' && tool !== 'move');
        hits.crayons.push({ i, x: x - 2, y: y - 8, w: cw + 4, h: ch + 10 });
      });
    } else if (kind === 'gallery') {
      hits.gallery = [];
      const list = galleryList();
      if (!list.length) {
        drawParchmentPlate(cx, bx + bw / 2 - 40, by + 90, 80, 100, 8);
      }
      list.slice(0, 6).forEach((d, i) => {
        const cellW = (bw - 40) / 3 - 8, cellH = cellW * 0.85;
        const col = i % 3, row = (i / 3) | 0;
        const x = bx + 16 + col * (cellW + 10), y = by + 50 + row * (cellH + 12);
        drawWoodPlate(cx, x, y, cellW, cellH, 8, 'rgba(255,248,230,0.15)');
        if (d.thumbImg && d.thumbImg.complete) {
          const t = d.thumbImg, b = d.ink, k = b ? t.width / d.paperCss.w : 0; // show the drawing, not the empty sheet around it
          if (b) cx.drawImage(t, b.x * k, b.y * k, b.w * k, b.h * k, x + 4, y + 4, cellW - 8, cellH - 8);
          else cx.drawImage(t, x + 4, y + 4, cellW - 8, cellH - 8);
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
    drawParchmentPlate(cx, bx, by, bw, bh, 14); // Batch S6: same wood and paper as the other tool cards
    cx.strokeStyle = '#2e1808';
    cx.lineWidth = 2.4;
    // Keep vs New as picture cards
    const pw = (bw - 48) / 2, ph = bh - 36;
    const no = { x: bx + 16, y: by + 18, w: pw, h: ph };
    const yes = { x: bx + 32 + pw, y: by + 18, w: pw, h: ph };
    drawWoodPlate(cx, no.x, no.y, pw, ph, 12, 'rgba(150,220,130,0.38)'); cx.strokeStyle = '#2e1808';
    drawWoodPlate(cx, yes.x, yes.y, pw, ph, 12, 'rgba(255,190,110,0.38)'); cx.strokeStyle = '#2e1808'; cx.lineWidth = 2;
    // mini preview
    if (paper) {
      const sw = pw - 28, sh = ph - 48;
      rbox(cx, no.x + 14, no.y + 12, sw, sh, 4); cx.fillStyle = PAPERS[paperI].hex; cx.fill(); cx.stroke();
      cx.drawImage(paper, no.x + 16, no.y + 14, sw - 4, sh - 4);
    }
    rbox(cx, yes.x + 14, yes.y + 12, pw - 28, ph - 48, 4); cx.fillStyle = PAPERS[paperI].hex; cx.fill(); cx.stroke();
    drawChipLabel(cx, 'Keep it', no.x + pw / 2, no.y + ph - 18, 16);
    drawChipLabel(cx, 'New page', yes.x + pw / 2, yes.y + ph - 18, 16);
    hits.clearNo = no;
    hits.clearYes = yes;
  }

  function draw(cx) {
    hits = {};
    ensurePaper(0);
    const vp = viewportRect();
    hits.page = { x: vp.x, y: vp.y, w: vp.w, h: vp.h };

    // Paper color under transparent ink (clipped to viewport, edge to edge under banner)
    cx.save();
    cx.beginPath();
    cx.rect(vp.x, vp.y, vp.w, vp.h);
    cx.clip();
    cx.fillStyle = PAPERS[paperI].hex;
    cx.fillRect(vp.x - pan.x, vp.y - pan.y, paperCss.w, paperCss.h);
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
    // Put the tray away while Done cheer / picture fly-off so Haven never covers Paper/Done
    let cheering = false;
    try {
      const st = window.HGColorStudio && HGColorStudio.peek && HGColorStudio.peek();
      cheering = !!(st && (st.flyT > 0 || st.cheerT > 0));
    } catch (eC) { cheering = false; }
    if (!cheering) {
      drawTray(cx, vp);
      drawDrawer(cx, vp);
      drawConfirm(cx);
    } else {
      hits.tray = null;
      hits.actions = [];
    }

    // Move-tool hint arrows at edges (painted wood)
    if (tool === 'move') {
      cx.save();
      cx.globalAlpha = 0.7;
      const trayCut = vp.tray && !vp.tray.side ? vp.tray.h : 0;
      const midY = vp.y + (vp.h - trayCut) / 2 - 18;
      [[vp.x + 8, midY, -1], [vp.x + vp.w - 44, midY, 1]].forEach(([x, y, d]) => {
        drawWoodPlate(cx, x, y, 36, 36, 7, null);
        drawPaintedArrow(cx, x, y, 36, d);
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
        // New page — clear ink only (paper color paints under the sheet)
        pushUndo();
        const g = paper.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, paper.width, paper.height);
        stickers = [];
        draftId = 'fd-' + Date.now();
        dirty = 1; strokeCount = 0;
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
          paperI = s.i; // ink stays; new color paints under the transparent sheet
          drawer = null;
          dirty = 1;
          return { type: 'ui' };
        }
      }
      if (drawer === 'colors') {
        const c = (hits.crayons || []).find((r) => inHit(p, r));
        if (c) {
          colorI = c.i;
          if (tool === 'eraser' || tool === 'move') tool = lastDrawTool || 'crayon';
          if (DRAW_TOOLS[tool]) lastDrawTool = tool;
          drawer = null;
          return { type: 'ui' };
        }
      }
      if (galleryOpen) {
        const g = (hits.gallery || []).find((r) => inHit(p, r));
        if (g) {
          const list = galleryList();
          if (list[g.i]) {
            const pick = list[g.i];
            if (strokeCount || stickers.length) saveToGallery(); // keep what she was making
            loadDrawing(pick);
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
      panDrag = {
        x0: (pts[0].x + pts[1].x) / 2, y0: (pts[0].y + pts[1].y) / 2,
        panX: pan.x, panY: pan.y, moved: 0
      };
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
    if (t) {
      // Second tap on crayon/marker/brush/glitter/rainbow opens the crayon box
      if (t.id === tool && (t.id === 'crayon' || t.id === 'marker' || t.id === 'brush' || t.id === 'glitter' || t.id === 'rainbow')) {
        drawer = 'colors'; galleryOpen = 0;
      } else {
        tool = t.id;
        if (DRAW_TOOLS[t.id]) lastDrawTool = t.id;
      }
      activeSticker = -1;
      return { type: 'ui' };
    }
    const sz = (hits.sizes || []).find((r) => inHit(p, r));
    if (sz) { sizeI = sz.i; return { type: 'ui' }; }
    const cr = (hits.crayons || []).find((r) => inHit(p, r));
    if (cr) {
      colorI = cr.i;
      if (tool === 'eraser' || tool === 'move') tool = lastDrawTool || 'crayon';
      if (DRAW_TOOLS[tool]) lastDrawTool = tool;
      if (drawer === 'colors') drawer = null;
      return { type: 'ui' };
    }
    const act = (hits.actions || []).find((r) => inHit(p, r));
    if (act) {
      if (act.id === 'stickers') { drawer = 'stickers'; galleryOpen = 0; }
      else if (act.id === 'paper') { drawer = 'paper'; galleryOpen = 0; }
      else if (act.id === 'colors') { drawer = 'colors'; galleryOpen = 0; }
      else if (act.id === 'gallery') { galleryOpen = 1; drawer = null; persistDraft(1); }
      else if (act.id === 'new') { newAsk = 1; }
      else if (act.id === 'done') {
        if (!inkBox() && !stickers.length) return { type: 'ui' }; // an empty page is not a picture yet
        const packed = saveToGallery();
        const thumb = packed && smallPicture();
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
      didScroll = 1;
      minimapShowT = 1.4;
      return { type: 'pan' };
    }

    if (!inViewport(x, y) || loading) return null; // a drawing still opening would wipe this stroke

    const pp = screenToPaper(x, y);

    if (tool === 'move') {
      // Move tool: drag stickers, or pan the page
      const si = hitStickerAt(pp.x, pp.y);
      if (si >= 0) {
        activeSticker = si;
        stickerDrag = { i: si, ox: pp.x - stickers[si].x, oy: pp.y - stickers[si].y };
        return { type: 'sticker' };
      }
      panDrag = { x0: x, y0: y, panX: pan.x, panY: pan.y, single: 1, moved: 0 };
      return { type: 'pan' };
    }

    // Draw tools: paint under the finger. Stickers flatten when she draws over them
    // (never steal the stroke — that broke draw-after-scroll when a sticker sat under the finger).
    const overSticker = hitStickerAt(pp.x, pp.y) >= 0;
    activePtr = ptrId == null ? 1 : ptrId;
    drawing = 1;
    pushUndo(1);
    if (overSticker) flattenStickersOntoPaper(); // after the undo step, so undo gives the sticker back
    strokeCount += 1;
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
        const nx = panDrag.panX - (cx0 - panDrag.x0);
        const ny = panDrag.panY - (cy0 - panDrag.y0);
        if (Math.hypot(nx - pan.x, ny - pan.y) > 1.5) panDrag.moved = 1;
        pan.x = nx;
        pan.y = ny;
        clampPan();
        if (panDrag.moved) {
          didScroll = 1;
          minimapShowT = 1.4;
        }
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
      endStroke();
      // After a Move-tool scroll, snap back to the last draw tool so one finger draws again
      if (panDrag && panDrag.moved && tool === 'move') {
        tool = DRAW_TOOLS[lastDrawTool] ? lastDrawTool : 'crayon';
        activeSticker = -1;
      }
      panDrag = null;
      stickerDrag = null;
      drawing = 0;
      activePtr = null;
      last = null;
      persistDraft(0);
    } else if (panDrag && pointers.size === 1) {
      const pts = [...pointers.values()];
      panDrag = {
        x0: pts[0].x, y0: pts[0].y, panX: pan.x, panY: pan.y,
        single: tool === 'move' ? 1 : 0, moved: panDrag.moved || 0
      };
    }
  }

  function tick(dt) {
    if (minimapShowT > 0) minimapShowT = Math.max(0, minimapShowT - (dt || 1 / 30));
    // Autosave while drawing, but not every frame — and never while a draft is still loading
    if (dirty && !loading && Date.now() - savedAt > 900) persistDraft(0);
    return null;
  }

  function peek() {
    return {
      mode: 'free',
      tool, colorI, sizeI, paperI, trayOpen, drawer, galleryOpen,
      pan: { ...pan }, paperCss: { ...paperCss },
      stickers: stickers.length, undo: undoStack.length, redo: redoStack.length,
      hits: JSON.parse(JSON.stringify(hits)),
      // Uncapped stroke count — undo stack caps at 12 and was falsely failing drawAfterScroll
      marks: strokeCount + stickers.length,
      strokeCount, didScroll, lastDrawTool, minimapShowT
    };
  }

  function exportThumb() {
    const packed = serializeDrawing();
    return packed && packed.data;
  }

  // Survive a full page close / tab kill while she still has ink on the sheet
  if (typeof window !== 'undefined') {
    const flush = () => { try { if (dirty && !loading) persistDraft(1); } catch (e) {} };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flush();
    });
  }

  return {
    woodPlate: drawWoodPlate, paperPlate: drawParchmentPlate, MAX_GALLERY, COLORS, PAPERS, TOOLS,
    setView, start, draw, press, move, release, tick, peek, exportThumb,
    undo, redo, persistDraft, loadDrawing, saveToGallery,
    get mode() { return 'free'; }
  };
})();
if (typeof window !== 'undefined') window.HGFreeDraw = HGFreeDraw;
