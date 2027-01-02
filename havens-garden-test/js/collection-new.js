'use strict';
/**
 * Ted 232 — "New for your collection!" after a round.
 * First-time badges / Bug Book finds queue a painted end-of-round moment
 * (never mid-play). Seen + announced flags live on the existing save extras.
 *
 *   HGCollectionNew.bind(host)
 *   HGCollectionNew.migrate(ex)           mark already-owned as announced+seen
 *   HGCollectionNew.noteBadges(newly[])   queue unseen badge awards
 *   HGCollectionNew.noteBugs(fresh[])     queue unseen Bug Book finds
 *   HGCollectionNew.noteBouquets(fresh[]) queue kept outdoor bouquets (vase)
 *   HGCollectionNew.tick()                open prompt when the round is quiet
 *   HGCollectionNew.draw(cx, W, H, pads)  painted scroll + hang-sign + Later leaf
 *   HGCollectionNew.press(p)              'see' | 'later' | null
 *   HGCollectionNew.active() / peek()
 *   HGCollectionNew.focusFor('badge'|'bug'|'bouquet')  glow/ribbon state inside collections
 *   HGCollectionNew.markViewed('badge'|'bug'|'bouquet', keys[])
 *   HGCollectionNew.openCollection(kind)  See my … handler helper
 */
