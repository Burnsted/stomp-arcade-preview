'use strict';
/**
 * Butterfly Catch: a wide flower field she can run anywhere in.
 * Hold a finger and Haven runs to it; tap a butterfly and she runs after it.
 * Close enough, she swings the net by herself. x is a place in the field,
 * y is the spot on the ground as a screen height (nearer = lower = larger).
 *
 * The tickle spider follows her. A tickle lets one butterfly slip away; with none
 * left to lose, the game is over and she tries again. Each catch makes her quicker
 * for a moment, and the glowing butterfly gives her wings: faster, and out of his reach.
 */
const HGField = (() => {
  const KINDS = [
    { id: 'monarch', kit: 'orange', speed: 120 },
    { id: 'morpho', kit: 'blue', speed: 150 },
    { id: 'swallowtail', kit: 'yellow', speed: 135 },
    // Ted: no dress-pink butterflies — teal instead of pink kit
    { id: 'meadow', kit: 'teal', speed: 105 }
  ];
  const FLOWER_IDS = ['daisy', 'tulip', 'bluebell', 'sunflower'];
  const HER_SPEED = 330;       // px a second at the front of the field
  const FLIES = 7;             // butterflies about at any time, one more every other level
  const GOALS = [8, 10, 12, 14, 16, 18, 20, 22, 24];   // to catch, by level
  const WING_TIME = 6;         // seconds of wings
  const SWING = 0.34;          // seconds for one swing
  const TURN_REST = 0.3;       // seconds she keeps facing one way, so quick taps never make her twitch
  const POSE_REST = 0.32;      // seconds she keeps running, or seen from behind, before that changes
  let W = 390, H = 844, top = 90, bot = 800;
  let hud = 0, hudSeen = 0;    // the bottom edge of the counter over the field, learned when it is drawn
  let girl = null, camX = 0, flies = [], flowers = [], caught = [], flying = [];
  let aim = null, chase = null, holding = 0, finger = null, cardT = 0, goal = 5, done = 0, kindN = 0, seed = 7, hintT = 0, clock = 0;
  let need = [];                // colors a level asks for, besides the number
  let level = 1, spider = null, over = 0, quick = 0, wings = 0, glowT = 0, row = 0, rowT = 0, best = 0, call = '', callT = 0, sparks = [], begun = 0;

  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const horizon = () => top + (bot - top) * 0.24;
  const far = () => Math.max(horizon() + (bot - top) * 0.14, hud ? hud + herHeight() * 0.62 : 0);   // the furthest she can walk: her face stays clear of the counter
  const near = () => bot - 10;
  const width = () => Math.max(1500, W * 2.4);
  const depth = (y) => clamp((y - far()) / Math.max(1, near() - far()), 0, 1);
  const size = (y) => lerp(0.62, 1, depth(y));
  // Ted: Haven ~25–35% phone portrait beside field props (standing)
  const herHeight = () => clamp(H * (H < 520 ? 0.36 : 0.32), 150, Math.min(340, H * 0.38));
  const flySpan = () => Math.max(44, herHeight() * 0.3);   // small beside her, still easy to see, also on a phone held sideways
  const reach = (y) => herHeight() * 0.36 * size(y);
  const pace = () => Math.max(1, W * 0.36 / HER_SPEED);  // a wide tablet field needs longer strides
  const say = (t) => { call = t; callT = 1.4; };
  const toField = (sx, sy) => ({ x: clamp(sx + camX, 40, width() - 40), y: clamp(sy, far(), near()) });

  function setView(w, h, t, b) {
    const oldFar = far(), oldNear = near(), oldW = width();
    W = w; H = h; top = t; bot = b; hud = hudSeen;
    if (!girl || (oldFar === far() && oldNear === near() && oldW === width())) return;
    const ky = (y) => far() + ((y - oldFar) / Math.max(1, oldNear - oldFar)) * (near() - far());
    const kx = width() / oldW;
    [girl].concat(flies, flowers).forEach((o) => {
      o.x *= kx; o.y = ky(o.y);
      if (o.tx != null) { o.tx *= kx; o.ty = ky(o.ty); }
    });
    aim = null;
    camX = clamp(girl.x - W / 2, 0, width() - W);
  }

  function start(opts) {
    level = Math.max(1, (opts && opts.level) | 0);
    goal = (opts && opts.goal) || goalFor(level);
    seed = 1 + ((Math.random() * 1e6) | 0);
    girl = { x: width() / 2, y: lerp(far(), near(), 0.62), vx: 0, vy: 0, face: 1, faceT: 1, turn: 1, back: 0, modeT: 0, ph: 0, swing: 0, moving: 0 };
    camX = clamp(girl.x - W / 2, 0, width() - W);
    need = (opts && opts.need) || [];
    caught = ((opts && opts.have) || []).map((id) => ({ kind: 'butterfly', butterflyId: id })); flying = []; aim = null; chase = null; holding = 0; done = 0; hintT = 0; clock = 0;
    over = 0; quick = 0; wings = 0; glowT = 7; row = 0; rowT = 0; best = 0; call = ''; callT = 0; sparks = []; begun = 0;
    const from = rnd() < 0.5 ? -1 : 1;
    spider = { x: clamp(girl.x + from * W * 0.46, 60, width() - 60), y: lerp(far(), near(), 0.75), vx: 0, vy: 0, ph: 0, rest: 1.2, happy: 0 };
    flowers = [];
    const n = Math.round(width() / 30);
    for (let i = 0; i < n; i++) {
      flowers.push({
        id: FLOWER_IDS[(rnd() * 4) | 0], x: (i + 0.2 + rnd() * 0.6) * width() / n,
        y: lerp(far(), near(), Math.pow(rnd(), 0.8)), s: 0.8 + rnd() * 0.5, sway: rnd() * 6
      });
    }
    flies = [];
    for (let i = 0; i < FLIES + Math.min(4, level >> 1); i++) flies.push(makeFly(i < 3 ? girl.x + (i - 1) * W * 0.3 : null));
  }

  const goalFor = (n) => GOALS[Math.min(GOALS.length, Math.max(1, n | 0)) - 1];

  /** Colors still to find. Once she has them all and the number, the basket is full. */
  const missing = () => need.filter((id) => !caught.some((c) => c.butterflyId === id));
  const full = () => caught.length >= goal && !missing().length;
  function makeFly(x) {
    const lost = missing().find((id) => !flies.some((f) => f.kind.id === id && !f.glow));   // a color she needs is always about
    const k = (lost && KINDS.find((q) => q.id === lost)) || KINDS[kindN++ % KINDS.length];
    const b = {
      kind: k, x: x != null ? x : rnd() * width(), y: lerp(far(), near(), 0.15 + rnd() * 0.75),
      up: 60, tup: 60, vx: 0, vy: 0, tx: 0, ty: 0, mode: 'fly', t: 0, ph: rnd() * 6, flap: rnd() * 6, tilt: 0, tired: 0
    };
    pickSpot(b);
    return b;
  }
  /** Next flower to visit, not too far off. */
  function pickSpot(b) {
    let f = null;
    for (let i = 0; i < 10; i++) {
      const c = flowers[(rnd() * flowers.length) | 0];
      if (c && Math.abs(c.x - b.x) > 60 && Math.abs(c.x - b.x) < 460 && c.x > 60 && c.x < width() - 60) { f = c; break; }
    }
    b.mode = 'fly'; b.flower = f;
    b.tx = f ? f.x : clamp(b.x + (rnd() - 0.5) * 400, 60, width() - 60);
    b.ty = f ? f.y : lerp(far(), near(), rnd());
    b.tup = 46 + rnd() * 40;
  }

  /** cardTouch: this touch closed the goal card. Kept down, it runs like any other; a quick tap starts nothing. */
  function press(sx, sy, cardTouch) {
    if (!girl || done || over) return;
    cardT = cardTouch ? 0.3 : 0;
    if (cardTouch) { holding = 1; finger = { x: sx, y: sy }; return; }
    holding = 1; begun = 1; finger = { x: sx, y: sy };
    chase = flyAt(sx, sy);
    aim = toField(sx, sy);
  }
  function drag(sx, sy) {
    if (!holding || done || over) return;
    finger = { x: sx, y: sy };
    if (cardT > 0) return;
    const b = flyAt(sx, sy);
    if (b) chase = b;
    aim = toField(sx, sy);
    if (chase && !b && Math.hypot(chase.x - aim.x, chase.y - chase.up - aim.y) > 150) chase = null;
  }
  function release() { holding = 0; cardT = 0; }

  function flyAt(sx, sy) {
    let best = null, bd = 1e9;
    flies.forEach((b) => {
      const d = Math.hypot(b.x - camX - sx, b.y - b.up * size(b.y) - sy);
      if (d < flySpan() * 0.5 + 34 && d < bd) { bd = d; best = b; }
    });
    return best;
  }

  function lookTo(dx) {
    const face = dx > 0 ? 1 : -1;
    if (face !== girl.face && girl.faceT > TURN_REST) { girl.face = face; girl.faceT = 0; }
  }

  /** Moves everything on. Returns what happened, for sounds and coins. */
  function update(dt) {
    const ev = [];
    if (!girl) return ev;
    dt = Math.min(dt, 0.05);
    clock += dt; hintT += dt;
    callT = Math.max(0, callT - dt); quick = Math.max(0, quick - dt); wings = Math.max(0, wings - dt);
    rowT -= dt; if (rowT <= 0) row = 0;
    sparks.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }); sparks = sparks.filter((p) => p.t < 0.7);
    moveSpider(dt, ev);
    glowT -= dt;
    if (glowT <= 0 && !done && !over && !flies.some((f) => f.glow)) {          // the glowing one passes by
      const b = makeFly(clamp(girl.x + (rnd() < 0.5 ? -1 : 1) * W * 0.42, 60, width() - 60));
      b.glow = 1; flies.push(b); glowT = 14;
    }
    flying.forEach((f) => { f.t += dt; });
    flying = flying.filter((f) => f.t < 0.75);
    if (chase && flies.indexOf(chase) < 0) { chase = null; if (!holding) aim = null; }
    if (cardT > 0) { cardT -= dt; if (cardT <= 0) begun = 1; }
    if (holding && finger && !chase && cardT <= 0) aim = toField(finger.x, finger.y);   // the field slides by under a finger held still
    if (chase) aim = { x: chase.x, y: clamp(chase.y, far(), near()) };
    let wx = 0, wy = 0;
    if (aim && !done && !over && !(girl.laugh > 0)) {
      const dx = aim.x - girl.x, dy = aim.y - girl.y, d = Math.hypot(dx, dy);
      const full = HER_SPEED * pace() * size(girl.y) * (wings > 0 ? 1.45 : quick > 0 ? 1.25 : 1);
      const sp = d < (holding && !chase ? 26 : 8) ? 0 : Math.min(full, d * 6);
      if (d > 0.5) { wx = dx / d * sp; wy = dy / d * sp * 0.8; }
      if (d < 8 && !holding && !chase) aim = null;
    }
    const k = 1 - Math.exp(-dt * 9);
    girl.vx += (wx - girl.vx) * k; girl.vy += (wy - girl.vy) * k;
    girl.x = clamp(girl.x + girl.vx * dt, 40, width() - 40);
    girl.y = clamp(girl.y + girl.vy * dt, far(), near());
    const speed = Math.hypot(girl.vx, girl.vy);
    girl.modeT += dt;
    const moving = speed > (girl.moving ? 22 : 45) ? 1 : 0;
    if (moving !== girl.moving && girl.modeT > (girl.moving ? POSE_REST : 0.16)) { girl.moving = moving; girl.modeT = 0; }
    const away = -girl.vy, side = Math.abs(girl.vx);
    const back = girl.back ? away > side * 0.7 && away > 20 : away > side * 1.5 && away > 60;
    if (girl.moving && back !== !!girl.back && girl.modeT > POSE_REST) { girl.back = back ? 1 : 0; girl.modeT = 0; }
    if (!girl.moving && girl.back) girl.back = 0;
    girl.faceT += dt;
    if (Math.abs(girl.vx) > 40) lookTo(girl.vx);
    girl.turn += (girl.face - girl.turn) * (1 - Math.exp(-dt * 18));
    girl.ph += dt * (girl.moving ? 5 + speed / 60 : 2);
    if (girl.swing > 0) girl.swing = Math.max(0, girl.swing - dt / SWING);
    camX += (clamp(girl.x + girl.vx * 0.25 - W / 2, 0, width() - W) - camX) * (1 - Math.exp(-dt * 5));

    flies.forEach((b) => {
      b.t += dt; b.ph += dt;
      const gd = Math.hypot(b.x - girl.x, (b.y - girl.y) * 1.3);
      const scare = reach(b.y) * 2.8;
      if (gd < scare && speed > 60 && b.tired <= 0 && !done && !b.glow) {       // off it goes, a little slower than she runs
        const a = Math.atan2(b.y - girl.y, b.x - girl.x) + (rnd() - 0.5) * 1.1;
        b.mode = 'fly'; b.flower = null; b.tired = Math.max(0.7, 1.3 - level * 0.08);
        b.tx = b.x + Math.cos(a) * 230; b.ty = b.y + Math.sin(a) * 120;
        if (b.tx < 60 || b.tx > width() - 60) b.tx = b.x - Math.cos(a) * 260;
        b.ty = clamp(b.ty, far(), near()); b.tup = 58; b.dash = 0.9;
      }
      b.tired -= dt; b.dash = Math.max(0, (b.dash || 0) - dt);
      if (b.mode === 'rest') {
        b.vx *= Math.exp(-dt * 6); b.vy *= Math.exp(-dt * 6);
        b.flap += dt * 3.2;
        if (b.t > b.restT) { pickSpot(b); b.t = 0; }
      } else {
        const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy) || 1;
        const sp = b.kind.speed * pace() * (1 + Math.min(8, level - 1) * 0.045) * size(b.y) * (b.dash > 0 ? 1.95 : 0.62) * Math.min(1, d / 40 + 0.25);
        const wob = Math.sin(b.ph * 2.3) * 0.7 + Math.sin(b.ph * 1.1 + 2) * 0.5;   // the uneven way butterflies fly
        const ux = dx / d, uy = dy / d;
        b.vx += ((ux - uy * wob * 0.7) * sp - b.vx) * (1 - Math.exp(-dt * 3.5));
        b.vy += ((uy + ux * wob * 0.45) * sp * 0.8 - b.vy) * (1 - Math.exp(-dt * 3.5));
        b.flap += dt * (b.dash > 0 ? 17 : 11);
        if (d < 46 && b.flower) b.tup = b.flower.s * 40;
        if (d < 14) {
          if (b.flower) { b.mode = 'rest'; b.t = 0; b.restT = 1.6 + rnd() * 2.4; } else pickSpot(b);
        }
      }
      b.x = clamp(b.x + b.vx * dt, 30, width() - 30);
      b.y = clamp(b.y + b.vy * dt, far(), near());
      b.up += (b.tup + (b.mode === 'rest' ? 0 : Math.sin(b.ph * 3.1) * 9) - b.up) * (1 - Math.exp(-dt * 3));
      b.tilt += (clamp(b.vx / 160, -1, 1) * 0.45 - b.tilt) * (1 - Math.exp(-dt * 6));
    });

    if (!done && !over && !(girl.laugh > 0) && girl.swing <= 0 && !full()) {
      const b = flies.find((f) => Math.abs(f.x - girl.x) < reach(f.y) && Math.abs(f.y - girl.y) < reach(f.y) * 0.72);
      if (b && (aim || holding || speed > 20)) take(b, ev);
    }
    if (full() && !done && !over && !flying.length && girl.swing <= 0) { done = 1; callT = 0; chase = null; aim = null; ev.push({ type: 'full' }); }
    return ev;
  }

  /** He trots after her, stops for a breath, and never comes while she has wings. */
  function moveSpider(dt, ev) {
    if (!spider) return;
    const s = spider;
    girl.laugh = Math.max(0, (girl.laugh || 0) - dt);
    s.happy = Math.max(0, s.happy - dt);
    if (begun) s.rest -= dt;
    let wx = 0, wy = 0;
    const dx = girl.x - s.x, dy = girl.y - s.y, d = Math.hypot(dx, dy) || 1;
    if (!done && !over && s.rest <= 0) {
      const sp = HER_SPEED * pace() * Math.min(0.84, 0.56 + level * 0.035) * size(s.y);
      const way = wings > 0 ? -0.5 : 1;                       // he backs off from the wings
      wx = dx / d * sp * way; wy = dy / d * sp * 0.8 * way;
      if (d > W * 0.62) { wx *= 1.7; wy *= 1.7; }              // never left far behind
      if (wings <= 0 && Math.abs(dx) < reach(s.y) * 0.75 && Math.abs(dy) < reach(s.y) * 0.5) tickle(ev);
    }
    const k = 1 - Math.exp(-dt * 4);
    s.vx += (wx - s.vx) * k; s.vy += (wy - s.vy) * k;
    s.x = clamp(s.x + s.vx * dt, 40, width() - 40); s.y = clamp(s.y + s.vy * dt, far(), near());
    s.ph += dt * (2 + Math.hypot(s.vx, s.vy) / 22);
  }

  function tickle(ev) {
    const got = caught.length && !flying.length ? caught.pop() : null;
    spider.rest = 2.6; spider.happy = 1.3; girl.laugh = 1.1; row = 0; quick = 0;
    const beside = spider.x < girl.x ? -1 : 1;                // next to her, never on top of her
    spider.x = clamp(girl.x + beside * herHeight() * 0.5 * size(girl.y), 40, width() - 40); spider.y = girl.y - 1; spider.vx = spider.vy = 0;
    chase = null; aim = null;                                 // a finger still down leads her on after the laugh
    if (got) {
      const b = makeFly(girl.x);
      b.kind = KINDS.find((q) => q.id === got.butterflyId); b.y = girl.y; b.up = herHeight() * 0.7; b.tired = 1.5; b.dash = 1.2;
      flies.push(b);
      say('One got away!');
    } else if (!flying.length) { over = 1; say('Tickle tickle!'); }
    ev.push({ type: over ? 'over' : 'tickled' });
  }

  function sparkle(x, y, n) {
    for (let i = 0; i < n; i++) sparks.push({ x, y, vx: Math.cos(i * 6.28 / n) * (70 + rnd() * 80), vy: Math.sin(i * 6.28 / n) * (60 + rnd() * 60) - 30, t: 0 });
  }

  function take(b, ev) {
    girl.swing = 1;
    sparkle(b.x, b.y - b.up * size(b.y), b.glow ? 14 : 8);
    if (b.glow) {                                              // wings, not a place in the basket
      flies.splice(flies.indexOf(b), 1);
      if (chase === b) { chase = null; if (!holding) aim = null; }
      wings = WING_TIME; glowT = 14; say('Wings!');
      if (ev) ev.push({ type: 'wings' });
      return b.kind.id;
    }
    row += 1; rowT = 4.5; quick = 1.3; best = Math.max(best, row);
    if (row > 1) say(row + ' in a row!');
    if (Math.abs(b.x - girl.x) > 6) lookTo(b.x - girl.x);
    flies.splice(flies.indexOf(b), 1);
    caught.push({ kind: 'butterfly', butterflyId: b.kind.id });
    flying.push({ kit: b.kind.kit, x: b.x - camX, y: b.y - b.up * size(b.y), slot: caught.length - 1, t: 0 });
    if (chase === b) { chase = null; if (!holding) aim = null; }
    const side = girl.x < width() / 2 ? 1 : -1;            // a new one comes in from the open side
    const n = makeFly(clamp(girl.x + side * (W * 0.6 + rnd() * 200), 60, width() - 60));
    if (flies.length < FLIES + Math.min(4, level >> 1)) flies.push(n);
    if (ev) ev.push({ type: 'caught', id: b.kind.id, row });
    return b.kind.id;
  }

  /* ---------- drawing ---------- */
  /** Teal Meadow has a color of its own: the blue wings with a teal wash, painted once. */
  let teal = null;
  function tealParts(A) {
    if (teal) return teal;
    const p = A.kitButterflyParts && A.kitButterflyParts(Math.max(0, A.kitButterflyColors().indexOf('blue')));
    if (!p) return null;
    const wash = (im) => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
      const q = c.getContext('2d'); q.drawImage(im, 0, 0, c.width, c.height);
      q.globalCompositeOperation = 'hue'; q.fillStyle = '#12b886'; q.fillRect(0, 0, c.width, c.height);
      q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0, c.width, c.height);
      return c;
    };
    teal = Object.assign({}, p, { left: wash(p.left), right: wash(p.right) });
    return teal;
  }
  function drawButterfly(cx, A, kit, x, y, span, flapPh, tilt) {
    const parts = kit === 'teal' ? tealParts(A) : A.kitButterflyParts && A.kitButterflyParts(Math.max(0, A.kitButterflyColors().indexOf(kit)));
    if (!parts) return;
    const hg = parts.hinge || { x: 256, y: 246, canvas: 512 }, cv = hg.canvas || 512;
    const open = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(flapPh));
    cx.save();
    cx.translate(x, y); cx.rotate(tilt || 0); cx.scale(span / 430, span / 430);
    [parts.left, parts.right].forEach((im) => {
      cx.save(); cx.scale(open, 1); cx.drawImage(im, -hg.x, -hg.y, cv, cv); cx.restore();
    });
    cx.drawImage(parts.body, -hg.x, -hg.y, cv, cv);
    cx.restore();
  }

  function shadow(cx, x, y, r) {
    cx.fillStyle = 'rgba(38,62,20,0.24)';
    cx.beginPath(); cx.ellipse(x, y, r, r * 0.3, 0, 0, 7); cx.fill();
  }

  let grass = null;
  function drawGround(cx, A) {
    const hz = horizon();
    const sky = A.runner('sky-day'), hills = A.runner('horizon-day'), tex = A.runner('tex-grass');
    cx.fillStyle = '#a5dcfb'; cx.fillRect(0, 0, W, hz + 4);
    if (sky) { const s = Math.max(W / sky.width, 0.75); cx.drawImage(sky, 0, 0, sky.width, (hz + 20) / s, 0, 0, sky.width * s, hz + 20); }
    cx.fillStyle = '#93c63d'; cx.fillRect(0, hz, W, H - hz);
    if (tex) {
      if (!grass) grass = cx.createPattern(tex, 'repeat');
      cx.save(); cx.translate(-Math.round(camX), hz); cx.fillStyle = grass; cx.fillRect(Math.round(camX), 0, W, H - hz); cx.restore();
    }
    if (hills) {
      const h = (bot - top) * 0.3, w = h * hills.width / hills.height, off = camX * 0.35, y = hz - h * 0.44;
      for (let i = Math.floor(off / w); i * w - off < W; i++) {
        cx.save(); cx.translate(Math.round(i * w - off), y);
        if (i & 1) { cx.translate(Math.ceil(w), 0); cx.scale(-1, 1); }
        cx.drawImage(hills, 0, 0, Math.ceil(w) + 1, h); cx.restore();
      }
    }
    const g = cx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, 'rgba(240,250,190,0.30)'); g.addColorStop(0.35, 'rgba(240,250,190,0)'); g.addColorStop(1, 'rgba(40,96,20,0.22)');
    cx.fillStyle = g; cx.fillRect(0, hz, W, H - hz);
  }

  function drawNet(cx, A, hx, hy, h, face) {
    const net = A.get('bugNet');
    if (!net) return;
    const u = girl.swing > 0 ? 1 - girl.swing : 0;
    const e = u * u * (3 - 2 * u);
    const ang = girl.swing > 0 ? (u < 0.6 ? lerp(-0.9, 1.35, e / 0.65) : lerp(1.35, -0.1, (u - 0.6) / 0.4)) : -0.1 + Math.sin(girl.ph) * 0.03;
    const nh = h * 0.62, nw = nh * net.width / net.height;
    cx.save(); cx.translate(hx, hy); cx.scale(face, 1); cx.rotate(ang);
    cx.drawImage(net, -nw * 0.2, -nh * 0.9, nw, nh);
    cx.restore();
  }

  function drawHer(cx, A) {
    const h = herHeight() * size(girl.y), x = girl.x - camX, y = girl.y;
    const hop = girl.moving ? Math.abs(Math.sin(girl.ph)) : 0;
    shadow(cx, x, y + 1, h * (0.24 - hop * 0.05));
    if (girl.laugh > 0 || over) {                              // tickled: she stops and laughs
      const im = A.get('havenSkip') || A.standPose();
      if (im) { const w = h * 1.06 * im.width / im.height; cx.drawImage(im, x - w / 2 + Math.sin(clock * 26) * 3, y - h * 1.06, w, h * 1.06); }
      return;
    }
    if (wings > 0) {
      const fade = wings < 1.5 ? 0.55 + 0.45 * Math.sin(clock * 14) : 1;
      cx.save(); cx.globalAlpha = fade;
      drawButterfly(cx, A, 'orange', x, y - h * 0.62, h * 1.0, clock * 15, 0);
      cx.restore();
    }
    const turn = Math.abs(girl.turn) < 0.25 ? 0.25 * (girl.turn < 0 ? -1 : 1) : girl.turn;
    if (girl.moving && girl.back) {
      const f = 1 + (Math.floor(girl.ph * 1.15) % 6);
      const im = A.runner('haven-run-0' + f);
      if (im) {
        const k = h * 1.12 / im.height;
        cx.drawImage(im, x - im.width * k / 2, y - im.height * k, im.width * k, im.height * k);
        drawNet(cx, A, x + h * 0.2, y - h * 0.44, h, 1);
        return;
      }
    }
    const run = girl.moving ? A.get('havenRun') : null, im = run || A.standPose();
    if (!im) return;
    cx.save();
    cx.translate(x, y - hop * h * 0.06);
    cx.scale(turn, 1);
    if (run) {
      cx.rotate(Math.sin(girl.ph) * 0.045);
      const k = h / im.height;
      cx.drawImage(im, -im.width * k / 2, -h, im.width * k, h);
      drawNet(cx, A, h * 0.27, -h * 0.63, h, 1);
    } else {
      const b = 1 + Math.sin(girl.ph) * 0.008, w = h * im.width / im.height;
      cx.scale(1, b);
      cx.drawImage(im, -w / 2, -h, w, h);
      drawNet(cx, A, h * 0.17, -h * 0.36, h, 1);
    }
    cx.restore();
  }

  // One row of places, or two once there are many
  const rows = () => (goal > 10 ? 2 : 1), perRow = () => Math.ceil(goal / rows());
  const slotSize = (box) => Math.min(box.h / rows(), box.w / perRow());
  function slotAt(i, box) {
    return { x: box.x + box.w * ((i % perRow()) + 0.5) / perRow(), y: box.y + box.h * (((i / perRow()) | 0) + 0.5) / rows() };
  }

  function draw(cx, A, slots) {
    if (slots) hudSeen = slots.y + slots.h + 6;
    drawGround(cx, A);
    const list = [];
    flowers.forEach((f) => { if (f.x - camX > -60 && f.x - camX < W + 60) list.push([f.y, () => drawFlower(cx, A, f)]); });
    flies.forEach((b) => { if (b.x - camX > -60 && b.x - camX < W + 60) list.push([b.y + 2, () => drawFly(cx, A, b)]); });
    if (aim && !done && !chase) list.push([far(), () => {
      cx.strokeStyle = 'rgba(255,250,205,' + (0.5 + 0.25 * Math.sin(clock * 6)) + ')'; cx.lineWidth = 3;
      cx.beginPath(); cx.ellipse(aim.x - camX, aim.y, 22 * size(aim.y), 8 * size(aim.y), 0, 0, 7); cx.stroke();
    }]);
    if (spider) list.push([spider.y, () => HGRunner.drawTickleSpider(cx, spider.x - camX, spider.y, herHeight() * 0.62 * size(spider.y),
      { phase: spider.ph, lookX: girl.x > spider.x ? 1 : -1, happy: spider.happy > 0 || over })]);
    list.push([girl.y, () => drawHer(cx, A)]);
    list.sort((a, b) => a[0] - b[0]).forEach((l) => l[1]());
    sparks.forEach((p) => {
      cx.fillStyle = 'rgba(255,238,140,' + (1 - p.t / 0.7) + ')';
      cx.beginPath(); cx.arc(p.x - camX, p.y, 5 * (1 - p.t / 0.9), 0, 7); cx.fill();
    });
    if (callT > 0) drawCall(cx);
    if (slots) flying.forEach((f) => {
      const u = f.t / 0.75, e = u * u * (3 - 2 * u), s = slotAt(Math.min(f.slot, goal - 1), slots);
      drawButterfly(cx, A, f.kit, lerp(f.x, s.x, e), lerp(f.y, s.y, e) - Math.sin(u * Math.PI) * 50, lerp(flySpan(), slotSize(slots) * 0.7, e), clock * 16, 0);
    });
  }
  /** Big words over her head: a row of catches, wings, or the one that got away. */
  function drawCall(cx) {
    const px = Math.round(clamp(W * 0.032, 24, 36)), h = herHeight() * size(girl.y);
    cx.save();
    cx.globalAlpha = Math.min(1, callT / 0.3);
    cx.font = '800 ' + px + 'px Fredoka, system-ui, sans-serif'; cx.textAlign = 'center'; cx.lineJoin = 'round';
    const x = clamp(girl.x - camX, 130, W - 130), rise = (1.4 - callT) * 14, over = girl.y - h * 1.18 - rise;
    const y = over - px > hud + (hud ? 50 : 0) ? over : Math.min(H - 12, girl.y + px * 1.5 + rise);   // at the top of the field the words go under her feet, never behind the counter or over her face
    cx.lineWidth = 7; cx.strokeStyle = '#5a3820'; cx.fillStyle = '#fff3b0';
    cx.strokeText(call, x, y); cx.fillText(call, x, y);
    cx.restore();
  }
  function drawFlower(cx, A, f) {
    const im = A.flower(f.id); if (!im) return;
    const h = herHeight() * 0.32 * f.s * size(f.y), w = h * im.width / im.height;
    cx.save(); cx.translate(f.x - camX, f.y); cx.rotate(Math.sin(clock * 1.3 + f.sway) * 0.035);
    cx.drawImage(im, -w / 2, -h, w, h); cx.restore();
  }
  function drawFly(cx, A, b) {
    const s = size(b.y), x = b.x - camX, y = b.y - b.up * s;
    shadow(cx, x, b.y, flySpan() * 0.22 * s);
    if (!b.glow) {                                             // a soft light behind her wings lifts her off the busy grass
      const r = flySpan() * 0.74 * s, g = cx.createRadialGradient(x, y, r * 0.3, x, y, r);
      g.addColorStop(0, 'rgba(255,253,232,0.78)'); g.addColorStop(1, 'rgba(255,253,232,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
    }
    if (b.glow) {
      const r = flySpan() * (1.15 + 0.12 * Math.sin(clock * 7)) * s, g = cx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(255,244,150,0.95)'); g.addColorStop(1, 'rgba(255,236,120,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
    }
    if (b === chase) {
      cx.strokeStyle = 'rgba(255,248,190,0.95)'; cx.lineWidth = 3;
      cx.beginPath(); cx.arc(x, y, flySpan() * s * 0.72, 0, 7); cx.stroke();
    }
    drawButterfly(cx, A, b.kind.kit, x, y, flySpan() * s, b.flap, b.tilt);
  }
  /** The row of places in her basket: a pale shape until a butterfly fills it. */
  function drawSlots(cx, A, box) {
    for (let i = 0; i < goal; i++) {
      const s = slotAt(i, box), c = caught[i];
      if (!c || flying.some((f) => f.slot === i)) {
        cx.strokeStyle = 'rgba(42,34,24,0.35)'; cx.lineWidth = 2; cx.setLineDash([4, 4]);
        cx.beginPath(); cx.arc(s.x, s.y, slotSize(box) * 0.34, 0, 7); cx.stroke(); cx.setLineDash([]);
      } else drawButterfly(cx, A, KINDS.find((k) => k.id === c.butterflyId).kit, s.x, s.y, slotSize(box) * 0.8, clock * 3 + i, 0);
    }
  }

  return {
    KINDS, GOALS, goalFor, setView, start, press, drag, release, update, draw, drawSlots, drawButterfly,
    get caught() { return caught; }, get done() { return done; }, get goal() { return goal; }, get over() { return !!over; }, get level() { return level; }, get bestRow() { return best; }, get running() { return !!girl; },
    get idleFor() { return hintT; },
    /** For tests and the test bot. */
    peek: () => ({ view: { w: W, h: H }, need: missing(), girl: Object.assign({}, girl), camX, wings, quick, spider: spider && Object.assign({}, spider, { sx: spider.x - camX }), span: flySpan(), herHeight: herHeight(), width: width(),
      flies: flies.map((b) => ({ id: b.kind.id, x: b.x - camX, y: b.y - b.up * size(b.y), fx: b.x, fy: b.y, mode: b.mode, glow: b.glow || 0 })) }),
    debugNoSpider: () => { spider = null; }, debugGlow: () => { glowT = 0; }, debugTickle: () => { const ev = []; tickle(ev); return ev; },
    debugCatch: () => (flies.length && !full() ? take(flies.find((f) => !f.glow && missing().includes(f.kind.id)) || flies.find((f) => !f.glow), null) : null)
  };
})();
if (typeof window !== 'undefined') window.HGField = HGField;
