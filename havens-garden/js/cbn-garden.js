'use strict';
/**
 * My Garden (Ted, Dec 30: finished Color Book pictures come alive, and a finished set wins a special crayon).
 * Every finished picture moves into a painted garden in Haven's own colors and flies, hops, crawls or sways.
 * Four pictures make a set. Each finished set wins one special crayon, and with it any finished picture
 * can be colored again any way she likes, with no numbers.
 *
 * It draws itself and handles its own taps. It never saves, plays a sound or gives coins; the host does:
 *   HGCbnGarden.enter(extras)               open it (extras = the saved EX() object; it adds extras.cbnGarden)
 *   HGCbnGarden.setView(W, H, top, bottom)  screen size and safe edges, each frame
 *   HGCbnGarden.update(seconds)             returns events since the last frame:
 *       {type:'tap'} {type:'dance',id} {type:'paint'} {type:'crayon',id} {type:'change'} (save now)
 *       {type:'color',id} (open this picture to color it by numbers)  {type:'leave'} (back to the Color Book)
 *   HGCbnGarden.draw(cx) and HGCbnGarden.press(x, y)
 *   HGCbnGarden.setBar(cx, extras, pageId, x, y, w, h)   the four dots and the crayon they lead to, for the Color Book
 *   HGCbnGarden.fresh(extras)               true while something new waits for her in the garden
 */
