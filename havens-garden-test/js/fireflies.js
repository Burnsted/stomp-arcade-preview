'use strict';
/**
 * Firefly Night (Ted, Dec 27: calm, nothing like Flower Run). One job: slide the jar to the
 * fireflies. A full jar flies off to the next lantern, and the garden around it lights up.
 * Nothing chases her and she can not lose. A tap works too: the jar slides to where she taps.
 * Six nights (Ted, Dec 30): each night she wins wakes one friend in the garden, who glows from then on.
 * When all six glow, the night ends with the Firefly Party, and so does every night after it.
 */
const HGFireflies = (() => {
  const PW = 585, PH = 1266, HORIZON = 400;   // the meadow picture, and where its hills begin
  const FLIES = 7, LANTERNS = 6;
  /** Across (part of the width), down (part of the height), size. Nearest first. */
  const POSTS = [[0.32, 0.72, 1.12], [0.84, 0.74, 1.12], [0.24, 0.57, 0.88], [0.77, 0.58, 0.88], [0.35, 0.455, 0.66], [0.66, 0.46, 0.66]];
  /** The friends, in the order they wake: picture, name, across, foot (part of the height), size, and whether they can hop. */
  const FRIENDS = [['animal-bunny', 'bunny', 0.63, 0.875, 1.12, 1], ['mommy-hen-nest', 'hen', 0.55, 0.7, 0.92, 1], ['animal-sheep', 'sheep', 0.5, 0.575, 0.84, 1],
    ['cottage-garden', 'cottage', 0.88, 0.5, 1.3, 0], ['animal-cow', 'cow', 0.9, 0.655, 1.02, 1], ['barn-red', 'barn', 0.13, 0.485, 1.15, 0]];
  const PARTY = 9, BANNER = 3.4;
  let W = 390, H = 844, k = 1, ox = 0, oy = 0, top = 170, bottom = 800, safeBot = 0;
  let flies = [], lit = 0, inJar = 0, perLamp = 3, pace = 1, shy = 0, clock = 0, rested = 9, doneT = 0, done = 0, hop = 0;
  let jar = { x: 0, y: 0, tx: 0, ty: 0 }, holding = 0, guided = null, glow = [], nights = 0, kept = 0, awake = [], hello = 0, dancers = [], pools = [], poolKey = '';

  const ART = {};
  ['jar-back', 'jar-front', 'jar-glow', 'jar-back-s', 'jar-front-s', 'lantern-off', 'lantern-on'].forEach((n) => { ART[n] = new Image(); });
  // Batch R5: her jar waits until Home is up, so the first opening is quicker
  (function fill() {
    if (window.Assets && !(Assets.ready && window.HavensGarden && HavensGarden.getState() !== 'BOOT')) return void setTimeout(fill, 250);
    for (const n in ART) if (!ART[n].src) ART[n].src = './assets/firefly/' + n + '.webp';
  })();
  const PALS = {};                              // each friend by day, and the same picture asleep in the dark
  function wakePals() {
    FRIENDS.forEach(([file]) => {
      if (PALS[file]) return;
      const im = PALS[file] = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = im.naturalWidth; c.height = im.naturalHeight;
        x.drawImage(im, 0, 0);
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = 'rgba(30,42,100,0.6)'; x.fillRect(0, 0, c.width, c.height);
        im.asleep = c;
      };
      im.src = './assets/storybook/' + file + '.webp';
    });
  }
  const tonight = () => (nights < FRIENDS.length ? nights : -1);        // the friend she is waking, or -1 once all are awake
  const partyNight = () => nights >= FRIENDS.length - 1;                // this win fills the garden, or it is full already
  function paint(cx, name, x, y, w, h) { if (ART[name].naturalWidth) cx.drawImage(ART[name], x, y, w, h); }

  const unit = () => Math.max(0.62, Math.min(1.15, Math.min(W, H) / 760));
  // Firefly Jar from the Shop (Claude P2 jarWide) — wider catch jar
  const jarScale = () => (typeof window.tedJarWide === 'function' ? Math.max(1, window.tedJarWide() || 1) : 1);
  const jarW = () => 158 * unit() * jarScale(), jarH = () => 190 * unit() * jarScale(), flySize = () => 48 * unit();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const post = (i) => ({ x: POSTS[i][0] * W, y: POSTS[i][1] * H, s: POSTS[i][2] * unit() * 1.15 });
  const flame = (i) => { const p = post(i); return { x: p.x, y: p.y - 41 * p.s }; };

  /** headTop: the first line below the signs. footTop: the lantern strip, which flies and jar stay above. */
  let countY = null;
  function setView(w, h, headTop, footTop, botPad, countTop) {
    countY = countTop == null ? null : countTop;
    if (w !== W || h !== H) {
      const fx = w / W, fy = h / H;             // the screen was turned: everything keeps its place
      flies.forEach((f) => { f.x *= fx; f.y *= fy; f.gx *= fx; f.gy *= fy; });
      jar.x *= fx; jar.y *= fy; jar.tx *= fx; jar.ty *= fy;
    }
    W = w; H = h; top = headTop; bottom = footTop;
    if (botPad != null) safeBot = Math.max(0, botPad | 0);
    k = Math.max(W / PW, H / PH);
    ox = (W - PW * k) / 2;
    oy = clamp(H * 0.16 - HORIZON * k, H - PH * k, 0);
  }

  /** friends: how many are awake already, when she plays an earlier night again. */
  function start(level, already, friends) {
    const lv = Math.max(1, level | 0);
    perLamp = lv >= 6 ? 6 : lv >= 3 ? 5 : 4;            // Ted, Dec 30: it was almost too easy
    pace = Math.min(2.6, 1.25 + (lv - 1) * 0.2);
    shy = Math.min(0.75, 0.12 + (lv - 1) * 0.13);      // they dodge the jar a little, more each night
    lit = clamp(already | 0, 0, LANTERNS - 1); inJar = 0; clock = 0; rested = 9; doneT = 0; done = 0; hop = 0; holding = 0; guided = null;
    glow = POSTS.map((p, i) => (i < lit ? 1 : 0));
    nights = Math.min(FRIENDS.length, lv - 1); hello = BANNER; dancers = []; wakePals();
    kept = Math.max(nights, friends | 0);
    awake = FRIENDS.map((f, i) => (i < kept ? 1 : 0));
    jar = { x: W * 0.58, y: H * 0.72 }; jar.tx = jar.x; jar.ty = jar.y;
    flies = [];
    for (let i = 0; i < FLIES; i++) flies.push(newFly(0));
  }
  function newFly(fromEdge) {
    const p = somewhere(), f = { x: p.x, y: p.y, gx: 0, gy: 0, ph: Math.random() * 6, turn: 1, mode: 'roam', t: 0 };
    if (fromEdge) f.x = Math.random() < 0.5 ? -flySize() * 1.5 : W + flySize() * 1.5;
    aim(f);
    return f;
  }
  /** A spot to float to: below the signs, away from the jar and from where the others are going. */
  function somewhere() {
    const m = flySize() * 1.1;
    let best = null, far = -1;
    for (let i = 0; i < 10; i++) {
      const p = { x: m + Math.random() * (W - 2 * m), y: top + m + Math.random() * Math.max(40, bottom - top - m * 3) };
      const d = Math.min(Math.hypot(p.x - jar.x, p.y - jar.y) * 0.6, ...flies.map((f) => Math.hypot(p.x - (f.gx || f.x), p.y - (f.gy || f.y))));
      if (d > far) { far = d; best = p; }
    }
    return best;
  }
  function aim(f) { const p = somewhere(); f.gx = p.x; f.gy = p.y; f.t = 2.5 + Math.random() * 3; }

  /* ---------- her finger ---------- */
  function slideTo(x, y) {
    jar.tx = clamp(x, jarW() * 0.55, W - jarW() * 0.55);
    jar.ty = clamp(y, top + jarH() * 0.5, bottom - jarH() * 0.5);
    rested = 0;
  }
  function press(x, y) { if (done || doneT > 0) return false; holding = 1; slideTo(x, y); return true; }
  function drag(x, y) { if (holding) slideTo(x, y); }
  function release() { holding = 0; }

  function update(dt) {
    const ev = [];
    dt = Math.min(dt, 0.05); clock += dt; rested += dt; hop = Math.max(0, hop - dt); hello = Math.max(0, hello - dt);
    FRIENDS.forEach((f, i) => {
      const want = i < kept ? 1 : i === nights ? (lit >= LANTERNS ? 1 : lit / LANTERNS * 0.5) : 0;
      awake[i] += (want - awake[i]) * Math.min(1, dt * 1.6);
    });
    if (doneT > 0 && partyNight() && hop <= 0) hop = 0.6;                // she dances all through the party
    for (let i = 0; i < lit; i++) glow[i] = Math.min(1, glow[i] + dt * 1.4);
    if (doneT > 0) { doneT -= dt; if (doneT <= 0) { done = 1; ev.push({ type: 'done' }); } }
    // The jar glides after her finger, or to where she tapped
    const go = 1 - Math.exp(-dt * (holding ? 16 : 7));
    jar.x += (jar.tx - jar.x) * go; jar.y += (jar.ty - jar.y) * go;
    const reach = jarW() * 0.5 + flySize() * 0.45;
    flies.forEach((f) => {
      f.ph += dt;
      if (f.mode === 'in') {                                    // tucked in the jar
        const s = seat(f.seat);
        f.x += (s.x - f.x) * Math.min(1, dt * 12); f.y += (s.y - f.y) * Math.min(1, dt * 12);
        return;
      }
      if (f.mode === 'go') {                                    // out of the jar and up to the lantern
        f.t += dt;
        if (f.t < 0) { const s = seat(f.seat); f.x0 = f.x = s.x; f.y0 = f.y = s.y; return; }   // waiting for its turn
        const u = Math.min(1, f.t / 0.9), e = u * u * (3 - 2 * u), to = flame(f.lamp);
        f.x = f.x0 + (to.x - f.x0) * e; f.y = f.y0 + (to.y - f.y0) * e - Math.sin(u * Math.PI) * 60 * unit();
        f.turn = to.x > f.x0 ? 1 : -1;
        if (u >= 1) {
          f.mode = 'gone';
          if (f.last) { lit = f.lamp + 1; hop = 0.6; ev.push({ type: 'lantern', lit }); if (lit >= LANTERNS) finish(); }
        }
        return;
      }
      f.t -= dt;
      const dx = f.gx - f.x, dy = f.gy - f.y, d = Math.hypot(dx, dy) || 1;
      if (d < 16 || f.t <= 0) aim(f);
      const sp = 46 * unit() * pace * Math.min(1, d / 40);
      let vx = dx / d * sp, vy = dy / d * sp + Math.sin(f.ph * 2.2) * 14;
      const jx = f.x - jar.x, jy = f.y - jar.y, jd = Math.hypot(jx, jy) || 1;
      if (shy && f.seen && holding && jd < jarW() * 1.5) { vx += jx / jd * 150 * shy; vy += jy / jd * 150 * shy; }
      f.x += vx * dt; f.y += vy * dt;
      f.y = clamp(f.y, top + flySize() * 0.6, bottom - flySize() * 0.6);
      if (f.x > flySize() && f.x < W - flySize()) f.seen = 1;
      if (f.seen) f.x = clamp(f.x, flySize() * 0.8, W - flySize() * 0.8);
      if (Math.abs(vx) > 8) f.turn = vx > 0 ? 1 : -1;
      if (jd < reach && inJar < perLamp && lit + leaving() < LANTERNS && (holding || rested < 6)) {
        f.mode = 'in'; f.seat = inJar; inJar += 1;
        ev.push({ type: 'catch', n: inJar });
        if (inJar >= perLamp) sendOff();
      }
    });
    if (flies.some((f) => f.mode === 'gone')) {
      flies = flies.filter((f) => f.mode !== 'gone');
      while (flies.length < FLIES && doneT <= 0) flies.push(newFly(1));
    }
    return ev;
  }
  /** Every lantern is lit: tonight's friend wakes up, and when all six are awake there is a party. */
  function finish() {
    doneT = partyNight() ? PARTY : BANNER;
    if (partyNight()) dancers = Array.from({ length: 14 }, (_, i) => ({ a: i / 14 * 6.283, ph: i * 1.7, turn: i % 2 ? -1 : 1 }));
  }
  /** Jarfuls that are on their way to a lantern right now. */
  function leaving() { return new Set(flies.filter((f) => f.mode === 'go').map((f) => f.lamp)).size; }
  function sendOff() {
    const lamp = lit + leaving(), group = flies.filter((f) => f.mode === 'in');
    group.forEach((f, i) => { f.mode = 'go'; f.lamp = lamp; f.t = -0.35 - i * 0.12; f.last = i === group.length - 1 ? 1 : 0; });
    inJar = 0;
  }
  function seat(i) {
    const s = [[-0.21, 0.28], [0.21, 0.14], [-0.2, 0.06], [0.2, 0.38], [0.02, 0.18], [0.03, 0.34]][i % 6];
    return { x: jar.x + s[0] * jarW() + Math.sin(clock * 2 + i) * 3, y: jar.y + s[1] * jarH() + Math.cos(clock * 2.4 + i) * 3 };
  }

  /* ---------- drawing ---------- */
  function draw(cx, A, showWay) {
    const night = A.get('meadowNight'), day = A.get('meadowDay');   // the same picture by night and by day
    if (night) cx.drawImage(night, ox, oy, PW * k, PH * k);
    else { cx.fillStyle = '#26356b'; cx.fillRect(0, 0, W, H); }
    cx.fillStyle = 'rgba(12,18,60,0.42)'; cx.fillRect(0, 0, W, H);
    drawStars(cx);
    if (day) drawLight(cx, day);
    // Far things first, so the near ones stand in front
    POSTS.map((p, i) => ({ y: p[1] + 0.05, go: () => drawLantern(cx, post(i), glow[i]) }))
      .concat(FRIENDS.map((f, i) => ({ y: f[3], go: () => drawFriend(cx, i) })))
      .sort((a, b) => a.y - b.y).forEach((q) => q.go());
    const party = (doneT > 0 || done) && partyNight();
    if (party) drawStringLights(cx);
    drawHaven(cx, A);
    const size = flySize(), free = flies.filter((f) => f.mode !== 'in'), inside = flies.filter((f) => f.mode === 'in');
    if (party) dancers.forEach((d) => drawDancer(cx, d, size));
    if (done) { free.forEach((f) => drawFly(cx, f, size, f.turn)); return; }
    const g = showWay && guide();
    if (g) HGHive.drawWay(cx, jar.x, jar.y - jarH() * 0.3, g.x, g.y, jarW() * 0.5, size, clock, '#ffb52e');
    if (doneT <= 0) drawJar(cx, jar.x, jar.y, jarW(), () => inside.forEach((f) => drawFly(cx, f, size * 0.8, f.seat % 2 ? -1 : 1)), 0.3 + 0.2 * inJar);
    free.forEach((f) => drawFly(cx, f, size, f.turn));
    drawBanner(cx, showWay);
  }
  /** One friend, asleep in the dark or awake in warm light. Tonight's friend shimmers a little, so she knows who is waiting. */
  function drawFriend(cx, i) {
    const [file, , fx, fy, size, hops] = FRIENDS[i], im = PALS[file];
    if (!im || !im.asleep) return;
    const h = 122 * unit() * size, w = h * im.naturalWidth / im.naturalHeight, on = awake[i], party = (doneT > 0 || done) && partyNight();
    const x = clamp(fx * W, w * 0.52, W - w * 0.52), beat = hops && on > 0.9 ? Math.abs(Math.sin(clock * (party ? 5 : 1.3) + i)) : 0;
    const y = fy * H - beat * h * (party ? 0.16 : 0.03), was = cx.globalAlpha;
    const shimmer = i === tonight() ? 0.22 + 0.12 * Math.sin(clock * 2.4) : 0;
    if (on > 0 || shimmer) shine(cx, x, y - h * 0.45, h * 1.05, Math.min(0.8, on * 0.7 + shimmer));
    if (on < 0.98) cx.drawImage(im.asleep, x - w / 2, y - h, w, h);
    if (on > 0.02) { cx.globalAlpha = was * Math.min(1, on); cx.drawImage(im, x - w / 2, y - h, w, h); cx.globalAlpha = was; }
  }
  /** Colored bulbs on a rope across the sky, for the party. */
  function drawStringLights(cx) {
    const y0 = top + 8, dip = 46 * unit(), n = W < 600 ? 2 : 3, each = W < 600 ? 5 : 6, seg = W / n, r = 8 * unit();
    const colors = ['255,226,110', '255,168,130', '140,214,255', '178,240,140'];
    cx.strokeStyle = '#33241a'; cx.lineWidth = 2.6; cx.beginPath(); cx.moveTo(0, y0);
    for (let s = 0; s < n; s++) cx.quadraticCurveTo((s + 0.5) * seg, y0 + dip * 2, (s + 1) * seg, y0);
    cx.stroke();
    for (let i = 0; i < n * each; i++) {
      const u = (i % each + 0.5) / each, x = (Math.floor(i / each) + u) * seg, y = y0 + 4 * dip * u * (1 - u) + r * 1.1, c = colors[i % 4];
      shine(cx, x, y, r * (3.6 + Math.sin(clock * 5 + i * 1.6)), 0.75, c);
      cx.fillStyle = 'rgb(' + c + ')'; cx.strokeStyle = '#33241a'; cx.lineWidth = 1.8;
      cx.beginPath(); cx.ellipse(x, y, r * 0.8, r * 1.1, 0, 0, 7); cx.fill(); cx.stroke();
    }
  }
  /** Party fireflies go round and round the garden together. */
  function drawDancer(cx, d, size) {
    const a = d.a + clock * 0.7, x = W * 0.5 + Math.cos(a) * W * 0.4, y = (top + bottom) / 2 + Math.sin(a) * (bottom - top) * 0.32 + Math.sin(clock * 4 + d.ph) * 12;
    drawFly(cx, { x, y, ph: d.ph }, size * 0.9, Math.sin(a) > 0 ? -1 : 1);
  }
  /** A short message on a cream sign: who is waiting tonight, and who just woke up. */
  function drawBanner(cx, playing) {
    const t = tonight(), over = doneT > 0;
    if (!over && !(playing && hello > 0 && lit === 0 && !inJar)) return;
    const full = partyNight() && over, name = t >= 0 ? FRIENDS[t][1] : '';
    const big = full ? 'The Firefly Party!' : over ? 'The ' + name + ' is glowing!' : t >= 0 ? (FRIENDS[t][5] ? 'Wake up the ' : 'Light up the ') + name + '!' : 'Light up the party!';
    const small = full ? 'The whole garden is glowing!' : over ? (t + 1) + ' of ' + FRIENDS.length + ' are glowing' : 'Night ' + (Math.min(nights, FRIENDS.length) + 1);
    const q = clamp(Math.min(W / 700, H / 600), 0.62, 1.1), w = Math.min(W - 24, 470 * q), h = 100 * q, x = W / 2, y = top + (full ? 74 * unit() : 14);
    const pal = t >= 0 && !full ? PALS[FRIENDS[t][0]] : null, ph = h * 0.86, pw = pal && pal.naturalWidth ? ph * pal.naturalWidth / pal.naturalHeight : 0;
    const tx = x + (pw ? pw / 2 + 4 : 0), room = w - pw - (pw ? 34 : 20);
    const left = over ? doneT : hello, was = cx.globalAlpha;
    cx.globalAlpha = was * clamp(left / 0.4, 0, 1);
    cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#33241a'; cx.lineWidth = 2.8;
    cx.beginPath(); cx.roundRect(x - w / 2, y, w, h, 11); cx.fill(); cx.stroke();
    if (pw) cx.drawImage(pal, x - w / 2 + 12, y + h * 0.07, pw, ph);           // she can see who it is without reading
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    cx.fillStyle = '#2A6A38'; cx.font = '800 ' + Math.round(38 * q) + 'px Fredoka, system-ui, sans-serif'; cx.fillText(big, tx, y + h * 0.46, room);
    cx.fillStyle = '#5a3214'; cx.font = '800 ' + Math.round(26 * q) + 'px Fredoka, system-ui, sans-serif'; cx.fillText(small, tx, y + h * 0.82, room);
    cx.globalAlpha = was;
  }
  /** Stars in the bit of sky above the hills. */
  function drawStars(cx) {
    const sky = oy + (HORIZON - 40) * k;
    for (let i = 0; i < 44; i++) {
      const x = (i * 0.61803) % 1 * W, y = (i * 0.41421 + 0.07 * (i % 5)) % 1 * sky;
      cx.fillStyle = 'rgba(255,250,220,' + (0.45 + 0.3 * Math.sin(clock * 1.4 + i * 2)).toFixed(2) + ')';
      cx.beginPath(); cx.arc(x, y, 1 + (i % 3) * 0.6, 0, 7); cx.fill();
    }
  }
  /** The daytime meadow, cut into one soft round pool for each lantern. Made once for each screen size. */
  function buildPools(day) {
    const q = 0.5, r = Math.round(215 * unit());          // half size is plenty for a soft glow
    pools = POSTS.map((p, i) => {
      const at = flame(i), c = document.createElement('canvas');
      c.width = c.height = r * 2 * q;
      const x = c.getContext('2d');
      x.scale(q, q);
      const g = x.createRadialGradient(r, r, 8, r, r, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2);
      x.globalCompositeOperation = 'source-in';
      x.drawImage(day, ox - at.x + r, oy - (at.y + r * 0.2) + r, PW * k, PH * k);
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(255,196,90,0.2)'; x.fillRect(0, 0, r * 2, r * 2);
      return { c, x: at.x - r, y: at.y + r * 0.2 - r, w: r * 2 };
    });
  }
  function drawLight(cx, day) {
    const key = [W, H, day.width].join();
    if (key !== poolKey) { buildPools(day); poolKey = key; }
    pools.forEach((p, i) => {
      if (glow[i] <= 0) return;
      cx.globalAlpha = glow[i] * (0.94 + 0.06 * Math.sin(clock * 1.7 + i));
      cx.drawImage(p.c, p.x, p.y, p.w, p.w);
    });
    const all = done ? 1 : doneT > 0 ? clamp(((partyNight() ? PARTY : BANNER) - doneT) / 1.6, 0, 1) : 0;   // every lantern lit: the whole garden glows
    if (all > 0) {
      cx.globalAlpha = all * 0.5;
      cx.drawImage(day, ox, oy, PW * k, PH * k);
      cx.fillStyle = 'rgba(255,190,90,0.35)'; cx.fillRect(0, 0, W, H);
    }
    cx.globalAlpha = 1;
  }
  /** A firefly with its own soft yellow-green light around it. */
  function drawFly(cx, f, size, turn) {
    const gx = f.x - turn * size * 0.42, gy = f.y + size * 0.38;
    shine(cx, gx, gy, size * (1.5 + 0.12 * Math.sin(clock * 3 + f.ph)), 0.5, '216,255,96');
    HGRunner.drawFirefly(cx, f.x, f.y, size, turn);
  }
  function shine(cx, x, y, r, a, rgb) {
    const g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + (rgb || '255,232,130') + ',' + a.toFixed(2) + ')'); g.addColorStop(1, 'rgba(' + (rgb || '255,220,90') + ',0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  }
  /** The painted lantern (scripts/firefly-art.mjs): 120 x 200, its flame at (74, 72). It brightens as on goes from 0 to 1. */
  function drawLantern(cx, p, on) {
    const q = p.s * 0.86, x = p.x - 74 * q, y = p.y - 41 * p.s - 72 * q;
    if (on > 0) shine(cx, p.x, p.y - 41 * p.s, 95 * p.s, 0.75 * on);
    if (on < 1) paint(cx, 'lantern-off', x, y, 120 * q, 200 * q);
    if (on > 0) {
      const was = cx.globalAlpha;
      cx.globalAlpha = was * on;
      paint(cx, 'lantern-on', x, y, 120 * q, 200 * q);
      cx.globalAlpha = was;
    }
  }
  let lastHaven = null;
  /**
   * Lantern-count strip — under the goal / head band (top), never in Haven's standing zone.
   * Ted: move HUD to make room; never shrink standing Haven to fit the strip.
   */
  function countBox() {
    const h = Math.min(W, H) >= 700 ? 54 : 42;
    const w = h * 0.82 * LANTERNS + h * 0.5;
    const x = W / 2;
    // Just below the goal/tip band (setView headTop)
    const y = countY != null ? countY : Math.max((top || 150) - 4, 96);
    return { x, y, w, h, left: x - w / 2, top: y };
  }
  function drawHaven(cx, A) {
    const im = A.get('havenNight') || A.get('havenFront');
    lastHaven = null;
    if (!im) return;
    // Ted: standing Haven ~ lantern / hive scale; fully on-screen; never shrink for HUD
    const margin = 16;
    const foot = Math.min(H - 24, H - safeBot - 8);
    const h = Math.min(H * (H < 520 ? 0.36 : 0.34), Math.max(96, foot - (top || 90) - 8));
    const w = h * im.width / im.height;
    let x = Math.max(margin + w / 2, Math.min(W * 0.18, W * 0.28));
    x = Math.max(margin + w / 2, Math.min(x, W - margin - w / 2));
    const up = Math.sin(Math.min(1, hop / 0.6) * Math.PI) * h * 0.09, breathe = 1 + Math.sin(clock * 2) * 0.006;
    const drawH = h * breathe;
    const dy = foot - up - drawH;
    cx.fillStyle = 'rgba(0,0,0,0.28)';
    cx.beginPath(); cx.ellipse(x, foot - 4, w * 0.42, h * 0.035, 0, 0, 7); cx.fill();
    cx.drawImage(im, x - w / 2, dy, w, drawH);
    lastHaven = { x: x - w / 2, y: dy, w, h: drawH, feetX: x, feetY: foot, poseH: h };
  }
  /** The glass jar around (x, y), w wide. inside() draws what is in it, behind the glass edge. */
  function drawJar(cx, x, y, w, inside, light) {
    const q = w / 176, jx = x - 110 * q, jy = y - 144 * q;       // painted jar: 220 x 270, the glass 176 wide
    if (light) shine(cx, x, y + 14 * q, 200 * q, Math.min(0.85, light));
    const small = w < 60 ? '-s' : '';                             // the little ones have their own crisp picture
    paint(cx, 'jar-back' + small, jx, jy, 220 * q, 270 * q);
    inside();
    paint(cx, 'jar-front' + small, jx, jy, 220 * q, 270 * q);
    if (light) {                                                  // the glass catches their light
      const was = cx.globalAlpha;
      cx.globalAlpha = was * Math.min(0.75, light * 0.7);
      paint(cx, 'jar-glow', jx, jy, 220 * q, 270 * q);
      cx.globalAlpha = was;
    }
  }
  /** How many lanterns are lit, on a cream strip centered on x. */
  function drawCount(cx, x, y, h) {
    const step = h * 0.82, w = step * LANTERNS + h * 0.5;
    cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#33241a'; cx.lineWidth = 2.4;
    cx.beginPath(); cx.roundRect(x - w / 2, y, w, h, 9); cx.fill(); cx.stroke();
    for (let i = 0; i < LANTERNS; i++) {
      const lx = x + (i - (LANTERNS - 1) / 2) * step, on = i < lit, im = ART[on ? 'lantern-on' : 'lantern-off'], ih = h * 0.78;
      if (on) shine(cx, lx, y + h * 0.56, h * 0.42, 0.9);
      if (im.naturalWidth) cx.drawImage(im, 84, 61, 128, 152, lx - ih * 0.421, y + h * 0.11, ih * 0.842, ih);   // just the lantern, without its post
    }
  }
  /** Until she slides the jar, and again when she rests: the way to the nearest firefly. */
  function guide() {
    if (done || doneT > 0 || holding || rested < 3) return null;
    const near = (f) => Math.hypot(f.x - jar.x, f.y - jar.y), free = flies.filter((f) => f.mode === 'roam');
    if (!free.includes(guided)) guided = free.sort((a, b) => near(a) - near(b))[0] || null;
    return guided;
  }

  return {
    LANTERNS, setView, start, press, drag, release, update, draw, drawJar, drawCount, drawLantern, countBox,
    get lit() { return lit; }, get perLamp() { return perLamp; }, get done() { return !!done; },
    peek: () => ({ lit, inJar, perLamp, pace, done: !!done, top, bottom, jar: { x: jar.x, y: jar.y, w: jarW(), h: jarH() }, arrow: !!guide(),
      nights, tonight: tonight() < 0 ? '' : FRIENDS[tonight()][1], party: (doneT > 0 || !!done) && partyNight(), awake: awake.map((a) => +a.toFixed(2)),
      flies: flies.map((f) => ({ x: f.x, y: f.y, mode: f.mode })), lanterns: POSTS.map((p, i) => flame(i)),
      haven: lastHaven ? Object.assign({}, lastHaven) : null,
      count: (() => { const b = countBox(); return { x: b.left, y: b.y, w: b.w, h: b.h }; })() })
  };
})();
if (typeof window !== 'undefined') window.HGFireflies = HGFireflies;
