'use strict';
/**
 * Haven's Garden — Badge Board Concept 1 (wooden plank rows).
 * Compact list: medallion, name, goal, progress, stars, coin reward, Go / check.
 * Painted Franz assets only — no box buttons.
 */
const HGBadgePlank = (() => {
  const ROOT = 'assets/franz-bs/badges/';
  const imgs = Object.create(null);
  let host = null;
  let scrollY = 0;
  let scrollMax = 0;
  let hits = [];

  const CENTER = {
    runner: 'badge-04-center-sunflower',
    greenhouse: 'badge-08-center-seedling',
    butterfly: 'badge-06-center-butterfly',
    cbn: 'badge-10-center-rainbow-crayon',
    market: 'badge-05-center-ladybug',
    hive: 'badge-07-center-honey-bee',
    bugbook: 'badge-11-center-bug-magnifier',
    firefly: 'badge-09-center-firefly-jar',
    night: 'badge-09-center-firefly-jar'
  };

  const REWARD = { bronze: 20, silver: 35, gold: 50 };
  const CREAM = '#FFF8E7';
  const INK = '#2a1a10';

  /** Per-game medallion rim + progress fill colors (Ted color pass). */
  const RIM = {
    runner: '#F0C030',      // Flower Run yellow
    greenhouse: '#5CB85A',  // Greenhouse green
    butterfly: '#4A9FE0',   // Butterflies blue
    cbn: '#9B6AD8',         // Rainbow Artist purple
    market: '#F08A30',      // Market orange
    hive: '#E0B020',        // Honey gold
    bugbook: '#5A9A88',
    firefly: '#6EC4D8',
    night: '#6EC4D8'
  };

  function bind(h) { host = h; return HGBadgePlank; }

  function load(name) {
    let im = imgs[name];
    if (im) return im.complete && im.naturalWidth ? im : null;
    im = imgs[name] = new Image();
    im.decoding = 'async';
    const webp = ROOT + name + '.webp';
    const png = ROOT + name + '.png';
    im.onerror = function () {
      if (im.dataset && im.dataset.fb) return;
      try { im.dataset.fb = '1'; } catch (e) {}
      im.src = png;
    };
    im.src = webp;
    return null;
  }

  function warm() {
    [
      'badge-01-title-plank', 'badge-02-row-plank',
      'badge-02a-row-plank-left', 'badge-02b-row-plank-middle', 'badge-02c-row-plank-right',
      'badge-03-medallion-frame', 'badge-12-progress-trough', 'badge-13-progress-fill',
      'badge-14-star-filled', 'badge-15-star-empty', 'badge-16-coin',
      'badge-17-go-arrow', 'badge-18-check-rosette'
    ].forEach(load);
    Object.keys(CENTER).forEach((k) => load(CENTER[k]));
  }

  function drawImg(cx, name, x, y, w, h) {
    const im = load(name);
    if (!im) return false;
    cx.drawImage(im, x, y, w, h);
    return true;
  }

  /** Cream text + thin dark outline — thick strokes at 14px read as black. */
  function creamText(str, x, y, opt) {
    const o = Object.assign({
      color: CREAM,
      align: 'center'
    }, opt || {});
    if (!host || !host.cx) {
      if (host && host.text) host.text(str, x, y, Object.assign({
        halo: 3, haloColor: 'rgba(28,16,8,0.9)', color: CREAM
      }, o));
      return;
    }
    const cx = host.cx;
    let font = o.font || '800 16px Fredoka, system-ui, sans-serif';
    cx.font = font;
    let px = parseFloat(font.replace(/^.*?(\d+(?:\.\d+)?)px.*$/, '$1')) || 16;
    if (o.fit) {
      while (px > 12 && cx.measureText(str).width > o.fit) {
        px -= 1;
        font = font.replace(/[\d.]+px/, px + 'px');
        cx.font = font;
      }
    }
    // Outline scales with type size so cream fill stays dominant
    const halo = o.halo != null ? o.halo : Math.max(2, Math.min(3.5, px * 0.18));
    cx.textAlign = o.align || 'center';
    cx.lineJoin = 'round';
    cx.miterLimit = 2;
    cx.strokeStyle = o.haloColor || 'rgba(28,16,8,0.88)';
    cx.lineWidth = halo;
    cx.strokeText(str, x, y);
    cx.fillStyle = o.color || CREAM;
    cx.fillText(str, x, y);
  }

  /** 3-slice plank row. */
  function drawPlank(cx, x, y, w, h) {
    const L = load('badge-02a-row-plank-left');
    const M = load('badge-02b-row-plank-middle');
    const R = load('badge-02c-row-plank-right');
    const full = load('badge-02-row-plank');
    if (L && M && R) {
      const lw = h * (L.naturalWidth / L.naturalHeight);
      const rw = h * (R.naturalWidth / R.naturalHeight);
      const mid = Math.max(4, w - lw - rw);
      cx.drawImage(L, x, y, lw, h);
      cx.drawImage(M, x + lw, y, mid, h);
      cx.drawImage(R, x + lw + mid, y, rw, h);
      return;
    }
    if (full) { cx.drawImage(full, x, y, w, h); return; }
    cx.fillStyle = '#c4a06a';
    cx.fillRect(x, y, w, h);
  }

  /** Franz empty-star art is solid white — tint it dark so it reads empty on wood.
   *  Earned stars get a shiny gold glow (Ted color pass). */
  /** Batch T6: the glow and tint are heavy, so each star is painted once and then copied (the board ran at 12 pictures a second). */
  const starCan = {};
  function drawStar(cx, filled, x, y, s) {
    if (!load(filled ? 'badge-14-star-filled' : 'badge-15-star-empty')) return;
    const k = (filled ? 'f' : 'e') + Math.round(s * 4), pad = Math.ceil(s * 0.7) + 8, z = 3;
    let c = starCan[k];
    if (!c) {
      c = starCan[k] = document.createElement('canvas'); c.width = c.height = Math.ceil((s + pad * 2) * z);
      const g = c.getContext('2d'); g.scale(z, z); paintStar(g, filled, pad, pad, s);
    }
    cx.drawImage(c, x - pad, y - pad, c.width / z, c.height / z);
  }
  function paintStar(cx, filled, x, y, s) {
    if (filled) {
      cx.save();
      cx.shadowColor = 'rgba(255, 210, 60, 0.9)';
      cx.shadowBlur = Math.max(7, s * 0.5);
      cx.filter = 'saturate(1.35) brightness(1.12)';
      drawImg(cx, 'badge-14-star-filled', x, y, s, s);
      cx.filter = 'none';
      cx.shadowBlur = 0;
      // Soft highlight speck
      cx.globalAlpha = 0.55;
      cx.fillStyle = '#FFF6C0';
      cx.beginPath();
      cx.arc(x + s * 0.35, y + s * 0.32, Math.max(1.5, s * 0.12), 0, 7);
      cx.fill();
      cx.restore();
      return;
    }
    const im = load('badge-15-star-empty');
    if (!im) return;
    cx.save();
    // Darken white empty-star so it is clearly unearned
    cx.filter = 'brightness(0.42) sepia(0.35) saturate(0.6)';
    cx.drawImage(im, x, y, s, s);
    cx.filter = 'none';
    cx.restore();
  }

  function paintRim(cx, mx, my, med, color) {
    // Soft painted ring under / over the Franz medallion frame
    const r = med * 0.48;
    const cx0 = mx + med / 2;
    const cy0 = my + med / 2;
    cx.save();
    cx.strokeStyle = color;
    cx.lineWidth = Math.max(4, med * 0.1);
    cx.lineCap = 'round';
    cx.globalAlpha = 0.92;
    cx.beginPath();
    cx.arc(cx0, cy0, r, 0, 7);
    cx.stroke();
    cx.globalAlpha = 0.35;
    cx.lineWidth = Math.max(2, med * 0.05);
    cx.strokeStyle = '#FFF8D0';
    cx.beginPath();
    cx.arc(cx0, cy0, r * 0.92, -0.8, 0.6);
    cx.stroke();
    cx.restore();
  }

  function paintTitleGarland(cx, x, y, w, h) {
    const petals = ['#F07060', '#F0C040', '#6CB8E8', '#7BC86A', '#C890E8', '#FF9A60', '#FF86A8'];
    // Vine along top + bottom of the title plank
    cx.save();
    cx.strokeStyle = '#4A9A48';
    cx.lineWidth = Math.max(2, h * 0.06);
    cx.lineCap = 'round';
    cx.globalAlpha = 0.7;
    cx.beginPath();
    cx.moveTo(x + 8, y + h * 0.2);
    cx.quadraticCurveTo(x + w * 0.5, y + h * 0.05, x + w - 8, y + h * 0.2);
    cx.stroke();
    cx.beginPath();
    cx.moveTo(x + 8, y + h * 0.82);
    cx.quadraticCurveTo(x + w * 0.5, y + h * 0.95, x + w - 8, y + h * 0.82);
    cx.stroke();
    cx.restore();
    const n = Math.max(12, Math.round(w / 26));
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const fx = x + t * w;
        const fy = y + h * (row === 0 ? 0.16 : 0.84) + ((i % 2) ? 1.5 : -1.5);
        const s = Math.max(4.5, h * 0.15);
        cx.save();
        cx.globalAlpha = 0.95;
        cx.fillStyle = petals[(i + row * 3) % petals.length];
        for (let p = 0; p < 5; p++) {
          const a = p * Math.PI * 2 / 5;
          cx.beginPath();
          cx.ellipse(fx + Math.cos(a) * s * 0.55, fy + Math.sin(a) * s * 0.55, s * 0.42, s * 0.28, a, 0, 7);
          cx.fill();
        }
        cx.fillStyle = '#F2D060';
        cx.beginPath();
        cx.arc(fx, fy, s * 0.28, 0, 7);
        cx.fill();
        cx.restore();
      }
    }
    // Soft leaf sprigs at the plank ends
    cx.save();
    cx.fillStyle = '#5AAA58';
    cx.globalAlpha = 0.8;
    cx.beginPath();
    cx.ellipse(x + 12, y + h * 0.5, h * 0.26, h * 0.14, -0.5, 0, 7);
    cx.ellipse(x + w - 12, y + h * 0.5, h * 0.26, h * 0.14, 0.5, 0, 7);
    cx.fill();
    cx.restore();
  }

  function rows(ex) {
    if (!window.HGBadges) return [];
    return HGBadges.boardRows(ex).map((row) => {
      const next = row.next || {};
      const complete = !!(next.complete);
      const tier = complete ? 'gold' : (next.tier || 'bronze');
      const have = complete ? (next.need || 1) : (next.have | 0);
      const need = complete ? (next.need || 1) : Math.max(1, next.need | 0);
      const earnedStars = row.tiers.filter((t) => t.earned).length;
      return {
        id: row.id,
        title: row.title,
        modeKey: row.modeKey,
        goal: complete ? 'All badges!' : (next.label || ''),
        have, need, complete,
        earnedStars: Math.max(0, Math.min(3, earnedStars | 0)),
        reward: REWARD[tier] || 20,
        center: CENTER[row.id] || CENTER.runner
      };
    });
  }

  function open() {
    warm();
    scrollY = 0;
    scrollMax = 0;
  }

  function view() {
    return host && host.view ? host.view() : { W: 390, H: 844, padT: 24, padB: 24 };
  }

  /** Ted 232: scroll a mode row into view (for See my Badges). */
  function scrollToMode(modeId) {
    const v = view();
    const W = v.W, H = v.H;
    const phone = Math.min(W, H) < 700;
    const top = (host && host.belowBanner ? host.belowBanner(6) : (v.padT + 56));
    const bot = H - (v.padB || 18) - 8;
    const titleH = Math.min(72, Math.max(48, (bot - top) * 0.09));
    const listTop = top + titleH + 8;
    const listH = bot - listTop;
    const rowH = Math.min(104, Math.max(78, phone ? 88 : 92));
    const gap = 8;
    const data = rows(host.ex());
    const contentH = data.length * (rowH + gap);
    scrollMax = Math.max(0, contentH - listH);
    const ix = Math.max(0, data.findIndex((r) => r.id === modeId || r.modeKey === modeId));
    const y = ix * (rowH + gap);
    scrollY = Math.max(0, Math.min(scrollMax, y - Math.max(0, (listH - rowH) * 0.25)));
  }

  function draw() {
    if (!host) return;
    const cx = host.cx;
    const v = view();
    const W = v.W, H = v.H;
    const phone = Math.min(W, H) < 700;
    const top = (host.belowBanner ? host.belowBanner(6) : (v.padT + 56));
    const bot = H - (v.padB || 18) - 8;
    hits = [];
    const ex = host.ex();
    const focus = (window.HGCollectionNew && HGCollectionNew.focusFor)
      ? HGCollectionNew.focusFor('badge') : null;
    const focusModes = {};
    if (focus && focus.keys) {
      focus.keys.forEach((k) => { const m = String(k).split(':')[0]; if (m) focusModes[m] = 1; });
    }

    const titleH = Math.min(72, Math.max(48, (bot - top) * 0.09));
    const titleW = Math.min(W - 28, 420);
    const titleX = (W - titleW) / 2;
    drawImg(cx, 'badge-01-title-plank', titleX, top, titleW, titleH);
    paintTitleGarland(cx, titleX, top, titleW, titleH);
    creamText('Badge Board', W / 2, top + titleH * 0.42, {
      font: '800 ' + Math.round(titleH * 0.36) + 'px Fredoka, system-ui, sans-serif',
      color: CREAM, halo: 3.5, fit: titleW * 0.8
    });
    // Ted 232: running collection count stays visible at the top
    const have = (window.HGCollectionNew && HGCollectionNew.badgeHave)
      ? HGCollectionNew.badgeHave(ex)
      : 0;
    const total = (window.HGCollectionNew && HGCollectionNew.badgeTotal)
      ? HGCollectionNew.badgeTotal()
      : 24;
    creamText(have + ' of ' + total + ' badges', W / 2, top + titleH * 0.78, {
      font: '800 ' + Math.round(titleH * 0.24) + 'px Fredoka, system-ui, sans-serif',
      color: '#FFF4D8', halo: 2.5, fit: titleW * 0.85
    });

    const listTop = top + titleH + 8;
    const listH = bot - listTop;
    const rowH = Math.min(104, Math.max(78, phone ? 88 : 92));
    const gap = 8;
    const padX = W >= 900 ? 36 : 12;
    const rowW = W - padX * 2;
    const data = rows(ex);
    const contentH = data.length * (rowH + gap);
    scrollMax = Math.max(0, contentH - listH);
    scrollY = Math.max(0, Math.min(scrollMax, scrollY));

    const goalPx = phone ? 14 : 15;
    const progPx = phone ? 15 : 16;

    cx.save();
    cx.beginPath();
    cx.rect(0, listTop, W, listH);
    cx.clip();

    data.forEach((row, i) => {
      const y = listTop - scrollY + i * (rowH + gap);
      if (y + rowH < listTop - 4 || y > listTop + listH + 4) return;
      const isFocus = !!focusModes[row.id];
      const hasNew = !!(window.HGCollectionNew && ['bronze', 'silver', 'gold'].some((tier) =>
        HGCollectionNew.isBadgeNew(ex, row.id, tier)));
      const bounce = (isFocus && focus && focus.bounce)
        ? (1 + 0.05 * Math.sin(Math.min(1.2, focus.t) * Math.PI * 2))
        : 1;
      if (isFocus && window.HGCollectionNew && HGCollectionNew.drawSparkles) {
        HGCollectionNew.drawSparkles(cx, padX + rowW / 2, y + rowH / 2, rowH * 0.7, (focus && focus.t) || 0);
      }
      cx.save();
      if (bounce !== 1) {
        cx.translate(padX + rowW / 2, y + rowH / 2);
        cx.scale(bounce, bounce);
        cx.translate(-(padX + rowW / 2), -(y + rowH / 2));
      }
      drawPlank(cx, padX, y, rowW, rowH);

      // Go / check — large, clearly Franz go-arrow (right side first so layout reserves space)
      const actS = Math.min(64, rowH - 14);
      const ax = padX + rowW - actS - 8;
      const ay = y + (rowH - actS) / 2;
      if (row.complete) {
        drawImg(cx, 'badge-18-check-rosette', ax, ay, actS, actS);
      } else {
        // Slight bob so the arrow reads as a control
        const bob = Math.sin(performance.now() / 380) * 2;
        drawImg(cx, 'badge-17-go-arrow', ax, ay + bob, actS, actS);
        // Batch S2: anywhere on an unfinished row goes there (the tap counts on lift, so scrolling is safe)
        hits.push({ id: 'go', modeKey: row.modeKey, x: padX, y: y, w: rowW, h: rowH });
      }

      // Medallion + colored rim per game
      const med = Math.min(rowH - 14, phone ? 56 : 64);
      const mx = padX + 10;
      const my = y + (rowH - med) / 2;
      const rim = RIM[row.id] || RIM.runner;
      paintRim(cx, mx, my, med, rim);
      drawImg(cx, row.center, mx + med * 0.12, my + med * 0.12, med * 0.76, med * 0.76);
      drawImg(cx, 'badge-03-medallion-frame', mx, my, med, med);
      // Second soft rim pass so color peeks past the Franz wood frame
      cx.save();
      cx.globalAlpha = 0.55;
      paintRim(cx, mx, my, med, rim);
      cx.restore();

      // Stars + coin (mid-right, left of Go)
      const starS = Math.min(20, rowH * 0.24);
      const starBlockW = starS * 3 + 8;
      const rx = ax - starBlockW - 10;
      for (let s = 0; s < 3; s++) {
        drawStar(cx, s < row.earnedStars, rx + s * (starS + 2), y + rowH * 0.14, starS);
      }
      const coinS = Math.min(24, rowH * 0.28);
      drawImg(cx, 'badge-16-coin', rx, y + rowH * 0.42, coinS, coinS);
      creamText(String(row.reward), rx + coinS + 4, y + rowH * 0.42 + coinS * 0.72, {
        font: '800 ' + Math.round(phone ? 15 : 16) + 'px Fredoka, system-ui, sans-serif',
        align: 'left', fit: 40
      });

      // Title + goal + progress (cream on wood)
      const tx = mx + med + 10;
      const textW = Math.max(80, rx - tx - 8);
      creamText(row.title, tx, y + rowH * 0.26, {
        font: '800 ' + Math.round(phone ? 17 : 19) + 'px Fredoka, system-ui, sans-serif',
        align: 'left', fit: textW
      });
      creamText(row.goal, tx, y + rowH * 0.46, {
        font: '800 ' + goalPx + 'px Fredoka, system-ui, sans-serif',
        align: 'left', fit: textW, color: '#FFF4D8'
      });

      // Progress trough + bright rim-matched fill
      const frac = row.have + '/' + row.need;
      cx.save();
      cx.font = '800 ' + progPx + 'px Fredoka, system-ui, sans-serif';
      const fracW = Math.ceil(cx.measureText(frac).width) + 4;
      cx.restore();
      const barH = Math.max(16, Math.min(22, rowH * 0.22));
      const barW = Math.max(48, Math.min(textW - fracW - 10, phone ? 120 : 160));
      const bx = tx;
      const by = y + rowH * 0.64;
      drawImg(cx, 'badge-12-progress-trough', bx, by, barW, barH);
      const pct = Math.max(0, Math.min(1, row.have / Math.max(1, row.need)));
      // Soft colored bed in the trough so empty bars still read as the game color
      cx.save();
      cx.globalAlpha = 0.48;
      cx.fillStyle = rim;
      cx.fillRect(bx + 3, by + 3, barW - 6, barH - 6);
      cx.restore();
      if (pct > 0.02) {
        const fill = load('badge-13-progress-fill');
        const fw = Math.max(8, barW * pct);
        cx.save();
        cx.beginPath();
        cx.rect(bx + 1, by + 1, fw - 2, barH - 2);
        cx.clip();
        if (fill) cx.drawImage(fill, bx, by, barW, barH);
        cx.globalCompositeOperation = 'multiply';
        cx.globalAlpha = 0.8;
        cx.fillStyle = rim;
        cx.fillRect(bx, by, barW, barH);
        cx.globalCompositeOperation = 'screen';
        cx.globalAlpha = 0.28;
        cx.fillStyle = '#FFF4B0';
        cx.fillRect(bx, by, barW, barH * 0.4);
        cx.restore();
      }
      creamText(frac, bx + barW + 8, by + barH * 0.78, {
        font: '800 ' + progPx + 'px Fredoka, system-ui, sans-serif',
        align: 'left', fit: fracW + 8
      });
      if (hasNew && window.HGCollectionNew && HGCollectionNew.drawNewRibbon) {
        HGCollectionNew.drawNewRibbon(cx, padX + rowW - 28, y + 18, 44);
      }
      cx.restore();
    });
    cx.restore();

    if (scrollMax > 4 && scrollY < scrollMax - 2) {
      creamText('↓', W / 2, bot - 2, {
        font: '800 16px Fredoka, system-ui, sans-serif', color: CREAM, halo: 3
      });
    }
  }

  function press(p) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        if (h.id === 'go' && h.modeKey && host.go) {
          host.go(h.modeKey);
          return true;
        }
      }
    }
    return false;
  }

  function onScroll(dy) {
    scrollY = Math.max(0, Math.min(scrollMax, (scrollY | 0) + dy));
  }

  function getScroll() { return { y: scrollY, max: scrollMax }; }
  function setScroll(y) { scrollY = Math.max(0, Math.min(scrollMax, y | 0)); }

  /** Batch S2: one game's painted medallion, for the every-badge card. */
  function medallion(cx, id, x, y, s) {
    const rim = RIM[id] || RIM.runner;
    drawImg(cx, CENTER[id] || CENTER.runner, x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.76);
    drawImg(cx, 'badge-03-medallion-frame', x, y, s, s);
    paintRim(cx, x, y, s, rim);
    drawStar(cx, true, x + s * 0.62, y + s * 0.62, s * 0.4);
  }

  return {
    medallion, bind, open, draw, press, onScroll, getScroll, setScroll, scrollToMode, warm, rows, REWARD
  };
})();

window.HGBadgePlank = HGBadgePlank;