const HGCbnGarden = (() => {
  const INK = '#3b2417', GREEN = '#2f6e4c', FONT = 'px Fredoka, system-ui, sans-serif', TAU = Math.PI * 2, SET = 4, PER = 8;
  const CRAYONS = [['rainbow', 'Rainbow'], ['glitter', 'Glitter'], ['dots', 'Polka dot'], ['stars', 'Star'], ['hearts', 'Heart'], ['gold', 'Gold'], ['flowers', 'Flower'], ['moon', 'Moonlight']];
  const PLAIN = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  /* picture: [how it moves, wide screen x, foot y, height, tall screen x, foot y, height] */
  const PLACE = {
    'page-19-small-hive': ['bob', .11, .61, .27, .17, .46, .30], 'page-13-one-daisy': ['sway', .27, .68, .25, .17, .66, .29],
    'page-20-one-tulip': ['sway', .385, .74, .22, .82, .66, .27], 'page-15-simple-bee': ['fly', .27, .36, .16, .29, .29, .2],
    'page-16-simple-butterfly': ['flutter', .60, .38, .18, .70, .28, .22], 'page-14-one-honey-jar': ['bob', .70, .66, .20, .82, .46, .24],
    'page-18-watering-can': ['bob', .87, .74, .20, .18, .84, .23], 'page-17-simple-ladybug': ['crawl', .27, .94, .17, .80, .85, .21],
    'page-25-treehouse-medium': ['sway', .86, .64, .42, .74, .47, .45], 'page-33-horse-medium': ['hop', .67, .70, .27, .25, .54, .28],
    'page-29-owl-medium': ['hop', .13, .50, .22, .22, .345, .24], 'page-04-butterfly-sunflower-easy': ['sway', .28, .72, .32, .86, .69, .36],
    'page-03-ladybug-daisy-easy': ['sway', .405, .67, .25, .14, .725, .31], 'page-23-ant-medium': ['hop', .17, .95, .24, .17, .90, .25],
    'page-34-baby-chick-medium': ['hop', .70, .95, .23, .80, .84, .23], 'page-21-snail-medium': ['crawl', .89, .93, .23, .78, .965, .22],
    'page-32-red-barn-medium': ['bob', .16, .58, .25, .25, .42, .28], 'page-31-cow-medium': ['hop', .83, .62, .30, .76, .46, .32],
    'page-26-picnic-medium': ['bob', .39, .64, .22, .78, .61, .25], 'page-22-collection-jars-medium': ['bob', .62, .60, .15, .22, .555, .19],
    'page-27-garden-worm-medium': ['bob', .13, .94, .24, .17, .72, .25], 'page-09-watering-can-tulips-easy': ['sway', .325, .95, .27, .16, .91, .30],
    'page-05-grasshopper-grass-easy': ['hop', .70, .95, .28, .85, .78, .30], 'page-28-turtle-medium': ['hop', .88, .95, .27, .78, .955, .27],
    'page-24-garden-gate-medium': ['bob', .50, .57, .26, .52, .41, .26], 'page-06-hive-close-easy': ['bob', .12, .62, .33, .15, .52, .33],
    'page-30-flower-cart-medium': ['bob', .85, .63, .33, .82, .55, .32], 'page-01-bee-close-easy': ['fly', .68, .52, .27, .20, .30, .26],
    'page-02-bees-and-flowers-easy': ['sway', .30, .72, .30, .15, .72, .33], 'page-12-bug-net-flowers-easy': ['sway', .17, .96, .27, .15, .935, .32],
    'page-07-honey-jars-easy': ['bob', .69, .92, .28, .86, .76, .31], 'page-08-flower-basket-easy': ['sway', .88, .96, .28, .82, .955, .28]
  };
  const HAVEN = [.515, .95, .44, .50, .85, .60];

  /* ---------- what she has ---------- */
  const order = () => HGCbnEasy.order;
  const page = (id) => HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)];
  const doneOf = (ex) => (ex.cbnDone || []).filter((id) => order().indexOf(id) >= 0);
  function mine(ex) {
    const g = ex.cbnGarden && typeof ex.cbnGarden === 'object' ? ex.cbnGarden : (ex.cbnGarden = {});
    ['met', 'way', 'crayons'].forEach((k) => { if (!g[k] || typeof g[k] !== 'object') g[k] = {}; });
    return g;
  }
  const setOf = (id) => Math.floor(order().indexOf(id) / SET);
  const setIds = (n) => order().slice(n * SET, n * SET + SET);
  const setDone = (ex, n) => { const d = doneOf(ex); return setIds(n).filter((id) => d.indexOf(id) >= 0).length; };
  /** The special crayons she has won, in order. */
  const crayons = (ex) => CRAYONS.map((c) => c[0]).filter((c, n) => setDone(ex, n) >= SET);
  const nextUp = (ex) => { const d = doneOf(ex); return order().find((id) => d.indexOf(id) < 0) || null; };
  function fresh(ex) {
    const g = mine(ex);
    return doneOf(ex).some((id) => !g.met[id]) || crayons(ex).some((c) => !g.crayons[c]);
  }

  /* ---------- small painted pieces ---------- */
  const ART = {};
  let asked = 0;
  function wake() {
    if (asked) return;
    asked = 1;
    ['sign', 'back', 'next'].concat(PLAIN.concat(CRAYONS.map((c) => c[0])).map((c) => 'crayon-' + c))
      .forEach((n) => { const im = ART[n] = new Image(); im.src = './assets/cbn-garden/' + n + '.webp'; });
  }
  const ok = (n) => ART[n] && ART[n].naturalWidth;
  function wood(cx, x, y, w, h) {                        // one wood sign, any size, corners kept
    if (!ok('sign')) { cx.fillStyle = '#fdefd2'; cx.fillRect(x, y, w, h); return; }
    const c = Math.min(h * 0.3, 22), X = [[20, 44, x, c], [64, 512, x + c, w - 2 * c], [576, 44, x + w - c, c]], Y = [[16, 44, y, c], [60, 72, y + c, h - 2 * c], [132, 44, y + h - c, c]];
    cx.save(); cx.shadowColor = 'rgba(40,24,10,.35)'; cx.shadowBlur = 9; cx.shadowOffsetY = 4; cx.fillStyle = '#6e4324'; cx.fillRect(x + 4, y + 4, w - 8, h - 8); cx.restore();
    X.forEach((a) => Y.forEach((b) => cx.drawImage(ART.sign, a[0], b[0], a[1], b[1], a[2], b[2], a[3] + 0.5, b[3] + 0.5)));
  }
  function text(cx, t, x, y, px, color, fit) {
    cx.font = '800 ' + px + FONT; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = color || INK;
    if (fit) { const w = cx.measureText(t).width; if (w > fit) cx.font = '800 ' + Math.floor(px * fit / w) + FONT; }
    cx.fillText(t, x, y); cx.textBaseline = 'alphabetic';
  }
  function crayon(cx, id, x, y, h, turn) {
    const im = ART['crayon-' + id], w = h * 80 / 140;
    cx.save(); cx.translate(x, y); cx.rotate(turn || 0);
    if (ok('crayon-' + id)) cx.drawImage(im, -w / 2, -h / 2, w, h); else { cx.fillStyle = '#ac8cec'; cx.fillRect(-w / 4, -h / 2, w / 2, h); }
    cx.restore();
  }
  function star(cx, x, y, r, a) {
    cx.save(); cx.globalAlpha *= a; cx.fillStyle = '#fffbe0'; cx.beginPath();
    for (let i = 0; i < 8; i++) { const q = i * TAU / 8 - TAU / 4, k = i % 2 ? r * 0.26 : r; cx.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); }
    cx.closePath(); cx.fill(); cx.restore();
  }
  function light(cx, x, y, r, a) {
    const q = cx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,226,120,' + a + ')'); q.addColorStop(1, 'rgba(255,226,120,0)');
    cx.fillStyle = q; cx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ---------- crayon colors: a special crayon is a small tile that repeats, or a sweep of color ---------- */
  const tiles = {};
  const T = 72;
  function tile(id) {
    if (tiles[id]) return tiles[id];
    const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d', { willReadFrequently: true });
    const base = { glitter: '#ac8cec', dots: '#55c8bc', stars: '#4a5cc4', hearts: '#f07878', flowers: '#8cc860', moon: '#dcee7c' }[id];
    g.fillStyle = base; g.fillRect(0, 0, T, T);
    let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const four = (fn) => [[18, 18], [54, 54]].forEach(([x, y]) => { g.save(); g.translate(x, y); fn(); g.restore(); });
    if (id === 'glitter') for (let i = 0; i < 230; i++) { g.fillStyle = ['#ffffff', '#e2d4ff', '#7c58cc', '#ffeca0'][(R() * 4) | 0]; const k = 1 + R() * 2.2; g.fillRect(R() * T, R() * T, k, k); }
    if (id === 'dots') { g.fillStyle = '#fff'; four(() => { g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); }); }
    if (id === 'stars') { g.fillStyle = '#ffe27a'; four(() => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i * TAU / 10 - TAU / 4, k = i % 2 ? 5 : 12; g.lineTo(Math.cos(q) * k, Math.sin(q) * k); } g.fill(); }); g.fillStyle = '#c4d0ff'; [[54, 16], [16, 54]].forEach(([x, y]) => g.fillRect(x, y, 3, 3)); }
    if (id === 'hearts') { g.fillStyle = '#fff'; four(() => { g.beginPath(); g.moveTo(0, 10); g.bezierCurveTo(-18, -3, -9, -15, 0, -6); g.bezierCurveTo(9, -15, 18, -3, 0, 10); g.fill(); }); }
    if (id === 'flowers') four(() => { g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * TAU / 5) * 7, Math.sin(i * TAU / 5) * 7, 5, 0, TAU); g.fill(); } g.fillStyle = '#f4b42e'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); });
    if (id === 'moon') four(() => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 17); q.addColorStop(0, '#ffffff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-18, -18, 36, 36); });
    return tiles[id] = g.getImageData(0, 0, T, T).data;
  }
  const RAIN = [[255, 138, 138], [255, 208, 92], [143, 224, 122], [124, 196, 255], [190, 150, 255]];
  function sweep(u) { u = Math.max(0, Math.min(0.9999, u)) * 4; const i = u | 0, k = u - i, a = RAIN[i], b = RAIN[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  const rgb = (hex) => { const v = parseInt(String(hex).slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };

  /* ---------- one finished picture, cut out of its paper ---------- */
  const cut = {}, made = {};
  /** Picture pixels: which space each belongs to (0 = line or gap), and what is outside. Made once. */
  function shape(id) {
    if (made[id]) return made[id];
    const mask = Assets.cbnMask(id), ink = Assets.cbnInk(id);
    if (!mask || !mask.naturalWidth || !ink || !ink.naturalWidth) { try { Assets.ensureCbnPage(id); } catch (e) {} return null; }
    const b = HGCbnEasy.pages[id].box, mw = mask.naturalWidth, mh = mask.naturalHeight, pad = 6;
    const x0 = Math.max(0, Math.round(b[0] * mw) - pad), y0 = Math.max(0, Math.round(b[1] * mh) - pad);
    const w = Math.min(mw - x0, Math.round(b[2] * mw) + pad * 2), h = Math.min(mh - y0, Math.round(b[3] * mh) + pad * 2);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
    g.drawImage(mask, x0, y0, w, h, 0, 0, w, h);
    const m = g.getImageData(0, 0, w, h).data, ids = new Uint16Array(w * h);
    for (let i = 0; i < ids.length; i++) ids[i] = (m[i * 4] << 8) | m[i * 4 + 1];
    g.clearRect(0, 0, w, h); g.drawImage(ink, x0, y0, w, h, 0, 0, w, h);
    const line = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h), todo = [];
    const go = (i) => { if (!out[i] && !ids[i] && line[i * 4 + 3] < 120) { out[i] = 1; todo.push(i); } };
    for (let x = 0; x < w; x++) { go(x); go((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); }
    while (todo.length) { const i = todo.pop(), x = i % w; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < w * (h - 1)) go(i + w); }
    return made[id] = { id, w, h, ids, out, line: c, x0, y0, mw, mh };
  }
  function crayonsOn(ex, id) {                          // {space: crayon}; her own coloring first, then the picture's
    const way = (mine(ex).way[id]) || {}, o = {};
    page(id).regions.forEach((r) => { o[r.id] = way[r.link || r.id] || r.hex || HGSystems.colorHex(r.n, page(id)); });
    return o;
  }
  /** The finished picture as a cut-out canvas, painted softly, or null while its art loads. */
  function picture(ex, id) {
    const on = crayonsOn(ex, id), sig = JSON.stringify(mine(ex).way[id] || 0);
    if (cut[id] && cut[id].sig === sig) return cut[id].c;
    const q = shape(id);
    if (!q) return null;
    const { w, h, ids, out } = q, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, plain = {};
    Object.keys(on).forEach((k) => { const v = on[k]; plain[k] = v[0] === '#' ? rgb(v) : null; });
    for (let i = 0, p = 0; i < ids.length; i++, p += 4) {
      if (out[i]) continue;
      const k = ids[i], x = i % w, y = (i / w) | 0;
      let v = k && plain[k];
      if (k && !v) {
        const s = on[k];
        if (s === 'rainbow') v = sweep((x / w) * 0.8 + (y / h) * 0.2);
        else if (s === 'gold') { const z = 0.5 + 0.5 * Math.sin((x + y) / 17); v = [232 + 23 * z, 172 + 58 * z, 40 + 92 * z]; }
        else if (s) { const t = tile(s), j = ((y % T) * T + (x % T)) * 4; v = [t[j], t[j + 1], t[j + 2]]; }
      }
      if (!v) v = k ? [255, 255, 255] : [255, 253, 246];
      d[p] = v[0]; d[p + 1] = v[1]; d[p + 2] = v[2]; d[p + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    // Soft painted light, and brush marks like the rest of the garden
    g.globalCompositeOperation = 'source-atop';
    const l = g.createLinearGradient(0, 0, w * 0.7, h); l.addColorStop(0, 'rgba(255,255,240,.26)'); l.addColorStop(0.5, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(60,30,40,.2)');
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, n = 10 + R() * 26; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(70,35,30,.07)'; g.lineWidth = 1.5 + R() * 2.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + n / 2, y - 3, x + n, y + 1); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
    g.drawImage(q.line, 0, 0);
    cut[id] = { sig, c };
    return c;
  }

  /* ---------- the garden ---------- */
  let ex = null, W = 390, H = 844, top = 0, low = 0, t = 0, at = 0, mode = 'garden', paintId = null, pick = null, bubble = null;
  let events = [], hits = [], bits = [], card = null, paintBox = null, joy = {}, arrive = {};
  const say = (type, more) => events.push(Object.assign({ type }, more));
  const wide = () => W > H * 1.05;
  const pages = () => Math.ceil(order().length / PER);
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const here = () => { const d = doneOf(ex); return order().slice(at * PER, at * PER + PER).filter((id) => d.indexOf(id) >= 0); };

  function enter(extras) {
    wake(); try { Promise.resolve(Assets.ensureScene('firefly')).catch(() => {}); } catch (e) {}   // the daytime meadow and standing Haven
    ex = extras; t = 0; mode = 'garden'; bubble = null; events = []; hits = []; bits = []; joy = {}; arrive = {}; card = null;
    const g = mine(ex), d = doneOf(ex), newest = d.filter((id) => !g.met[id]).pop();
    const last = newest || d[d.length - 1] || nextUp(ex);
    at = last ? Math.floor(order().indexOf(last) / PER) : 0;
    news();
  }
  /** Whatever she has not met yet pops in, and a crayon she has just won gets its card. */
  function news() {
    const g = mine(ex); let some = 0;
    here().forEach((id) => { if (!g.met[id]) { g.met[id] = 1; arrive[id] = t + 0.5 + 0.35 * some++; } });
    const won = crayons(ex).find((c) => !g.crayons[c]);
    if (won) { g.crayons[won] = 1; card = { id: won, t: -1.2 - some * 0.35 }; say('crayon', { id: won }); }
    if (some || won) say('change');
  }
  function setView(w, h, a, b) { W = w; H = h; top = a || 0; low = b || 0; }
  function spot(id) {
    const p = PLACE[id], k = wide() ? 1 : 4, u = wide() ? Math.min(H, W * 0.72) : Math.min(W, H * 0.66);
    return { how: p[0], x: p[k] * W, y: top + p[k + 1] * (H - top - low), h: p[k + 2] * u };
  }

  function update(dt) {
    t += dt; if (card) card.t += dt;
    bits = bits.filter((b) => (b.t += dt) < b.life);
    const e = events; events = []; return e;
  }
  function sprinkle(x, y, r, n) { for (let i = 0; i < n; i++) { const a = i * TAU / n + Math.random(); bits.push({ x, y, a, r: r * (0.6 + Math.random() * 0.7), t: 0, life: 0.7 + Math.random() * 0.5 }); } }

  /** Where a picture is right now, and how it is leaning. */
  function pose(id) {
    const p = spot(id), n = order().indexOf(id), q = t + n * 1.7, o = { x: p.x, y: p.y, h: p.h, turn: 0, sx: 1, sy: 1, lift: 0, air: p.how === 'fly' || p.how === 'flutter' };
    const m = calm() ? 0.15 : 1;
    if (o.air) {
      const r = Math.min(W * 0.07, 80) * m;
      o.x += Math.sin(q * 0.55) * r; o.lift = p.h * 0.1 + Math.sin(q * 1.1) * r * 0.45; o.turn = Math.sin(q * 0.55 + 1.5) * 0.12;
      if (p.how === 'flutter') o.sx = 1 - 0.3 * m * Math.abs(Math.sin(q * 5)); else { o.lift += Math.sin(q * 17) * 1.6 * m; if (Math.cos(q * 0.55) < 0 && id === 'page-15-simple-bee') o.sx = -1; }
    } else if (p.how === 'hop') {
      const c = (q * 0.42) % 1; if (c < 0.22) { const k = (c / 0.22) * 2 % 1; o.lift = Math.sin(k * Math.PI) * p.h * 0.11 * m; o.sy = 1 + 0.04 * Math.sin(k * Math.PI) * m; }
      o.turn = Math.sin(q * 1.3) * 0.018 * m;
    } else if (p.how === 'crawl') {
      const r = Math.min(W * 0.035, 40) * m, k = Math.sin(q * 0.4); o.x += k * r; o.sx = 1 + 0.045 * Math.sin(q * 4) * m; o.sy = 1 - 0.035 * Math.sin(q * 4) * m;
      if (id === 'page-17-simple-ladybug') o.turn = (Math.cos(q * 0.4) > 0 ? 1 : -1) * 1.05;
    } else if (p.how === 'sway') o.turn = Math.sin(q * 1.15) * 0.045 * m;
    else { o.sy = 1 + 0.018 * Math.sin(q * 2) * m; o.sx = 1 - 0.012 * Math.sin(q * 2) * m; }
    if (joy[id] != null) {                                 // tapped: a big happy jump
      const k = (t - joy[id]) / 0.9;
      if (k > 1) delete joy[id]; else { o.lift += Math.sin(Math.min(1, k * 1.2) * Math.PI) * p.h * 0.32; o.turn += Math.sin(k * TAU) * 0.22; }
    }
    if (arrive[id] != null) {
      const k = (t - arrive[id]) / 0.7;
      if (k <= 0) o.hide = 1; else if (k < 1) { const s = k < 0.7 ? (k / 0.7) * 1.15 : 1.15 - 0.15 * (k - 0.7) / 0.3; o.sx *= s; o.sy *= s; }
      if (k > 0 && !arrive[id + '*']) { arrive[id + '*'] = 1; sprinkle(p.x, p.y - p.h / 2, p.h * 0.6, 14); }
    }
    return o;
  }
  function backdrop(cx) {
    const im = Assets.get('meadowDay');
    cx.fillStyle = '#cfe6b4'; cx.fillRect(0, 0, W, H);
    if (!im || !im.width) return;
    const k = Math.max(W / im.width, H / im.height), h = im.height * k, y = wide() ? Math.max(H - h, -h * 0.243) : (H - h) / 2;
    cx.imageSmoothingQuality = 'high'; cx.drawImage(im, (W - im.width * k) / 2, y, im.width * k, h);
  }
  function button(cx, name, x, y, r, go, flip) {
    if (ok(name)) { cx.save(); cx.translate(x, y); cx.scale(flip ? -1 : 1, 1); cx.drawImage(ART[name], -r * 1.31, -r * 1.26, r * 2.63, r * 2.63); cx.restore(); }
    hits.push({ x: x - r * 1.15, y: y - r * 1.15, w: r * 2.3, h: r * 2.3, go });
  }
  function wordButton(cx, x, y, w, h, label, go) {
    wood(cx, x, y, w, h); text(cx, label, x + w / 2, y + h / 2 + 1, Math.min(30, h * 0.42), GREEN, w - 26); hits.push({ x, y, w, h, go });
  }
  const big = () => Math.min(W, H) >= 600;

  function drawGarden(cx) {
    backdrop(cx);
    const list = here(), next = nextUp(ex), things = [];
    list.forEach((id) => { const p = spot(id); things.push({ y: PLACE[id][0] === 'fly' || PLACE[id][0] === 'flutter' ? 1e6 : p.y, id }); });
    const hv = wide() ? HAVEN : HAVEN.slice(3), u = wide() ? Math.min(H, W * 0.72) : Math.min(W, H * 0.66);
    things.push({ y: top + hv[1] * (H - top - low), haven: 1 });
    if (next && Math.floor(order().indexOf(next) / PER) === at) things.push({ y: spot(next).y, next });
    things.sort((a, b) => a.y - b.y).forEach((o) => {
      if (o.haven) {
        const im = Assets.get('havenFront'); if (!im || !im.width) return;
        const h = hv[2] * u, w = h * im.width / im.height;
        shade(cx, hv[0] * W, o.y - 2, w * 0.46); cx.drawImage(im, hv[0] * W - w / 2, o.y - h, w, h);
        return;
      }
      if (o.next) {                                        // the next picture waits here, on a little easel
        const p = spot(o.next), h = Math.min(p.h, u * 0.2), w = h * 0.86, x = p.x, y = p.y - h * (0.5 + 0.02 * Math.sin(t * 3));
        light(cx, x, y, h * 0.95, 0.6 + 0.2 * Math.sin(t * 3)); wood(cx, x - w / 2, y - h / 2, w, h);
        text(cx, '?', x, y + 2, h * 0.56, GREEN);
        hits.push({ x: x - w / 2 - 6, y: y - h / 2 - 6, w: w + 12, h: h + 12, go: () => say('color', { id: o.next }) });
        return;
      }
      const c = picture(ex, o.id), q = pose(o.id);
      if (!c || q.hide) return;
      const lim = (wide() ? 0.25 : 0.36) * W, k = Math.min(q.h / c.height, lim / c.width), w = c.width * k, h = c.height * k;
      if (!q.air) shade(cx, q.x, q.y - 2, w * 0.42); else shade(cx, q.x, Math.min(H * 0.9, q.y + h * 1.1), w * 0.2, 0.1);
      cx.save();
      const mid = q.air || o.id === 'page-17-simple-ladybug';
      cx.translate(q.x, q.y - q.lift - (mid ? h / 2 : 0)); cx.rotate(q.turn); cx.scale(q.sx, q.sy); cx.imageSmoothingQuality = 'high';
      cx.drawImage(c, -w / 2, mid ? -h / 2 : -h, w, h); cx.restore();
      hits.push({ x: q.x - w / 2, y: q.y - q.lift - h, w, h, go: () => dance(o.id) });
      if (bubble === o.id) o.bubble = { x: q.x, y: q.y - q.lift - h, w };
    });
    const b = things.find((o) => o.bubble);
    if (b) {                                               // tapped: her crayon shows up beside it
      const r = big() ? 40 : 32, x = Math.min(W - r - 10, b.bubble.x + b.bubble.w / 2 + r * 0.3), y = Math.max(top + r + 90, b.bubble.y + r * 0.6);
      light(cx, x, y, r * 2, 0.8); cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fillStyle = '#fff8e6'; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = INK; cx.stroke();
      const won = crayons(ex); crayon(cx, won[won.length - 1], x, y, r * 1.6, 0.35);
      hits.push({ x: x - r - 6, y: y - r - 6, w: r * 2 + 12, h: r * 2 + 12, go: () => { mode = 'paint'; paintId = b.id; pick = won[won.length - 1]; bubble = null; say('tap'); } });
    }
    const s = big() ? 1 : 0.72, sh = 70 * s, sw = Math.min(W - 170 * s, 470 * s);
    wood(cx, (W - sw) / 2, top + 10, sw, sh);
    text(cx, 'My Garden', W / 2 - sw * 0.13, top + 10 + sh / 2 + 1, 34 * s, INK, sw * 0.6);
    text(cx, doneOf(ex).length + ' / ' + order().length, W / 2 + sw * 0.32, top + 10 + sh / 2 + 1, 25 * s, GREEN);
    button(cx, 'back', 46 * s + 4, top + 10 + sh / 2, 34 * s, () => say('leave'));
    const far = Math.max(-1, ...doneOf(ex).map((id) => Math.floor(order().indexOf(id) / PER))), stop = Math.max(far, next ? Math.floor(order().indexOf(next) / PER) : far);
    const ay = top + (H - top - low) * (wide() ? 0.78 : 0.6), turn = (n) => () => { at = n; bubble = null; news(); say('tap'); };
    if (at < stop) button(cx, 'next', W - 34 * s - 8, wide() ? ay : top + 10 + sh / 2, 34 * s, turn(at + 1));
    if (at > 0) button(cx, 'next', 46 * s + 4, wide() ? ay : top + 10 + sh + 48 * s, 34 * s, turn(at - 1), 1); // green arrows walk along the garden, the cream one leaves
  }
  function shade(cx, x, y, r, a) { cx.fillStyle = 'rgba(38,70,34,' + (a || 0.28) + ')'; cx.beginPath(); cx.ellipse(x, y, r, r * 0.17, 0, 0, TAU); cx.fill(); }
  function dance(id) {
    joy[id] = t; const p = spot(id); sprinkle(p.x, p.y - p.h / 2, p.h * 0.55, 10);
    bubble = crayons(ex).length ? id : null; say('dance', { id });
  }

  /* ---------- color it your way ---------- */
  function drawPaint(cx) {
    backdrop(cx); cx.fillStyle = 'rgba(255,253,240,.35)'; cx.fillRect(0, 0, W, H);
    const s = big() ? 1 : 0.72, sh = 64 * s, sw = Math.min(W - 170 * s, 470 * s), y0 = top + 20 + sh;
    wood(cx, (W - sw) / 2, top + 10, sw, sh); text(cx, 'Color it your way', W / 2, top + 10 + sh / 2 + 1, 32 * s, INK, sw - 34);
    button(cx, 'back', 46 * s + 4, top + 10 + sh / 2, 34 * s, back);
    const mineNow = crayons(ex), all = mineNow.concat(PLAIN), hgt = H - low - y0 - 12;
    let tray, cols, paper;
    if (wide()) { const tw = Math.min(310, W * 0.28); tray = { x: W - tw - 12, y: y0, w: tw, h: hgt }; cols = 3; paper = { x: 14, y: y0, w: W - tw - 38, h: hgt }; }
    else { cols = big() ? 9 : 6; const rows = Math.ceil(all.length / cols), th = rows * (big() ? 104 : 74) + 24 + (big() ? 74 : 56); tray = { x: 10, y: H - low - th - 8, w: W - 20, h: th }; paper = { x: 10, y: y0, w: W - 20, h: tray.y - y0 - 10 }; }
    cx.fillStyle = '#fffefa'; cx.strokeStyle = '#8a5a34'; cx.lineWidth = 3; cx.beginPath(); cx.rect(paper.x, paper.y, paper.w, paper.h); cx.fill(); cx.stroke();
    const c = picture(ex, paintId);
    if (c) {
      const k = Math.min((paper.w - 24) / c.width, (paper.h - 24) / c.height), w = c.width * k, h = c.height * k;
      paintBox = { x: paper.x + (paper.w - w) / 2, y: paper.y + (paper.h - h) / 2, w, h, k }; cx.imageSmoothingQuality = 'high'; cx.drawImage(c, paintBox.x, paintBox.y, w, h);
    }
    wood(cx, tray.x, tray.y, tray.w, tray.h);
    const bh = big() ? 60 : 44, room = tray.h - bh - 34, rows = Math.ceil(all.length / cols), cw = (tray.w - 28) / cols, ch = Math.min(room / rows, 150), ch2 = Math.min(ch * 0.92, cw * 1.6);
    all.forEach((id, i) => {
      const x = tray.x + 14 + cw * ((i % cols) + 0.5), y = tray.y + 14 + ch * (((i / cols) | 0) + 0.5), on = pick === id;
      if (on) light(cx, x, y, Math.min(cw, ch) * 0.85, 0.95);
      crayon(cx, id, x, y - (on ? ch2 * 0.05 : 0), ch2 * (on ? 1.08 : 0.86), on ? 0.12 : 0);
      if (on) { cx.strokeStyle = GREEN; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(x - cw * 0.25, y + ch * 0.48); cx.lineTo(x + cw * 0.25, y + ch * 0.48); cx.stroke(); }
      hits.push({ x: x - cw / 2, y: y - ch / 2, w: cw, h: ch, go: () => { pick = id; say('tap'); } });
    });
    const by = tray.y + tray.h - bh - 14, bw = (tray.w - 38) / 2;
    wordButton(cx, tray.x + 14, by, bw, bh, 'Start over', () => { delete mine(ex).way[paintId]; say('change'); });
    wordButton(cx, tray.x + 24 + bw, by, bw, bh, 'Done', back);
  }
  function back() { mode = 'garden'; joy[paintId] = t; const p = spot(paintId); at = Math.floor(order().indexOf(paintId) / PER); sprinkle(p.x, p.y - p.h / 2, p.h * 0.6, 14); say('tap'); }
  function paint(x, y) {
    const q = made[paintId], b = paintBox;
    if (!q || !b || x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) return;
    const px = ((x - b.x) / b.k) | 0, py = ((y - b.y) / b.k) | 0, pg = page(paintId), lab = HGCbnEasy.pages[paintId].lab;
    let r = pg.regions.find((o) => String(o.id) === String(q.ids[py * q.w + px]));
    if (!r) {                                              // on a line: the nearest space, as in the numbered pictures
      let best = W >= 700 ? 34 : 24;
      pg.regions.forEach((o) => { const l = lab[o.id]; if (!l) return; const d = Math.hypot((l[0] * q.mw - q.x0) * b.k + b.x - x, (l[1] * q.mh - q.y0) * b.k + b.y - y); if (d < best) { best = d; r = o; } });
    }
    if (!r) return;
    const g = mine(ex), way = g.way[paintId] || (g.way[paintId] = {});
    way[r.link || r.id] = PLAIN.indexOf(pick) >= 0 ? HGCbnEasy.hex[pick] : pick;
    sprinkle(x, y, 34, 6); say('paint'); say('change');
  }

  /* ---------- the crayon she won ---------- */
  function drawCard(cx) {
    if (!card || card.t < 0) return;
    const n = CRAYONS.findIndex((c) => c[0] === card.id), k = Math.min(1, card.t / 0.35), w = Math.min(W - 40, 480), h = Math.min(H - top - low - 40, 440), x = (W - w) / 2, y = (H - h) / 2 + (1 - k) * 40;
    cx.fillStyle = 'rgba(40,30,16,' + 0.42 * k + ')'; cx.fillRect(0, 0, W, H);
    cx.save(); cx.globalAlpha = k; wood(cx, x, y, w, h);
    text(cx, 'You won a crayon!', W / 2, y + h * 0.13, 36, INK, w - 50);
    light(cx, W / 2, y + h * 0.42, h * 0.32, 1); crayon(cx, card.id, W / 2, y + h * 0.42, h * 0.4, 0.2 + Math.sin(t * 2.4) * 0.1);
    for (let i = 0; i < 6; i++) star(cx, W / 2 + Math.cos(i * TAU / 6 + t * 0.5) * h * 0.27, y + h * 0.42 + Math.sin(i * TAU / 6 + t * 0.5) * h * 0.22, 9 + 4 * Math.sin(t * 4 + i), 0.9);
    text(cx, CRAYONS[n][1] + ' crayon', W / 2, y + h * 0.69, 30, GREEN, w - 50);
    cx.restore();
    if (k < 1) return;
    hits.length = 0;                                       // only the card can be tapped
    const id = setIds(n)[SET - 1];
    wordButton(cx, W / 2 - Math.min(150, w * 0.4), y + h - 96, Math.min(300, w * 0.8), 72, 'Try it', () => { pick = card.id; card = null; paintId = id; mode = 'paint'; say('tap'); });
  }

  function draw(cx) {
    if (!ex) return;
    hits = [];
    cx.save();
    if (mode === 'paint') drawPaint(cx); else drawGarden(cx);
    bits.forEach((b) => { const k = b.t / b.life; star(cx, b.x + Math.cos(b.a) * b.r * k, b.y + Math.sin(b.a) * b.r * k - 14 * k, 9 * (1 - k) + 3, 1 - k); });
    if (mode === 'garden') drawCard(cx);
    cx.restore();
  }
  function press(x, y) {
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) { h.go(); return; } }
    if (mode === 'paint') paint(x, y); else bubble = null;
  }

  /** Four dots and the crayon they lead to, for the set that this picture belongs to. */
  function setBar(cx, extras, id, x, y, w, h) {
    wake();
    const n = Math.max(0, setOf(id)), got = setDone(extras, n), r = Math.min(h * 0.24, w / 19);
    cx.save(); wood(cx, x, y, w, h);
    for (let i = 0; i < SET; i++) {
      const a = x + w * 0.13 + i * w * 0.135, b = y + h / 2;
      cx.beginPath(); cx.arc(a, b, r, 0, TAU); cx.fillStyle = i < got ? '#4fae55' : '#fffdf4'; cx.fill(); cx.lineWidth = 2.4; cx.strokeStyle = INK; cx.stroke();
      if (i < got) { cx.strokeStyle = '#fff'; cx.lineWidth = r * 0.3; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(a - r * 0.45, b); cx.lineTo(a - r * 0.1, b + r * 0.38); cx.lineTo(a + r * 0.48, b - r * 0.4); cx.stroke(); }
    }
    if (ok('next')) cx.drawImage(ART.next, x + w * 0.645 - r, y + h / 2 - r, r * 2.2, r * 2.2);
    light(cx, x + w * 0.84, y + h / 2, h * 0.5, 0.8); crayon(cx, CRAYONS[n][0], x + w * 0.84, y + h / 2, h * 0.8, 0.2);
    cx.restore();
  }

  return {
    enter, setView, update, draw, press, setBar, fresh, crayons, picture, load: wake, SET, CRAYONS,
    peek: () => ({ mode, at, paintId, pick, bubble, card: card && card.id, shown: ex ? here() : [], hits: hits.map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h })), paintBox })
  };
})();
window.HGCbnGarden = HGCbnGarden;
