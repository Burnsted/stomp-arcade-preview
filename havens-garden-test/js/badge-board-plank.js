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

  /** Franz empty-star art is solid white — tint it dark so it reads empty on wood. */
  function drawStar(cx, filled, x, y, s) {
    if (filled) {
      drawImg(cx, 'badge-14-star-filled', x, y, s, s);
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

  function draw() {
    if (!host) return;
    const cx = host.cx;
    const v = view();
    const W = v.W, H = v.H;
    const phone = Math.min(W, H) < 700;
    const top = (host.belowBanner ? host.belowBanner(6) : (v.padT + 56));
    const bot = H - (v.padB || 18) - 8;
    hits = [];

    const titleH = Math.min(72, Math.max(48, (bot - top) * 0.09));
    const titleW = Math.min(W - 28, 420);
    drawImg(cx, 'badge-01-title-plank', (W - titleW) / 2, top, titleW, titleH);
    creamText('Badge Board', W / 2, top + titleH * 0.62, {
      font: '800 ' + Math.round(titleH * 0.42) + 'px Fredoka, system-ui, sans-serif',
      color: CREAM, halo: 3.5, fit: titleW * 0.8
    });

    const listTop = top + titleH + 8;
    const listH = bot - listTop;
    const rowH = Math.min(104, Math.max(78, phone ? 88 : 92));
    const gap = 8;
    const padX = W >= 900 ? 36 : 12;
    const rowW = W - padX * 2;
    const data = rows(host.ex());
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
        hits.push({ id: 'go', modeKey: row.modeKey, x: ax - 6, y: ay - 6, w: actS + 12, h: actS + 12 });
      }

      // Medallion
      const med = Math.min(rowH - 14, phone ? 56 : 64);
      const mx = padX + 10;
      const my = y + (rowH - med) / 2;
      drawImg(cx, row.center, mx + med * 0.12, my + med * 0.12, med * 0.76, med * 0.76);
      drawImg(cx, 'badge-03-medallion-frame', mx, my, med, med);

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

      // Progress trough + x/y BESIDE the bar (not inside)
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
      if (pct > 0.02) {
        const fill = load('badge-13-progress-fill');
        if (fill) {
          const fw = Math.max(8, barW * pct);
          cx.save();
          cx.beginPath();
          cx.rect(bx, by, fw, barH);
          cx.clip();
          cx.drawImage(fill, bx, by, barW, barH);
          cx.restore();
        }
      }
      creamText(frac, bx + barW + 8, by + barH * 0.78, {
        font: '800 ' + progPx + 'px Fredoka, system-ui, sans-serif',
        align: 'left', fit: fracW + 8
      });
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

  return {
    bind, open, draw, press, onScroll, getScroll, setScroll, warm, rows, REWARD
  };
})();

window.HGBadgePlank = HGBadgePlank;
