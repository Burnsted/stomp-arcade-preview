'use strict';
/**
 * Drying step (Ted 3:57 / Claude I4 / Ted 237 / Ted 243 Franz dryrack-v4):
 * After Flower Run, hang flowers on 4 pins, shake seeds into the white-lined
 * basket, then carry that basket into the Greenhouse.
 * Half-dry = crossfade fresh→dried (no separate half art).
 * Arrows only — never a finger. Franz rack from assets/seed-steps-i/franz/
 * (v4 cartoony art; same pin layout / paths as v1).
 */
const HGDrying = (() => {
  const KINDS = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const PHASE = { hang: 'hang', shake: 'shake', carry: 'carry', done: 'done' };
  const FRANZ_DIR = './assets/seed-steps-i/franz/';
  const BASE_DIR = './assets/seed-steps-i/';

  /** Display webp size (converted from 1600×915). Tablet must not draw >1.0×. */
  const RACK_W = 900;
  const RACK_H = 515;
  const RACK_FEET = 513; // near bottom of art (base.y scaled)
  const MAX_SCALE = 1.0; // Ted 237: soft upscale — never blow past shipped webp

  /** Pin hang points in display-webp space (from anchors.json). */
  const PINS = [
    { id: 1, x: 190.12, y: 155.25 },
    { id: 2, x: 363.94, y: 159.75 },
    { id: 3, x: 537.19, y: 160.31 },
    { id: 4, x: 710.44, y: 157.5 }
  ];

  /** Bundle hangPoint (tie at top center) in each hang-*-{fresh|dry}.webp. */
  const BUNDLE_HANG = {
    daisy: { x: 112.2, y: 10.2, w: 224, h: 340 },
    tulip: { x: 110.5, y: 10.2, w: 221, h: 340 },
    sunflower: { x: 121.55, y: 10.2, w: 243, h: 340 },
    bluebell: { x: 117.3, y: 10.2, w: 235, h: 340 }
  };

  let W = 390, H = 844, top = 68, bot = 800;
  let phase = PHASE.hang;
  let clock = 0;
  let kind = 'daisy';
  let hung = []; // { kind, stage: 'fresh'|'half'|'dry', age, shakeT, seedsLeft }
  let seedsInBasket = 0;
  let seedsGoal = 6;
  let falling = [];
  let carryT = 0;
  let continueHit = null;
  let marketHit = null;
  let hangHits = [];
  let flowerHits = [];
  let basketHit = null;
  let onDone = null;
  let onMarket = null;
  let ready = 0;
  let useFranz = 1; // Ted 237: Franz dryrack-v1 is in
  let freezeHang = 0; // shot/debug: hold dry stage (no auto fresh→half→dry)

  const ART = {};
  const SHARED_FILES = [
    'basket-empty', 'basket-some', 'basket-full',
    'seed', 'seeds-fall-1', 'seeds-fall-2', 'seeds-fall-3',
    'haven-basket-walk-1', 'haven-basket-walk-2', 'haven-basket-walk-3', 'haven-basket-walk-4',
    'haven-basket-walk-1-empty',
    'haven-seed-drop', 'haven-seed-pinch',
    'seed-1-dry', 'seed-2-drop', 'seed-3-basket', 'seed-3b-carry', 'seed-4-plant'
  ];
  const FRANZ_FILES = [
    'rack-empty', 'rack-pins', 'clothespin'
  ].concat(KINDS.flatMap((k) => ['hang-' + k + '-fresh', 'hang-' + k + '-dry']));
  const LEGACY_HANG = KINDS.flatMap((k) => [
    'hang-' + k + '-fresh', 'hang-' + k + '-half', 'hang-' + k + '-dry'
  ]);

  function loadOne(name, dir, fallbackDir) {
    if (ART[name] && ART[name].__dir === dir) return;
    const im = ART[name] = new Image();
    im.__dir = dir;
    im.src = dir + name + '.webp';
    if (fallbackDir) {
      im.onerror = () => {
        im.onerror = null;
        im.__dir = 'base';
        im.src = fallbackDir + name + '.webp';
      };
    }
  }

  function loadArt() {
    SHARED_FILES.forEach((n) => loadOne(n, BASE_DIR));
    if (useFranz) {
      FRANZ_FILES.forEach((n) => loadOne(n, FRANZ_DIR, BASE_DIR));
    } else {
      ['rack-empty'].concat(LEGACY_HANG).forEach((n) => loadOne(n, BASE_DIR));
    }
    ready = 1;
  }

  function enableFranzRack() {
    useFranz = 1;
    Object.keys(ART).forEach((k) => { delete ART[k]; });
    loadArt();
  }

  function img(name) {
    const im = ART[name];
    return (im && im.complete && im.naturalWidth) ? im : null;
  }

  function setView(w, h, headTop, footBot) {
    W = w; H = h; top = headTop; bot = footBot != null ? footBot : h;
  }

  function start(opts) {
    loadArt();
    if (window.HGDresses && HGDresses.dressed) SHARED_FILES.forEach((n) => HGDresses.dressed(ART[n])); // her dress is ready before she walks off
    opts = opts || {};
    freezeHang = 0;
    kind = KINDS.indexOf(opts.kind) >= 0 ? opts.kind : 'daisy';
    const maxPins = PINS.length;
    let kinds = null;
    if (Array.isArray(opts.kinds) && opts.kinds.length) {
      kinds = opts.kinds.filter((k) => KINDS.indexOf(k) >= 0).slice(0, maxPins);
    }
    const n = kinds ? kinds.length : Math.max(1, Math.min(maxPins, opts.count | 0 || maxPins));
    seedsGoal = Math.max(3, Math.min(12, opts.seeds | 0 || n * 2));
    seedsInBasket = 0;
    falling = [];
    carryT = 0;
    clock = 0;
    phase = PHASE.hang;
    continueHit = null;
    marketHit = null;
    hangHits = [];
    flowerHits = [];
    basketHit = null;
    onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    onMarket = typeof opts.onMarket === 'function' ? opts.onMarket : null;
    hung = [];
    for (let i = 0; i < n; i++) {
      hung.push({
        kind: kinds ? kinds[i] : kind,
        stage: 'fresh',
        shakeT: 0,
        seedsLeft: Math.max(1, Math.ceil(seedsGoal / n)),
        age: 0
      });
    }
  }

  /** Shot/debug: force hung state (stage, age for half crossfade). */
  function debugSetHung(list, opts) {
    if (!Array.isArray(list) || !list.length) return;
    hung = list.slice(0, PINS.length).map((h) => ({
      kind: KINDS.indexOf(h.kind) >= 0 ? h.kind : 'daisy',
      stage: h.stage === 'dry' || h.stage === 'half' || h.stage === 'fresh' ? h.stage : 'fresh',
      age: h.age != null ? +h.age : (h.stage === 'half' ? 0.45 : 0),
      shakeT: 0,
      seedsLeft: h.seedsLeft != null ? (h.seedsLeft | 0) : 2
    }));
    if (opts && opts.freeze) freezeHang = 1;
    phase = hung.every((h) => h.stage === 'dry') ? PHASE.shake : PHASE.hang;
  }
  function debugFreezeHang(on) { freezeHang = on ? 1 : 0; }

  function basketKey() {
    if (seedsInBasket <= 0) return 'basket-empty';
    if (seedsInBasket >= seedsGoal) return 'basket-full';
    return 'basket-some';
  }

  function layout() {
    const playH = Math.max(160, bot - top - 8);
    const wide = W > H * 1.05;
    const bannerClear = wide
      ? Math.max(top + 6, 14 + Math.min(44, Math.round(H * 0.12)) + 6)
      : Math.max(top + 8, 14 + Math.ceil((W - 20) * (112 / 370)) + 12);
    const feet = bot - Math.max(wide ? 16 : 56, H * (wide ? 0.04 : 0.115));
    const counterH = wide ? 34 : 44;
    let havenH, rackH, rackW, rackX, rackY, bH, bW, bX, bY, havenX;
    if (wide) {
      havenH = Math.max(H * 0.40, Math.min(H * 0.48, playH * 0.72));
      havenH = Math.min(havenH, feet - bannerClear - 4);
      const rackRoom = Math.max(40, feet - (bannerClear + counterH) - 2);
      // Prefer filling the play band, but never above MAX_SCALE of shipped webp (Ted 237).
      rackH = Math.min(rackRoom, Math.max(havenH * 0.95, Math.min(W * 0.48, playH * 0.9)));
      rackW = rackH * (RACK_W / RACK_H);
      if (rackW > RACK_W * MAX_SCALE) {
        rackW = RACK_W * MAX_SCALE;
        rackH = rackW * (RACK_H / RACK_W);
      }
      rackX = Math.max(8, Math.min((W - rackW) * 0.5, W - rackW - havenH * 0.55));
      rackY = feet - rackH * (RACK_FEET / RACK_H);
      if (rackY < bannerClear + counterH) {
        rackY = bannerClear + counterH;
        rackH = Math.min(rackH, feet - rackY);
        rackW = rackH * (RACK_W / RACK_H);
        if (rackW > RACK_W * MAX_SCALE) {
          rackW = RACK_W * MAX_SCALE;
          rackH = rackW * (RACK_H / RACK_W);
        }
      }
      bH = Math.min(playH * 0.46, W * 0.17, havenH * 0.58);
      bW = bH * (500 / 450);
      // from Ted / Batch T fold 8b: rack shifts right; Haven+basket at left leg so all 4 bundles show
      rackX = Math.max(8, Math.min(W - rackW - 12, (W - rackW) * 0.5 + havenH * 0.34));
      bX = Math.max(8, rackX - bW * 1.0);
      bY = feet - bH * (420 / 450);
      const havenHalf = havenH * 0.30;
      havenX = Math.min(rackX - havenHalf * 0.15, bX + bW * 0.55);
      havenX = Math.max(havenHalf + 6, Math.min(havenX, rackX - 8));
    } else {
      havenH = Math.max(H * 0.33, Math.min(H * 0.35, playH * 0.50));
      havenH = Math.min(havenH, feet - bannerClear - 4);
      havenH = Math.max(H * 0.30, Math.min(havenH, feet - bannerClear - 4));
      const rackMax = feet - havenH - 8 - (bannerClear + counterH);
      rackH = Math.max(120, Math.min(Math.max(40, rackMax), W * 0.72 * (RACK_H / RACK_W)));
      rackW = rackH * (RACK_W / RACK_H);
      if (rackW > RACK_W * MAX_SCALE) {
        rackW = RACK_W * MAX_SCALE;
        rackH = rackW * (RACK_H / RACK_W);
      }
      // Cap phone rack so it fits under banner and above Haven
      if (rackW > W - 16) {
        rackW = W - 16;
        rackH = rackW * (RACK_H / RACK_W);
      }
      // Upright: rack centered-right; Haven + basket left so bundles stay clear
      rackX = Math.max(8, Math.min(W - rackW - 8, (W - rackW) * 0.58));
      rackY = bannerClear + counterH + Math.max(0, (feet - havenH - 12 - bannerClear - counterH - rackH) * 0.2);
      bH = Math.min(playH * 0.22, W * 0.28);
      bW = bH * (500 / 450);
      bX = Math.max(8, Math.min(rackX - bW * 0.85, rackX - 12));
      bY = feet - bH * (420 / 450);
      havenX = Math.max(havenH * 0.28, Math.min(bX + bW * 0.55, rackX - havenH * 0.22));
    }
    // from Ted: keep Haven full-size LEFT of the hanging bundles (her center, not just the rack edge)
    {
      const half = havenH * 0.34;
      const leftCol = Math.min(W * 0.36, Math.max(half * 2 + 12, wide ? 176 : 118));
      const fitW = Math.min(RACK_W * MAX_SCALE, Math.max(140, W - leftCol - 10));
      if (rackW > fitW) {
        rackW = fitW;
        rackH = rackW * (RACK_H / RACK_W);
        if (wide) rackY = Math.max(bannerClear + counterH, feet - rackH * (RACK_FEET / RACK_H));
      }
      rackX = Math.max(leftCol, Math.min(W - rackW - 8, Math.max(rackX, leftCol)));
      const scaleNow = rackW / RACK_W;
      const bundleLeft = rackX + (PINS[0].x - (BUNDLE_HANG.daisy.x || 112)) * scaleNow;
      bW = Math.min(bW, Math.max(72, leftCol * 0.92));
      bH = bW * (450 / 500);
      bX = Math.max(6, Math.min(rackX - bW * 0.92, leftCol - bW * 0.2));
      bY = feet - bH * (420 / 450);
      havenX = Math.max(half + 6, Math.min(bundleLeft - half - 6, bX + bW * 0.52));
      havenX = Math.min(havenX, W - half - 6);
    }
    const scale = rackW / RACK_W;
    const havenFeetY = feet;
    return {
      playH, rackX, rackY, rackW, rackH, scale,
      bX, bY, bW, bH, havenH, havenX, havenFeetY, bannerClear, wide
    };
  }

  /** Bundle draw rect for pin i — hangPoint aligns to pin. */
  function hangRect(L, i) {
    const pin = PINS[i] || PINS[0];
    const hx = L.rackX + pin.x * L.scale;
    const hy = L.rackY + pin.y * L.scale;
    const hang = hung[i];
    const meta = BUNDLE_HANG[hang && hang.kind] || BUNDLE_HANG.daisy;
    // Draw at rack scale so pins + bundles share one space (≤1.0× shipped)
    const hW = meta.w * L.scale;
    const hH = meta.h * L.scale;
    const ox = meta.x * L.scale;
    const oy = meta.y * L.scale;
    return {
      x: hx - ox, y: hy - oy, w: hW, h: hH, cx: hx, cy: hy,
      pinX: hx, pinY: hy
    };
  }

  /** 0=fresh, 1=fully dry. Half stage lerps. */
  function dryAlpha(h) {
    if (!h) return 0;
    if (h.stage === 'fresh') return 0;
    if (h.stage === 'dry') return 1;
    // half: crossfade over age 0..0.9
    return Math.max(0, Math.min(1, (h.age || 0) / 0.9));
  }

  function update(dt) {
    clock += dt;
    if (phase === PHASE.hang && !freezeHang) {
      hung.forEach((h) => {
        h.age += dt;
        if (h.stage === 'fresh' && h.age > 0.9) { h.stage = 'half'; h.age = 0; }
        else if (h.stage === 'half' && h.age > 0.9) { h.stage = 'dry'; h.age = 0; }
      });
      if (hung.every((h) => h.stage === 'dry')) phase = PHASE.shake;
    }
    if (phase === PHASE.shake) {
      hung.forEach((h) => {
        if (h.shakeT > 0) h.shakeT = Math.max(0, h.shakeT - dt);
      });
      falling.forEach((f) => {
        if (f.tx != null && f.ty != null && f.life0 > 0) {
          f.u = Math.min(1, (f.u || 0) + dt / Math.max(0.18, f.life0));
          const u = f.u;
          const ease = u * u * (3 - 2 * u);
          f.x = f.x0 + (f.tx - f.x0) * ease;
          f.y = f.y0 + (f.ty - f.y0) * ease - Math.sin(Math.PI * u) * Math.max(18, Math.abs(f.ty - f.y0) * 0.35);
        } else {
          f.vy += 520 * dt;
          f.y += f.vy * dt;
        }
        f.life -= dt;
        f.frame = ((f.frame | 0) + dt * 10) % 3;
      });
      falling = falling.filter((f) => f.life > 0);
      if (seedsInBasket >= seedsGoal && falling.length === 0) {
        phase = PHASE.carry;
        carryT = 0;
      }
    }
    if (phase === PHASE.carry) {
      carryT += dt;
      if (carryT > 1.35) phase = PHASE.done;
    }
  }

  function drawBg(cx) {
    const h = Math.max(0, bot - top);
    const plate = window.Assets && Assets.get && (Assets.get('plateMeadow') || Assets.get('meadowDay'));
    if (plate && plate.complete && plate.naturalWidth) {
      const iw = plate.naturalWidth, ih = plate.naturalHeight;
      const scale = Math.max(W / iw, h / ih);
      const dw = iw * scale, dh = ih * scale;
      cx.drawImage(plate, (W - dw) / 2, top + (h - dh) * 0.55, dw, dh);
    } else {
      const g = cx.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, '#8ecfff');
      g.addColorStop(0.35, '#cfe9ff');
      g.addColorStop(0.55, '#b7e08a');
      g.addColorStop(0.78, '#7fbf55');
      g.addColorStop(1, '#5f9a3e');
      cx.fillStyle = g;
      cx.fillRect(0, top, W, h);
      cx.fillStyle = 'rgba(210, 170, 110, 0.45)';
      cx.beginPath();
      cx.moveTo(W * 0.35, bot);
      cx.quadraticCurveTo(W * 0.48, top + h * 0.55, W * 0.42, top + h * 0.35);
      cx.quadraticCurveTo(W * 0.55, top + h * 0.55, W * 0.62, bot);
      cx.closePath();
      cx.fill();
    }
    const sun = cx.createRadialGradient(W * 0.15, top + 20, 10, W * 0.2, top + 40, W * 0.55);
    sun.addColorStop(0, 'rgba(255, 236, 160, 0.35)');
    sun.addColorStop(1, 'rgba(255, 236, 160, 0)');
    cx.fillStyle = sun;
    cx.fillRect(0, 0, W, H); // from Ted / fold 8b: full-frame wash (no top seam)
  }

  function drawHaven(cx, L) {
    if (phase === PHASE.done) return;
    const A = window.Assets;
    let walk = phase === PHASE.carry
      ? (img('haven-basket-walk-' + (1 + (Math.floor(carryT * 6) % 4))) || img('haven-basket-walk-1'))
      : (img('haven-seed-pinch')
        || (A && A.get && (A.get('seedStepSeedPinch') || A.get('havenFront') || A.get('havenWalk01'))));
    if (!walk) return;
    if (window.HGDresses && HGDresses.dressed) walk = HGDresses.dressed(walk);
    const hh = L.havenH;
    const b = A && A.contentBounds && A.contentBounds(walk);
    const vh = b ? b.vh : (walk.naturalHeight || walk.height);
    const vw = b ? b.vw : (walk.naturalWidth || walk.width);
    const scale = hh / Math.max(1, vh);
    const hw = vw * scale;
    const y1 = b ? b.y1 : (walk.naturalHeight || walk.height);
    let x = L.havenX;
    if (phase === PHASE.carry) {
      x = -hw + (W + hw * 2) * Math.min(1, carryT / 1.2);
    }
    else {
      // Her reaching hand stays on the screen (an upright phone cut it off)
      const fullW = (walk.naturalWidth || walk.width) * scale;
      x = Math.max(x, 6 + fullW / 2 - (b && b.x0 != null ? b.x0 : 0) * scale);
    }
    cx.save();
    cx.globalAlpha = 1;
    cx.fillStyle = 'rgba(198, 162, 108, 0.95)';
    cx.beginPath();
    cx.ellipse(x, L.havenFeetY - 1, hw * 0.48, Math.max(12, hh * 0.06), 0, 0, 7);
    cx.fill();
    cx.fillStyle = 'rgba(40, 60, 20, 0.22)';
    cx.beginPath();
    cx.ellipse(x, L.havenFeetY - 2, hw * 0.36, hh * 0.03, 0, 0, 7);
    cx.fill();
    const dw = (walk.naturalWidth || walk.width) * scale;
    const dh = (walk.naturalHeight || walk.height) * scale;
    if (cx.filter != null) cx.filter = 'saturate(1.12) contrast(1.04)';
    cx.drawImage(walk, x - dw / 2, L.havenFeetY - y1 * scale, dw, dh);
    if (cx.filter != null) cx.filter = 'none';
    cx.restore();
  }

  function drawArrow(cx, x0, y0, x1, y1, color) {
    const ang = Math.atan2(y1 - y0, x1 - x0);
    cx.save();
    cx.strokeStyle = color || '#ee7a1a';
    cx.fillStyle = color || '#ee7a1a';
    cx.lineWidth = 5;
    cx.lineCap = 'round';
    cx.setLineDash([10, 8]);
    cx.beginPath();
    cx.moveTo(x0, y0);
    cx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 28, x1, y1);
    cx.stroke();
    cx.setLineDash([]);
    cx.translate(x1, y1);
    cx.rotate(ang);
    cx.beginPath();
    cx.moveTo(0, 0);
    cx.lineTo(-14, -8);
    cx.lineTo(-14, 8);
    cx.closePath();
    cx.fill();
    cx.restore();
  }

  function drawPicButton(cx, im, label, x, y, w, h, fill) {
    cx.save();
    const r = 14;
    cx.fillStyle = fill || '#FFF8E7';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.6;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h);
    cx.fill(); cx.stroke();
    if (im) {
      const pad = 10;
      const ih = h - 36 - pad;
      const iw = Math.min(w - pad * 2, ih * (im.naturalWidth / im.naturalHeight));
      cx.drawImage(im, x + (w - iw) / 2, y + pad, iw, ih);
    }
    cx.fillStyle = '#1e1814';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(label, x + w / 2, y + h - 18);
    cx.restore();
    return { x, y, w, h };
  }

  function drawBundle(cx, h, r) {
    const fresh = img('hang-' + h.kind + '-fresh');
    const dry = img('hang-' + h.kind + '-dry') || img('hang-' + h.kind + '-half');
    const shake = h.shakeT > 0 ? Math.sin(clock * 40) * 6 : 0;
    const a = dryAlpha(h);
    // from Ted: keep mid-dry solid/painted — both fresh and dry stay high-opacity (no muddy 50/50)
    if (h.stage === 'half') {
      if (fresh) {
        cx.save();
        cx.globalAlpha = Math.max(0.84, 1 - a * 0.22);
        if (cx.filter != null) cx.filter = 'saturate(1.1) contrast(1.06)';
        cx.drawImage(fresh, r.x + shake, r.y, r.w, r.h);
        cx.restore();
      }
      if (dry) {
        cx.save();
        cx.globalAlpha = Math.max(0.64, a);
        if (cx.filter != null) cx.filter = 'saturate(1.12) contrast(1.08)';
        cx.drawImage(dry, r.x + shake, r.y, r.w, r.h);
        cx.restore();
      }
      return;
    }
    if (fresh && a < 1) {
      cx.save();
      cx.globalAlpha = 1;
      cx.drawImage(fresh, r.x + shake, r.y, r.w, r.h);
      cx.restore();
    }
    if (dry && a > 0.02) {
      cx.save();
      cx.globalAlpha = a;
      cx.drawImage(dry, r.x + shake, r.y, r.w, r.h);
      cx.restore();
    } else if (!fresh && dry) {
      cx.drawImage(dry, r.x + shake, r.y, r.w, r.h);
    }
  }

  function draw(cx) {
    drawBg(cx);
    const L = layout();
    flowerHits = [];
    hangHits = [];
    continueHit = null;
    marketHit = null;

    if (phase !== PHASE.done) {
      // from Ted: if she still meets a bundle, paint her behind the rack so flowers stay solid
      const halfBehind = L.havenH * 0.34;
      const firstRect = hung.length ? hangRect(L, 0) : null;
      const havenBehind = !!(firstRect && L.havenX + halfBehind > firstRect.x + 4);
      if (havenBehind && phase !== PHASE.carry) drawHaven(cx, L);
      // Layer order per Franz anchors: rack-empty → bundles → rack-pins
      const rack = img('rack-empty');
      if (rack) cx.drawImage(rack, L.rackX, L.rackY, L.rackW, L.rackH);

      hung.forEach((h, i) => {
        const r = hangRect(L, i);
        drawBundle(cx, h, r);
        flowerHits.push(Object.assign({ i }, r));
        if (phase === PHASE.hang && h.stage !== 'dry') hangHits.push(Object.assign({ i }, r));
      });

      const pins = img('rack-pins');
      if (pins) cx.drawImage(pins, L.rackX, L.rackY, L.rackW, L.rackH);

      if (phase !== PHASE.carry) {
        const bIm = img(basketKey());
        if (bIm) {
          cx.fillStyle = 'rgba(40, 60, 20, 0.22)';
          cx.beginPath();
          cx.ellipse(L.bX + L.bW / 2, L.havenFeetY - 2, L.bW * 0.36, L.bH * 0.05, 0, 0, 7);
          cx.fill();
          cx.save();
          if (cx.filter != null) cx.filter = 'saturate(1.14) contrast(1.06)';
          cx.drawImage(bIm, L.bX, L.bY, L.bW, L.bH);
          cx.restore();
        }
        basketHit = { x: L.bX, y: L.bY, w: L.bW, h: L.bH };
        if (!havenBehind) drawHaven(cx, L);
      } else {
        basketHit = null;
      }

      falling.forEach((f) => {
        const frame = img('seeds-fall-' + (1 + ((f.frame | 0) % 3))) || img('seed');
        if (frame) {
          const s = 36;
          cx.drawImage(frame, f.x - s / 2, f.y - s / 2, s, s * 1.2);
        }
      });

      {
        const sIm = img('seed');
        const w = 118, h = 40, x = (W - w) / 2, y = L.bannerClear || (top + 8);
        cx.save();
        cx.fillStyle = '#FFF8E7'; cx.strokeStyle = '#5a4030'; cx.lineWidth = 2.4;
        cx.beginPath();
        if (cx.roundRect) cx.roundRect(x, y, w, h, 8); else cx.rect(x, y, w, h);
        cx.fill(); cx.stroke();
        if (sIm) cx.drawImage(sIm, x + 12, y + 5, 26, 30);
        else {
          cx.fillStyle = '#6b3a18';
          cx.beginPath(); cx.ellipse(x + 26, y + 20, 8, 10, 0, 0, 7); cx.fill();
        }
        cx.fillStyle = '#2a2218';
        cx.font = '800 20px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText(seedsInBasket + ' / ' + seedsGoal, x + 74, y + h / 2 + 1);
        cx.restore();
      }

      if (phase === PHASE.hang && flowerHits[0]) {
        const t = flowerHits.find((f) => hung[f.i] && hung[f.i].stage !== 'dry') || flowerHits[0];
        const side = W > H * 1.05;
        // from Ted / fold 8b: sideways arrow from below the flower, not across her face
        const faceBot = L.havenFeetY - L.havenH * 0.62;
        drawArrow(cx,
          side ? Math.max(L.havenX + L.havenH * 0.18, 16) : L.havenX - 0.05 * L.havenH,
          side ? Math.max(faceBot, t.y + t.h + 18) : L.havenFeetY - L.havenH - 14,
          t.cx, t.y + t.h * 0.9, '#ee7a1a');
      } else if (phase === PHASE.shake) {
        const dry = flowerHits.find((f) => hung[f.i] && hung[f.i].stage === 'dry' && hung[f.i].seedsLeft > 0);
        if (dry && basketHit) {
          drawArrow(cx, dry.cx, dry.y + dry.h * 0.55, basketHit.x + basketHit.w * 0.5, basketHit.y + 12, '#ee7a1a');
          drawHaven(cx, L); // Batch U1: she stands in front of the arrow, upright too, so it never crosses her face
        }
      } else if (phase === PHASE.carry) {
        drawHaven(cx, L);
        const next = img('seed-4-plant') || img('seed-3b-carry');
        if (next) {
          const nw = Math.min(110, W * 0.28), nh = nw;
          cx.drawImage(next, W - nw - 12, top + 8, nw, nh);
          drawArrow(cx, W * 0.55, bot - 80, W - nw / 2 - 12, top + 8 + nh * 0.55, '#5ecf7a');
        }
      }
    }

    if (phase === PHASE.done) {
      const side = W > H * 1.05;
      const cardW = Math.min(W - 28, side ? 560 : 340);
      const cardH = side ? Math.min(H - top - 90, 300) : Math.min(H * 0.62, 420);
      const x = (W - cardW) / 2;
      const y = Math.max(top + 12, (H - cardH) / 2 - 10);
      cx.fillStyle = 'rgba(20,18,28,0.35)';
      cx.fillRect(0, 0, W, H);
      const PC = window.HGPaintCards;
      let contentTop = y + 18, contentBot = y + cardH - 18;
      if (PC && PC.drawScroll) {
        const geo = PC.drawScroll(cx, x, y, cardW, cardH);
        contentTop = (geo && geo.contentTop) || contentTop;
        contentBot = (geo && geo.contentBot) || contentBot;
      } else {
        cx.fillStyle = '#e8c990';
        cx.strokeStyle = '#2A2218';
        cx.lineWidth = 3;
        cx.beginPath();
        if (cx.roundRect) cx.roundRect(x, y, cardW, cardH, 16); else cx.rect(x, y, cardW, cardH);
        cx.fill(); cx.stroke();
      }
      const pic = img('seed-4-plant') || img('seed-3b-carry');
      const btnW = side ? cardW * 0.42 : Math.min(cardW - 36, 280);
      const btnX = side ? x + cardW - btnW - 18 : x + (cardW - btnW) / 2;
      let btnY;
      if (pic) {
        const maxPh = side ? (contentBot - contentTop - 16) : Math.min(cardW - 48, contentBot - contentTop - 130);
        const ph = Math.max(60, maxPh);
        const pw = Math.min(cardW * (side ? 0.48 : 0.72), ph * (pic.naturalWidth / pic.naturalHeight));
        const px = side ? x + 18 : x + (cardW - pw) / 2;
        const py = contentTop + (side ? 4 : 6);
        cx.drawImage(pic, px, py, pw, Math.min(ph, pw * (pic.naturalHeight / pic.naturalWidth)));
        btnY = side ? y + cardH / 2 - 70 : contentBot - 118;
      } else {
        btnY = side ? y + cardH / 2 - 70 : contentBot - 118;
      }
      if (PC && PC.drawHangSign) {
        continueHit = PC.drawHangSign(cx, btnX, btnY, btnW, 52, 'Greenhouse', {
          arrow: true, tint: 'rgba(70,160,70,0.22)'
        });
        marketHit = PC.drawHangSign(cx, btnX, btnY + 62, btnW, 46, 'Market', {
          arrow: true, tint: 'rgba(230,180,60,0.22)'
        });
      } else {
        continueHit = drawPicButton(cx, img('seed-3b-carry'), 'Greenhouse', btnX, btnY, btnW, 54, '#5ecf7a');
        marketHit = drawPicButton(cx, img('basket-full') || img('basket-some'), 'Market', btnX, btnY + 64, btnW, 46, '#ffe08a');
      }
    }
  }

  function inRect(p, r) {
    return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  function shakeFlower(i, L) {
    const h = hung[i];
    if (!h || h.stage !== 'dry' || h.seedsLeft <= 0) return;
    h.shakeT = 0.35;
    h.seedsLeft -= 1;
    seedsInBasket = Math.min(seedsGoal, seedsInBasket + 1);
    const r = hangRect(L, i);
    const x0 = r.cx + (Math.random() - 0.5) * 16;
    const y0 = r.y + r.h * 0.55;
    const bx = (basketHit ? basketHit.x + basketHit.w * 0.5 : L.bX + L.bW * 0.5);
    const by = (basketHit ? basketHit.y + basketHit.h * 0.38 : L.bY + L.bH * 0.38);
    const life = 0.55 + Math.random() * 0.15;
    falling.push({
      x: x0, y: y0, x0, y0, tx: bx, ty: by, u: 0,
      vy: 40 + Math.random() * 40,
      life, life0: life,
      frame: (Math.random() * 3) | 0
    });
  }

  function onPointerDown(x, y) {
    const p = { x, y };
    if (phase === PHASE.done) {
      if (inRect(p, continueHit)) {
        if (onDone) onDone({ seeds: seedsInBasket, kind });
        return 'greenhouse';
      }
      if (inRect(p, marketHit)) {
        if (onMarket) onMarket({ seeds: seedsInBasket, kind });
        return 'market';
      }
      return null;
    }
    const L = layout();
    if (phase === PHASE.hang) {
      const hit = flowerHits.find((f) => inRect(p, f));
      if (hit) {
        const h = hung[hit.i];
        if (h.stage === 'fresh') { h.stage = 'half'; h.age = 0; }
        else if (h.stage === 'half') { h.stage = 'dry'; h.age = 0; }
        return 'tap';
      }
      return null;
    }
    if (phase === PHASE.shake) {
      const hit = flowerHits.find((f) => inRect(p, f));
      if (hit) { shakeFlower(hit.i, L); return 'shake'; }
      if (p.y < L.bY) {
        const next = hung.findIndex((h) => h.stage === 'dry' && h.seedsLeft > 0);
        if (next >= 0) { shakeFlower(next, L); return 'shake'; }
      }
      return null;
    }
    if (phase === PHASE.carry && carryT > 0.4) {
      phase = PHASE.done;
      return 'skip';
    }
    return null;
  }

  function onPointerUp() { return null; }

  function peek() {
    const L = layout();
    const wide = W > H * 1.05;
    return {
      phase, kind, seedsInBasket, seedsGoal,
      hung: hung.map((h) => Object.assign({}, h, { dryAlpha: dryAlpha(h) })),
      continueHit, marketHit, ready: !!ready, useFranz: !!useFranz,
      pins: PINS.length,
      rackScale: L.scale,
      rackMaxOk: L.scale <= MAX_SCALE + 0.001,
      haven: {
        x: L.havenX, feetY: L.havenFeetY, h: L.havenH,
        headY: L.havenFeetY - L.havenH,
        bannerClear: L.bannerClear, top
      },
      rack: { x: L.rackX, y: L.rackY, w: L.rackW, h: L.rackH },
      basket: { x: L.bX, y: L.bY, w: L.bW, h: L.bH },
      sideOk: !wide || (L.rackH + 1 >= L.havenH * 0.9
        && Math.abs(L.havenX - (L.bX + L.bW * 0.5)) < L.havenH * 0.85),
      counter: { seedsInBasket, seedsGoal }
    };
  }

  return {
    setView, start, update, draw, onPointerDown, onPointerUp, peek,
    debugSetHung, debugFreezeHang,
    rects: () => flowerHits.map((f) => Object.assign({}, f)),
    PHASE, loadArt, enableFranzRack,
    KINDS: KINDS.slice(), PINS: PINS.slice(), RACK_W, RACK_H, MAX_SCALE
  };
})();

if (typeof window !== 'undefined') window.HGDrying = HGDrying;
