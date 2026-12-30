// What this computer knows about every shared entry: its value, when it last changed and on which computer.
// Kept in sync.db next to life.db, on this computer only. It isn't in backups: after a restore, what was
// restored simply counts as changed. Losing the file loses nothing but that knowledge.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const FILE = 'sync.db';
const KEEP = 500; const OLDER = 'older/'; // older versions
const hash = (v) => (v === null ? null : crypto.createHash('sha1').update(v).digest('base64'));

const SCHEMA = `
PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT) STRICT;
CREATE TABLE IF NOT EXISTS state (
  k TEXT PRIMARY KEY, v TEXT,               -- null: deleted
  t INTEGER NOT NULL, d TEXT NOT NULL,      -- when it changed, and where
  bt INTEGER, bd TEXT,                      -- the version of another computer that it replaced
  s INTEGER NOT NULL DEFAULT 0,             -- 0: not in the folder yet; otherwise the file it first went out with
  held INTEGER NOT NULL DEFAULT 0           -- can't be put in place yet, e.g. what it belongs to hasn't arrived
) STRICT, WITHOUT ROWID;
`;

class SyncState {
  constructor(dir) {
    this.file = path.join(dir, FILE);
    try { this.#open(); } catch (err) {
      try { this.db?.close(); } catch { /* never opened */ }
      if (![11, 26].includes((err.errcode ?? 0) & 0xff)) throw err;
      for (const x of ['', '-wal', '-shm']) fs.rmSync(this.file + x, { force: true });
      this.#open();
    }
  }

  #open() {
    this.db = new DatabaseSync(this.file); this.db.exec(SCHEMA);
    this.map = new Map(); // k → { h, t, d, bt, bd, s, held }; the values stay on disk
    for (const r of this.db.prepare('SELECT * FROM state').iterate()) this.map.set(r.k, { h: hash(r.v), t: r.t, d: r.d, bt: r.bt, bd: r.bd, s: r.s, held: r.held });
    this.q = {
      put: this.db.prepare('INSERT INTO state (k, v, t, d, bt, bd, s, held) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, t = excluded.t, d = excluded.d, bt = excluded.bt, bd = excluded.bd, s = excluded.s, held = excluded.held'),
      value: this.db.prepare('SELECT v FROM state WHERE k = ?'), drop: this.db.prepare('DELETE FROM state WHERE k = ?'), sent: this.db.prepare('UPDATE state SET s = ? WHERE k = ? AND t = ? AND d = ?'),
    };
  }

  close() { try { this.db.close(); } catch { /* already closed */ } }

  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (err) { this.db.exec('ROLLBACK'); this.close(); this.#open(); throw err; }
  }

  get(k, fallback = null) { const r = this.db.prepare('SELECT v FROM meta WHERE k = ?').get(k); return r ? JSON.parse(r.v) : fallback; }

  set(k, v) { if (v === undefined || v === null) this.db.prepare('DELETE FROM meta WHERE k = ?').run(k); else this.db.prepare('INSERT INTO meta VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, JSON.stringify(v)); }

  value(k) { return this.q.value.get(k)?.v ?? null; }

  /** [key, value] of everything that starts with this and still exists. */
  under(prefix) { return this.db.prepare('SELECT k, v FROM state WHERE k >= ? AND k < ? AND v IS NOT NULL').all(prefix, `${prefix}\uffff`).map((r) => [r.k, r.v]); }

  put(k, v, { t, d, bt = null, bd = null, s = 0, held = 0 }) { this.q.put.run(k, v, t, d, bt, bd, s, held); this.map.set(k, { h: hash(v), t, d, bt, bd, s, held }); }

  drop(k) { this.q.drop.run(k); this.map.delete(k); }

  /** Went out with file s, unless it changed again since. */
  sent(list, s) { this.tx(() => { for (const e of list) { this.q.sent.run(s, e.k, e.t, e.d); const m = this.map.get(e.k); if (m && m.t === e.t && m.d === e.d) m.s = s; } }); }

  *all() { yield* this.db.prepare('SELECT * FROM state').iterate(); }

  // --- older versions: what lost when two computers changed the same thing. They're entries like any other
  // ("older/<when>/<where>/<key>"), so every computer can show them and put them back.

  keep(k, v, t, d, stamp) {
    const id = `${OLDER}${t}/${d}/${k}`; if (v === null || this.map.has(id)) return;
    this.put(id, v, stamp());
    const all = this.older(); for (const o of all.slice(KEEP)) this.dropOlder(o.id, stamp);
  }

  /** The newest first. */
  older() { return this.under(OLDER).map(([id, v]) => { const [, t, d, ...k] = id.split('/'); return { id, v, t: Number(t), d, k: k.join('/') }; }).sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1)); }

  olderCount() { let n = 0; for (const [k, e] of this.map) if (e.h !== null && k.startsWith(OLDER)) n++; return n; }

  dropOlder(id, stamp) { this.put(id, null, stamp()); }
}

module.exports = { SyncState, hash, FILE, OLDER };
