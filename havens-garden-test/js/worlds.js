'use strict';
/**
 * World 2, the Butterfly Glasshouse (HGWorld2), and World 3, Moonlily Pond (HGWorld3). Ted, Dec 30: the painted look, a few big
 * stops, clear arrows, three level buttons in every game, calm play with no way to lose.
 * Both worlds share one path, start card, win card and Bug Book. A world draws itself, and never saves or plays a sound.
 * The host calls load / enter / setView / update / draw / press / drag / release, and acts on the events update() returns:
 *   {type:'tap'} {type:'catch',n} {type:'light',n} {type:'plant',n} {type:'pick',n} {type:'jump'} {type:'bump'}
 *   {type:'finish',game,level,coins,count} {type:'bug',id,name}  {type:'change'} (keep save() now)
 *   {type:'gate'} (World 2: she tapped the open gate)  {type:'leave'} (back to the world before)
 * load({ runs, levels, bugs, dress, gate }): gate 1 opens World 2's door to Moonlily Pond; the host decides when.
 */
const HGWorld = (world) => {
  const TWO = world === 2;
  const INK = '#3b2417', GREEN = '#2f6e4c', FONT = 'px Fredoka, system-ui, sans-serif';
  // Ted 195: never show an impossible N/12 — goal is bugs from stops she can play now
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- pictures: name: [across, down, middle x, middle y] at size 1 ---------- */
  const SHARED = { sign: [320, 100, 160, 46], arrow: [84, 72, 40, 34], back: [110, 112, 55, 51], stone: [84, 46, 40, 20], done: [64, 68, 32, 30] };
  const PICS3 = {
    'stop-moths': [220, 226, 110, 110], 'stop-hive': [220, 226, 110, 110], 'stop-planter': [220, 226, 110, 110], 'stop-lanterns': [220, 226, 110, 110],
    'lamp-on': [130, 180, 65, 160], 'lamp-off': [130, 180, 65, 160], 'pad-1': [240, 110, 118, 50], 'pad-2': [240, 110, 118, 50],
    'lily-1': [150, 100, 75, 84], 'lily-2': [150, 100, 75, 84], dock: [360, 200, 14, 8], reeds: [210, 300, 90, 285],
    'willow-l': [330, 300, 0, 0], 'willow-r': [330, 300, 330, 0],
    'moth-1': [130, 130, 65, 54], 'moth-2': [130, 130, 65, 54], glowworm: [190, 130, 95, 65], 'lily-3': [150, 100, 75, 84], bud: [90, 100, 45, 88], basket: [180, 170, 90, 86], 'basket-front': [180, 170, 90, 86],
    whirligig: [130, 130, 65, 65], diver: [130, 130, 65, 65], lanternbug: [130, 130, 65, 65], mayfly: [130, 130, 65, 65],
    damselfly: [140, 130, 70, 65], strider: [140, 130, 70, 65], cricket: [140, 130, 70, 65], katydid: [140, 130, 70, 65], lacewing: [130, 130, 65, 65]
  };
  const PICS2 = {
    'stop-vines': [220, 226, 110, 110], 'stop-canopy': [220, 226, 110, 110], 'stop-orchids': [220, 226, 110, 110], gate: [220, 220, 110, 196], 'gate-open': [220, 220, 110, 196],
    'vines-l': [280, 260, 0, 0], 'vines-r': [280, 260, 280, 0], corner: [260, 240, 120, 232], branch: [430, 140, 212, 74], net: [180, 320, 86, 92], root: [260, 90, 128, 70],
    'plant-1': [180, 190, 90, 176], 'plant-2': [180, 190, 90, 176], 'plant-3': [180, 190, 90, 176], 'plant-4': [180, 190, 90, 176], 'jar-0': [100, 116, 50, 58], 'jar-1': [100, 116, 50, 58],
    'orchid-1': [76, 76, 38, 38], 'orchid-2': [76, 76, 38, 38], 'orchid-3': [76, 76, 38, 38], 'orchid-4': [76, 76, 38, 38],
    weevil: [130, 130, 65, 65], jewel: [130, 130, 65, 65], leafbug: [140, 140, 70, 74], stick: [130, 130, 65, 65], mantis: [130, 130, 65, 68]
  };
  ['blue', 'orange', 'green', 'violet', 'yellow', 'teal'].forEach((c) => { PICS2['fly-' + c] = [140, 140, 70, 74]; });
  ['swallowtail', 'paperkite', 'owl', 'atlas', 'postman', 'zebra', 'glasswing'].forEach((c) => { PICS2[c] = [140, 150, 70, 76]; });
  const PICS = Object.assign({}, SHARED, TWO ? PICS2 : PICS3);
  const ART = {};
  let asked = 0;
  const get = (key, src) => { const im = ART[key] = new Image(); im.src = src; }; // the approved originals, never a smaller copy (Ted, Jan 1, 9:10 PM)
  function wake() {
    if (asked) return;
    asked = 1;
    Object.keys(SHARED).forEach((n) => get(n, './assets/world3/' + n + '.webp'));
    Object.keys(TWO ? PICS2 : PICS3).concat(TWO ? ['glass-wide', 'glass-tall', 'run-wide', 'run-tall'] : ['pond-wide', 'pond-tall']).forEach((n) => get(n, './assets/world' + world + '/' + n + '.webp'));
    if (TWO) { [1, 2, 3, 4, 5, 6].forEach((n) => get('run-' + n, './assets/runner/haven-run-0' + n + '.png')); get('run-jump', './assets/runner/haven-jump.png'); }
    else ['jar-back', 'jar-front', 'jar-glow'].forEach((n) => get(n, './assets/firefly/' + n + '.webp'));
    if (!TWO) ['firefly-1', 'firefly-2'].forEach((n) => get(n, './assets/runner/' + n + '.webp'));
    get('bee-1', './assets/props/bee-01.png'); get('bee-2', './assets/props/bee-02.png'); get('hive', './assets/storybook/beehive-storybook.png');
    get('haven', './assets/character/haven-front.png');
  }
  const ready = () => asked && Object.keys(ART).every((n) => ART[n].complete);
  const ok = (n) => ART[n] && ART[n].naturalWidth;
  function pic(cx, n, x, y, s, turn, flip) {
    const p = PICS[n];
    if (!ok(n)) return;
    cx.save(); cx.translate(x, y); if (turn) cx.rotate(turn); cx.scale(s * (flip ? -1 : 1), s);
    cx.drawImage(ART[n], -p[2], -p[3], p[0], p[1]); cx.restore();
  }
  const glows = {};
  function glow(cx, x, y, r, rgb, a) {                 // one soft light, painted once for each color
    let c = glows[rgb];
    if (!c) {
      c = glows[rgb] = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      q.addColorStop(0, 'rgba(' + rgb + ',0.95)'); q.addColorStop(0.35, 'rgba(' + rgb + ',0.42)'); q.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    }
    const was = cx.globalAlpha; cx.globalAlpha = was * a; cx.drawImage(c, x - r, y - r, r * 2, r * 2); cx.globalAlpha = was;
  }
  /** The carved wood sign, stretched to any size with its corners kept. */
  function wood(cx, x, y, w, h) {
    const im = ART.sign, c = Math.min(h * 0.3, 22), S = 44, sx = 14, sy = 10, sw = 612, sh = 164;
    if (!ok('sign')) { cx.fillStyle = '#fdefd2'; cx.fillRect(x, y, w, h); return; }
    const X = [[sx, S, x, c], [sx + S, sw - 2 * S, x + c, w - 2 * c], [sx + sw - S, S, x + w - c, c]];
    const Y = [[sy, S, y, c], [sy + S, sh - 2 * S, y + c, h - 2 * c], [sy + sh - S, S, y + h - c, c]];
    cx.save(); cx.shadowColor = 'rgba(12,18,48,0.45)'; cx.shadowBlur = 10; cx.shadowOffsetY = 4; cx.fillStyle = '#6e4324';
    cx.beginPath(); cx.roundRect(x + 2, y + 2, w - 4, h - 4, c * 0.5); cx.fill(); cx.restore();
    X.forEach((a) => Y.forEach((b) => cx.drawImage(im, a[0], b[0], a[1], b[1], a[2], b[2], a[3] + 0.5, b[3] + 0.5)));
  }
  function say(cx, t, x, y, px, color, room) {
    cx.font = '700 ' + Math.round(px) + FONT; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = color || INK;
    cx.fillText(t, x, y + px * 0.06, room);
  }
  function play(cx, r, label) {                                        // the one big green button
    const c = Math.min(18, r.h * 0.24), g = cx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, '#a8e88e'); g.addColorStop(0.45, '#58b85c'); g.addColorStop(1, '#2a7c42');
    cx.save(); cx.shadowColor = 'rgba(12,18,48,0.5)'; cx.shadowBlur = 10; cx.shadowOffsetY = 5; cx.fillStyle = g;
    cx.beginPath(); cx.roundRect(r.x, r.y, r.w, r.h, c); cx.fill(); cx.restore();
    cx.strokeStyle = 'rgba(255,255,255,0.55)'; cx.lineWidth = 3; cx.beginPath(); cx.roundRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10, c * 0.7); cx.stroke();
    cx.strokeStyle = INK; cx.lineWidth = 2.4; cx.beginPath(); cx.roundRect(r.x, r.y, r.w, r.h, c); cx.stroke();
    const q = r.h * 0.23, ax = r.x + r.w * 0.24, ay = r.y + r.h / 2;
    cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(ax - q * 0.7, ay - q); cx.lineTo(ax + q, ay); cx.lineTo(ax - q * 0.7, ay + q); cx.closePath(); cx.fill(); cx.lineWidth = 1.8; cx.stroke();
    say(cx, label, r.x + r.w * 0.6, ay, r.h * 0.5, '#fff', r.w * 0.6);
  }
  /** Level 1/2/3 as a hanging garden sign (Ted 219 — no flat box buttons). */
  function levelBtn(cx, r, done, now) {
    const x = r.x, y = r.y, w = r.w, h = r.h;
    cx.fillStyle = 'rgba(20, 24, 48, 0.28)';
    cx.beginPath(); cx.ellipse(x + w * 0.5, y + h - 1, w * 0.4, Math.max(4, h * 0.08), 0, 0, TAU); cx.fill();
    // Irregular wood plank
    const wob = Math.max(2.5, Math.min(6, h * 0.1));
    const path = () => {
      cx.beginPath();
      cx.moveTo(x + wob * 0.6, y + 4);
      cx.quadraticCurveTo(x + w * 0.22, y + 4 - wob * 0.6, x + w * 0.5, y + 4);
      cx.quadraticCurveTo(x + w * 0.78, y + 4 + wob * 0.7, x + w - wob * 0.4, y + 4);
      cx.quadraticCurveTo(x + w + wob * 0.25, y + h * 0.5, x + w - 1, y + h - wob * 0.3);
      cx.quadraticCurveTo(x + w * 0.65, y + h + wob * 0.4, x + w * 0.35, y + h - 1);
      cx.quadraticCurveTo(x + w * 0.12, y + h + wob * 0.25, x + wob * 0.4, y + h - 2);
      cx.quadraticCurveTo(x - wob * 0.3, y + h * 0.55, x + wob * 0.6, y + 4);
      cx.closePath();
    };
    const woodG = cx.createLinearGradient(x, y, x + w * 0.15, y + h);
    if (now) { woodG.addColorStop(0, '#d8a868'); woodG.addColorStop(0.5, '#b07838'); woodG.addColorStop(1, '#7a4a1c'); }
    else if (r.open) { woodG.addColorStop(0, '#c89858'); woodG.addColorStop(0.5, '#a07034'); woodG.addColorStop(1, '#6e441c'); }
    else { woodG.addColorStop(0, '#9a8068'); woodG.addColorStop(0.5, '#7a6450'); woodG.addColorStop(1, '#564838'); }
    cx.save();
    if (now) { cx.shadowColor = 'rgba(255,210,90,0.85)'; cx.shadowBlur = 18; }
    else { cx.shadowColor = 'rgba(12,18,48,0.4)'; cx.shadowBlur = 8; cx.shadowOffsetY = 3; }
    cx.fillStyle = woodG; path(); cx.fill(); cx.restore();
    cx.strokeStyle = INK; cx.lineWidth = 2.4; path(); cx.stroke();
    // Rope loops
    const ix = Math.max(12, w * 0.14), rr = Math.max(4.5, Math.min(8, w * 0.04));
    [[x + ix, y + 6], [x + w - ix, y + 6]].forEach(([px, py]) => {
      cx.strokeStyle = '#8a5a28'; cx.lineWidth = 2.2; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(px, py - 5); cx.quadraticCurveTo(px - 3, py + 3, px, py + 8); cx.stroke();
      cx.fillStyle = '#c08a48'; cx.strokeStyle = '#5a3410'; cx.lineWidth = 1.3;
      cx.beginPath(); cx.arc(px, py + 1, rr, 0, TAU); cx.fill(); cx.stroke();
    });
    // Round carved medallion with level number
    const medR = Math.min(h * 0.22, w * 0.16, 28);
    const mx = x + w * 0.5, my = y + 10 + medR;
    const mg = cx.createRadialGradient(mx - medR * 0.25, my - medR * 0.3, medR * 0.12, mx, my, medR);
    mg.addColorStop(0, '#e8c080'); mg.addColorStop(0.55, '#b07840'); mg.addColorStop(1, '#6a3e18');
    cx.fillStyle = mg; cx.beginPath(); cx.arc(mx, my, medR, 0, TAU); cx.fill();
    cx.strokeStyle = '#4a2a12'; cx.lineWidth = Math.max(1.8, medR * 0.12); cx.stroke();
    say(cx, '' + r.level, mx, my, medR * 1.2, '#2a1608', medR * 2);
    const iy = y + h * 0.72, q = h * 0.16;
    if (done) star(cx, mx, iy, q * 1.1, 1);
    else if (r.open) {
      cx.fillStyle = '#fff8e0'; cx.strokeStyle = INK; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(mx - q * 0.65, iy - q * 0.85); cx.lineTo(mx + q * 0.95, iy); cx.lineTo(mx - q * 0.65, iy + q * 0.85); cx.closePath(); cx.fill(); cx.stroke();
    } else {
      lock(cx, mx, iy - q * 0.15, q * 0.95);
    }
  }
  function star(cx, x, y, r, on) {
    cx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    cx.closePath();
    const g = cx.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, on ? '#fff0a0' : '#efe4d0'); g.addColorStop(1, on ? '#e8a52c' : '#d2c2a4');
    cx.fillStyle = g; cx.fill(); cx.lineWidth = Math.max(1.6, r * 0.08); cx.lineJoin = 'round'; cx.strokeStyle = on ? INK : '#a08a70'; cx.stroke();
  }

  /* ---------- where things are ---------- */
  let W = 1180, H = 820, wide = 1, phone = 0, u = 1;
  /** Stops in path order. Places are parts of the screen for [wide, tall, phone]; r is the size of the picture. */
  const STOPS = TWO ? [
    { id: 'vines', name: 'Vine Run', at: [[0.352, 0.4], [0.27, 0.29], [0.28, 0.295]], game: 1 },
    { id: 'canopy', name: 'Butterfly Canopy', at: [[0.612, 0.41], [0.7, 0.42], [0.72, 0.405]], game: 1 },
    { id: 'orchids', name: 'Orchid Hive', at: [[0.866, 0.44], [0.46, 0.63], [0.42, 0.6]], game: 1 }
  ] : [
    { id: 'moths', name: 'Moth Garden', at: [[0.342, 0.468], [0.29, 0.42], [0.27, 0.335]], game: 1 },
    { id: 'lanterns', name: 'Firefly Lanterns', at: [[0.554, 0.678], [0.47, 0.665], [0.43, 0.565]], game: 1 },
    { id: 'hive', name: 'Moon Hive', at: [[0.752, 0.43], [0.72, 0.375], [0.75, 0.32]], game: 1 },
    { id: 'planter', name: 'Pond Planter', at: [[0.888, 0.688], [0.76, 0.86], [0.73, 0.8]], game: 1 }
  ];
  const GATE = TWO && [[0.7385, 0.885, 0.88], [0.79, 0.88, 0.95], [0.76, 0.85, 1.15]];     // the door at the end of the path
  const lay = () => (wide ? 0 : phone ? 2 : 1);
  function setView(w, h) {
    if (w === W && h === H && u) { return; }
    const fx = w / W, fy = h / H;
    W = w; H = h; wide = w >= h ? 1 : 0; phone = Math.min(w, h) < 600 ? 1 : 0;
    u = wide ? Math.min(w / 1180, h / 820) : phone ? Math.min(w / 390, h / 760) * 0.56 : Math.min(w / 820, h / 1100);
    if (game) game.turned(fx, fy);
  }
  function stopAt(i) {
    const p = STOPS[i].at[lay()], big = i === next(), r = (big ? 142 : 88) * u * (phone ? (big ? 0.92 : 1) : 1);
    return { x: p[0] * W, y: Math.max(p[1] * H, clearTop() + (phone ? 17 : 26 * u) * 2.9 + 8 + r * 1.06), r, big };   // never under the name sign
  }

  /* ---------- what she has done ---------- */
  let save = { runs: {}, levels: {}, bugs: [] }, dress = '', gate = 0;
  const bought = (hook, none) => (window.tedShopFx ? window.tedShopFx(hook, none) : none); // Shop tools
  const helps = (what) => (window.HGDress ? HGDress.can(dress, what) : 1);
  const BUG = TWO ? {                                                  // one new bug for each of the first finishes
    vines: [['violet-weevil', 'Violet Weevil', 'weevil'], ['jewel-beetle', 'Jewel Beetle', 'jewel'], ['leaf-bug', 'Leaf Bug', 'leafbug'], ['walking-stick', 'Walking Stick', 'stick']],
    canopy: [['emerald-swallowtail', 'Emerald Swallowtail', 'swallowtail'], ['paper-kite', 'Paper Kite', 'paperkite'], ['owl-butterfly', 'Owl Butterfly', 'owl'], ['atlas-moth', 'Atlas Moth', 'atlas']],
    orchids: [['red-postman', 'Red Postman', 'postman'], ['zebra-longwing', 'Zebra Longwing', 'zebra'], ['glasswing', 'Glasswing', 'glasswing'], ['orchid-mantis', 'Orchid Mantis', 'mantis']]
  } : {
    moths: [['luna-moth', 'Luna Moth', 'moth-1'], ['hawk-moth', 'Hawk Moth', 'moth-2'], ['green-lacewing', 'Green Lacewing', 'lacewing']],
    lanterns: [['glowworm', 'Glowworm', 'glowworm'], ['moon-cricket', 'Moon Cricket', 'cricket'], ['silver-katydid', 'Silver Katydid', 'katydid']],
    hive: [['lantern-bug', 'Lantern Bug', 'lanternbug'], ['mayfly', 'Mayfly', 'mayfly'], ['blue-damselfly', 'Blue Damselfly', 'damselfly']],
    planter: [['whirligig-beetle', 'Whirligig Beetle', 'whirligig'], ['diving-beetle', 'Diving Beetle', 'diver'], ['water-strider', 'Water Strider', 'strider']]
  };
  const runs = (id) => save.runs[id] | 0;
  const next = () => { const i = STOPS.findIndex((s) => s.game && !runs(s.id)); return i < 0 ? STOPS.length - 1 : i; };
  const open = (i) => STOPS[i].game && (i <= next() || runs(STOPS[i].id) > 0);   // the path opens one stop at a time
  const opens = (i) => 'Win ' + STOPS[i - 1].name + '!';                 // what opens a padlocked game
  const won3 = (id) => save.levels[id] | 0;                             // the hardest level she has finished
  const levelOf = (id) => Math.min(3, won3(id) + 1);
  const COINS = [0, 14, 21, 30];
  /** Bugs from stops that are open (or already played) — Ted 195 no-dead-end goal. */
  function reachableBugIds() {
    const ids = [];
    STOPS.forEach((s, i) => {
      if (!s.game || !open(i)) return;
      (BUG[s.id] || []).forEach((b) => { if (ids.indexOf(b[0]) < 0) ids.push(b[0]); });
    });
    return ids;
  }
  function bugsHave() {
    const ok = reachableBugIds();
    return save.bugs.filter((id) => ok.indexOf(id) >= 0).length;
  }
  function bugsGoal() { return Math.max(1, reachableBugIds().length); }

  let mode = 'map', stop = 0, clock = 0, t = 0, game = null, out = [], hits = {}, won = null, haven = { x: 0, y: 0, hop: 0 };
  function enter(at) { wake(); mode = 'map'; game = null; t = 0; hits = {}; if (at) { const i = STOPS.findIndex((s) => s.id === at); if (i >= 0 && open(i)) { stop = i; mode = 'card'; } } }
  function load(data) { dress = (data && data.dress) || ''; gate = data && data.gate ? 1 : 0; save = { runs: Object.assign({}, data && data.runs), levels: Object.assign({}, data && data.levels), bugs: ((data && data.bugs) || []).slice() }; }

  /* ---------- Firefly Lanterns: slide the jar to the fireflies, and each full jar lights a lantern on the pond ---------- */
  const PADS = [
    [[0.305, 0.56, 0.92], [0.5, 0.5, 0.8], [0.69, 0.545, 0.92], [0.87, 0.66, 1.08], [0.35, 0.8, 1.05], [0.62, 0.74, 0.98], [0.85, 0.47, 0.7], [0.76, 0.88, 1.1]],
    [[0.27, 0.47, 0.9], [0.62, 0.44, 0.86], [0.83, 0.56, 0.95], [0.5, 0.6, 1], [0.2, 0.61, 0.95], [0.8, 0.73, 1.05], [0.52, 0.79, 1.08], [0.82, 0.9, 1.12]],
    [[0.22, 0.45, 0.95], [0.6, 0.41, 0.9], [0.84, 0.53, 0.95], [0.48, 0.57, 1], [0.17, 0.6, 0.95], [0.8, 0.69, 1.05], [0.5, 0.75, 1.05], [0.82, 0.86, 1.1]]
  ];
  const HOW = [4, 6, 8];
  const padAt = (i) => { const p = PADS[lay()][i]; return { x: p[0] * W, y: p[1] * H + Math.sin(clock * 0.9 + i * 1.7) * 3 * u, s: p[2] * u * (phone ? 1.12 : 1) }; };
  const skyTop = () => (phone ? 150 : 150 * u);
  function drift(q, dt, speed, m, low) {                       // float from one spot to another
    q.t -= dt;
    const dx = q.gx - q.x, dy = q.gy - q.y, d = Math.hypot(dx, dy) || 1;
    if (d < 14 * u || q.t <= 0) { q.gx = rnd(m, W - m); q.gy = rnd(skyTop() + m, low - m); q.t = rnd(2.5, 5); }
    q.vx += (dx / d * speed - q.vx) * Math.min(1, dt * 2); q.vy += (dy / d * speed - q.vy) * Math.min(1, dt * 2);
    q.x = clamp(q.x + q.vx * dt, m * 0.5, W - m * 0.5); q.y = clamp(q.y + (q.vy + Math.sin(q.ph * 3) * 14 * u) * dt, skyTop() + m * 0.5, low);
    q.ph += dt; if (Math.abs(q.vx) > 4) q.turn = q.vx > 0 ? 1 : -1;
  }
  const floater = (m) => { const q = { x: rnd(m, W - m), y: rnd(skyTop() + m, H * 0.8), vx: 0, vy: 0, t: 0, ph: rnd(0, 6), turn: 1, mode: 'roam' }; q.gx = q.x; q.gy = q.y; return q; };
  const scaleAll = (list, fx, fy) => list.forEach((q) => ['x', 'gx', 'x0'].forEach((n) => { if (n in q) q[n] *= fx; }) || ['y', 'gy', 'y0'].forEach((n) => { if (n in q) q[n] *= fy; }));

  function lanterns(level) {
    const N = HOW[level - 1], per = level > 1 ? 4 : 3, FLY = () => 54 * u * (phone ? 1.25 : 1), jw = () => 176 * u * (phone ? 1.1 : 1), k = () => jw() / 174;
    const jar = { x: W * 0.56, y: H * 0.74, tx: W * 0.56, ty: H * 0.74 }, on = new Array(N).fill(0);
    let flies = [], lit = 0, inJar = 0, hold = 0, rest = 9, full = 0;
    for (let i = 0; i < 7; i++) flies.push(floater(FLY()));
    const seat = (i) => ({ x: jar.x + [-0.2, 0.18, 0.02, -0.08][i] * jw(), y: jar.y + [0.08, -0.06, 0.24, -0.22][i] * jw() + Math.sin(clock * 3 + i * 2) * 3 * u });
    const lamp = (i) => { const p = padAt(i); return { x: p.x, y: p.y - 52 * p.s }; };
    const slide = (x, y) => { jar.tx = clamp(x, jw() * 0.5, W - jw() * 0.5); jar.ty = clamp(y, skyTop() + jw() * 0.55, H - jw() * 0.6); rest = 0; };
    return {
      total: N, get count() { return lit; }, icon: 'lamp', hint: 'Slide the jar to the fireflies!', get showHint() { return !lit && !inJar; },
      press(x, y) { hold = 1; slide(x, y); }, drag(x, y) { if (hold) slide(x, y); }, release() { hold = 0; },
      turned(fx, fy) { scaleAll(flies, fx, fy); jar.x *= fx; jar.y *= fy; jar.tx *= fx; jar.ty *= fy; },
      update(dt) {
        rest += dt;
        const go = 1 - Math.exp(-dt * (hold ? 16 : 7)), reach = (jw() * 0.52 + FLY() * 0.4) * bought('lanternReach', 1), love = helps('fireflies');
        jar.x += (jar.tx - jar.x) * go; jar.y += (jar.ty - jar.y) * go;
        for (let i = 0; i < N; i++) if (i < lit) on[i] = Math.min(1, on[i] + dt * 1.6);
        flies.forEach((f) => {
          if (f.mode === 'in') { const s = seat(f.seat), g = Math.min(1, dt * 12); f.x += (s.x - f.x) * g; f.y += (s.y - f.y) * g; return; }
          if (f.mode === 'go') {
            f.t += dt; if (f.t < 0) { const s = seat(f.seat); f.x0 = f.x = s.x; f.y0 = f.y = s.y; return; }
            const q = Math.min(1, f.t / 0.9), e = q * q * (3 - 2 * q), to = lamp(f.lamp);
            f.x = f.x0 + (to.x - f.x0) * e; f.y = f.y0 + (to.y - f.y0) * e - Math.sin(q * Math.PI) * 70 * u; f.turn = to.x > f.x0 ? 1 : -1;
            if (q >= 1) { f.mode = 'gone'; if (f.last) { lit = f.lamp + 1; full = 0; out.push({ type: 'light', n: lit }); } }
            return;
          }
          if (f.mode === 'gone') { Object.assign(f, floater(FLY())); f.x = Math.random() < 0.5 ? -FLY() : W + FLY(); return; }
          drift(f, dt, (46 + level * 12) * u, FLY(), H * 0.9);
          if (love > 1 && !full) { const a = jar.x - f.x, b = jar.y - f.y, d = Math.hypot(a, b) || 1; if (d < 300 * u * love) { f.x += a / d * 34 * u * dt; f.y += b / d * 34 * u * dt; } }   // the starlight dress
          if (!full && lit < N && Math.hypot(f.x - jar.x, f.y - jar.y) < reach) {
            f.mode = 'in'; f.seat = inJar++; out.push({ type: 'catch', n: inJar });
            if (inJar >= per) { full = 1; inJar = 0; let n = 0; flies.forEach((q) => { if (q.mode === 'in') { q.mode = 'go'; q.lamp = lit; q.t = -0.35 - n * 0.14; q.last = ++n === per; q.x0 = q.x; q.y0 = q.y; } }); }
          }
        });
        return lit >= N && on[N - 1] >= 1;
      },
      draw(cx) {
        for (let i = 0; i < N; i++) {
          const p = padAt(i);
          pic(cx, i % 2 ? 'pad-2' : 'pad-1', p.x, p.y, p.s);
          pic(cx, 'lamp-off', p.x, p.y - 4 * p.s, p.s);
          if (on[i]) { glow(cx, p.x, p.y - 50 * p.s, 150 * p.s, '255,207,106', on[i]); cx.globalAlpha = on[i]; pic(cx, 'lamp-on', p.x, p.y - 4 * p.s, p.s); cx.globalAlpha = 1; }
          else if (i === lit && !full) { cx.globalAlpha = 0.35 + 0.25 * Math.sin(clock * 3); glow(cx, p.x, p.y - 50 * p.s, 105 * p.s, '255,243,196', 1); cx.globalAlpha = 1; }
        }
        const s = k(), jx = jar.x - 110 * s, jy = jar.y - 165 * s, put = (n, a) => { if (!ok(n)) return; cx.globalAlpha = a; cx.drawImage(ART[n], jx, jy, 220 * s, 270 * s); cx.globalAlpha = 1; };
        const seen = flies.filter((f) => f.mode !== 'gone');
        seen.filter((f) => f.mode === 'roam').forEach((f) => fly(cx, f, FLY()));
        glow(cx, jar.x, jar.y, jw() * 0.95, '232,255,128', 0.3 + 0.12 * inJar);
        put('jar-back', 1); if (inJar || full) put('jar-glow', 0.3 + 0.17 * (full ? 4 : inJar));
        seen.filter((f) => f.mode === 'in').forEach((f) => fly(cx, f, FLY() * 0.86));
        put('jar-front', 1);
        seen.filter((f) => f.mode === 'go').forEach((f) => fly(cx, f, FLY() * 0.86));
        if (rest > 4 && !full && lit < N) { const f = seen.filter((q) => q.mode === 'roam').sort((a, b) => Math.hypot(a.x - jar.x, a.y - jar.y) - Math.hypot(b.x - jar.x, b.y - jar.y))[0]; if (f) guide(cx, jar.x, jar.y - jw() * 0.3, f.x, f.y); }
      },
      peek: () => ({ jar: { x: jar.x, y: jar.y, w: jw() }, things: flies.map((f) => ({ x: f.x, y: f.y, mode: f.mode })), inJar })
    };
  }
  function fly(cx, f, w) {
    glow(cx, f.x - f.turn * w * 0.2, f.y + w * 0.2, w * 1.05, '232,255,128', 0.75 + 0.2 * Math.sin(f.ph * 4));
    const im = ART['firefly-' + (1 + ((f.ph * 9 | 0) % 2))];
    if (!im || !im.naturalWidth) return;
    cx.save(); cx.translate(f.x, f.y); cx.scale(f.turn, 1); cx.drawImage(im, -w / 2, -w / 2, w, w); cx.restore();
  }
  function guide(cx, x0, y0, x1, y1) {                              // dashes and a head, from here to there
    const d = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), far = Math.max(30 * u, d - 46 * u);
    cx.save(); cx.translate(x0, y0); cx.rotate(a); cx.lineCap = 'round'; cx.setLineDash([16 * u, 16 * u]); cx.lineDashOffset = -clock * 40 * u;
    [[10, INK], [6, '#ffd35a']].forEach(([w, c]) => { cx.lineWidth = w * u; cx.strokeStyle = c; cx.beginPath(); cx.moveTo(20 * u, 0); cx.lineTo(far - 20 * u, 0); cx.stroke(); });
    cx.restore(); pic(cx, 'arrow', x0 + Math.cos(a) * far, y0 + Math.sin(a) * far, 0.8 * u, a);
  }

  /* ---------- Moth Garden: moths love the light, so she leads them to the moon lilies ---------- */
  function moths(level) {
    const LILIES = [4, 6, 8][level - 1], N = LILIES * 2, SZ = () => 0.74 * u * (phone ? 1.2 : 1), near = () => 190 * u * (phone ? 1.1 : 1) * helps('butterflies');
    const lamp = { x: W * 0.56, y: H * 0.66, tx: W * 0.56, ty: H * 0.66 }, open = new Array(LILIES).fill(0), sat = new Array(LILIES).fill(0);
    let list = [], home = 0, hold = 0, rest = 9, made = 0;
    const fresh = (edge) => { const q = floater(70 * u); q.kind = made++ % 3 === 2 ? 2 : 1; if (edge) { q.x = Math.random() < 0.5 ? -60 * u : W + 60 * u; q.gx = W / 2; } return q; };
    for (let i = 0; i < Math.min(5, N); i++) list.push(fresh(0));
    const bloom = (i) => { const p = padAt(i); return { x: p.x, y: p.y - 40 * p.s, s: p.s }; };
    const slide = (x, y) => { lamp.tx = clamp(x, 50 * u, W - 50 * u); lamp.ty = clamp(y, skyTop() + 60 * u, H - 40 * u); rest = 0; };
    return {
      total: N, get count() { return home; }, icon: 'moth', hint: 'Lead the moths to the lilies!', get showHint() { return !home; },
      press(x, y) { hold = 1; slide(x, y); }, drag(x, y) { if (hold) slide(x, y); }, release() { hold = 0; },
      turned(fx, fy) { scaleAll(list, fx, fy); lamp.x *= fx; lamp.y *= fy; lamp.tx *= fx; lamp.ty *= fy; },
      update(dt) {
        rest += dt;
        const go = 1 - Math.exp(-dt * (hold ? 14 : 6));
        lamp.x += (lamp.tx - lamp.x) * go; lamp.y += (lamp.ty - lamp.y) * go;
        for (let i = 0; i < LILIES; i++) open[i] += ((sat[i] / 2) - open[i]) * Math.min(1, dt * 3);
        const led = list.filter((q) => q.mode === 'roam' && q.love > 0.2).length;       // two at a time, so she makes a few trips
        list.forEach((q) => {
          q.ph += dt;
          if (q.mode === 'sit') { const b = bloom(q.on), g = Math.min(1, dt * 6); q.x += (b.x + (q.side ? 26 : -26) * b.s - q.x) * g; q.y += (b.y - 16 * b.s - q.y) * g; return; }
          const d = Math.hypot(q.x - lamp.x, q.y - lamp.y);
          q.love = d < near() && (q.love > 0.2 || led < 2) ? Math.min(1, (q.love || 0) + dt * 3) : Math.max(0, (q.love || 0) - dt);
          if (q.love > 0.2) {                                        // it circles the light and comes along
            const a = q.ph * 1.6 + q.kind * 2, tx = lamp.x + Math.cos(a) * 58 * u, ty = lamp.y - 60 * u + Math.sin(a) * 34 * u, v = Math.min(1, dt * (3.2 - level * 0.3) * bought('mothFast', 1));
            q.turn = tx > q.x ? 1 : -1; q.x += (tx - q.x) * v; q.y += (ty - q.y) * v; q.vx = q.vy = 0; q.gx = q.x; q.gy = q.y; q.t = 0.4;
          } else drift(q, dt, (34 + level * 10) * u, 60 * u, H * 0.8);
          for (let i = 0; i < LILIES; i++) {
            const b = bloom(i);
            if (sat[i] < 2 && q.love > 0.2 && Math.hypot(q.x - b.x, q.y - b.y) < 78 * b.s) { q.mode = 'sit'; q.on = i; q.side = sat[i]++; home++; out.push({ type: 'catch', n: home }); if (sat[i] === 2) out.push({ type: 'light', n: i + 1 }); break; }
          }
        });
        while (list.length < N && list.filter((q) => q.mode === 'roam').length < 5) list.push(fresh(1));
        return home >= N && open.every((v) => v > 0.95);
      },
      draw(cx) {
        for (let i = 0; i < LILIES; i++) {
          const p = padAt(i);
          pic(cx, i % 2 ? 'pad-2' : 'pad-1', p.x, p.y, p.s);
          if (open[i] > 0.02) glow(cx, p.x, p.y - 40 * p.s, 130 * p.s, '255,243,196', open[i] * 0.9);
          pic(cx, i % 2 ? 'lily-2' : 'lily-1', p.x, p.y - 4 * p.s, p.s * (0.92 + 0.14 * open[i]));
          if (sat[i] < 2) { cx.globalAlpha = 0.3 + 0.2 * Math.sin(clock * 3 + i); glow(cx, p.x, p.y - 40 * p.s, 80 * p.s, '255,243,196', 1); cx.globalAlpha = 1; }
        }
        list.filter((q) => q.mode === 'sit').forEach((q) => moth(cx, q, SZ() * 0.84));
        glow(cx, lamp.x, lamp.y - 46 * u, near() * 1.15, '255,207,106', 0.8);
        pic(cx, 'lamp-on', lamp.x, lamp.y, 0.92 * u * (phone ? 1.15 : 1));
        list.filter((q) => q.mode !== 'sit').forEach((q) => moth(cx, q, SZ()));
        if (rest > 4 && home < N) {
          const with1 = list.find((q) => q.mode === 'roam' && q.love > 0.2);
          if (with1) { const i = sat.findIndex((n) => n < 2), b = bloom(i); guide(cx, lamp.x, lamp.y - 30 * u, b.x, b.y); }
          else { const q = list.filter((m) => m.mode === 'roam').sort((a, b) => Math.hypot(a.x - lamp.x, a.y - lamp.y) - Math.hypot(b.x - lamp.x, b.y - lamp.y))[0]; if (q) guide(cx, lamp.x, lamp.y - 30 * u, q.x, q.y); }
        }
      },
      peek: () => ({ jar: { x: lamp.x, y: lamp.y, w: 90 * u }, things: list.map((q) => ({ x: q.x, y: q.y, mode: q.mode, love: q.love || 0 })), lilies: sat.map((n, i) => Object.assign({ n }, bloom(i))) })
    };
  }
  function moth(cx, q, s) {
    if (!ok('moth-' + q.kind)) return;
    const p = PICS['moth-1'], beat = q.mode === 'sit' ? 0.86 + 0.12 * Math.sin(q.ph * 2) : 0.72 + 0.28 * Math.sin(q.ph * 11);
    cx.save(); cx.translate(q.x, q.y); cx.rotate(q.mode === 'sit' ? (q.side ? 0.16 : -0.16) : q.turn * 0.12); cx.scale(s * beat, s);
    cx.drawImage(ART['moth-' + q.kind], -p[2], -p[3], p[0], p[1]); cx.restore();
  }

  /* ---------- Pond Planter: carry a bud to an empty pad, the moon opens it, then pick the lily ---------- */
  function planter(level) {
    const P = [4, 6, 8][level - 1], N = [6, 9, 12][level - 1], GROW = 3.4 * bought('lilyFast', 1), beds = [];
    for (let i = 0; i < P; i++) beds.push({ state: 'empty', t: 0, kind: 1 + i % 3 });
    let got = 0, held = null, rest = 9, sent = 0, flying = [];
    const home = () => ({ x: W * (wide ? 0.49 : 0.5), y: H - (phone ? 102 : 156 * u), s: u * (phone ? 1.3 : 1) });
    const left = () => N - got - flying.length - beds.filter((b) => b.state !== 'empty').length - (held ? 1 : 0);
    const spot = (x, y, pad, want) => { let best = -1, far = pad; for (let i = 0; i < P; i++) { const p = padAt(i), d = Math.hypot(x - p.x, y - (p.y - 34 * p.s)); if (want(beds[i]) && d < far) { far = d; best = i; } } return best; };
    const reach = () => 118 * u * (phone ? 1.3 : 1), empty = (b) => b.state === 'empty', ripe = (b) => b.state === 'open';
    const plant = (i) => { beds[i].state = 'grow'; beds[i].t = 0; beds[i].kind = 1 + sent++ % 3; held = null; out.push({ type: 'plant', n: i + 1 }); };
    return {
      total: N, get count() { return got; }, icon: 'lily', hint: 'Carry a bud to a lily pad!', get showHint() { return !sent; },
      press(x, y) {
        rest = 0;
        const i = spot(x, y, reach(), ripe);
        if (i >= 0) { const p = padAt(i); beds[i].state = 'empty'; flying.push({ x0: p.x, y0: p.y - 40 * p.s, t: 0, kind: beds[i].kind }); out.push({ type: 'pick', n: got + flying.length }); return; }
        const h = home();
        if (left() > 0 && Math.hypot(x - h.x, y - h.y) < 100 * h.s) { held = { x, y }; return; }
        const e = spot(x, y, reach() * 0.8, empty); if (e >= 0 && left() > 0) plant(e);              // a tap on the pad plants too
      },
      drag(x, y) { if (held) { held.x = x; held.y = y; rest = 0; } },
      release() { if (!held) return; const i = spot(held.x, held.y, reach() * 1.15, empty); if (i >= 0) plant(i); else held = null; },
      turned(fx, fy) { held = null; flying.forEach((f) => { f.x0 *= fx; f.y0 *= fy; }); },
      update(dt) {
        rest += dt;
        beds.forEach((b, i) => { b.t += dt; if (b.state === 'grow' && b.t >= GROW) { b.state = 'open'; b.t = 0; out.push({ type: 'light', n: i + 1 }); } });
        flying = flying.filter((f) => { f.t += dt * 1.5; if (f.t < 1) return true; got++; out.push({ type: 'catch', n: got }); return false; });
        return got >= N;
      },
      draw(cx) {
        const h = home();
        for (let i = 0; i < P; i++) {
          const p = padAt(i), b = beds[i]; pic(cx, i % 2 ? 'pad-2' : 'pad-1', p.x, p.y, p.s);
          if (b.state === 'empty') { if (left() > 0) { cx.globalAlpha = 0.45 + 0.25 * Math.sin(clock * 3 + i); glow(cx, p.x, p.y - 12 * p.s, 86 * p.s, '255,243,196', held ? 1 : 0.7); cx.globalAlpha = 1; } }
          else if (b.state === 'grow') {
            const g = b.t / GROW, q = 0.62 + 0.38 * Math.min(1, g * 1.6);
            cx.save(); cx.globalAlpha = 0.34 * Math.sin(g * Math.PI); const ray = cx.createLinearGradient(0, p.y - 330 * p.s, 0, p.y); ray.addColorStop(0, 'rgba(255,246,208,0)'); ray.addColorStop(1, 'rgba(255,246,208,1)');
            cx.fillStyle = ray; cx.beginPath(); cx.moveTo(p.x + 90 * p.s, p.y - 330 * p.s); cx.lineTo(p.x + 150 * p.s, p.y - 330 * p.s); cx.lineTo(p.x + 74 * p.s, p.y); cx.lineTo(p.x - 74 * p.s, p.y); cx.fill(); cx.restore();
            const o = clamp((g - 0.72) / 0.28, 0, 1); if (o < 1) { cx.globalAlpha = 1 - o; pic(cx, 'bud', p.x, p.y - 4 * p.s, p.s * q); } cx.globalAlpha = o; if (o) pic(cx, 'lily-' + b.kind, p.x, p.y - 4 * p.s, p.s * (0.6 + 0.4 * o)); cx.globalAlpha = 1;
          } else {
            glow(cx, p.x, p.y - 40 * p.s, 135 * p.s, '255,243,196', 0.85); pic(cx, 'lily-' + b.kind, p.x, p.y - 4 * p.s, p.s * (1.04 + 0.04 * Math.sin(clock * 5 + i)));
          }
        }
        glow(cx, h.x, h.y, 130 * h.s, '255,207,106', 0.55);
        { const n = Math.min(3, left()); pic(cx, 'basket', h.x, h.y, h.s); for (let i = 0; i < n; i++) pic(cx, 'bud', h.x + (i - (n - 1) / 2) * 36 * h.s, h.y + 16 * h.s, 0.72 * h.s, (i - (n - 1) / 2) * 0.24); pic(cx, 'basket-front', h.x, h.y, h.s); }
        flying.forEach((f) => { const e = f.t * f.t * (3 - 2 * f.t); pic(cx, 'lily-' + f.kind, f.x0 + (h.x - f.x0) * e, f.y0 + (h.y - f.y0) * e - Math.sin(f.t * Math.PI) * 90 * u, u * (1 - e * 0.45)); });
        if (held) { glow(cx, held.x, held.y - 30 * u, 70 * u, '255,243,196', 0.8); pic(cx, 'bud', held.x, held.y + 10 * u, u * (phone ? 1.3 : 1)); }
        if (rest > 4) { const i = beds.findIndex(ripe), e = beds.findIndex(empty); if (i >= 0) { const p = padAt(i); pic(cx, 'arrow', p.x, p.y - (150 + Math.sin(clock * 5) * 8) * p.s, 0.9 * u * (phone ? 1.2 : 1), Math.PI / 2); } else if (e >= 0 && left() > 0) { const p = padAt(e); guide(cx, h.x, h.y - 70 * h.s, p.x, p.y - 20 * p.s); } }
      },
      peek: () => ({ jar: Object.assign({ w: 150 * u }, home()), things: [], beds: beds.map((b, i) => { const p = padAt(i); return { x: p.x, y: p.y - 34 * p.s, state: b.state }; }), buds: left() })
    };
  }

  /* ---------- Moon Hive: each bee asks for a color of lily; tap that lily and the bee brings home moon honey ---------- */
  function hive(level) {
    const L = [4, 6, 8][level - 1], N = [6, 9, 12][level - 1], COLORS = level > 1 ? 3 : 2, LONG = level > 2 ? 2 : 1;
    const nap = new Array(L).fill(0), shy = new Array(L).fill(0), color = (i) => 1 + i % COLORS;
    let made = 0, home = 0, rest = 9, away = [], bee = null;
    // Wide screens: the bee asks from the left of the count sign and the hive hangs on its right, so nothing sits under the sign
    const at = () => { const s = u * (phone ? 1.15 : 1), q = signR(), b = backR(); return wide ? { x: Math.max(W * 0.86, q.x + q.w + 104 * s), y: H * 0.29, s } : { x: W * (phone ? 0.82 : 0.6), y: Math.max(H * 0.265, b.y + b.h + 8 + 66 * s, q.y + q.h + 62 * s), s }; };
    const top1 = (i) => { const p = padAt(i); return { x: p.x, y: p.y - 74 * p.s }; };
    const ask = () => { const want = []; for (let i = 0; i < LONG; i++) want.push(1 + (made * 2 + i * (made % 2 ? 1 : 2) + (made / 3 | 0)) % COLORS); made++; bee = { want, x: at().x - 60 * u, y: at().y + 40 * u, ph: made, got: 0 }; };
    ask();
    const asks = (h) => { const q = signR(), b = backR(); return wide ? Math.min(h.s, (q.x - b.x - b.w - 14) / 290) : h.s; };   // size of the bee and its bubble, so both fit beside the sign
    const seat = () => { const h = at(), q = signR(); return wide ? { x: q.x - 52 * asks(h), y: q.y + q.h / 2 + 16 * h.s } : { x: h.x - 150 * h.s, y: h.y + 4 * h.s }; };
    return {
      total: N, get count() { return home; }, icon: 'bee', hint: 'Tap the lily the bee wants!', get showHint() { return !away.length && !home; },
      press(x, y) {
        rest = 0; let best = -1, far = 130 * u * (phone ? 1.3 : 1);
        for (let i = 0; i < L; i++) { const p = padAt(i), d = Math.hypot(x - p.x, y - (p.y - 36 * p.s)); if (d < far) { far = d; best = i; } }
        if (best < 0 || !bee) return;
        if (nap[best] > 0 || color(best) !== bee.want[bee.got]) { shy[best] = 0.5; return; }            // the lily only shakes its head
        nap[best] = 99; (bee.path = bee.path || []).push(best); bee.got++; out.push({ type: 'tap' });
        if (bee.got >= bee.want.length) { away.push(Object.assign(bee, { leg: 0, t: 0, x0: bee.x, y0: bee.y })); bee = null; }
      },
      drag() {}, release() {},
      turned(fx, fy) { away.forEach((b) => { b.x0 *= fx; b.y0 *= fy; b.x *= fx; b.y *= fy; }); },
      update(dt) {
        rest += dt;
        for (let i = 0; i < L; i++) { nap[i] = Math.max(0, nap[i] - dt); shy[i] = Math.max(0, shy[i] - dt); }
        if (!bee && made < N && away.length < 3) ask();
        if (bee) { const s = seat(), g = Math.min(1, dt * 5); bee.ph += dt; bee.x += (s.x - bee.x) * g; bee.y += (s.y + Math.sin(bee.ph * 3) * 6 * u - bee.y) * g; bee.turn = -1; }
        away = away.filter((b) => {
          b.ph += dt; b.t += dt; const back = b.leg >= b.path.length, h = at(), to = back ? { x: h.x, y: h.y + 34 * h.s } : top1(b.path[b.leg]);
          const q = Math.min(1, b.t / 0.85), e = q * q * (3 - 2 * q); b.x = b.x0 + (to.x - b.x0) * e; b.y = b.y0 + (to.y - b.y0) * e - Math.sin(q * Math.PI) * 46 * u; b.turn = to.x > b.x0 ? 1 : -1;
          if (b.t < (back ? 0.85 : 1.5)) return true;
          if (back) { home++; out.push({ type: 'catch', n: home }); if (home % 3 === 0) out.push({ type: 'light', n: home / 3 }); return false; }
          nap[b.path[b.leg]] = 2; b.leg++; b.t = 0; b.x0 = b.x; b.y0 = b.y; b.drop = 1; return true;
        });
        return home >= N;
      },
      draw(cx) {
        const h = at();
        for (let i = 0; i < L; i++) {
          const p = padAt(i), n = nap[i] > 0, c = 'lily-' + color(i); pic(cx, i % 2 ? 'pad-2' : 'pad-1', p.x, p.y, p.s);
          const yes = bee && !n && color(i) === bee.want[bee.got];
          if (yes && rest > 3) glow(cx, p.x, p.y - 40 * p.s, 120 * p.s, '255,243,196', 0.55 + 0.35 * Math.sin(clock * 4));
          cx.globalAlpha = n && nap[i] < 50 ? 0.55 : 1; pic(cx, c, p.x + Math.sin(shy[i] * 38) * 9 * p.s * (shy[i] ? 1 : 0), p.y - 4 * p.s, p.s * 1.04); cx.globalAlpha = 1;
        }
        glow(cx, h.x, h.y, 210 * h.s, '255,207,106', 0.35 + 0.5 * home / N);
        if (ok('hive')) cx.drawImage(ART.hive, h.x - 92 * h.s, h.y - 100 * h.s, 184 * h.s, 200 * h.s);
        away.forEach((b) => { if (b.drop) glow(cx, b.x, b.y + 20 * u, 40 * u, '255,226,122', 1); beePic(cx, b, h.s); });
        if (bee) {
          const z = asks(h); beePic(cx, bee, z); const n = bee.want.length, w = (n * 84 + 26) * z, bh = 86 * z, bx = clamp(bee.x - w - 44 * z, 8, W), by = bee.y - 62 * z;
          cx.fillStyle = '#fffaf0'; cx.strokeStyle = INK; cx.lineWidth = 2.6 * z; cx.beginPath(); cx.roundRect(bx, by, w, bh, 20 * z); cx.fill(); cx.stroke();
          [[bx + w + 10 * z, by + 56 * z, 7], [bx + w + 25 * z, by + 62 * z, 4.5]].forEach(([x, y, r]) => { cx.beginPath(); cx.arc(x, y, r * z, 0, TAU); cx.fill(); cx.stroke(); });
          bee.want.forEach((c, i) => { cx.globalAlpha = i < bee.got ? 0.3 : 1; pic(cx, 'lily-' + c, bx + (55 + i * 84) * z, by + 62 * z, 0.56 * z); cx.globalAlpha = 1; });
          if (rest > 6) { const i = nap.findIndex((v, j) => v <= 0 && color(j) === bee.want[bee.got]); if (i >= 0) { const p = padAt(i); pic(cx, 'arrow', p.x, p.y - (130 + Math.sin(clock * 5) * 8) * p.s, 0.9 * u * (phone ? 1.2 : 1), Math.PI / 2); } }
        }
      },
      peek: () => ({ jar: { x: at().x, y: at().y, w: 180 * u }, things: [], want: bee ? bee.want[bee.got] : 0, flowers: nap.map((n, i) => { const p = padAt(i); return { x: p.x, y: p.y - 34 * p.s, color: color(i), ready: n <= 0 }; }) })
    };
  }
  function beePic(cx, b, s) {
    const im = ART['bee-' + (1 + ((b.ph * 10 | 0) % 2))]; if (!im || !im.naturalWidth) return;
    const w = 74 * s; cx.save(); cx.translate(b.x, b.y); cx.scale(b.turn > 0 ? -1 : 1, 1); cx.drawImage(im, -w / 2, -w / 2, w, w * im.naturalHeight / im.naturalWidth); cx.restore();
  }
  function lock(cx, x, y, r) {
    cx.strokeStyle = INK; cx.lineWidth = r * 0.42; cx.beginPath(); cx.arc(x, y - r * 0.25, r * 0.52, Math.PI, 0); cx.stroke();
    cx.fillStyle = '#f6c840'; cx.lineWidth = Math.max(1.6, r * 0.09); cx.beginPath(); cx.roundRect(x - r * 0.85, y - r * 0.28, r * 1.7, r * 1.25, r * 0.2); cx.fill(); cx.stroke();
    cx.fillStyle = INK; cx.beginPath(); cx.arc(x, y + r * 0.28, r * 0.18, 0, TAU); cx.fill();
  }

  /* ======================= WORLD 2, the Butterfly Glasshouse ======================= */
  /* ---------- Vine Run: down the garden path for orchids. Slide to steer, tap to jump. A bump only slows her. ---------- */
  function vines(level) {
    const N = [12, 18, 24][level - 1], SP = [0.25, 0.29, 0.33][level - 1], FAR = 5;
    const gy = () => H * (phone ? 0.85 : 0.9), LW = () => Math.min(W * 0.29, 250 * u * (phone ? 1.2 : 1)), tall = () => 300 * u * (phone ? 1.25 : 1);
    const at = (lane, z) => { const p = 1 / (1 + z * FAR), hy = horizon(); return { x: W / 2 + lane * LW() * p, y: hy + (gy() - hy) * p, p }; };
    let hx = 0, tx = 0, jump = 0, bump = 0, got = 0, away = 0, list = [], next = 0.2, wave = 0, tap = null, run = 0, jumped = 0, late = 0, was = null;
    const deco = []; for (let i = 0; i < 12; i++) deco.push({ z: i / 12 * 1.3, arch: i === 4 || i === 10, side: i % 2 ? 1 : -1, w: 1.75 + (i * 0.618 % 1) * 1.1, kind: i % 3 });
    const row = () => {                                               // one little puzzle at a time, always with a clear way
      const lane = was === null ? (Math.random() < 0.5 ? -1 : 1) : [-1, 0, 1].filter((l) => l !== was)[Math.random() * 2 | 0], c = 1 + (wave % 4), k = wave % 4; wave++; was = lane;   // a new lane every time, so she always gets to steer
      for (let i = 0; i < 3; i++) list.push({ kind: 'orchid', lane, z: 1.12 + i * 0.1, c });
      if (k === 1 || k === 3) { const o = [-1, 0, 1].filter((l) => l !== lane); list.push({ kind: 'bush', lane: o[Math.random() * 2 | 0], z: 1.22 }); if (level > 1) list.push({ kind: 'bush', lane: o[0], z: 1.42 }); }
      if (k === 2) list.push({ kind: 'root', lane: 0, all: 1, z: 1.55 });
    };
    const hop = () => { if (jump <= 0) { jump = 0.78; jumped = 1; out.push({ type: 'jump' }); } };
    const steer = (x) => { tx = clamp((x - W / 2) / LW(), -1, 1); };
    return {
      total: N, get count() { return got; }, icon: 'orchid', run: 1, get hint() { return got ? 'Tap to jump over the roots!' : 'Slide to the orchids!'; }, get showHint() { return got < 1 || (!jumped && list.some((q) => q.kind === 'root' && q.z < 0.75)); },
      press(x, y) { tap = { x, y, t: 0 }; steer(x); },
      drag(x, y) { if (!tap) return; steer(x); if (tap.y - y > 34) { hop(); tap.y = -1e6; tap.t = 9; } },
      release() { if (tap && tap.t < 0.28 && tap.y > 0) hop(); tap = null; },
      turned() {},
      update(dt) {
        if (tap) tap.t += dt;
        bump = Math.max(0, bump - dt); jump = Math.max(0, jump - dt); late = Math.max(0, late - dt);
        const v = SP * (bump > 0 ? 0.35 : 1) * dt; run += dt * (bump > 0 ? 5 : 11); hx += (tx - hx) * Math.min(1, dt * 9);
        deco.forEach((d) => { d.z -= v; if (d.z < -0.16) { d.z += 1.3; } });
        if (got < N) { next -= v; if (next <= 0) { row(); next = 0.62; } } else away += dt;
        list = list.filter((q) => {
          const was = q.z; q.z -= v;
          if (q.got) { q.got += dt * 2.2; return q.got < 2; }
          if (was > 0.02 && q.z <= 0.02) {
            const near = q.all || Math.abs(hx - q.lane) < 0.52;
            if (q.kind === 'orchid' && near && got < N) { got++; q.got = 1; out.push({ type: 'catch', n: got }); return true; }
            if (q.kind !== 'orchid' && near && !(jump > 0.1 && jump < 0.72) && got < N) { bump = 0.75 * bought('bumpShort', 1); q.hit = 1; out.push({ type: 'bump' }); }
          }
          return q.z > -0.17;
        });
        return got >= N && away > 0.9;
      },
      draw(cx) {
        const hy = horizon(), edge = (z, s) => at(s * 1.62, z), a = edge(5, -1), b = edge(5, 1), c = edge(-0.12, 1), d = edge(-0.12, -1), g = cx.createLinearGradient(0, hy, 0, H);
        g.addColorStop(0, '#d8bd88'); g.addColorStop(0.4, '#ecd29e'); g.addColorStop(1, '#f6e2b8');
        cx.fillStyle = g; cx.strokeStyle = 'rgba(150,116,62,0.55)'; cx.lineWidth = 4 * Math.max(0.7, u); cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.lineTo(c.x, c.y); cx.lineTo(d.x, d.y); cx.closePath(); cx.fill(); cx.stroke();
        for (let i = 0; i < 16; i++) {                                 // stones in the path, and tufts at its edges, show how fast she goes
          const z = ((i / 16 * 1.3 + deco[0].z) % 1.3 + 1.3) % 1.3 - 0.12, q = at(((i * 0.618) % 1) * 2.4 - 1.2, z); cx.globalAlpha = 0.4; cx.fillStyle = i % 2 ? '#c8a468' : '#fff2d2'; cx.beginPath(); cx.ellipse(q.x, q.y, 26 * u * q.p, 8 * u * q.p, 0, 0, TAU); cx.fill(); cx.globalAlpha = 1;
          [-1, 1].forEach((s) => { const e = at(s * 1.62, z); cx.fillStyle = i % 2 ? '#5fa04a' : '#7fbd58'; cx.beginPath(); for (let j = -2; j <= 2; j++) { cx.moveTo(e.x + (j * 8 - 4) * u * e.p, e.y + 4 * e.p); cx.lineTo(e.x + j * 11 * u * e.p, e.y - 26 * u * e.p); cx.lineTo(e.x + (j * 8 + 4) * u * e.p, e.y + 4 * e.p); } cx.fill(); });
        }
        const s1 = u * (phone ? 1.25 : 1), all = deco.map((q) => ({ z: q.z, d: q })).concat(list.map((q) => ({ z: q.z, i: q }))).sort((m, n) => n.z - m.z);
        let shown = 0; const me = () => { shown = 1; this.haven(cx); };
        const arch = (z) => {                                          // a garden arch with vines, to run through
          const l = at(-1.72, z), r = at(1.72, z), q = l.p, h = (tall() * 1.72) * q, w = r.x - l.x, y = l.y - h, wd = 20 * s1 * q;
          [[l.x, y, wd, h], [r.x - wd, y, wd, h], [l.x - 14 * q, y - wd * 0.6, w + 28 * q, wd * 1.2]].forEach(([a1, b1, c1, d1]) => { const g1 = cx.createLinearGradient(a1, b1, a1 + (c1 > d1 ? 0 : c1), b1 + (c1 > d1 ? d1 : 0)); g1.addColorStop(0, '#e3b27a'); g1.addColorStop(0.5, '#b98050'); g1.addColorStop(1, '#7a4c2a'); cx.fillStyle = g1; cx.fillRect(a1, b1, c1, d1); cx.strokeStyle = INK; cx.lineWidth = Math.max(0.8, 2.4 * q); cx.strokeRect(a1, b1, c1, d1); });
          const v = w * 0.44 / 280; pic(cx, 'vines-l', l.x, y, v); pic(cx, 'vines-r', r.x, y, v);
          [0.12, 0.5, 0.88].forEach((o, i) => pic(cx, 'orchid-' + (1 + i), l.x + w * o, y, 0.95 * s1 * q));
        };
        all.forEach((e) => {
          if (e.z < 0.02 && !shown) me();
          cx.globalAlpha = clamp((1.12 - e.z) * 5, 0, 1);
          if (e.d && e.d.arch) arch(Math.max(-0.15, e.z));
          else if (e.d) { const q = at(e.d.side * e.d.w, e.z); pic(cx, e.d.kind === 1 ? 'corner' : 'plant-' + (1 + (e.d.w * 40 | 0) % 4), q.x, q.y, s1 * q.p * (e.d.kind === 1 ? 1.25 : 1.35), 0, e.d.side > 0); }
          else {
            const i = e.i, q = at(i.all ? 0 : i.lane, Math.max(-0.15, i.z));
            if (i.kind === 'root') { [-1, 0, 1].forEach((l) => { const r = at(l, i.z); pic(cx, 'root', r.x, r.y, LW() * 1.06 / 250 * r.p, 0, l === 0); }); }
            else if (i.kind === 'bush') pic(cx, 'corner', q.x, q.y + 6 * q.p, s1 * q.p * 0.92);
            else if (i.got) { const k = i.got - 1, m = at(hx, 0); cx.globalAlpha = 1 - k; pic(cx, 'orchid-' + i.c, m.x, m.y - tall() * (0.55 + k * 0.6), s1 * (1.1 + k * 0.5)); }
            else { const r = q.y - (64 + Math.sin(clock * 4 + i.z * 9) * 6) * s1 * q.p; glow(cx, q.x, r, 74 * s1 * q.p, '255,246,190', 0.85); pic(cx, 'orchid-' + i.c, q.x, r, s1 * q.p * 1.2, Math.sin(clock * 2 + i.z * 7) * 0.2); }
          }
          cx.globalAlpha = 1;
        });
        if (!shown) me();
      },
      haven(cx) {
        const q = at(hx, 0), h = tall(), up = jump > 0 ? Math.sin((1 - jump / 0.78) * Math.PI) * h * 0.42 : 0, n = jump > 0.06 ? 'run-jump' : 'run-' + (1 + (run | 0) % 6), im = ART[n];
        cx.fillStyle = 'rgba(60,40,16,0.34)'; cx.beginPath(); cx.ellipse(q.x, q.y, h * 0.2 * (1 - up / h * 0.7), h * 0.04, 0, 0, TAU); cx.fill();
        if (!im || !im.naturalWidth) return;
        const pc = (dress && window.HGDresses && HGDresses.picture(dress, 'runner/haven-' + (n === 'run-jump' ? 'jump' : n.replace('-', '-0')) + '.webp')) || (dress && window.HGDress ? HGDress.wear(im, dress) : im), w = h * 256 / 320, y = q.y - h * (n === 'run-jump' ? 0.88 : 1) - up;
        cx.save(); cx.translate(q.x, y + h / 2); cx.rotate(bump > 0 ? Math.sin(bump * 26) * 0.09 : (tx - hx) * 0.16); cx.drawImage(pc, -w / 2, -h / 2, w, h); cx.restore();
        if (dress && window.HGDress) HGDress.sparkle(cx, pc, dress, q.x - w / 2, y, w, h, clock, 1);
      },
      peek: () => ({ jar: Object.assign({ w: 80 }, at(hx, 0)), things: [], hx, lane: LW(), items: list.filter((q) => !q.got).map((q) => ({ kind: q.kind, lane: q.lane, z: q.z })), jump, bump })
    };
  }

  /* ---------- Butterfly Canopy: butterflies rest on high and low branches; the net brings them down to play with Haven ---------- */
  const BOUGHS = [[[0.44, 0.33, 1], [0.79, 0.29, -1], [0.46, 0.62, -1], [0.8, 0.59, 1]], [[0.3, 0.26, 1], [0.7, 0.36, -1], [0.33, 0.49, 1], [0.7, 0.62, -1]], [[0.32, 0.27, 1], [0.68, 0.375, -1], [0.32, 0.48, 1], [0.66, 0.6, -1]]];
  const FLIES = ['blue', 'orange', 'green', 'violet', 'yellow', 'teal'];
  function canopy(level) {
    const N = [10, 14, 18][level - 1], REST = [4.6, 3.6, 2.8][level - 1], SHY = [9, 1, 0.65][level - 1], bs = () => u * (phone ? 1.02 : wide ? 0.92 : 0.94);
    const seat = (n) => { const b = BOUGHS[lay()][n / 3 | 0], k = n % 3; return { x: b[0] * W + (k - 1) * 122 * bs(), y: b[1] * H + Math.sin(clock * 0.8 + (n / 3 | 0) * 2) * 4 * u - 30 * bs() }; };
    const net = { x: W * 0.6, y: H * 0.8, tx: W * 0.6, ty: H * 0.8 }, R = () => 78 * u * (phone ? 1.25 : 1) * (helps('butterflies') > 1 ? 1.2 : 1) * bought('canopyNet', 1);
    let list = [], hold = 0, rest = 9, got = 0, made = 0;
    const free = () => { const used = list.filter((q) => q.mode !== 'free').map((q) => q.on), all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((n) => used.indexOf(n) < 0); return all[Math.random() * all.length | 0]; };
    const add = (edge) => { const n = free(), s = seat(n), q = { on: n, c: FLIES[made++ % 6], ph: rnd(0, 6), t: rnd(1, REST), shy: 0, mode: 'sit', x: s.x, y: s.y, turn: 1 }; if (edge) { q.mode = 'go'; q.t = 0; q.x0 = q.x = Math.random() < 0.5 ? -60 : W + 60; q.y0 = q.y = rnd(0.2, 0.5) * H; } list.push(q); };
    for (let i = 0; i < 5; i++) add(0);
    const move = (q) => { const n = free(); q.on = n; q.mode = 'go'; q.t = 0; q.x0 = q.x; q.y0 = q.y; q.shy = 0; };
    const slide = (x, y) => { net.tx = clamp(x, 30, W - 30); net.ty = clamp(y, skyTop() * 0.8, H - 60 * u); rest = 0; };
    return {
      total: N, get count() { return got; }, icon: 'fly', hint: 'Slide the net to the butterflies!', get showHint() { return !got; },
      press(x, y) { hold = 1; slide(x, y); }, drag(x, y) { if (hold) slide(x, y); }, release() { hold = 0; },
      turned(fx, fy) { scaleAll(list, fx, fy); net.x *= fx; net.y *= fy; net.tx *= fx; net.ty *= fy; },
      update(dt) {
        rest += dt; const go = 1 - Math.exp(-dt * (hold ? 16 : 7)); net.x += (net.tx - net.x) * go; net.y += (net.ty - net.y) * go;
        list = list.filter((q) => {
          q.ph += dt; q.t += dt;
          if (q.mode === 'free') {                                      // let go again: it dances round Haven, then flies off
            const h = HAVEN[lay()], cxx = h[0] * W + 90 * u, cy = h[1] * H + 150 * u, a = q.ph * 1.3, w = Math.min(1, dt * 2.4), off = q.t > 7;
            const gx = off ? q.x + 60 : cxx + Math.cos(a) * 130 * u, gy = off ? -90 : cy + Math.sin(a * 1.4) * 120 * u; q.turn = gx > q.x ? 1 : -1; q.x += (gx - q.x) * w; q.y += (gy - q.y) * w; return q.y > -60;
          }
          const d = Math.hypot(q.x - net.x, q.y - net.y);
          if (d < R() && got < N) { q.mode = 'free'; q.t = 0; got++; out.push({ type: 'catch', n: got }); if (got % 4 === 0) out.push({ type: 'light', n: got / 4 }); return true; }
          if (q.mode === 'sit') { const s = seat(q.on), g = Math.min(1, dt * 8); q.x += (s.x - q.x) * g; q.y += (s.y - q.y) * g; q.shy = d < R() * 2 ? q.shy + dt : 0; if (q.t > REST + 1.5 || q.shy > SHY) move(q); }
          else { const s = seat(q.on), k = Math.min(1, q.t / 1.5), e = k * k * (3 - 2 * k); q.turn = s.x > q.x0 ? 1 : -1; q.x = q.x0 + (s.x - q.x0) * e; q.y = q.y0 + (s.y - q.y0) * e - Math.sin(k * Math.PI) * 60 * u + Math.sin(q.ph * 9) * 5 * u; if (k >= 1) { q.mode = 'sit'; q.t = rnd(0, 1); } }
          return true;
        });
        const up = list.filter((q) => q.mode !== 'free').length; if (up < Math.min(5, N - got)) add(1);
        return got >= N;
      },
      draw(cx) {
        BOUGHS[lay()].forEach((b, i) => {
          const s = bs(), x = b[0] * W, y = b[1] * H + Math.sin(clock * 0.8 + i * 2) * 4 * u;
          [-150, 150].forEach((o) => [[5, INK], [2.6, '#d2a269']].forEach(([w, c]) => { cx.strokeStyle = c; cx.lineWidth = w * Math.max(0.7, u); cx.beginPath(); cx.moveTo(x + o * s, 0); cx.lineTo(x + o * s, y); cx.stroke(); }));
          pic(cx, 'branch', x, y, s, 0, b[2] < 0);
        });
        list.forEach((q) => fly2(cx, q, u * (phone ? 1.12 : 0.92)));
        const r = R(); glow(cx, net.x, net.y, r * 1.6, '255,246,190', 0.55); pic(cx, 'net', net.x, net.y, r / 78 * 0.98);
        if (rest > 4 && got < N) { const q = list.filter((f) => f.mode === 'sit').sort((a, b) => Math.hypot(a.x - net.x, a.y - net.y) - Math.hypot(b.x - net.x, b.y - net.y))[0]; if (q) guide(cx, net.x, net.y, q.x, q.y); }
      },
      peek: () => ({ jar: { x: net.x, y: net.y, w: 150 * u }, things: list.map((q) => ({ x: q.x, y: q.y, mode: q.mode === 'free' ? 'gone' : 'roam' })) })
    };
  }
  function fly2(cx, q, s) {
    const n = 'fly-' + q.c, p = PICS[n]; if (!ok(n)) return;
    const beat = q.mode === 'sit' ? 0.82 + 0.18 * Math.sin(q.ph * 2.4) : 0.7 + 0.3 * Math.sin(q.ph * 13);
    cx.save(); cx.translate(q.x, q.y); cx.rotate(q.mode === 'sit' ? 0 : (q.turn || 1) * 0.24); cx.scale(s * beat, s); cx.drawImage(ART[n], -p[2], -p[3], p[0], p[1]); cx.restore();
  }

  /* ---------- Orchid Hive: lead the bee from orchid to orchid, then home; three drops fill a jar ---------- */
  const BEDS = [[[0.35, 0.74], [0.52, 0.9], [0.68, 0.72], [0.84, 0.88], [0.93, 0.68], [0.45, 0.62]], [[0.42, 0.56], [0.8, 0.54], [0.6, 0.7], [0.86, 0.76], [0.45, 0.84], [0.7, 0.92]], [[0.2, 0.52], [0.8, 0.5], [0.5, 0.6], [0.82, 0.7], [0.48, 0.77], [0.8, 0.88]]];
  function orchids(level) {
    const P = [4, 5, 6][level - 1], N = [4, 6, 8][level - 1], WAIT = [2.6, 3.4, 4.2][level - 1], nap = new Array(P).fill(0);
    const home = () => { const s = u * (phone ? 1.15 : 1), q = signR(); return wide ? { x: Math.max(W * 0.8, q.x + q.w + 90 * s), y: H * 0.33, s } : { x: W * 0.58, y: Math.max(H * 0.29, q.y + q.h + 66 * s), s }; }, ps = () => u * (phone ? 1.12 : 0.92);
    const bed = (i) => { const p = BEDS[lay()][i]; return { x: p[0] * W, y: p[1] * H }; }, face = (i) => { const b = bed(i); return { x: b.x, y: b.y - 116 * ps() }; };
    const bee = { x: W * 0.5, y: H * 0.5, tx: W * 0.5, ty: H * 0.5, ph: 0, turn: 1 }, trail = [];
    let drops = [], fill = 0, full = 0, hold = 0, rest = 9, sent = [], pop = 0;
    const slide = (x, y) => { bee.tx = clamp(x, 20, W - 20); bee.ty = clamp(y, skyTop() * 0.7, H - 30); rest = 0; };
    return {
      total: N, get count() { return full; }, icon: 'honey', get hint() { return drops.length > 2 ? 'Now lead the bee home!' : 'Lead the bee to the orchids!'; }, get showHint() { return !full; },
      press(x, y) { hold = 1; slide(x, y); }, drag(x, y) { if (hold) slide(x, y); }, release() { hold = 0; },
      turned(fx, fy) { [bee].forEach((q) => { q.x *= fx; q.tx *= fx; q.y *= fy; q.ty *= fy; }); trail.length = 0; sent.forEach((q) => { q.x0 *= fx; q.y0 *= fy; }); },
      update(dt) {
        rest += dt; bee.ph += dt; pop = Math.max(0, pop - dt);
        const go = 1 - Math.exp(-dt * (hold ? 7 : 4)), h = home(); if (Math.abs(bee.tx - bee.x) > 5) bee.turn = bee.tx > bee.x ? 1 : -1;
        bee.x += (bee.tx - bee.x) * go; bee.y += (bee.ty - bee.y) * go; trail.unshift({ x: bee.x, y: bee.y }); if (trail.length > 60) trail.length = 60;
        for (let i = 0; i < P; i++) {
          nap[i] = Math.max(0, nap[i] - dt); const f = face(i);
          if (!nap[i] && drops.length < 3 && full < N && Math.hypot(bee.x - f.x, bee.y - f.y) < 66 * ps()) { nap[i] = WAIT; drops.push(1); out.push({ type: 'pick', n: drops.length }); }
        }
        if (drops.length && Math.hypot(bee.x - h.x, bee.y - h.y) < 122 * h.s) { drops.forEach((d, i) => sent.push({ x0: bee.x, y0: bee.y, t: -i * 0.16 })); drops = []; }
        sent = sent.filter((q) => { q.t += dt * 1.9; if (q.t < 1) return true; if (++fill >= 3) { fill = 0; full++; pop = 0.5; out.push({ type: 'catch', n: full }); out.push({ type: 'light', n: full }); } return false; });
        return full >= N;
      },
      jarAt() { const h = home(); return { x: Math.min(h.x + 178 * h.s, W - 74 * h.s), y: h.y + 24 * h.s, s: h.s * 1.12 }; },
      draw(cx) {
        const h = home(), j = this.jarAt();
        [[7, INK], [4, '#d2a269']].forEach(([w, c]) => { cx.strokeStyle = c; cx.lineWidth = w * Math.max(0.7, u); cx.beginPath(); cx.moveTo(h.x, 0); cx.lineTo(h.x, h.y - 92 * h.s); cx.stroke(); });
        if (drops.length) glow(cx, h.x, h.y, 190 * h.s, '255,226,122', 0.4 + drops.length * 0.18);
        if (ok('hive')) cx.drawImage(ART.hive, h.x - 98 * h.s, h.y - 106 * h.s, 196 * h.s, 212 * h.s);
        const js = j.s * (1 + Math.sin(pop * 12) * 0.12 * (pop ? 1 : 0)), part = pop ? 1 : fill / 3;
        if (pop) glow(cx, j.x, j.y, 100 * js, '255,226,122', 1);
        pic(cx, 'jar-0', j.x, j.y, js); if (part) { cx.save(); cx.beginPath(); cx.rect(j.x - 60 * js, j.y + 46 * js - 82 * js * part, 120 * js, 90 * js * part + 9 * js); cx.clip(); pic(cx, 'jar-1', j.x, j.y, js); cx.restore(); }
        [...Array(P).keys()].sort((a, b) => bed(a).y - bed(b).y).forEach((i) => {
          const b = bed(i), f = face(i), s = ps(); if (!nap[i] && drops.length < 3) glow(cx, f.x, f.y, (84 + 8 * Math.sin(clock * 3 + i)) * s, '255,240,150', 0.95);
          cx.globalAlpha = nap[i] ? 0.72 : 1; pic(cx, 'plant-' + (1 + i % 4), b.x, b.y, s, Math.sin(clock * 1.2 + i) * 0.02); cx.globalAlpha = 1;
          if (!nap[i]) drop(cx, f.x, f.y - 46 * s, 11 * s);
        });
        drops.forEach((d, i) => { const q = trail[Math.min(trail.length - 1, 7 + i * 7)] || bee; drop(cx, q.x - bee.turn * 20 * u, q.y + 22 * u, 12 * u * (phone ? 1.3 : 1)); });
        sent.forEach((q) => { const k = clamp(q.t, 0, 1), e = k * k * (3 - 2 * k); drop(cx, q.x0 + (j.x - q.x0) * e, q.y0 + (j.y - q.y0) * e - Math.sin(k * Math.PI) * 50 * u, 13 * u * (phone ? 1.3 : 1)); });
        beePic(cx, { x: bee.x, y: bee.y + Math.sin(bee.ph * 6) * 4 * u, ph: bee.ph, turn: bee.turn }, h.s * 1.15);
        if (rest > 4 && full < N) { if (drops.length > 2) guide(cx, bee.x, bee.y, h.x, h.y); else { let i = -1, far = 1e9; nap.forEach((n, k) => { const f = face(k), d = Math.hypot(f.x - bee.x, f.y - bee.y); if (!n && d < far) { far = d; i = k; } }); if (i >= 0) { const f = face(i); guide(cx, bee.x, bee.y, f.x, f.y); } } }
      },
      peek: () => ({ jar: { x: bee.x, y: bee.y, w: 80 * u }, things: [], drops: drops.length, hive: home(), blooms: nap.map((n, i) => Object.assign({ ready: !n }, face(i))) })
    };
  }
  function drop(cx, x, y, r) {
    glow(cx, x, y, r * 2.4, '255,226,122', 0.8); const g = cx.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#fff2a8'); g.addColorStop(1, '#f0a224');
    cx.fillStyle = g; cx.strokeStyle = INK; cx.lineWidth = Math.max(1.4, r * 0.14); cx.beginPath(); cx.moveTo(x, y - r * 1.35); cx.quadraticCurveTo(x + r * 1.25, y + r * 0.1, x + r * 0.7, y + r * 0.7); cx.quadraticCurveTo(x, y + r * 1.35, x - r * 0.7, y + r * 0.7); cx.quadraticCurveTo(x - r * 1.25, y + r * 0.1, x, y - r * 1.35); cx.fill(); cx.stroke();
  }

  const GAMES = { lanterns, moths, hive, planter, vines, canopy, orchids };
  const GOAL = { lanterns: (n) => 'Light ' + n + ' lanterns', moths: (n) => 'Bring ' + n + ' moths home', hive: (n) => 'Help ' + n + ' bees', planter: (n) => 'Grow ' + n + ' lilies',
    vines: (n) => 'Gather ' + n + ' orchids', canopy: (n) => 'Catch ' + n + ' butterflies', orchids: (n) => 'Fill ' + n + ' honey jars' };
  const goalOf = (id) => ({ moths: [8, 12, 16], hive: [6, 9, 12], planter: [6, 9, 12], vines: [12, 18, 24], canopy: [10, 14, 18], orchids: [4, 6, 8] }[id] || HOW)[levelOf(id) - 1];

  /* ---------- steps ---------- */
  function begin(id, lv) { stop = STOPS.findIndex((s) => s.id === id); game = GAMES[id](lv); game.id = id; game.level = lv; mode = 'play'; t = 0; }
  function finish() {
    const id = game.id, n = runs(id) + 1, list = BUG[id] || [], bug = list[n - 1];
    won = { id, name: STOPS[stop].name, level: game.level, coins: COINS[game.level] + (id === 'orchids' ? bought('orchidCoins', 0) : !TWO && id === 'hive' ? bought('moonCoins', 0) : 0), bug: bug && save.bugs.indexOf(bug[0]) < 0 ? bug : null };
    save.runs[id] = n; save.levels[id] = Math.max(won3(id), won.level); if (won.bug) save.bugs.push(bug[0]);
    // Ted 194: all World 2 stops done → open Moonlily gate on this same visit (no re-enter needed)
    if (TWO && runs('vines') && runs('canopy') && runs('orchids')) gate = 1;
    won.full = won.bug && save.bugs.length >= BOOK.length ? 1 : 0;           // the last missing bug: this world's Bug Book is full
    out.push({ type: 'finish', game: id, level: won.level, coins: won.coins, count: game.total });
    if (won.bug) out.push({ type: 'bug', id: bug[0], name: bug[1] });
    out.push({ type: 'change' }); mode = 'won'; t = 0;
  }
  function update(dt) {
    dt = Math.min(dt, 0.05); clock += dt; t += dt; haven.hop = Math.max(0, haven.hop - dt);
    if (game && (mode === 'play' || mode === 'won')) { if (game.update(dt) && mode === 'play') finish(); }
    const ev = out; out = [];
    ev.forEach((e) => { if (e.type === 'light') haven.hop = 0.6; });
    return ev;
  }

  /* ---------- drawing ---------- */
  const BACK = () => ((mode === 'play' || mode === 'won') && game && game.run ? 'run-' : TWO ? 'glass-' : 'pond-') + (wide ? 'wide' : 'tall');
  /** Where the lawn begins in the Vine Run picture, on this screen. */
  function horizon() {
    const w = wide ? 1366 : 900, h = wide ? 949 : 1300, s = Math.max(W / w, H / h);
    return (H - h * s) * 0.3 + (wide ? 488 : 560) * s;
  }
  function pond(cx) {
    const im = ART[BACK()];
    cx.fillStyle = TWO ? '#8cc07e' : '#2c3a7c'; cx.fillRect(0, 0, W, H);
    if (!im || !im.naturalWidth) return;
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
    cx.drawImage(im, (W - w) * (wide ? 0.72 : 0.62), (H - h) * 0.3, w, h);
    if (TWO) {                                                       // a few butterflies are always about
      if (mode !== 'play' && mode !== 'won') [['orange', 0.5, 0.2, 0], ['teal', 0.93, 0.2, 2], ['violet', 0.24, 0.6, 4]].forEach(([c, a, b, p]) => fly2(cx, { c, mode: 'go', turn: Math.cos(clock * 0.5 + p) > 0 ? 1 : -1, ph: clock * 0.6 + p, x: (a + Math.sin(clock * 0.5 + p) * 0.03) * W, y: (b + Math.sin(clock * 0.8 + p) * 0.018) * H }, 0.6 * u * (phone ? 1.2 : 1)));
      return;
    }
    cx.fillStyle = '#fff6d0';
    for (let i = 0; i < 9; i++) { cx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 1.6 + i * 2.1); cx.beginPath(); cx.arc((0.07 + i * 0.111) * W, (0.13 + (i * 37 % 11) * 0.02) * H, 1.9 * Math.max(0.8, u), 0, TAU); cx.fill(); }
    cx.globalAlpha = 1;
  }
  const HAVEN = [[0.044, 0.32, 484, -0.05, 0.868], [0.05, 0.655, 380, -0.03, 0.925], [0.03, 0.665, 430, -0.05, 0.925]];
  function drape(cx, sway) { const s = u * (phone ? 0.8 : 1), n = TWO ? 'vines' : 'willow'; pic(cx, n + '-l', 0, 0, s, sway); pic(cx, n + '-r', W, 0, s, -sway); }
  const shopDress = () => (dress && window.HGDresses ? HGDresses.picture(dress, 'home-stand.webp') : null);
  function shore(cx, small) {
    const h = HAVEN[lay()], s = small && !wide ? 0.72 : 1, tall = h[2] * u * s, dy = Math.abs(Math.sin(haven.hop / 0.6 * Math.PI)) * 20 * u, deck = h[4] * H, foot = deck + 38 * u;
    if (!TWO) pic(cx, 'dock', h[3] * W, deck, u * (wide ? 1 : 0.86));
    const w = tall * 399 / 1077, x = h[0] * W;
    cx.fillStyle = 'rgba(42,24,16,0.42)'; cx.beginPath(); cx.ellipse(x + w / 2, foot - tall * 0.012, w * 0.42, tall * 0.022, 0, 0, TAU); cx.fill();
    if (dress && window.HGDress && HGDress.LIST[dress] && HGDress.draw(cx, dress, x, foot - tall - dy, tall, clock, haven.hop > 0 ? 1 : 0)) { /* she wears it */ }
    else if (shopDress()) { const im = shopDress(), b = 1 + Math.sin(clock * 2) * 0.004, iw = tall * im.naturalWidth / im.naturalHeight; cx.drawImage(im, x + (w - iw) / 2, foot - tall * b - dy, iw, tall * b); }
    else if (ok('haven')) { const b = 1 + Math.sin(clock * 2) * 0.004; cx.drawImage(ART.haven, x, foot - tall * b - dy, w, tall * b); }
    const sway = Math.sin(clock * 0.7) * 0.012;
    drape(cx, sway);
  }
  const WORLD_NAME = TWO ? 'Butterfly Glasshouse' : 'Moonlily Pond';
  const WORLD_N = TWO ? 2 : 3;
  /** Sit under the host's painted banner so titles are never covered (Ted 194). */
  function clearTop() {
    try {
      if (window.HavensGarden && typeof HavensGarden.bannerBottom === 'function') {
        const b = HavensGarden.bannerBottom();
        if (b > 20) return b + (phone ? 8 : 10);
      }
    } catch (e) {}
    return phone ? 122 : (wide ? 108 : 118);
  }
  const backR = () => {
    const r = Math.max(24, 44 * u), y = clearTop();
    return { x: 14 * Math.max(0.7, u), y: y, w: r * 2, h: r * 2 };
  };
  function backBtn(cx) { const r = hits.back = backR(); pic(cx, 'back', r.x + r.w / 2, r.y + r.h / 2, r.w / 92); }
  function label(cx, name, x, y, px) { cx.font = '700 ' + px + FONT; const w = cx.measureText(name).width + px * 2.1, h = px * 2.05; wood(cx, x - w / 2, y, w, h); say(cx, name, x, y + h / 2, px); return h; }
  const nameSize = (big) => (phone ? (big ? 18 : 15) : (big ? 30 : 23) * u);
  /**
   * Ted 194: wood title sign under the banner — world name + "World N".
   * Same carved-wood style as Vine Run stop signs. Returns bottom Y.
   */
  function worldTitleSign(cx, title, sub) {
    const y0 = clearTop();
    const side = Math.max(24, 44 * u) * 2 + 10; // clear back + book chips
    const px = phone ? 17 : 26 * u;
    const subPx = phone ? 11 : 15 * u;
    cx.font = '700 ' + Math.round(px) + FONT;
    const tw = Math.min(W - side * 2, Math.max(cx.measureText(title).width + px * 2.2, phone ? 168 : 240 * u));
    const h = px * 2.9;
    const x = (W - tw) / 2;
    wood(cx, x, y0, tw, h);
    say(cx, title, x + tw / 2, y0 + h * 0.37, px, INK, tw * 0.88);
    say(cx, sub || ('World ' + WORLD_N), x + tw / 2, y0 + h * 0.72, subPx, GREEN, tw * 0.8);
    return y0 + h + 4;
  }
  /** Bug Book chip — right side under banner, never on the title sign. */
  function bookChip(cx) {
    const y0 = clearTop();
    const px = phone ? 13 : 16 * u;
    const label = bugsHave() + ' / ' + bugsGoal();
    cx.font = '700 ' + Math.round(px) + FONT;
    const w = Math.min(W * 0.28, cx.measureText(label).width + px * 2.6);
    const h = px * 2.05;
    const x = W - w - 12 * Math.max(0.7, u);
    wood(cx, x, y0, w, h);
    pic(cx, TWO ? 'fly-green' : 'moth-1', x + h * 0.4, y0 + h / 2, h / (TWO && phone ? 180 : 140));
    say(cx, label, x + w * 0.62, y0 + h / 2, px, GREEN, w * 0.55);
    hits.book = { x, y: y0, w, h };
  }
  function signR() {
    const px = phone ? 21 : 36 * u, w = phone ? Math.min(W - 84, 288) : (TWO ? 570 : 500) * u;
    return { px, x: phone ? 72 + (W - 84 - w) / 2 : (W - w) / 2, y: clearTop(), w, h: px * 2.15 };
  }
  function top(cx, name, rest) {
    const { px, x, y, w, h } = signR();
    wood(cx, x, y, w, h); rest(x, y, w, h, px, name);
  }
  function drawMap(cx) {
    pond(cx);
    const S = STOPS.map((s, i) => stopAt(i));
    for (let i = 0; i < 3; i++) { const a = HAVEN[lay()], x0 = (a[0] + (wide ? 0.2 : 0.3)) * W, y0 = a[4] * H - 6 * u, b = S[0], q = (i + 0.4) / 3.6; if (wide && !TWO) pic(cx, 'stone', x0 + (b.x - x0) * q, y0 + (b.y + b.r * 1.6 - y0) * q, (1.15 - i * 0.13) * u); }
    shore(cx);
    hits.stops = []; const notes = [];                                // the small words go on last, over the arrows
    STOPS.forEach((s, i) => {
      const p = S[i], beat = p.big ? 1 + Math.sin(clock * 3) * 0.018 : 1;
      if (p.big) glow(cx, p.x, p.y, p.r * 1.6, '255,207,106', 0.85);
      if (!open(i)) cx.globalAlpha = 0.62;
      pic(cx, 'stop-' + s.id, p.x, p.y, p.r / 100 * beat); cx.globalAlpha = 1;
      const px = nameSize(p.big), h = label(cx, s.game ? s.name : s.name, p.x, p.y + p.r * 0.8, px);
      if (!open(i)) {
        // These games are ready: say which game opens this one ("Coming soon" sounded like it is not made yet)
        lock(cx, p.x + p.r * 0.72, p.y - p.r * 0.66, p.r * 0.3);
        notes.push(() => { const q = Math.max(12, px * 0.78), ty = p.y + p.r * 0.8 + h + q * 0.95; cx.font = '700 ' + Math.round(q) + FONT; const tw = cx.measureText(opens(i)).width / 2, tx = Math.min(p.x, W - 8 - tw - (ty > H - 84 ? 78 : 0)); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; cx.lineWidth = q * 0.3; cx.strokeStyle = INK; cx.strokeText(opens(i), tx, ty + q * 0.06); say(cx, opens(i), tx, ty, q, '#fff6dc'); });
      }
      if (runs(s.id)) pic(cx, 'done', p.x + p.r * 0.72, p.y - p.r * 0.72, p.r / (p.big ? 125 : 88));
      hits.stops.push({ x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 1.8 + h });
      if (i) {                                                         // the way to go, between one picture and the next
        const o = S[i - 1], a = Math.atan2(p.y - o.y, p.x - o.x), d = Math.hypot(p.x - o.x, p.y - o.y), gap = (o.r + d - p.r) / 2;
        let ax = o.x + Math.cos(a) * gap, ay = o.y + Math.sin(a) * gap;
        if (Math.sin(a) > 0.3) ay += o.r * 0.3; else if (Math.sin(a) < -0.3) ay += p.r * 0.25;
        let turn = a;
        if (!TWO && wide && i === 3) { ax = p.x - p.r * 0.1; ay = p.y - p.r - (phone ? 20 : 34 * u); turn = 1.35; }   // Batch S4: beside the Moon Hive sign, not on it
        if (TWO && phone && !wide && i === 2) { ax -= 16; ay += 4; }
        const go = i === next(); pic(cx, 'arrow', ax + (go ? Math.cos(a) * Math.sin(clock * 4) * 5 * u : 0), ay + (go ? Math.sin(a) * Math.sin(clock * 4) * 5 * u : 0), (phone ? 0.72 : 1) * (go ? 1.15 : 1) * (phone ? 1 : u), turn);
      }
    });
    notes.forEach((f) => f());
    if (GATE) {
      const g = GATE[lay()], x = g[0] * W, y = g[1] * H, k = g[2] * u, o = S[S.length - 1], go = gate && next() === STOPS.length - 1 && runs(STOPS[STOPS.length - 1].id);
      if (gate) glow(cx, x, y - 90 * k, 190 * k, '255,246,190', 0.8);
      pic(cx, gate ? 'gate-open' : 'gate', x, y, k);
      const h = label(cx, 'Moonlily Pond', x, y - 4 * k, nameSize(0)), a = Math.atan2(y - 100 * k - o.y - o.r * 0.6, x - o.x), d = Math.hypot(x - o.x, y - 100 * k - o.y);
      const far = o.r * 1.12 + (d - o.r * 1.12 - 90 * k) * (phone && wide ? 0.7 : 0.55); let ax = o.x + (x - o.x) * far / d + (wide ? 0 : 14 * u), ay = o.y + (y - 100 * k - o.y) * far / d + o.r * 0.34, turn = a;
      if (phone && wide) { ax = x + 130 * k; ay = y - 88 * k; turn = 2.75; } else if (phone) { ax = x - 24 * k; ay = y - 218 * k; turn = 1.3; }   // Batch T2: beside "Win ...!", never on it
      pic(cx, 'arrow', ax, ay, (phone ? 0.72 : u) * (go ? 1.15 : 1), turn);
      hits.gate = { x: x - 86 * k, y: y - 190 * k, w: 172 * k, h: 190 * k + h };
    }
    // Title first (centered), then Bug Book chip + back — never over banner / Haven / stops
    worldTitleSign(cx, WORLD_NAME, 'World ' + WORLD_N);
    bookChip(cx);
    backBtn(cx);
  }
  function icon(cx, kind, x, y, h, on) {
    if (TWO) { const n = { orchid: 'orchid-1', fly: 'fly-blue', honey: 'jar-1' }[kind]; cx.globalAlpha = on ? 1 : 0.28; pic(cx, n, x, y, h / (kind === 'orchid' ? 74 : kind === 'fly' ? 124 : 112)); cx.globalAlpha = 1; return; }
    if (kind === 'lamp') pic(cx, on ? 'lamp-on' : 'lamp-off', x, y + h / 2, h / 160);
    else if (kind === 'lily') { cx.globalAlpha = on ? 1 : 0.28; pic(cx, 'lily-1', x, y + h * 0.42, h / 100); cx.globalAlpha = 1; }
    else if (kind === 'bee') { const im = ART['bee-1']; if (im.naturalWidth) { cx.globalAlpha = on ? 1 : 0.28; cx.drawImage(im, x - h * 0.55, y - h * 0.5, h * 1.1, h * 1.1 * im.naturalHeight / im.naturalWidth); cx.globalAlpha = 1; } }
    else { cx.globalAlpha = on ? 1 : 0.28; pic(cx, 'moth-1', x, y, h / 118); cx.globalAlpha = 1; }
  }
  /* ---------- the Bug Book: six bugs a page; missing ones say WHERE (Ted: no dead-end) ---------- */
  const BOOK = STOPS.reduce((all, q) => all.concat(BUG[q.id].map((b) => b.concat([q.id, q.name]))), []);
  let page = 0, newest = '';                                            // newest: the bug she just came to see
  function drawBook(cx) {
    pond(cx); drape(cx, 0);
    const cols = wide ? 3 : 2, rows = 6 / cols, tp = Math.max(phone ? 84 : 112 * u, clearTop() + 8), foot = phone ? (wide ? 62 : 92) : 112 * u, w = Math.min(W * 0.92, wide ? 1000 * u * (phone ? 1.35 : 1) : W), h = H - tp - foot, x = (W - w) / 2, cw = (w - 40 * u) / cols, sign = signR(), ins = Math.max(20 * u, sign.y + sign.h - tp + 2), ch = (h - ins - 20 * u) / rows, px = phone ? 16 : 25 * u;
    wood(cx, x, tp, w, h);
    hits.bugs = [];
    BOOK.slice(page * 6, page * 6 + 6).forEach((b, i) => {
      const mx = x + 20 * u + cw * (i % cols + 0.5), my = tp + ins + ch * ((i / cols | 0) + 0.44), have = save.bugs.indexOf(b[0]) >= 0, s = Math.min(cw / 210, ch / 190);
      const stopIdx = STOPS.findIndex((q) => q.id === b[3]);
      const stopOpen = stopIdx >= 0 && open(stopIdx);
      const cell = { x: mx - cw * 0.45, y: my - ch * 0.4, w: cw * 0.9, h: ch * 0.82, stop: b[3], found: have, soon: !have && !stopOpen };
      hits.bugs.push(cell);
      glow(cx, mx, my, 100 * s, have ? '150,214,190' : '222,206,170', 0.75);
      if (have && b[0] === newest && window.HGCollectionNew) HGCollectionNew.drawSparkles(cx, mx, my, 96 * s, clock);
      if (have) { pic(cx, b[2], mx, my, s * (b[2] === 'glowworm' ? 0.78 : 1) * (1 + Math.sin(clock * 2 + i) * 0.015)); say(cx, b[1], mx, my + 92 * s, px, INK, cw * 0.94);
        if (b[0] === newest && window.HGCollectionNew) { HGCollectionNew.drawNewRibbon(cx, mx + 62 * s, my - 58 * s, Math.max(70, 84 * s)); } }
      else if (!stopOpen) {
        // A bug behind a padlocked game: say which game opens it
        cx.globalAlpha = 0.55;
        pic(cx, 'stop-' + b[3], mx, my - 8 * s, s * 0.72);
        cx.globalAlpha = 1;
        lock(cx, mx + 42 * s, my - 48 * s, 22 * s);
        say(cx, opens(stopIdx), mx, my + 78 * s, Math.min(px, 16 * Math.max(0.8, u)), '#5a4030', cw * 0.9);
      } else {
        // Silhouette "?" + stop name so she always knows where to look
        say(cx, '?', mx, my - 10 * s, 78 * s, '#c4a878');
        say(cx, b[4] || 'Look here!', mx, my + 78 * s, Math.min(px, 18 * Math.max(0.8, u)), INK, cw * 0.9);
      }
    });
    const r = Math.max(28, 42 * u), y = H - foot / 2; hits.pages = [];
    [0, 1].forEach((i) => { if (i === page) return; const q = { x: W / 2 + (i ? 1 : -1) * r * 2.6 - r, y: y - r, w: r * 2, h: r * 2, page: i }; hits.pages.push(q); pic(cx, 'arrow', q.x + r, y, r / 34, i ? 0 : Math.PI); });
    [0, 1].forEach((i) => { cx.fillStyle = i === page ? '#ffe07a' : 'rgba(255,255,255,0.45)'; cx.beginPath(); cx.arc(W / 2 + (i - 0.5) * 28 * Math.max(0.7, u), y, 8 * Math.max(0.7, u), 0, TAU); cx.fill(); });
    top(cx, 'Bug Book', (a, b, c, d, z, n) => { say(cx, n, a + c * 0.36, b + d / 2, z, INK, c * 0.56); say(cx, bugsHave() + ' / ' + bugsGoal(), a + c * 0.8, b + d / 2, z * 0.94, GREEN, c * 0.3); });
    backBtn(cx);
  }
  function drawCard(cx) {
    pond(cx); shore(cx, 1);
    const s = STOPS[stop], x = wide ? W * 0.55 : W * 0.5, r0 = Math.min(wide ? 196 * u : W * 0.3, H * 0.24);
    const n = goalOf(s.id), lv = won3(s.id);
    // Ted 194: game name sign under banner + world line; stop art clears the title
    const titleBot = worldTitleSign(cx, s.name, 'World ' + WORLD_N);
    const r = Math.min(r0, (H - titleBot - (phone ? 46 : 67 * u) - 36 - (phone ? 60 : 128 * u)) / 1.98);
    const y = Math.max(wide ? H * 0.43 : H * 0.36, titleBot + 6 + r * 1.08);
    if (!TWO) pic(cx, wide ? 'pad-1' : 'pad-2', x, y + r * 1.32, r / 88);
    glow(cx, x, y, r * 1.5, '255,207,106', 0.6); pic(cx, 'stop-' + s.id, x, y, r / 100);
    const w = Math.min(W * 0.84, 380 * u * (phone ? 1.7 : 1)), px = phone ? 19 : 28 * u, h = px * 2.4, gy = y + r * 0.86;
    wood(cx, x - w / 2, gy, w, h); say(cx, GOAL[s.id](n), x, gy + h * 0.52, px, INK, w * 0.86);
    const room = W - (wide ? HAVEN[0][0] * W + 230 * u : 0) - 24 * u, gap = 12 * Math.max(0.7, u), bw = Math.min((Math.min(room, W - 24) - gap * 2) / 3, 250 * u * (phone ? 1.5 : 1)), by = gy + h + 16 * Math.max(0.8, u), bh = Math.min(clamp(bw * 0.62, 56, 150 * u + 30), H - by - 12);
    const mid = wide ? clamp(x, W - 12 * u - bw * 1.5 - gap - room * 0.5, W - 12 * u - bw * 1.5 - gap) : x;
    hits.levels = [];
    for (let i = 0; i < 3; i++) {
      const lr = { x: mid + (i - 1.5) * bw + (i - 1) * gap, y: by, w: bw, h: bh, level: i + 1, open: i <= lv };
      hits.levels.push(lr); levelBtn(cx, lr, i < lv, i === Math.min(lv, 2));
    }
    hits.play = hits.levels[Math.min(lv, 2)];
    backBtn(cx);
  }
  function drawPlay(cx) {
    pond(cx); if (game.run) drape(cx, Math.sin(clock * 0.7) * 0.012); else if (wide || !phone) shore(cx, 1); else drape(cx, 0);
    game.draw(cx);
    top(cx, '', (x, y, w, h) => {
      const n = game.total, many = n > 6, each = Math.min(h * 0.86, (w * 0.88) / (many ? n / 2 : n)), ih = Math.min(h * 0.62, each * (game.icon === 'lamp' ? 1.35 : 1));
      if (many) { icon(cx, game.icon, x + w * 0.32, y + h / 2, h * 0.62, 1); say(cx, game.count + ' / ' + n, x + w * 0.58, y + h / 2, h * 0.42, GREEN); }
      else for (let i = 0; i < n; i++) icon(cx, game.icon, x + w / 2 + (i - (n - 1) / 2) * each, y + h * 0.49, ih, i < game.count);
    });
    if (game.showHint && mode === 'play') { const px = phone ? 16 : 24 * u; cx.font = '700 ' + px + FONT; const w = cx.measureText(game.hint).width + px * 2.4; wood(cx, (W - w) / 2 + (wide ? W * 0.06 : 0), H - px * 2.9, w, px * 2.3); say(cx, game.hint, W / 2 + (wide ? W * 0.06 : 0), H - px * 1.75, px); }
    backBtn(cx);
  }
  function drawWon(cx) {
    drawPlay(cx); hits.back = null;
    cx.fillStyle = 'rgba(16,20,56,' + Math.min(0.5, t * 1.2) + ')'; cx.fillRect(0, 0, W, H);
    const s = Math.min(1, t * 2.6), e = 1 - Math.pow(1 - s, 3), shape = won.bug ? 0.98 : 0.74, ct = clearTop(), w = Math.min(W * 0.88, 560 * u * (phone ? 1.6 : 1), (H - ct - 8) / shape), h = w * shape, x = (W - w) / 2, y = Math.max(ct, (H - h) / 2) + (1 - e) * 60, q = w / 560;
    cx.globalAlpha = e; wood(cx, x, y, w, h);
    if (won.full) for (let i = 0; i < 14; i++) { const a = i * 0.449 + clock * 0.25; star(cx, W / 2 + Math.cos(a) * w * 0.57, y + h / 2 + Math.sin(a) * h * 0.58, (11 + (i % 3) * 5) * q, 1); }
    say(cx, won.full ? 'You found every bug!' : { moths: 'Every moth is home!', hive: 'The hive is full of honey!', planter: 'Look at your lilies!', vines: 'What a lovely run!', canopy: 'They love playing with you!', orchids: 'So much sweet honey!' }[won.id] || 'The pond is glowing!', W / 2, y + 62 * q, 38 * q, GREEN, w * 0.86);
    for (let i = 0; i < 3; i++) { const p = i < won.level ? clamp((t - 0.3 - i * 0.22) * 4, 0, 1) : 1; star(cx, W / 2 + (i - 1) * 92 * q, y + 136 * q, 40 * q * (i < won.level ? 0.6 + 0.4 * p : 1), i < won.level && p > 0); }
    let yy = y + 214 * q;
    if (won.bug) {
      glow(cx, W / 2, yy + 62 * q, 120 * q, '232,255,128', 0.8); pic(cx, won.bug[2], W / 2, yy + 58 * q, 1.02 * q); say(cx, 'New bug: ' + won.bug[1] + '!', W / 2, yy + 152 * q, 28 * q, INK, w * 0.8); yy += 178 * q;
    }
    cx.fillStyle = '#f8c23c'; cx.strokeStyle = INK; cx.lineWidth = 2 * q; cx.beginPath(); cx.arc(W / 2 - 34 * q, yy + 14 * q, 17 * q, 0, TAU); cx.fill(); cx.stroke(); star(cx, W / 2 - 34 * q, yy + 15 * q, 9 * q, 1);
    say(cx, '+' + won.coins, W / 2 + 22 * q, yy + 15 * q, 30 * q);
    { const pw = won.full && TWO ? 470 : won.full ? 290 : 260; hits.play = { x: W / 2 - pw / 2 * q, y: y + h - 116 * q, w: pw * q, h: 86 * q }; hits.see = null;
      if (won.bug && !won.full && window.HGPaintCards) {               // Batch S2: see it in her Bug Book, or go on
        const bw = 250 * q, r = hits.play; hits.see = { x: W / 2 - bw - 6 * q, y: r.y, w: bw, h: r.h }; hits.play = { x: W / 2 + 6 * q, y: r.y, w: bw, h: r.h };
        [[hits.see, 'Bug Book'], [hits.play, 'Map']].forEach(([b, name]) => { cx.save(); HGPaintCards.drawHangSign(cx, b.x, b.y + 16 * q, b.w, b.h - 16 * q, name, { arrow: true }); cx.restore(); });
      } else play(cx, hits.play, !won.full ? 'Map' : TWO ? 'Moonlily Pond' : 'Worlds'); }
    cx.globalAlpha = 1;
  }
  function draw(cx) { cx.save(); hits.play = null; if (mode === 'map') drawMap(cx); else if (mode === 'card') drawCard(cx); else if (mode === 'book') drawBook(cx); else if (mode === 'won') drawWon(cx); else drawPlay(cx); cx.restore(); }

  /* ---------- her finger ---------- */
  const on = (r, x, y, pad) => r && x >= r.x - (pad || 0) && x <= r.x + r.w + (pad || 0) && y >= r.y - (pad || 0) && y <= r.y + r.h + (pad || 0);
  function press(x, y) {
    if (mode === 'map' && t < 0.4) return true;                         // a double tap on the last button must not fall through to a game
    if (on(hits.back, x, y, 10)) {
      out.push({ type: 'tap' });
      if (mode === 'map') out.push({ type: 'leave' }); else { mode = 'map'; game = null; t = 0; }
      return true;
    }
    if (mode === 'map') {
      if (GATE && gate && on(hits.gate, x, y)) { out.push({ type: 'tap' }, { type: 'gate' }); return true; }
      const i = (hits.stops || []).findIndex((r) => on(r, x, y));
      if (i >= 0 && open(i)) { out.push({ type: 'tap' }); stop = i; mode = 'card'; t = 0; }
      if (i < 0 && on(hits.book, x, y, 11)) { out.push({ type: 'tap' }); mode = 'book'; newest = ''; page = Math.max(0, BOOK.findIndex((b) => save.bugs.indexOf(b[0]) < 0)) / 6 | 0; t = 0; return true; }
      return i >= 0;
    }
    if (mode === 'book') {
      const r = (hits.pages || []).find((q) => on(q, x, y, 12));
      if (r) { out.push({ type: 'tap' }); page = r.page; return true; }
      // Missing bug → jump to that stop's start card (Ted: no dead-end)
      const miss = (hits.bugs || []).find((q) => !q.found && on(q, x, y, 4));
      if (miss) {
        // Behind a padlock: go to the game that opens it, the one its words name
        let i = STOPS.findIndex((s) => s.id === miss.stop);
        while (i > 0 && !open(i)) i--;
        if (i >= 0 && open(i)) { out.push({ type: 'tap' }); stop = i; mode = 'card'; t = 0; return true; }
      }
      return true;
    }
    if (mode === 'card') { const r = (hits.levels || []).find((q) => q.open && on(q, x, y, 5)); if (r) { out.push({ type: 'tap' }); begin(STOPS[stop].id, r.level); } return true; }
    if (mode === 'won') { if (t > 0.8 && on(hits.play, x, y, 12)) { out.push({ type: 'tap' }); mode = 'map'; game = null; t = 0; if (won.full) out.push({ type: TWO ? 'gate' : 'leave' }); } else if (t > 0.8 && won.bug && !won.full && on(hits.see, x, y, 8)) { out.push({ type: 'tap' }); newest = won.bug[0]; page = Math.max(0, BOOK.findIndex((b) => b[0] === newest)) / 6 | 0; mode = 'book'; game = null; t = 0; } return true; }   // a full book leads on: to the pond, or to all the worlds
    game.press(x, y); return true;
  }
  function drag(x, y) { if (mode === 'play') game.drag(x, y); }
  function release() { if (game) game.release(); }

  return {
    BUGS: 12, bugsGoal, bugsHave, wake, ready, load, save: () => ({ runs: Object.assign({}, save.runs), levels: Object.assign({}, save.levels), bugs: save.bugs.slice(), gate: gate ? 1 : 0 }),
    enter, setView, update, draw, press, drag, release, book: () => BOOK.map((b) => ({ id: b[0], name: b[1] })),
    peek: () => Object.assign({ mode, stop: STOPS[stop].id, count: game ? game.count : 0, total: game ? game.total : 0, bugsHave: bugsHave(), bugsGoal: bugsGoal(), stops: (hits.stops || []).map((r, i) => Object.assign({ id: STOPS[i].id, open: !!open(i) }, r)), back: hits.back, play: hits.play, book: hits.book, gate: hits.gate, gateOpen: !!gate, pages: mode === 'book' ? hits.pages : null, bugs: mode === 'book' ? hits.bugs : null, page, levels: mode === 'card' ? hits.levels : null, next: STOPS[next()].id }, game ? game.peek() : null)
  };
};
if (typeof window !== 'undefined') { window.HGWorld2 = HGWorld(2); window.HGWorld3 = HGWorld(3); }
