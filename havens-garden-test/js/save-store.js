'use strict';
/* Versioned save store — schemaVersion + revision + tab writerId.
   No saveRichness gate. Rotating recovery backups + tombstone after reset. */
const HGSaveStore = (() => {
  const SCHEMA_VERSION = 9;
  const LAYOUT_VERSION = 7; // greenhouse-tiers 16 pots / 4 rows + one stage per row
  const BACKUP_N = 5;
  const TAB_ID = (() => {
    try {
      let id = sessionStorage.getItem('havensGarden.tabId');
      if (!id) {
        id = 'tab-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
        sessionStorage.setItem('havensGarden.tabId', id);
      }
      return id;
    } catch (e) {
      return 'tab-' + Date.now().toString(36);
    }
  })();

  let PK = 'havensGarden.birthday.v2';
  let PK_LEGACY = 'havensGarden.v1';
  let PK_PRIOR = ['havensGarden.v1', 'havensGarden.birthday.v1', 'havensGarden.preview.v1', 'havensGarden.polish.v1'];
  let ignoreStorage = false;
  let onRemoteNewer = null;

  function keys() {
    return {
      pk: PK,
      tombstone: PK + '.tombstone',
      preMig: PK + '.pre-migration',
      backup: (i) => PK + '.recovery.' + i,
      backupMeta: PK + '.recovery.meta'
    };
  }

  function configure(opts) {
    if (opts.pk) PK = opts.pk;
    if (opts.pkLegacy) PK_LEGACY = opts.pkLegacy;
    if (opts.pkPrior) PK_PRIOR = opts.pkPrior.slice();
    if (typeof opts.onRemoteNewer === 'function') onRemoteNewer = opts.onRemoteNewer;
  }

  function parse(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  /** True only when the browser really kept it (storage can be full). */
  function write(key, obj) {
    let kept = false;
    ignoreStorage = true;
    try { localStorage.setItem(key, JSON.stringify(obj)); kept = true; } catch (e) {}
    // release on next tick so our own write doesn't look remote
    setTimeout(() => { ignoreStorage = false; }, 0);
    return kept;
  }
  function remove(key) {
    ignoreStorage = true;
    try { localStorage.removeItem(key); } catch (e) {}
    setTimeout(() => { ignoreStorage = false; }, 0);
  }

  function hasTombstone() {
    return !!parse(keys().tombstone);
  }

  function writeTombstone(reason) {
    write(keys().tombstone, {
      at: Date.now(),
      reason: reason || 'parent-reset',
      writerId: TAB_ID
    });
  }

  function stamp(save, reason) {
    if (!save || typeof save !== 'object') return save;
    save.schemaVersion = Math.max(SCHEMA_VERSION, save.schemaVersion | 0);
    save.layoutVersion = save.layoutVersion | 0;
    save.revision = (save.revision | 0) + 1;
    save.writerId = TAB_ID;
    save.savedAt = Date.now();
    save.saveReason = reason || 'persist';
    return save;
  }

  /* Her pictures are most of the save. Only the newest backup carries them, and
     backups always give way when the real save needs the room. */
  const ART = ['freeDrawGallery', 'freeDrawDraft', 'kidArtGallery'];
  function withoutArt(save) {
    const ex = Object.assign({}, save && save.extras);
    ART.forEach((a) => { delete ex[a]; });
    return Object.assign({}, save, { extras: ex });
  }
  function slimBackup(key) {
    const b = parse(key);
    if (!b || !b.save || b.noArt) return false;
    const had = ART.some((a) => b.save.extras && b.save.extras[a]);
    if (!had) return false;
    b.save = withoutArt(b.save); b.noArt = 1;
    return write(key, b);
  }
  /** Backup slots, oldest first. */
  function backupKeys() {
    const k = keys(), all = [];
    for (let i = 0; i < BACKUP_N; i++) {
      const b = parse(k.backup(i));
      if (b) all.push({ key: k.backup(i), at: +b.at || 0 });
    }
    return all.sort((a, b) => a.at - b.at).map((b) => b.key);
  }
  /** The real save comes first: make room step by step until it fits. */
  function writeMain(save) {
    const k = keys();
    if (write(k.pk, save)) return true;
    const old = backupKeys();
    for (const key of old) if (slimBackup(key) && write(k.pk, save)) return true;
    for (const key of old) { remove(key); if (write(k.pk, save)) return true; }
    if (parse(k.preMig)) { remove(k.preMig); if (write(k.pk, save)) return true; }
    return false;
  }

  /** A quiet game still gets a fresh backup every few minutes. */
  const BACKUP_EVERY = 180000;
  let lastAt = -1;
  function lastBackupAt() {
    if (lastAt < 0) {
      lastAt = 0;
      for (let i = 0; i < BACKUP_N; i++) { const b = parse(keys().backup(i)); if (b) lastAt = Math.max(lastAt, +b.at || 0); }
    }
    return lastAt;
  }

  function rotateBackup(saveSnapshot) {
    const k = keys();
    let meta = parse(k.backupMeta) || { next: 0, count: 0 };
    const i = meta.next % BACKUP_N;
    const entry = {
      at: Date.now(),
      revision: saveSnapshot.revision | 0,
      writerId: TAB_ID,
      save: saveSnapshot
    };
    for (let j = 0; j < BACKUP_N; j++) if (j !== i) slimBackup(k.backup(j));
    if (!write(k.backup(i), entry)) {
      entry.save = withoutArt(saveSnapshot); entry.noArt = 1;
      if (!write(k.backup(i), entry)) return;
    }
    meta.next = (i + 1) % BACKUP_N;
    lastAt = Date.now();
    meta.count = Math.min(BACKUP_N, (meta.count | 0) + 1);
    write(k.backupMeta, meta);
  }

  function listBackups() {
    const k = keys();
    const meta = parse(k.backupMeta) || { next: 0, count: 0 };
    const out = [];
    for (let i = 0; i < BACKUP_N; i++) {
      const b = parse(k.backup(i));
      if (b && b.save) {
        out.push({
          index: i,
          at: b.at,
          revision: b.revision | 0,
          writerId: b.writerId,
          flowerPoints: (b.save.extras && b.save.extras.flowerPoints) | 0,
          beds: (b.save.beds || []).filter(Boolean).length,
          ghSize: b.save.ghSize | 0
        });
      }
    }
    // pre-migration snapshot
    const pre = parse(k.preMig);
    if (pre && pre.save) {
      out.push({
        index: 'pre-migration',
        at: pre.at,
        revision: pre.revision | 0,
        writerId: pre.writerId || 'migration',
        flowerPoints: (pre.save.extras && pre.save.extras.flowerPoints) | 0,
        beds: (pre.save.beds || []).filter(Boolean).length,
        ghSize: pre.save.ghSize | 0,
        kind: 'pre-migration'
      });
    }
    out.sort((a, b) => (b.at | 0) - (a.at | 0));
    return out;
  }

  function readBackup(index) {
    const k = keys();
    if (index === 'pre-migration') {
      const pre = parse(k.preMig);
      return pre && pre.save ? pre.save : null;
    }
    const b = parse(k.backup(index | 0));
    return b && b.save ? b.save : null;
  }

  function savePreMigration(save) {
    write(keys().preMig, {
      at: Date.now(),
      revision: save.revision | 0,
      writerId: TAB_ID,
      save: JSON.parse(JSON.stringify(save))
    });
  }

  /**
   * Persist SAVE. Never uses flower-count richness gating.
   * Skips write if disk has a strictly newer revision from another tab.
   */
  function persist(save, reason, opts) {
    opts = opts || {};
    if (!save) return { ok: false, reason: 'no-save' };
    const k = keys();
    try {
      const disk = parse(k.pk);
      if (disk && !opts.force) {
        const diskRev = disk.revision | 0;
        const localRev = save.revision | 0;
        if (diskRev > localRev && disk.writerId && disk.writerId !== TAB_ID) {
          return { ok: false, reason: 'stale-tab', diskRev, localRev, disk };
        }
      }
      stamp(save, reason);
      if (!writeMain(save)) return { ok: false, reason: 'storage-full' };
      // Rotate recovery backup on meaningful gameplay events
      const important = /plant|water|grow|buy|harvest|undo|reset|migrate|backup|restore|interrupt/i.test(reason || '');
      const stale = !(Date.now() - lastBackupAt() < BACKUP_EVERY);
      if (important || stale || opts.backup) rotateBackup(JSON.parse(JSON.stringify(save)));
      return { ok: true, revision: save.revision | 0 };
    } catch (e) {
      return { ok: false, reason: 'err', error: String(e && e.message || e) };
    }
  }

  /** Newest good backup made since the last Start over, with the newest pictures put back. */
  function rescueFromBackups() {
    const k = keys(), tomb = parse(k.tombstone), since = (tomb && +tomb.at) || 0;
    const good = [];
    for (let i = 0; i < BACKUP_N; i++) {
      const b = parse(k.backup(i));
      if (b && b.save && typeof b.save === 'object' && (+b.at || 0) > since) good.push(b);
    }
    if (!good.length) return null;
    good.sort((a, b) => (b.at - a.at) || ((b.revision | 0) - (a.revision | 0)));
    const best = good[0].save;
    if (good[0].noArt) {
      const art = good.find((b) => !b.noArt && b.save.extras);
      if (art) {
        best.extras = best.extras || {};
        ART.forEach((a) => { if (art.save.extras[a]) best.extras[a] = art.save.extras[a]; });
      }
    }
    return best;
  }

  /**
   * Load authoritative birthday save, or import legacy exactly once.
   * Tombstone blocks legacy/backup auto-restore.
   */
  function loadInitial(migrateFn) {
    const k = keys();
    const tomb = hasTombstone();
    let v2 = parse(k.pk);

    if (v2 && typeof v2 === 'object') {
      // Birthday save exists → authoritative (even if lean). Never re-import legacy.
      if (!v2.legacyImported) v2.legacyImported = 1;
      const s = migrateFn(v2);
      s.legacyImported = 1;
      if (s.schemaVersion == null) s.schemaVersion = SCHEMA_VERSION;
      return { save: s, source: 'birthday.v2', importedLegacy: false };
    }

    // The save is there but cannot be read: bring back her newest good backup, never an empty garden
    let broken = null;
    try { broken = localStorage.getItem(k.pk); } catch (e) {}
    if (broken !== null) {
      const kept = rescueFromBackups();
      if (kept) {
        const s = migrateFn(kept);
        s.legacyImported = 1;
        if (s.schemaVersion == null) s.schemaVersion = SCHEMA_VERSION;
        persist(s, 'rescued', { force: true });
        return { save: s, source: 'rescued-backup', importedLegacy: false };
      }
    }

    if (tomb) {
      // Reset tombstone: fresh garden, no legacy resurrection
      const s = migrateFn(null);
      s.legacyImported = 1;
      s.resetTombstone = 1;
      s.schemaVersion = SCHEMA_VERSION;
      persist(s, 'boot-after-tombstone', { force: true });
      return { save: s, source: 'tombstone-fresh', importedLegacy: false };
    }

    // Import legacy exactly once
    let best = null;
    [PK_LEGACY].concat(PK_PRIOR).forEach((key) => {
      const raw = parse(key);
      if (!raw) return;
      if (!best) best = raw;
    });
    // Prefer richer-looking legacy only for first import selection among priors
    PK_PRIOR.forEach((key) => {
      const raw = parse(key);
      if (!raw) return;
      const beds = (raw.beds || []).filter(Boolean).length;
      const bestBeds = best ? (best.beds || []).filter(Boolean).length : -1;
      if (beds > bestBeds) best = raw;
    });

    if (best) {
      savePreMigration(best);
      const s = migrateFn(best);
      s.legacyImported = 1;
      s.schemaVersion = SCHEMA_VERSION;
      persist(s, 'legacy-import-once', { force: true, backup: true });
      return { save: s, source: 'legacy-import', importedLegacy: true };
    }

    const s = migrateFn(null);
    s.legacyImported = 1;
    s.schemaVersion = SCHEMA_VERSION;
    persist(s, 'fresh', { force: true });
    return { save: s, source: 'fresh', importedLegacy: false };
  }

  function adoptRemote(disk, migrateFn) {
    if (!disk) return null;
    const s = migrateFn(disk);
    if (onRemoteNewer) onRemoteNewer(s);
    return s;
  }

  function bindStorage() {
    window.addEventListener('storage', (ev) => {
      if (ignoreStorage) return;
      if (!ev || ev.key !== PK) return;
      let disk = null;
      try { disk = ev.newValue ? JSON.parse(ev.newValue) : null; } catch (e) { return; }
      if (!disk) return;
      if (disk.writerId === TAB_ID) return;
      if (onRemoteNewer) onRemoteNewer(disk);
    });
  }

  return {
    SCHEMA_VERSION, LAYOUT_VERSION, BACKUP_N, TAB_ID,
    configure, keys, parse, persist, stamp, loadInitial,
    hasTombstone, writeTombstone, rotateBackup, listBackups, readBackup,
    savePreMigration, bindStorage, adoptRemote, write, remove
  };
})();

window.HGSaveStore = HGSaveStore;