const HGCollectionNew = (() => {
  let host = null;
  let pending = [];
  let prompt = null;
  let focus = null;
  let hits = { see: null, later: null };

  const badgeKey = (mode, tier) => mode + ':' + tier;
  const bugKey = (id) => String(id || '');
  const bouquetKey = (at) => 'bq:' + String(at || '');

  function bind(h) {
    host = h;
    // Batch R6 / Ted 235: after reload, re-queue finds that were never announced
    // so the Home card still appears and nothing is lost mid-wait.
    try { restoreUnannounced(); } catch (e) {}
    return HGCollectionNew;
  }

  function ensureBadgeMaps(ex) {
    if (!window.HGBadges) return null;
    const b = HGBadges.ensureOnExtras(ex);
    if (!b.celebrated || typeof b.celebrated !== 'object') b.celebrated = {};
    if (!b.seen || typeof b.seen !== 'object') b.seen = {};
    HGBadges.MODES.forEach((m) => {
      if (!b.celebrated[m.id] || typeof b.celebrated[m.id] !== 'object') b.celebrated[m.id] = {};
      if (!b.seen[m.id] || typeof b.seen[m.id] !== 'object') b.seen[m.id] = {};
    });
    return b;
  }

  function ensureBugMaps(ex) {
    if (!ex.bugs1Seen || typeof ex.bugs1Seen !== 'object') ex.bugs1Seen = {};
    if (!ex.bugs1Announced || typeof ex.bugs1Announced !== 'object') ex.bugs1Announced = {};
    return ex;
  }

  function ensureBouquetMaps(ex) {
    if (!Array.isArray(ex.keptBouquets)) ex.keptBouquets = [];
    if (!ex.keptBouquetAnnounced || typeof ex.keptBouquetAnnounced !== 'object') ex.keptBouquetAnnounced = {};
    if (!ex.keptBouquetSeen || typeof ex.keptBouquetSeen !== 'object') ex.keptBouquetSeen = {};
    return ex;
  }

  /** Old saves: once, mark already-owned as announced + seen (no flood of prompts).
   *  Ted 235: never re-run — a reload must keep unannounced finds so the Home card returns. */
  function migrate(ex) {
    if (!ex || typeof ex !== 'object') return;
    if (ex.collectionMigrated) {
      ensureBadgeMaps(ex);
      ensureBugMaps(ex);
      ensureBouquetMaps(ex);
      return;
    }
    const b = ensureBadgeMaps(ex);
    if (b && window.HGBadges) {
      HGBadges.MODES.forEach((m) => {
        const e = (b.earned && b.earned[m.id]) || {};
        ['bronze', 'silver', 'gold'].forEach((tier) => {
          if (e[tier]) {
            b.celebrated[m.id][tier] = 1;
            b.seen[m.id][tier] = 1;
          }
        });
      });
    }
    ensureBugMaps(ex);
    const found = (ex.bugs1 && typeof ex.bugs1 === 'object') ? ex.bugs1 : {};
    Object.keys(found).forEach((id) => {
      if (found[id]) {
        ex.bugs1Announced[id] = 1;
        ex.bugs1Seen[id] = 1;
      }
    });
    // Bouquets are new — existing kept list (if any) is treated as already seen once.
    ensureBouquetMaps(ex);
    (ex.keptBouquets || []).forEach((bq) => {
      if (!bq || bq.at == null) return;
      const k = bouquetKey(bq.at);
      ex.keptBouquetAnnounced[k] = 1;
      ex.keptBouquetSeen[k] = 1;
    });
    ex.collectionMigrated = 1;
    if (host && host.persist) {
      try { host.persist('collection-migrated'); } catch (e) {}
    }
  }

  function badgeAnnounced(ex, mode, tier) {
    const b = ensureBadgeMaps(ex);
    return !!(b && b.celebrated[mode] && b.celebrated[mode][tier]);
  }
  function badgeSeen(ex, mode, tier) {
    const b = ensureBadgeMaps(ex);
    return !!(b && b.seen[mode] && b.seen[mode][tier]);
  }
  function bugAnnounced(ex, id) {
    ensureBugMaps(ex);
    return !!(ex.bugs1Announced && ex.bugs1Announced[id]);
  }
  function bugSeen(ex, id) {
    ensureBugMaps(ex);
    return !!(ex.bugs1Seen && ex.bugs1Seen[id]);
  }
  function bouquetAnnounced(ex, key) {
    ensureBouquetMaps(ex);
    return !!(ex.keptBouquetAnnounced && ex.keptBouquetAnnounced[key]);
  }
  function bouquetSeen(ex, key) {
    ensureBouquetMaps(ex);
    return !!(ex.keptBouquetSeen && ex.keptBouquetSeen[key]);
  }

  function pushUnique(item) {
    if (!item || !item.key) return;
    if (pending.some((p) => p.key === item.key && p.kind === item.kind)) return;
    if (prompt && prompt.items && prompt.items.some((p) => p.key === item.key && p.kind === item.kind)) return;
    pending.push(item);
  }

  function noteBadges(newly) {
    if (!host || !Array.isArray(newly) || !newly.length) return;
    const ex = host.ex();
    newly.forEach((n) => {
      if (!n || !n.mode || !n.tier) return;
      if (badgeAnnounced(ex, n.mode, n.tier)) return;
      const mode = (window.HGBadges && HGBadges.MODES.find((m) => m.id === n.mode)) || null;
      pushUnique({
        kind: 'badge',
        key: badgeKey(n.mode, n.tier),
        mode: n.mode,
        tier: n.tier,
        title: n.title || (mode && mode.title) || 'Badge',
        tierLabel: n.tierLabel || n.tier,
        label: n.label || '',
        icon: (mode && mode.icon) || 'flower'
      });
    });
  }

  function noteBugs(fresh) {
    if (!host || !Array.isArray(fresh) || !fresh.length) return;
    const ex = host.ex();
    fresh.forEach((b) => {
      if (!b || !b.id) return;
      if (bugAnnounced(ex, b.id)) return;
      pushUnique({
        kind: 'bug',
        key: bugKey(b.id),
        id: b.id,
        name: b.name || b.id,
        stop: b.stop || ''
      });
    });
  }

  /** Outdoor cut kept — queue a vase prompt (announced only on See / Later). */
  function noteBouquets(fresh) {
    if (!host || !Array.isArray(fresh) || !fresh.length) return;
    const ex = host.ex();
    ensureBouquetMaps(ex);
    fresh.forEach((bq) => {
      if (!bq || bq.at == null) return;
      const key = bq.key || bouquetKey(bq.at);
      if (bouquetAnnounced(ex, key)) return;
      pushUnique({
        kind: 'bouquet',
        key,
        at: bq.at,
        n: Math.max(1, bq.n | 0),
        kinds: Array.isArray(bq.kinds) ? bq.kinds.slice() : []
      });
    });
  }

  function markAnnounced(items) {
    if (!host) return;
    const ex = host.ex();
    let dirty = 0;
    (items || []).forEach((it) => {
      if (it.kind === 'badge') {
        const b = ensureBadgeMaps(ex);
        if (b && !b.celebrated[it.mode][it.tier]) {
          b.celebrated[it.mode][it.tier] = 1;
          dirty = 1;
        }
      } else if (it.kind === 'bug') {
        ensureBugMaps(ex);
        if (!ex.bugs1Announced[it.id]) {
          ex.bugs1Announced[it.id] = 1;
          dirty = 1;
        }
      } else if (it.kind === 'bouquet') {
        ensureBouquetMaps(ex);
        if (it.key && !ex.keptBouquetAnnounced[it.key]) {
          ex.keptBouquetAnnounced[it.key] = 1;
          dirty = 1;
        }
      }
    });
    if (dirty) host.persist('collection-announced');
  }

  function markViewed(kind, keys) {
    if (!host || !keys || !keys.length) return;
    const ex = host.ex();
    let dirty = 0;
    keys.forEach((k) => {
      if (kind === 'badge') {
        const parts = String(k).split(':');
        const mode = parts[0], tier = parts[1];
        const b = ensureBadgeMaps(ex);
        if (b && mode && tier && !b.seen[mode][tier]) {
          b.seen[mode][tier] = 1;
          dirty = 1;
        }
      } else if (kind === 'bug') {
        ensureBugMaps(ex);
        if (k && !ex.bugs1Seen[k]) {
          ex.bugs1Seen[k] = 1;
          dirty = 1;
        }
      } else if (kind === 'bouquet') {
        ensureBouquetMaps(ex);
        if (k && !ex.keptBouquetSeen[k]) {
          ex.keptBouquetSeen[k] = 1;
          dirty = 1;
        }
      }
    });
    if (dirty) host.persist('collection-seen');
  }

  function badgeHave(ex) {
    if (!window.HGBadges) return 0;
    const b = HGBadges.ensureOnExtras(ex);
    let n = 0;
    HGBadges.MODES.forEach((m) => {
      const e = (b.earned && b.earned[m.id]) || {};
      if (e.bronze) n++;
      if (e.silver) n++;
      if (e.gold) n++;
    });
    return n;
  }
  function badgeTotal() {
    return (window.HGBadges ? HGBadges.MODES.length : 8) * 3;
  }
  function bugHave(ex) {
    return (window.HGBugs1 && HGBugs1.count) ? HGBugs1.count(ex) : 0;
  }
  function bugTotal() {
    return (window.HGBugs1 && HGBugs1.TOTAL) || 12;
  }
  function bouquetHave(ex) {
    ensureBouquetMaps(ex);
    return (ex.keptBouquets && ex.keptBouquets.length) | 0;
  }

  function canShow() {
    if (!host || prompt || !pending.length) return false;
    return !!host.collectionQuiet();
  }

  /** Earned / found but never announced → pending again (survives reload). */
  function restoreUnannounced() {
    if (!host) return;
    const ex = host.ex();
    if (!ex) return;
    const b = ensureBadgeMaps(ex);
    if (b && window.HGBadges) {
      HGBadges.MODES.forEach((m) => {
        const e = (b.earned && b.earned[m.id]) || {};
        ['bronze', 'silver', 'gold'].forEach((tier) => {
          if (!e[tier] || badgeAnnounced(ex, m.id, tier)) return;
          pushUnique({
            kind: 'badge',
            key: badgeKey(m.id, tier),
            mode: m.id,
            tier,
            title: m.title || 'Badge',
            tierLabel: tier,
            label: '',
            icon: m.icon || 'flower'
          });
        });
      });
    }
    ensureBugMaps(ex);
    const found = (ex.bugs1 && typeof ex.bugs1 === 'object') ? ex.bugs1 : {};
    Object.keys(found).forEach((id) => {
      if (!found[id] || bugAnnounced(ex, id)) return;
      const row = (window.HGBugs1 && HGBugs1.list)
        ? HGBugs1.list(ex).find((b) => b && b.id === id)
        : null;
      pushUnique({
        kind: 'bug',
        key: bugKey(id),
        id,
        name: (row && row.name) || id,
        stop: (row && row.stop) || ''
      });
    });
    ensureBouquetMaps(ex);
    (ex.keptBouquets || []).forEach((bq) => {
      if (!bq || bq.at == null) return;
      const key = bouquetKey(bq.at);
      if (bouquetAnnounced(ex, key)) return;
      pushUnique({
        kind: 'bouquet',
        key,
        at: bq.at,
        n: Math.max(1, bq.n | 0),
        kinds: Array.isArray(bq.kinds) ? bq.kinds.slice() : []
      });
    });
  }

  function openPrompt() {
    if (!pending.length) return;
    const items = pending.splice(0, pending.length);
    // Prefer a single kind when possible for the See button copy
    const bugs = items.filter((i) => i.kind === 'bug');
    const badges = items.filter((i) => i.kind === 'badge');
    const bouquets = items.filter((i) => i.kind === 'bouquet');
    let focusKind = 'badge';
    if (bouquets.length && !bugs.length && !badges.length) focusKind = 'bouquet';
    else if (bugs.length && !badges.length && !bouquets.length) focusKind = 'bug';
    else if (badges.length && !bugs.length && !bouquets.length) focusKind = 'badge';
    else if (bouquets.length) focusKind = 'bouquet';
    else focusKind = bugs.length >= badges.length ? 'bug' : 'badge';
    prompt = { items, t: 0, pulse: 0, focusKind };
    hits = { see: null, later: null };
    if (host.onPromptOpen) host.onPromptOpen(items);
  }

  function tick() {
    if (prompt) {
      prompt.t += 1 / 60;
      prompt.pulse += 1 / 60;
    }
    if (focus) {
      focus.t += 1 / 60;
      if (!focus.viewed && focus.t >= 1.15) {
        markViewed(focus.kind, focus.keys);
        focus.viewed = 1;
      }
      if (focus.t > 2.8) focus = null;
    }
    if (canShow()) openPrompt();
  }

  function dismiss(goSee) {
    if (!prompt) return false;
    const kind = prompt.focusKind;
    const keys = prompt.items.filter((i) => i.kind === kind).map((i) => i.key);
    const allKeys = prompt.items.map((i) => i.key);
    const items = prompt.items.slice();
    // Announce only on See / Later so a reload mid-card still restores the prompt.
    markAnnounced(items);
    prompt = null;
    hits = { see: null, later: null };
    if (goSee) {
      focus = { kind, keys: keys.length ? keys : allKeys, t: 0, viewed: 0, bounce: 1 };
      if (host.openCollection) host.openCollection(kind, focus.keys);
    }
    // Trophy queue resumes on the next frame via game.js advanceTrophyCelebration().
    return { goSee: !!goSee, kind, items };
  }

  function beginFocus(kind, keys) {
    if (!kind || !keys || !keys.length) return;
    focus = { kind, keys: keys.slice(), t: 0, viewed: 0, bounce: 1 };
  }

  function focusFor(kind) {
    if (!focus || focus.kind !== kind) return null;
    return focus;
  }

  function unseenBadgeKeys(ex) {
    const out = [];
    const b = ensureBadgeMaps(ex);
    if (!b || !window.HGBadges) return out;
    HGBadges.MODES.forEach((m) => {
      const e = (b.earned && b.earned[m.id]) || {};
      ['bronze', 'silver', 'gold'].forEach((tier) => {
        if (e[tier] && !b.seen[m.id][tier]) out.push(badgeKey(m.id, tier));
      });
    });
    return out;
  }

  function unseenBugIds(ex) {
    ensureBugMaps(ex);
    const found = (ex.bugs1 && typeof ex.bugs1 === 'object') ? ex.bugs1 : {};
    return Object.keys(found).filter((id) => found[id] && !ex.bugs1Seen[id]);
  }

  function unseenBouquetKeys(ex) {
    ensureBouquetMaps(ex);
    return (ex.keptBouquets || [])
      .filter((bq) => bq && bq.at != null && !ex.keptBouquetSeen[bouquetKey(bq.at)])
      .map((bq) => bouquetKey(bq.at));
  }

  function isBadgeNew(ex, mode, tier) {
    const b = ensureBadgeMaps(ex);
    return !!(b && b.earned[mode] && b.earned[mode][tier] && !b.seen[mode][tier]);
  }
  function isBugNew(ex, id) {
    ensureBugMaps(ex);
    return !!(ex.bugs1 && ex.bugs1[id] && !ex.bugs1Seen[id]);
  }
  function isBouquetNew(ex, key) {
    ensureBouquetMaps(ex);
    return !!(key && ex.keptBouquetAnnounced && !ex.keptBouquetSeen[key]
      && (ex.keptBouquets || []).some((bq) => bq && bouquetKey(bq.at) === key));
  }

  function drawSparkles(cx, gcx, gcy, r, pulse) {
    const spark = 0.55 + 0.45 * Math.sin(pulse * 3.2);
    const grad = cx.createRadialGradient(gcx, gcy, 4, gcx, gcy, r);
    grad.addColorStop(0, 'rgba(255, 220, 80, ' + (0.55 + 0.25 * spark) + ')');
    grad.addColorStop(0.55, 'rgba(255, 200, 60, 0.22)');
    grad.addColorStop(1, 'rgba(255, 200, 60, 0)');
    cx.fillStyle = grad;
    cx.beginPath();
    cx.arc(gcx, gcy, r, 0, 7);
    cx.fill();
    for (let i = 0; i < 8; i++) {
      const a = pulse * 1.4 + i * 0.85;
      const rr = r * (0.55 + 0.2 * Math.sin(a * 2 + i));
      cx.fillStyle = 'rgba(255, 245, 180, ' + (0.45 + 0.4 * spark) + ')';
      cx.beginPath();
      cx.arc(gcx + Math.cos(a) * rr, gcy + Math.sin(a * 1.1) * rr * 0.85, 2 + (i % 3), 0, 7);
      cx.fill();
    }
  }

  function drawNewRibbon(cx, x, y, s) {
    const w = Math.max(36, s * 0.55);
    const h = Math.max(16, s * 0.22);
    cx.save();
    cx.translate(x, y);
    cx.rotate(-0.35);
    cx.fillStyle = '#E85A6A';
    cx.strokeStyle = '#5a2218';
    cx.lineWidth = 1.6;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(-w / 2, -h / 2, w, h, 4);
    else cx.rect(-w / 2, -h / 2, w, h);
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#FFF8E7';
    cx.font = '800 ' + Math.round(h * 0.62) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('New!', 0, 1);
    cx.restore();
  }

  function drawPrompt(cx, W, H, padT, padB) {
    hits = { see: null, later: null };
    if (!prompt || !host) return;
    const ex = host.ex();
    const items = prompt.items;
    const short = H < 520;
    cx.fillStyle = 'rgba(24, 18, 12, 0.52)';
    cx.fillRect(0, 0, W, H);

    const cardW = Math.min(W - 36, short ? 380 : 340);
    const cardH = Math.min(short ? H - padT - 12 : H * 0.74, short ? H - padT - 12 : 460);
    const cx0 = (W - cardW) / 2;
    const cy0 = Math.max(padT + (short ? 6 : 24), (H - cardH) / 2 - 8);
    const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
      ? HGPaintCards.drawScroll(cx, cx0, cy0, cardW, cardH)
      : { contentTop: cy0 + 24, contentBot: cy0 + cardH - 24 };

    const titleSize = short ? 22 : (W >= 900 ? 30 : 26);
    const titleY = Math.max(scroll.contentTop + titleSize * 0.7, cy0 + (short ? 24 : 34));
    host.drawText('New for your collection!', W / 2, titleY, {
      font: '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif',
      color: '#5a3820', halo: 0, fit: cardW - 84
    });

    const bugs = items.filter((i) => i.kind === 'bug');
    const badges = items.filter((i) => i.kind === 'badge');
    const bouquets = items.filter((i) => i.kind === 'bouquet');
    const primary = prompt.focusKind === 'bug' ? bugs
      : (prompt.focusKind === 'bouquet' ? bouquets : badges);
    const show = (primary.length ? primary : items).slice(0, 3);
    const rowY = Math.max(cy0 + (short ? 58 : 78), titleY + titleSize * (short ? 0.7 : 0.95)); // the trophies hang below the heading, never over it
    const iconBox = Math.min(cardW * (show.length > 2 ? 0.25 : 0.34), short ? 88 : 120, (scroll.contentBot - scroll.contentTop) * (short ? 0.3 : 0.34));
    const gap = 12;
    const rowW = show.length * iconBox + (show.length - 1) * gap;
    let x0 = W / 2 - rowW / 2;
    show.forEach((it, i) => {
      const ix = x0 + i * (iconBox + gap);
      const bounce = 1 + 0.04 * Math.sin(prompt.pulse * 4 + i);
      drawSparkles(cx, ix + iconBox / 2, rowY + iconBox * 0.42, iconBox * 0.55, prompt.pulse + i);
      cx.save();
      cx.translate(ix + iconBox / 2, rowY + iconBox / 2);
      cx.scale(bounce, bounce);
      if (it.kind === 'bug' && window.HGBugs1 && HGBugs1.drawBug) {
        HGBugs1.drawBug(cx, it.id, 0, 0, iconBox * 0.86, true);
      } else if (it.kind === 'bouquet' && host.drawBouquet) {
        host.drawBouquet(0, iconBox * 0.18, iconBox * 0.92, it.kinds || []);
      } else if (host.drawBadgeMedal) {
        host.drawBadgeMedal(-iconBox / 2, -iconBox / 2, iconBox, iconBox * 1.05, it.tier, 1, 1, 1, it.icon || 'flower', { hideCount: 1 });
      }
      cx.restore();
    });

    let line1 = '';
    if (bouquets.length && !bugs.length && !badges.length) {
      line1 = bouquets.length === 1
        ? ('Bouquet of ' + (bouquets[0].n | 0) + '!')
        : (bouquets.length + ' new bouquets!');
    } else if (bugs.length && !badges.length && !bouquets.length) {
      line1 = bugs.length === 1
        ? ((bugs[0].name || 'Bug') + '!')
        : (bugs.length + ' new bugs!');
    } else if (badges.length && !bugs.length && !bouquets.length) {
      line1 = badges.length === 1
        ? ((badges[0].tierLabel + ' ' + badges[0].title).trim() + '!')
        : (badges.length + ' new badges!');
    } else {
      line1 = items.length + ' new for your collection!';
    }
    const countY = rowY + iconBox + (short ? 18 : 26);
    host.drawText(line1, W / 2, countY, {
      font: '800 ' + (short ? 16 : 18) + 'px Fredoka, system-ui, sans-serif',
      color: '#3a2a18', halo: 0, fit: cardW - 40
    });
    const countBits = [];
    if (bouquets.length) countBits.push(bouquetHave(ex) + ' in your vase');
    if (bugs.length) countBits.push(bugHave(ex) + ' of ' + bugTotal() + ' bugs');
    if (badges.length) countBits.push(badgeHave(ex) + ' of ' + badgeTotal() + ' badges');
    if (countBits.length) {
      host.drawText(countBits.join(' · '), W / 2, countY + (short ? 20 : 24), {
        font: '700 ' + (short ? 13 : 15) + 'px Fredoka, system-ui, sans-serif',
        color: '#6a5848', halo: 0, fit: cardW - 40
      });
    }

    const btnW = Math.min(cardW - 48, 240);
    const btnH = short ? 48 : 54;
    const leafW = Math.min(cardW - 48, 160);
    const leafH = short ? 42 : 46;
    const seeLabel = prompt.focusKind === 'bug' ? 'See my Bug Book'
      : (prompt.focusKind === 'bouquet' ? 'See my vase' : 'See my Badges');
    const by = Math.min(scroll.contentBot - btnH - leafH - 10, cy0 + cardH - btnH - leafH - (short ? 18 : 28));
    const bx = (W - btnW) / 2;
    if (window.HGPaintCards) {
      hits.see = HGPaintCards.drawHangSign(cx, bx, by, btnW, btnH, seeLabel, { arrow: true });
      hits.later = HGPaintCards.drawLeaf(cx, (W - leafW) / 2, by + btnH + 8, leafW, leafH, 'Later');
    } else {
      hits.see = { x: bx, y: by, w: btnW, h: btnH };
      hits.later = { x: (W - leafW) / 2, y: by + btnH + 8, w: leafW, h: leafH };
      host.drawText(seeLabel, W / 2, by + btnH / 2, { font: '800 16px Fredoka, system-ui, sans-serif', color: '#fff8e7', halo: 0 });
      host.drawText('Later', W / 2, by + btnH + 8 + leafH / 2, { font: '800 15px Fredoka, system-ui, sans-serif', color: '#2a5a28', halo: 0 });
    }
  }

  function press(p) {
    if (!prompt || !p) return null;
    const inR = (r) => r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (inR(hits.see)) return 'see';
    if (inR(hits.later)) return 'later';
    return null;
  }

  function active() { return !!prompt; }
  function peek() {
    return {
      pending: pending.map((p) => Object.assign({}, p)),
      prompt: prompt ? { focusKind: prompt.focusKind, n: prompt.items.length, items: prompt.items.map((i) => Object.assign({}, i)) } : null,
      focus: focus ? Object.assign({}, focus, { keys: focus.keys.slice() }) : null
    };
  }

  /** Test helper: force a pending item without earning. */
  function __forcePending(items) {
    pending = (items || []).slice();
    prompt = null;
  }
  function __forcePrompt(items, focusKind) {
    pending = [];
    const list = (items || []).slice();
    markAnnounced(list);
    prompt = { items: list, t: 0, pulse: 0, focusKind: focusKind || 'bug' };
  }
  function __clear() {
    pending = [];
    prompt = null;
    focus = null;
  }

  return {
    bind, migrate, noteBadges, noteBugs, noteBouquets, tick, draw: drawPrompt, press, dismiss,
    active, peek, beginFocus, focusFor, markViewed, markAnnounced,
    isBadgeNew, isBugNew, isBouquetNew, unseenBadgeKeys, unseenBugIds, unseenBouquetKeys,
    badgeHave, badgeTotal, bugHave, bugTotal, bouquetHave,
    drawNewRibbon, drawSparkles,
    __forcePending, __forcePrompt, __clear
  };
})();

window.HGCollectionNew = HGCollectionNew;
