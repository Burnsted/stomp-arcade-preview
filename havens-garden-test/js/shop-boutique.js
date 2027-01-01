'use strict';
/**
 * Haven's Garden — Boutique shelves + Dress Path (Concept 1).
 * Painted Franz assets only. Leaf tags, native-aspect shelf planks, big price tags,
 * clear Dress Path, dressing-room Haven preview (≥30% height, side on tablet).
 */
const HGBoutique = (() => {
  const ROOT = 'assets/franz-bs/shop/';
  const BADGE_ROOT = 'assets/franz-bs/badges/';
  const imgs = Object.create(null);
  let host = null;
  let cat = 'dresses';
  let scrollY = 0;
  let scrollMax = 0;
  let pathScrollX = 0;
  let pathScrollMax = 0;
  let hits = [];
  let flash = '';
  let flashT = 0;
  let celeb = 0;

  const CREAM = '#FFF8E7';

  function bind(h) { host = h; return HGBoutique; }

  function load(name, root) {
    if (!name) return null;
    const key = (root || ROOT) + name;
    let im = imgs[key];
    if (im) return im.complete && im.naturalWidth ? im : null;
    im = imgs[key] = new Image();
    im.decoding = 'async';
    const base = root || ROOT;
    im.onerror = function () {
      if (im.dataset && im.dataset.fb) return;
      try { im.dataset.fb = '1'; } catch (e) {}
      im.src = base + name + '.png';
    };
    im.src = base + name + '.webp';
    return null;
  }

  function warm() {
    [
      'shop-interior-background', 'shop-shelf-plank', 'shop-dress-path-tag',
      'shop-path-arrow', 'shop-lock', 'shop-price-tag', 'shop-category-leaf',
      'shop-more-to-come-leaf', 'shop-world-havens-garden',
      'shop-world-butterfly-glasshouse', 'shop-world-moonlily-pond'
    ].forEach((n) => load(n));
    load('badge-18-check-rosette', BADGE_ROOT);
    if (window.HGShopCatalog) {
      HGShopCatalog.all().forEach((it) => { if (it.art) load(it.art); });
    }
  }

  function drawImg(cx, name, x, y, w, h, root) {
    const im = load(name, root);
    if (!im) return false;
    cx.drawImage(im, x, y, w, h);
    return true;
  }

  function creamText(str, x, y, opt) {
    const o = Object.assign({
      color: CREAM,
      align: 'center'
    }, opt || {});
    if (!host || !host.cx) {
      if (host && host.text) host.text(str, x, y, Object.assign({ halo: 3, haloColor: 'rgba(28,16,8,0.9)' }, o));
      return;
    }
    const cx = host.cx;
    let font = o.font || '800 16px Fredoka, system-ui, sans-serif';
    cx.font = font;
    let px = parseFloat(String(font).replace(/^.*?(\d+(?:\.\d+)?)px.*$/, '$1')) || 16;
    if (o.fit) {
      while (px > 11 && cx.measureText(str).width > o.fit) {
        px -= 1;
        font = font.replace(/[\d.]+px/, px + 'px');
        cx.font = font;
      }
    }
    const halo = o.halo != null ? o.halo : Math.max(2, Math.min(3.5, px * 0.18));
    cx.textAlign = o.align || 'center';
    cx.textBaseline = 'alphabetic';
    cx.lineJoin = 'round';
    cx.miterLimit = 2;
    // Thin readable outline: offset fills stay cream-forward; strokeText at these sizes reads as dark mush
    if (halo > 0) {
      const r = Math.max(0.75, Math.min(2.2, halo));
      cx.fillStyle = o.haloColor || 'rgba(28,16,8,0.88)';
      const ring = [[-r, 0], [r, 0], [0, -r], [0, r], [-r, -r], [r, -r], [-r, r], [r, r]];
      for (let i = 0; i < ring.length; i++) cx.fillText(str, x + ring[i][0], y + ring[i][1]);
    }
    cx.fillStyle = o.color || CREAM;
    cx.fillText(str, x, y);
  }

  function open() {
    warm();
    cat = 'dresses';
    scrollY = 0;
    scrollMax = 0;
    pathScrollX = 0;
    pathScrollMax = 0;
    flash = '';
    flashT = 0;
    celeb = 0;
    if (window.HGShopCatalog && host) HGShopCatalog.migrate(host.ex());
  }

  function view() {
    return host && host.view ? host.view() : { W: 390, H: 844, padT: 24, padB: 24 };
  }

  function leafTag(cx, label, x, y, w, h, on, phone) {
    const s = on ? 1.16 : 1;
    const dw = w * s, dh = h * s;
    const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2 - (on ? 4 : 0);
    drawImg(cx, 'shop-category-leaf', dx, dy, dw, dh);
    // Cream leaf labels ≥13 phone / ≥16 tablet — thin green outline, not a dark mush
    const px = Math.max(phone ? 13 : 16, Math.round(on ? (phone ? 15 : 19) : (phone ? 13 : 16)));
    creamText(label, x + w * 0.52, y + h * 0.58 - (on ? 4 : 0), {
      font: '800 ' + px + 'px Fredoka, system-ui, sans-serif',
      color: '#FFFCEE',
      halo: 1.05,
      haloColor: 'rgba(18,48,14,0.78)',
      fit: w * 0.88
    });
  }

  /** Franz price tag is 280×147 — keep native aspect, ≥56px wide, big numbers. */
  function priceTag(cx, cost, x, y, minW) {
    const im = load('shop-price-tag');
    const aspect = im ? (im.naturalWidth / Math.max(1, im.naturalHeight)) : (280 / 147);
    const w = Math.max(56, minW || 56);
    const h = w / aspect;
    drawImg(cx, 'shop-price-tag', x, y, w, h);
    creamText(String(cost), x + w * 0.58, y + h * 0.64, {
      font: '800 ' + Math.round(Math.max(16, h * 0.42)) + 'px Fredoka, system-ui, sans-serif',
      color: '#2a1a10',
      halo: 0,
      fit: w * 0.5
    });
    return { w, h };
  }

  /** World tag at native aspect (~520×280). Keep wide enough that "Moonlily Pond" isn't clipped. */
  function worldTag(cx, worldId, cx0, y, maxW) {
    const Wmap = window.HGShopCatalog && HGShopCatalog.WORLD[worldId];
    const art = (Wmap && Wmap.tag) || 'shop-world-havens-garden';
    const im = load(art);
    const aspect = im ? (im.naturalWidth / Math.max(1, im.naturalHeight)) : 1.8;
    const w = Math.max(100, Math.min(maxW || 140, 168));
    const h = w / aspect;
    drawImg(cx, art, cx0 - w / 2, y, w, h);
    return { w, h };
  }

  /** Shelf plank tiled at near-native aspect (1000×67) — never stretch. */
  function drawShelfBoard(cx, x, y, w) {
    const im = load('shop-shelf-plank');
    if (!im) return 12;
    const aspect = im.naturalWidth / Math.max(1, im.naturalHeight);
    const h = 22;
    const segW = h * aspect;
    cx.save();
    cx.beginPath();
    cx.rect(x, y, w, h + 1);
    cx.clip();
    for (let sx = x; sx < x + w - 0.5; sx += segW - 1) {
      cx.drawImage(im, sx, y, segW, h);
    }
    cx.restore();
    return h;
  }

  function nextBuyableDress(ex) {
    const path = HGShopCatalog.dressPath();
    for (let i = 0; i < path.length; i++) {
      const st = HGShopCatalog.status(ex, path[i]);
      if (st.state === 'buy' || st.state === 'need') return path[i].id;
      if (st.state === 'soon') continue;
    }
    return null;
  }

  function drawItem(cx, it, x, y, cellW, cellH, ex, opts) {
    opts = opts || {};
    const st = HGShopCatalog.status(ex, it);
    // Leave room under the art for name + price inside the cell
    const artS = Math.min(cellW * 0.72, cellH * 0.46);
    const ax = x + (cellW - artS) / 2;
    const ay = y + 2;
    const nextId = opts.nextBuyId;

    cx.save();
    if (st.state === 'locked') cx.globalAlpha = 0.72;
    if (it.id === nextId && (st.state === 'buy' || st.state === 'need')) {
      const g = cx.createRadialGradient(ax + artS / 2, ay + artS / 2, artS * 0.1, ax + artS / 2, ay + artS / 2, artS * 0.62);
      g.addColorStop(0, 'rgba(255, 220, 90, 0.55)');
      g.addColorStop(1, 'rgba(255, 220, 90, 0)');
      cx.fillStyle = g;
      cx.fillRect(ax - 8, ay - 8, artS + 16, artS + 16);
    }
    drawImg(cx, it.art, ax, ay, artS, artS);
    cx.restore();

    // Name + mark sit tight under the art, inside the shelf cell (never behind Haven)
    const nameY = ay + artS + Math.max(14, cellH * 0.09);
    creamText(it.label, x + cellW / 2, nameY, {
      font: '800 ' + Math.round(Math.min(16, Math.max(13, cellW * 0.11))) + 'px Fredoka, system-ui, sans-serif',
      fit: cellW - 6
    });

    const footY = Math.min(y + cellH - 44, nameY + 6);
    if (st.state === 'wearing' || st.state === 'owned') {
      const rs = Math.min(st.state === 'wearing' ? 40 : 34, cellW * 0.34);
      drawImg(cx, 'badge-18-check-rosette', x + (cellW - rs) / 2, footY, rs, rs, BADGE_ROOT);
    } else if (st.state === 'soon') {
      const mw = Math.min(cellW * 0.72, 96);
      const mh = mw * 0.7;
      drawImg(cx, 'shop-more-to-come-leaf', x + (cellW - mw) / 2, footY, mw, mh);
    } else if (st.state === 'locked') {
      const ls = Math.min(34, cellW * 0.28);
      const lh = ls * (160 / 106);
      drawImg(cx, 'shop-lock', x + cellW - ls - 4, ay + artS - lh * 0.85, ls, lh);
      worldTag(cx, it.gate.world | 1, x + cellW / 2, footY, Math.min(cellW - 8, 120));
    } else {
      const tw = Math.max(58, Math.min(80, cellW * 0.58));
      priceTag(cx, it.cost, x + (cellW - tw) / 2, footY, tw);
    }

    hits.push({ id: 'item', itemId: it.id, x, y, w: cellW, h: cellH, state: st.state, go: st.go });
  }

  function drawDressPath(cx, x, y, w, h, ex, phone) {
    const path = HGShopCatalog.dressPath();
    const nextId = nextBuyableDress(ex);
    const tagH = Math.min(h - 2, phone ? 100 : 120);
    const tagW = tagH * (154 / 320);
    drawImg(cx, 'shop-dress-path-tag', x, y + (h - tagH) / 2, tagW, tagH);

    const innerX = x + tagW + 10;
    const innerW = Math.max(80, w - tagW - 14);
    const n = path.length;

    // Size thumbs so ~5–7 fit on screen; full path of 11 scrolls horizontally
    let dressH = Math.max(44, Math.min(phone ? 56 : 78, h * (phone ? 0.40 : 0.48)));
    const gap = phone ? 8 : 12;
    let dressW = dressH * 0.78;
    let arrowW = Math.max(14, Math.min(phone ? 20 : 26, dressH * 0.34));
    const slotW = () => dressW + arrowW + gap;
    while (dressH > 42 && Math.floor((innerW + gap) / Math.max(1, slotW())) < 4) {
      dressH -= 1;
      dressW = dressH * 0.78;
      arrowW = Math.max(14, Math.min(phone ? 20 : 26, dressH * 0.34));
    }
    const arrowH = arrowW * (122 / 180);
    const totalW = n * dressW + Math.max(0, n - 1) * (arrowW + gap);
    pathScrollMax = Math.max(0, Math.ceil(totalW - innerW + 4));
    pathScrollX = Math.max(0, Math.min(pathScrollMax, pathScrollX));

    const dy = y + 4;
    const markBand = Math.max(36, h - dressH - 10);
    const layouts = [];

    cx.save();
    cx.beginPath();
    cx.rect(innerX, y, innerW, h);
    cx.clip();

    let cursor = innerX - pathScrollX;
    path.forEach((it, j) => {
      const cx0 = cursor + dressW / 2;
      const dx = cursor;
      const st = HGShopCatalog.status(ex, it);
      const isNext = it.id === nextId && (st.state === 'buy' || st.state === 'need');
      layouts.push({ it, st, cx0, dx, left: cursor, right: cursor + dressW });

      cx.save();
      if (isNext) {
        const g = cx.createRadialGradient(cx0, dy + dressH / 2, 4, cx0, dy + dressH / 2, dressH * 0.75);
        g.addColorStop(0, 'rgba(255,220,90,0.7)');
        g.addColorStop(1, 'rgba(255,220,90,0)');
        cx.fillStyle = g;
        cx.beginPath();
        cx.arc(cx0, dy + dressH / 2, dressH * 0.68, 0, 7);
        cx.fill();
      }
      if (st.state === 'locked') cx.globalAlpha = 0.65;
      drawImg(cx, it.art, dx, dy, dressW, dressH);
      cx.restore();

      const markY = dy + dressH - 2;
      if (st.state === 'wearing' || st.state === 'owned') {
        const rs = Math.min(phone ? 28 : 34, dressW * 0.5);
        drawImg(cx, 'badge-18-check-rosette', cx0 - rs / 2, markY - rs * 0.15, rs, rs, BADGE_ROOT);
      } else if (st.state === 'soon') {
        const mw = Math.min(dressW + 10, phone ? 56 : 70);
        const mh = mw * 0.7;
        drawImg(cx, 'shop-more-to-come-leaf', cx0 - mw / 2, Math.min(y + h - mh - 2, markY), mw, mh);
      } else if (st.state === 'locked') {
        const ls = Math.min(phone ? 20 : 26, dressW * 0.38);
        const lh = ls * (160 / 106);
        drawImg(cx, 'shop-lock', cx0 - ls / 2, markY - lh * 0.25, ls, lh);
      } else if (!it.free) {
        const tw = Math.max(56, Math.min(phone ? 64 : 76, dressW + 14));
        const th = tw / (280 / 147);
        priceTag(cx, it.cost, cx0 - tw / 2, Math.min(y + h - th - 2, markY + 2), tw);
      }

      // Hit only when mostly visible in the clip
      if (cx0 >= innerX - 8 && cx0 <= innerX + innerW + 8) {
        hits.push({
          id: 'item', itemId: it.id,
          x: Math.max(innerX, dx - 2), y: dy - 2,
          w: Math.min(dressW + 4, innerX + innerW - Math.max(innerX, dx - 2)),
          h: dressH + Math.min(40, markBand),
          state: st.state, go: st.go
        });
      }

      cursor += dressW;
      if (j < n - 1) {
        drawImg(cx, 'shop-path-arrow', cursor + 3, dy + dressH * 0.35, arrowW, arrowH);
        cursor += arrowW + gap;
      }
    });

    // One world tag per contiguous locked group (same world) — no overlapping Moonlily tags
    const tagY = Math.min(y + h - 42, dy + dressH + 4);
    let gi = 0;
    while (gi < layouts.length) {
      const L0 = layouts[gi];
      if (L0.st.state !== 'locked') { gi += 1; continue; }
      const worldId = (L0.it.gate && L0.it.gate.world) | 1;
      let gj = gi + 1;
      while (gj < layouts.length) {
        const Lj = layouts[gj];
        if (Lj.st.state !== 'locked') break;
        if (((Lj.it.gate && Lj.it.gate.world) | 1) !== worldId) break;
        gj += 1;
      }
      const left = layouts[gi].left;
      const right = layouts[gj - 1].right;
      const mid = (left + right) / 2;
      if (mid > innerX - 20 && mid < innerX + innerW + 20) {
        const groupSpan = right - left;
        const maxW = Math.min(phone ? 110 : 150, Math.max(96, groupSpan + 24));
        worldTag(cx, worldId, mid, tagY, maxW);
      }
      gi = gj;
    }
    cx.restore();

    // Painted path-arrow hints when more dresses are off-screen (draw outside the clip)
    const hintH = Math.max(28, Math.min(42, Math.round(h * 0.34)));
    const hintW = hintH * (180 / 122);
    const bob = Math.sin((Date.now() / 380)) * 3;
    if (pathScrollMax > 8 && pathScrollX > 3) {
      cx.save();
      cx.translate(innerX + 6 + hintW / 2, y + h * 0.42 + bob);
      cx.scale(-1, 1);
      drawImg(cx, 'shop-path-arrow', -hintW / 2, -hintH / 2, hintW, hintH);
      cx.restore();
      hits.push({ id: 'path-nudge', dir: -1, x: innerX, y: y, w: hintW + 12, h: h });
    }
    if (pathScrollMax > 8 && pathScrollX < pathScrollMax - 3) {
      drawImg(cx, 'shop-path-arrow', innerX + innerW - hintW - 6, y + h * 0.42 - hintH / 2 + bob, hintW, hintH);
      hits.push({ id: 'path-nudge', dir: 1, x: innerX + innerW - hintW - 12, y: y, w: hintW + 16, h: h });
    }

    // Drag strip for the path row (horizontal scroll)
    hits.push({ id: 'path-drag', x: innerX, y: y, w: innerW, h: h });
  }

  function itemsForCat(ex) {
    if (cat === 'dresses') return [];
    return HGShopCatalog.byCat(cat).filter((it) => HGShopCatalog.isVisibleUpgrade(ex, it));
  }

  /**
   * Full-bleed Franz interior: stretch to the shop rect so the awning and wood
   * span edge-to-edge (no flat brown pillarbox).
   */
  function drawInterior(cx, top, W, H) {
    const bg = load('shop-interior-background');
    const areaH = Math.max(40, H - top);
    if (!bg) {
      cx.fillStyle = '#5a3a28';
      cx.fillRect(0, top, W, areaH);
      return;
    }
    cx.drawImage(bg, 0, top, W, areaH);
  }

  function draw() {
    if (!host || !window.HGShopCatalog) return;
    const cx = host.cx;
    const v = view();
    const W = v.W, H = v.H;
    const top = host.belowBanner ? host.belowBanner(4) : (v.padT + 56);
    const bot = H - (v.padB || 16);
    const landscape = W > H * 1.05;
    const phone = Math.min(W, H) < 700;
    const wide = Math.min(W, H) >= 700;
    hits = [];
    const ex = host.ex();
    HGShopCatalog.migrate(ex);

    drawInterior(cx, top, W, H);

    // Chrome reserve so shelves scroll clear of Back / Home (tablet needs a tall band)
    const chromeReserve = Math.max(phone ? 56 : 96, Math.round(H * (phone ? 0.08 : 0.12)));
    const leafH = Math.max(phone ? 44 : 52, Math.min(landscape ? 48 : 56, 58));
    const leafY = top + 6;
    const contentTop = leafY + leafH + 10;
    const padX = wide ? 24 : 12;

    // Phone: Haven below the first shelf. Tablet: Haven to the side.
    const sideHaven = !phone || landscape;
    const havenFeetY = bot - 4;
    let pathH = Math.max(phone ? 110 : 150, Math.min(phone ? 128 : 190, (bot - contentTop) * (phone ? 0.22 : 0.28)));
    let cellHPhone = phone ? 150 : 180;
    // First shelf bottom (path + one cell + board) — Haven's head starts under this on phone
    const firstShelfBot = contentTop + pathH + 14 + cellHPhone + 22;
    let havenH;
    let havenHeadY;
    let havenX;
    let shelfRight;
    let uiBot;
    if (sideHaven) {
      havenH = Math.max(H * 0.30, H * 0.32);
      havenHeadY = havenFeetY - havenH;
      havenX = W * (landscape ? 0.88 : 0.84);
      shelfRight = Math.max(W * 0.58, havenX - havenH * 0.42);
      uiBot = bot - chromeReserve;
    } else {
      // Phone portrait: prices fully above her head; she stands under the shelf
      havenHeadY = Math.min(havenFeetY - H * 0.22, firstShelfBot + 6);
      havenH = Math.max(H * 0.22, havenFeetY - havenHeadY);
      // If she would still be too tall, shrink path/cell so shelf clears her head
      if (havenHeadY < firstShelfBot + 4) {
        const budget = Math.max(200, havenHeadY - contentTop - 20);
        pathH = Math.min(pathH, Math.round(budget * 0.42));
        cellHPhone = Math.min(cellHPhone, Math.round(budget * 0.50));
      }
      havenX = W / 2;
      shelfRight = W;
      uiBot = havenHeadY - 8;
    }

    // Category leaf tags — cream labels, active raised
    const cats = HGShopCatalog.CATS;
    const leafW = Math.min(sideHaven ? 118 : 108, (Math.min(shelfRight, W) - 20) / cats.length - 4);
    cats.forEach((c, i) => {
      const lx = 10 + i * (leafW + 4);
      leafTag(cx, c.label, lx, leafY, leafW, leafH, cat === c.id, phone);
      hits.push({ id: 'cat', cat: c.id, x: lx, y: leafY - (cat === c.id ? 4 : 0), w: leafW, h: leafH + 6 });
    });

    const contentH = Math.max(80, uiBot - contentTop);
    const contentW = Math.max(200, shelfRight - padX);
    const nextBuyId = nextBuyableDress(ex);

    cx.save();
    cx.beginPath();
    cx.rect(0, contentTop, contentW + padX, contentH);
    cx.clip();

    let y = contentTop - scrollY;
    const shelfGap = 14;

    if (cat === 'dresses') {
      const boardY = y + pathH - 4;
      drawDressPath(cx, padX + 4, y + 4, contentW - 8, pathH - 10, ex, phone);
      drawShelfBoard(cx, padX, boardY, contentW - 4);
      y += pathH + shelfGap;

      const dresses = HGShopCatalog.dressPath();
      const cols = landscape ? 4 : (wide ? 3 : 3);
      const cellW = (contentW - 10 * (cols - 1) - 4) / cols;
      const cellH = phone
        ? Math.max(132, Math.min(cellHPhone, cellW * 1.18))
        : Math.max(158, Math.min(200, cellW * 1.4));
      const rows = Math.ceil(dresses.length / cols);
      for (let r = 0; r < rows; r++) {
        const rowTop = y;
        for (let c = 0; c < cols; c++) {
          const it = dresses[r * cols + c];
          if (!it) break;
          drawItem(cx, it, padX + c * (cellW + 10), rowTop, cellW, cellH - 12, ex, { nextBuyId });
        }
        const boardH = drawShelfBoard(cx, padX, rowTop + cellH - 10, contentW - 4);
        y += cellH + boardH + shelfGap;
      }
    } else {
      const list = itemsForCat(ex);
      const cols = landscape ? 4 : 3;
      const cellW = (contentW - 10 * (cols - 1) - 4) / cols;
      const cellH = Math.max(phone ? 132 : 150, Math.min(180, cellW * (phone ? 1.2 : 1.35)));
      const rows = Math.ceil(list.length / cols) || 1;
      for (let r = 0; r < rows; r++) {
        const rowTop = y;
        for (let c = 0; c < cols; c++) {
          const it = list[r * cols + c];
          if (!it) break;
          drawItem(cx, it, padX + c * (cellW + 10), rowTop, cellW, cellH - 12, ex, { nextBuyId });
        }
        const boardH = drawShelfBoard(cx, padX, rowTop + cellH - 10, contentW - 4);
        y += cellH + boardH + shelfGap;
      }
    }

    const moreW = Math.min(120, contentW * 0.28);
    const moreH = moreW * 0.7;
    drawImg(cx, 'shop-more-to-come-leaf', padX + contentW - moreW - 4, y, moreW, moreH);
    y += moreH + 12;

    if (HGShopCatalog.collectionComplete(ex)) {
      celeb = 1;
      creamText('You bought it all!', padX + contentW / 2, y + 20, {
        font: '800 22px Fredoka, system-ui, sans-serif'
      });
      creamText('Play a favorite game!', padX + contentW / 2, y + 48, {
        font: '700 16px Fredoka, system-ui, sans-serif'
      });
      const goW = 120, goH = 44;
      drawImg(cx, 'shop-path-arrow', padX + contentW / 2 - goW / 2, y + 60, goW, goH);
      hits.push({ id: 'celebrate-go', x: padX + contentW / 2 - goW / 2, y: y + 55, w: goW, h: goH + 10 });
      y += 120;
    }

    scrollMax = Math.max(0, (y + scrollY) - (contentTop + contentH));
    scrollY = Math.max(0, Math.min(scrollMax, scrollY));
    cx.restore();

    if (host.drawHaven) host.drawHaven(havenX, havenFeetY, havenH);

    if (flash && flashT > 0) {
      creamText(flash, W / 2, contentTop + 28, {
        font: '800 22px Fredoka, system-ui, sans-serif'
      });
    }
  }

  function tick(dt) {
    if (flashT > 0) flashT = Math.max(0, flashT - dt);
  }

  function press(p) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (p.x < h.x || p.x > h.x + h.w || p.y < h.y || p.y > h.y + h.h) continue;
      if (h.id === 'cat') {
        cat = h.cat;
        scrollY = 0;
        pathScrollX = 0;
        if (host.ui) host.ui();
        return true;
      }
      if (h.id === 'path-nudge') {
        const step = Math.max(80, Math.round((pathScrollMax || 200) * 0.28));
        pathScrollX = Math.max(0, Math.min(pathScrollMax, pathScrollX + (h.dir | 0) * step));
        return true;
      }
      if (h.id === 'path-drag') {
        // Strip for hit-testing only — drag is handled in onMove.
        continue;
      }
      if (h.id === 'celebrate-go') {
        if (host.go) host.go('run');
        return true;
      }
      if (h.id === 'item') {
        const st = h.state;
        if (st === 'soon') {
          flash = 'More to come!';
          flashT = 1.4;
          return true;
        }
        if (st === 'locked' || st === 'need') {
          flash = st === 'locked' ? 'Play to unlock!' : 'Need more ✿';
          flashT = 1.4;
          if (h.go && host.go) host.go(h.go);
          return true;
        }
        if (host.buy) {
          const r = host.buy(h.itemId);
          flash = (r && r.flash) || '';
          flashT = 1.6;
        }
        return true;
      }
    }
    return false;
  }

  function onScroll(dy) {
    scrollY = Math.max(0, Math.min(scrollMax, (scrollY | 0) + dy));
  }
  function getScroll() {
    return { y: scrollY, max: scrollMax, pathX: pathScrollX, pathMax: pathScrollMax };
  }
  function setScroll(y) { scrollY = Math.max(0, Math.min(scrollMax, y | 0)); }
  function setPathScroll(x) { pathScrollX = Math.max(0, Math.min(pathScrollMax, x | 0)); }
  function setCat(c) {
    if (HGShopCatalog.CATS.some((q) => q.id === c)) {
      cat = c;
      scrollY = 0;
      pathScrollX = 0;
    }
  }
  function getCat() { return cat; }

  return {
    bind, open, draw, press, tick, onScroll, getScroll, setScroll, setPathScroll, setCat, getCat, warm
  };
})();

window.HGBoutique = HGBoutique;
