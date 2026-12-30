'use strict';
/**
 * Firefly Night (Ted, Dec 27: calm, nothing like Flower Run). One job: slide the jar to the
 * fireflies. A full jar flies off to the next lantern, and the garden around it lights up.
 * Nothing chases her and she can not lose. A tap works too: the jar slides to where she taps.
 */
const HGFireflies = (() => {
  const PW = 585, PH = 1266, HORIZON = 400;   // the meadow picture, and where its hills begin
  const FLIES = 7, LANTERNS = 6;
  /** Across (part of the width), down (part of the height), size. Nearest first. */
  const POSTS = [[0.32, 0.72, 1.12], [0.84, 0.74, 1.12], [0.24, 0.57, 0.88], [0.77, 0.58, 0.88], [0.35, 0.455, 0.66], [0.66, 0.46, 0.66]];
  let W = 390, H = 844, k = 1, ox = 0, oy = 0, top = 170, bottom = 800;
  let flies = [], lit = 0, inJar = 0, perLamp = 3, pace = 1, shy = 0, clock = 0, rested = 9, doneT = 0, done = 0, hop = 0;
  let jar = { x: 0, y: 0, tx: 0, ty: 0 }, holding = 0, guided = null, glow = [], pools = [], poolKey = '';

  const unit = () => Math.max(0.62, Math.min(1.15, Math.min(W, H) / 760));
  const jarW = () => 158 * unit(), jarH = () => 190 * unit(), flySize = () => 48 * unit();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const post = (i) => ({ x: POSTS[i][0] * W, y: POSTS[i][1] * H, s: POSTS[i][2] * unit() * 1.15 });
  const flame = (i) => { const p = post(i); return { x: p.x, y: p.y - 41 * p.s }; };

  /** headTop: the first line below the signs. footTop: the lantern strip, which flies and jar stay above. */
  function setView(w, h, headTop, footTop) {
    if (w !== W || h !== H) {
      const fx = w / W, fy = h / H;             // the screen was turned: everything keeps its place
      flies.forEach((f) => { f.x *= fx; f.y *= fy; f.gx *= fx; f.gy *= fy; });
      jar.x *= fx; jar.y *= fy; jar.tx *= fx; jar.ty *= fy;
    }
    W = w; H = h; top = headTop; bottom = footTop;
    k = Math.max(W / PW, H / PH);
    ox = (W - PW * k) / 2;
    oy = clamp(H * 0.16 - HORIZON * k, H - PH * k, 0);
  }

  function start(level, already) {
    const lv = Math.max(1, level | 0);
    perLamp = lv >= 5 ? 5 : lv >= 3 ? 4 : 3;
    pace = Math.min(2.2, 1 + (lv - 1) * 0.2);
    shy = Math.min(0.7, Math.max(0, lv - 2) * 0.18);   // later on they dodge the jar a little
    lit = clamp(already | 0, 0, LANTERNS - 1); inJar = 0; clock = 0; rested = 9; doneT = 0; done = 0; hop = 0; holding = 0; guided = null;
    glow = POSTS.map((p, i) => (i < lit ? 1 : 0));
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
    dt = Math.min(dt, 0.05); clock += dt; rested += dt; hop = Math.max(0, hop - dt);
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
          if (f.last) { lit = f.lamp + 1; hop = 0.6; ev.push({ type: 'lantern', lit }); if (lit >= LANTERNS) doneT = 2.6; }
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
  /** Jarfuls that are on their way to a lantern right now. */
  function leaving() { return new Set(flies.filter((f) => f.mode === 'go').map((f) => f.lamp)).size; }
  function sendOff() {
    const lamp = lit + leaving(), group = flies.filter((f) => f.mode === 'in');
    group.forEach((f, i) => { f.mode = 'go'; f.lamp = lamp; f.t = -0.35 - i * 0.12; f.last = i === group.length - 1 ? 1 : 0; });
    inJar = 0;
  }
  function seat(i) {
    const s = [[-0.21, 0.26], [0.2, 0.1], [-0.17, -0.06], [0.2, 0.38], [0.02, 0.18]][i % 5];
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
    for (let i = LANTERNS - 1; i >= 0; i--) drawLantern(cx, post(i), glow[i]);
    drawHaven(cx, A);
    const size = flySize(), free = flies.filter((f) => f.mode !== 'in'), inside = flies.filter((f) => f.mode === 'in');
    if (done) { free.forEach((f) => HGRunner.drawFirefly(cx, f.x, f.y, size, f.turn)); return; }
    const g = showWay && guide();
    if (g) HGHive.drawWay(cx, jar.x, jar.y - jarH() * 0.3, g.x, g.y, jarW() * 0.5, size, clock, '#ffb52e');
    drawJar(cx, jar.x, jar.y, jarW(), () => inside.forEach((f) => HGRunner.drawFirefly(cx, f.x, f.y, size * 0.8, f.seat % 2 ? -1 : 1)), 0.3 + 0.2 * inJar);
    free.forEach((f) => HGRunner.drawFirefly(cx, f.x, f.y, size, f.turn));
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
    const all = done ? 1 : doneT > 0 ? clamp((2.6 - doneT) / 1.6, 0, 1) : 0;   // every lantern lit: the whole garden glows
    if (all > 0) {
      cx.globalAlpha = all * 0.5;
      cx.drawImage(day, ox, oy, PW * k, PH * k);
      cx.fillStyle = 'rgba(255,190,90,0.35)'; cx.fillRect(0, 0, W, H);
    }
    cx.globalAlpha = 1;
  }
  function shine(cx, x, y, r, a) {
    const g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,232,130,' + a.toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,220,90,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  }
  function drawLantern(cx, p, on) {
    const wood = '#8a5a33', dark = '#33241a';
    if (on > 0) shine(cx, p.x, p.y - 41 * p.s, 95 * p.s, 0.75 * on);
    cx.save(); cx.translate(p.x, p.y); cx.scale(p.s, p.s);
    cx.lineJoin = cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(-26, 62); cx.lineTo(-26, -62); cx.quadraticCurveTo(-26, -80, -4, -78);
    cx.strokeStyle = '#4a2f1b'; cx.lineWidth = 9; cx.stroke(); cx.strokeStyle = wood; cx.lineWidth = 5; cx.stroke();
    cx.strokeStyle = dark; cx.lineWidth = 3.5;
    cx.beginPath(); cx.roundRect(-17, -62, 34, 42, 6);
    cx.fillStyle = '#40507a'; cx.fill();
    if (on > 0) { cx.globalAlpha = on; cx.fillStyle = '#ffe27a'; cx.fill(); cx.fillStyle = '#fff8d0'; cx.beginPath(); cx.arc(0, -41, 8, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    cx.beginPath(); cx.roundRect(-17, -62, 34, 42, 6); cx.stroke();
    cx.fillStyle = wood;
    cx.beginPath(); cx.moveTo(-22, -60); cx.lineTo(0, -78); cx.lineTo(22, -60); cx.closePath(); cx.fill(); cx.stroke();
    cx.beginPath(); cx.roundRect(-20, -22, 40, 8, 3); cx.fill(); cx.stroke();
    cx.restore();
  }
  function drawHaven(cx, A) {
    const im = A.get('havenFront');
    if (!im) return;
    const h = H * 0.27, w = h * im.width / im.height, x = Math.max(W * 0.13, w * 0.55), foot = H - 24;
    const up = Math.sin(Math.min(1, hop / 0.6) * Math.PI) * h * 0.09, breathe = 1 + Math.sin(clock * 2) * 0.006;
    cx.fillStyle = 'rgba(0,0,0,0.28)';
    cx.beginPath(); cx.ellipse(x, foot - 4, w * 0.42, h * 0.035, 0, 0, 7); cx.fill();
    cx.drawImage(im, x - w / 2, foot - up - h * breathe, w, h * breathe);
  }
  /** The glass jar around (x, y), w wide. inside() draws what is in it, behind the glass edge. */
  function drawJar(cx, x, y, w, inside, light) {
    const s = w / 172;
    if (light) shine(cx, x, y + 14 * s, 200 * s, Math.min(0.85, light));
    const outline = () => {
      cx.beginPath(); cx.moveTo(x - 54 * s, y - 84 * s);
      cx.quadraticCurveTo(x - 86 * s, y - 66 * s, x - 86 * s, y - 34 * s); cx.lineTo(x - 86 * s, y + 78 * s);
      cx.quadraticCurveTo(x - 86 * s, y + 106 * s, x - 58 * s, y + 106 * s); cx.lineTo(x + 58 * s, y + 106 * s);
      cx.quadraticCurveTo(x + 86 * s, y + 106 * s, x + 86 * s, y + 78 * s); cx.lineTo(x + 86 * s, y - 34 * s);
      cx.quadraticCurveTo(x + 86 * s, y - 66 * s, x + 54 * s, y - 84 * s); cx.closePath();
    };
    outline(); cx.fillStyle = 'rgba(255,246,190,0.3)'; cx.fill();
    inside();
    outline(); cx.lineJoin = 'round';
    cx.strokeStyle = '#33241a'; cx.lineWidth = 9 * s; cx.stroke(); cx.strokeStyle = '#eaf6ff'; cx.lineWidth = 5 * s; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.5)'; cx.beginPath(); cx.roundRect(x - 72 * s, y - 30 * s, 11 * s, 90 * s, 6 * s); cx.fill();
    cx.fillStyle = '#b9824c'; cx.strokeStyle = '#33241a'; cx.lineWidth = 4 * s;
    cx.beginPath(); cx.roundRect(x - 58 * s, y - 102 * s, 116 * s, 22 * s, 8 * s); cx.fill(); cx.stroke();
  }
  /** How many lanterns are lit, on a cream strip centered on x. */
  function drawCount(cx, x, y, h) {
    const step = h * 0.82, w = step * LANTERNS + h * 0.5;
    cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#33241a'; cx.lineWidth = 2.4;
    cx.beginPath(); cx.roundRect(x - w / 2, y, w, h, 9); cx.fill(); cx.stroke();
    for (let i = 0; i < LANTERNS; i++) {
      const lx = x + (i - (LANTERNS - 1) / 2) * step, r = h * 0.2, on = i < lit;
      if (on) shine(cx, lx, y + h * 0.56, h * 0.42, 0.9);
      cx.fillStyle = on ? '#ffd24a' : '#c9c6bd'; cx.strokeStyle = '#33241a'; cx.lineWidth = 2;
      cx.beginPath(); cx.roundRect(lx - r, y + h * 0.36, r * 2, h * 0.45, 3); cx.fill(); cx.stroke();
      cx.fillStyle = '#8a5a33';
      cx.beginPath(); cx.moveTo(lx - r * 1.35, y + h * 0.38); cx.lineTo(lx, y + h * 0.13); cx.lineTo(lx + r * 1.35, y + h * 0.38); cx.closePath(); cx.fill(); cx.stroke();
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
    LANTERNS, setView, start, press, drag, release, update, draw, drawJar, drawCount, drawLantern,
    get lit() { return lit; }, get perLamp() { return perLamp; }, get done() { return !!done; },
    peek: () => ({ lit, inJar, perLamp, pace, done: !!done, top, bottom, jar: { x: jar.x, y: jar.y, w: jarW(), h: jarH() }, arrow: !!guide(),
      flies: flies.map((f) => ({ x: f.x, y: f.y, mode: f.mode })), lanterns: POSTS.map((p, i) => flame(i)) })
  };
})();
if (typeof window !== 'undefined') window.HGFireflies = HGFireflies;
