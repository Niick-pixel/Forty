// The same data on several computers, through a folder that something else keeps in step (OneDrive, or any other).
//
// The databases never go into that folder: a cloud folder copying a database that's in use damages it. Each
// computer keeps its own fast copy, notices what changed in it, and puts only its changes in the folder.
//
// Four rules decide everything:
//   1. An entry is one row, one setting or one card. The newest change wins, on every computer the same way.
//   2. If two computers changed the same thing without knowing about each other, what lost is kept (Older versions).
//   3. What disappears by accident isn't a deletion. When a lot is gone at once, nothing is shared until you answer.
//   4. Nothing here may get in the way: no folder, a slow one or a damaged file only means waiting.
//
// core knows nothing about Life, Work or Mind. They come as parts (life/shared.js, gym/shared.js):
//   { name, version?, token(), read(ctx) → Map(key → JSON), apply(list, ctx) → keys that had to wait,
//     merge?(key, mine, theirs) → JSON, keeps?(key): never deleted, quiet?(key): no older version, join?(incoming, ctx), label(key, value) }
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { SyncState, hash, OLDER } = require('./state');
const { Folder, settle } = require('./folder');

const EVERY = 10 * 1000;
const MANY = 50; const SHARE = 0.2; // more than this many and more than this share gone at once: ask
const REBASE = 400; // changes since the last complete file, before the next one
const SAME = Symbol('as it was'); // a part can say this instead of reading something big again
const TRIES = 30; // for a file that can't be read, before it's left out

const newer = (a, b) => a.t - b.t || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
/** Everything the old one had is still the same; the new one only knows more (a new column after an update). */
const onlyMore = (was, is) => { try { const a = JSON.parse(was); const b = JSON.parse(is); return a && b && typeof a === 'object' && !Array.isArray(a) && Object.keys(a).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k])); } catch { return false; } };

class Sync {
  /**
   * @param {{ dir: string, parts: object[], app: string, schema: number, now?: () => number, host?: string,
   *   before?: () => void, applied?: (names: Set<string>) => void, changed?: () => void, ready?: () => string|null }} deps
   *   before: make a backup · applied: other computers changed something · ready: why it can't run now, or null
   */
  constructor({ dir, parts, app, schema, now = Date.now, host = os.hostname(), before = () => {}, applied = () => {}, changed = () => {}, ready = () => null, slow }) {
    Object.assign(this, { dir, parts, app, schema, now, host, before, applied, changed, ready, slow });
    this.state = new SyncState(dir);
    // a copied data folder on another computer is another computer
    if (!this.state.get('me') || this.state.get('host') !== host) { this.state.tx(() => { this.state.set('me', crypto.randomBytes(8).toString('hex')); this.state.set('host', host); this.state.set('seen', null); this.state.set('base', null); }); }
    this.me = this.state.get('me');
    this.clock = 0; for (const e of this.state.map.values()) if (e.t > this.clock) this.clock = e.t;
    this.tokens = {}; this.tries = {}; this.last = null; this.problem = null; this.question = null; this.waiting = null; this.newerApp = null;
    this.use(this.state.get('folder'));
  }

  get on() { return Boolean(this.folder); }

  use(dir) { this.folder = dir ? new Folder(dir, this.me, { slow: this.slow }) : null; }

  // --- turning it on and off

  /** Starts sharing through this folder, or moves to another one. Nothing here is replaced without a backup. */
  start(picked) {
    const target = settle(path.resolve(picked)); const own = path.resolve(this.dir);
    if (target === own || target.startsWith(own + path.sep) || own.startsWith(target + path.sep)) throw new Error('That’s where Forty keeps its own files. Choose another folder.');
    try { fs.mkdirSync(target, { recursive: true }); const t = path.join(target, '~test.tmp'); fs.writeFileSync(t, ''); fs.rmSync(t); } catch (err) { throw new Error(`Forty can’t write in that folder (${err.code || err.message}).`); }
    this.before();
    this.state.tx(() => { for (const k of ['seen', 'base', 'joined', 'heard']) this.state.set(k, null); this.state.set('folder', target); });
    this.use(target); this.tries = {}; this.last = null; this.problem = null;
    return target;
  }

  stop() { this.state.tx(() => { for (const k of ['folder', 'seen', 'base', 'joined', 'heard']) this.state.set(k, null); }); this.use(null); this.question = null; this.problem = null; this.waiting = null; }

  run() { this.timer = setInterval(() => this.tick(), EVERY); this.timer.unref?.(); return this.tick(); }

  /** Something changed here: don't wait for the next round. */
  soon(ms = 1500) { if (!this.on || this.early) return; this.early = setTimeout(() => { this.early = null; this.tick(); }, ms); this.early.unref?.(); }

  close() {
    clearInterval(this.timer); clearTimeout(this.early);
    if (this.on && this.state.get('joined') && !this.problem && !this.waiting && !this.busy && !this.ready()) {
      try { if (this.scan()) { const out = this.#mine(); if (out.length) { const n = (this.state.get('n') || 0) + 1; this.state.set('n', n); this.folder.writeNow('new', n, this.#head(), out); this.state.sent(out, n); } } } catch (err) { console.error('sync at quitting:', err.message); }
    }
    this.closed = true; this.state.close();
  }

  // --- what changed here

  #ctx(part) {
    const p = `${part.name}/`;
    return {
      me: this.me, same: SAME, knows: (k) => { const e = this.state.map.get(p + k); return Boolean(e && e.h !== null); },
      under: (prefix) => this.state.under(p + prefix).map(([k, v]) => [k.slice(p.length), v]), forget: (k) => this.state.drop(p + k),
      stamp: (k) => { const e = this.state.map.get(p + k); return e ? { t: e.t, d: e.d } : null; },
    };
  }

  #stamp() { return { t: this.#tock(), d: this.me }; }

  #tock() { this.clock = Math.max(this.now(), this.clock + 1); return this.clock; }

  /**
   * Compares the real data with what's known and notes the differences as changes of this computer.
   * @param {{ mode?: 'heal', sure?: boolean }} o  sure: also when a lot is gone
   * @returns {boolean} false when it stopped to ask
   */
  scan({ sure = false, stamp = null, force = false } = {}) {
    const work = []; let gone = 0; let all = 0;
    for (const part of this.parts) {
      const token = part.token(); if (!force && !sure && token !== null && this.tokens[part.name] === token) continue;
      const p = `${part.name}/`; const now = part.read(this.#ctx(part)); const grown = part.version !== undefined && this.state.get(`version:${part.name}`) !== part.version;
      for (const [k0, v] of now) {
        const k = p + k0; const e = this.state.map.get(k);
        if (v === SAME || e?.held) continue;
        if (e && e.h === hash(v)) continue;
        if (e && e.h !== null && grown && onlyMore(this.state.value(k), v)) work.push({ k, v, as: e });
        else work.push({ k, v, e });
      }
      for (const [k, e] of this.state.map) {
        if (!k.startsWith(p) || e.h === null || e.held) continue;
        all++; if (now.has(k.slice(p.length))) continue;
        if (part.keeps?.(k.slice(p.length))) { work.push({ k, back: part }); continue; }
        gone++; work.push({ k, v: null, e });
      }
      work.push({ part, token });
    }
    if (!sure && gone > MANY && gone > all * SHARE) { this.question = { gone }; return false; }
    this.question = null;
    const back = new Map(); let any = false;
    this.state.tx(() => {
      for (const w of work) {
        if (w.part) { this.tokens[w.part.name] = w.token; if (w.part.version !== undefined) this.state.set(`version:${w.part.name}`, w.part.version); continue; }
        if (w.back) { back.set(w.back, [...(back.get(w.back) || []), { k: w.k.slice(w.back.name.length + 1), v: this.state.value(w.k) }]); continue; }
        if (w.as) { this.state.put(w.k, w.v, { ...w.as, h: undefined }); continue; }
        const e = w.e; any = true;
        this.state.put(w.k, w.v, { t: stamp ?? this.#tock(), d: this.me, bt: e ? (e.d === this.me ? e.bt : e.t) : null, bd: e ? (e.d === this.me ? e.bd : e.d) : null });
      }
    });
    for (const [part, list] of back) { part.apply(list, this.#ctx(part)); this.tokens[part.name] = part.token(); }
    this.found = any;
    return true;
  }

  /** After a damaged file: what's known goes back in place, and the damage isn't shared. */
  heal(names) {
    let n = 0;
    for (const part of this.parts) {
      if (!names.includes(part.name)) continue;
      const now = part.read(this.#ctx(part)); const p = `${part.name}/`; const list = [];
      for (const [k, e] of this.state.map) if (k.startsWith(p) && !e.held) { const v = now.get(k.slice(p.length)); if (v !== SAME && (v === undefined ? e.h !== null : hash(v) !== e.h)) list.push({ k: k.slice(p.length), v: e.h === null ? null : this.state.value(k) }); }
      if (list.length) { part.apply(list, this.#ctx(part)); n += list.length; }
    }
    this.question = null; return n;
  }

  /** The answer to "a lot is gone": 'back' puts it back, 'gone' says it was you. */
  answer(what) {
    if (!this.question) return;
    if (what === 'back') { this.heal(this.parts.map((x) => x.name)); this.applied(new Set(this.parts.map((x) => x.name))); } else this.scan({ sure: true });
    this.question = null; this.changed(); this.soon(50);
  }

  /** At start-up, before anything else: a restored backup is what you want everywhere, a damaged file isn't. */
  begin({ restored = false, damaged = [] } = {}) {
    if (!this.on || !this.state.map.size || this.ready()) return;
    if (damaged.length) this.heal(damaged); if (restored) this.scan({ sure: true });
  }

  // --- the round: look here, look there, put them together, write

  tick() {
    if (!this.on || this.closed) return Promise.resolve();
    this.busy ??= this.#round().catch((err) => { if (!this.closed) this.#trouble(err); }).finally(() => { this.busy = null; if (!this.closed) this.#say(); });
    return this.busy;
  }

  #trouble(err) {
    if (['ENOENT', 'ENOTDIR', 'ENODEV', 'EHOSTUNREACH', 'ENETUNREACH'].includes(err.code)) this.problem = { kind: 'away' };
    else if (err.code === 'ESLOW') this.problem = { kind: 'slow' };
    else { this.problem = { kind: 'error', detail: err.code || err.message }; console.error('sync:', err); }
  }

  #say() { const s = JSON.stringify({ ...this.status(), at: null }); if (s !== this.said) { this.said = s; this.changed(); } }

  async #round() {
    const why = this.ready(); if (why) { this.problem = { kind: 'error', detail: why }; return; }
    const folder = this.folder; const joined = this.state.get('joined');
    if (joined && !this.scan()) return;
    if (!fs.existsSync(folder.dir)) throw Object.assign(new Error('no folder'), { code: 'ENOENT' });
    const got = await this.#fetch(folder); if (this.closed || folder !== this.folder) return;
    if (!joined) {
      if (this.waiting || this.newerApp) { this.problem = null; return; } // not everything has arrived: don't pretend to be the first
      this.#join(got);
    } else if (got.files.length) { if (!this.scan()) return; this.#merge(got); }
    await this.#publish(folder);
    this.problem = null; this.last = this.now();
  }

  /** Reads what's new in the parts of the other computers. */
  async #fetch(folder) {
    const seen = this.state.get('seen', {}); const pcs = this.state.get('pcs', {}); const files = []; let waiting = 0; this.newerApp = null; this.gone = true;
    for (const c of await folder.list()) {
      if (c.pc === this.me) { this.gone = !c.all.length; continue; }
      const was = seen[c.pc] || { all: 0, new: 0 };
      for (const kind of ['all', 'new']) {
        for (const n of c[kind]) {
          if (n <= was[kind]) break;
          const id = `${c.pc}/${kind}/${n}`; if (this.tries[id] >= TRIES) continue;
          try {
            const f = await folder.read(c.pc, kind, n);
            pcs[c.pc] = { name: String(f.head.name || 'Another computer').slice(0, 60), at: Math.max(Number(f.head.at) || 0, pcs[c.pc]?.at || 0), app: String(f.head.app || '').slice(0, 20) };
            if (f.newer || f.head.schema > this.schema) { this.newerApp = pcs[c.pc].name; continue; }
            files.push({ pc: c.pc, kind, n, entries: f.entries }); break; // the newest one is enough
          } catch (err) {
            if (this.closed || folder !== this.folder) return { files: [], pcs };
            waiting++; if (err.code === 'ESLOW') break;
            if (!err.code || err.code.startsWith('Z_')) this.tries[id] = (this.tries[id] || 0) + 1; // half a file, or a damaged one
          }
        }
      }
    }
    this.waiting = waiting || null;
    return { files, pcs };
  }

  /** The first time: what's in the folder comes before what only this computer thought. */
  #join(got) {
    const others = got.files.some((f) => f.entries.length);
    const fresh = !this.state.map.size; // a second time, what changed since the last one is known, and counts
    if (!this.scan({ sure: fresh, stamp: others && fresh ? 1 : null, force: true })) return;
    if (others) this.#merge(got, true); else this.#seen(got);
    this.state.set('joined', this.now());
  }

  #seen(got) {
    const seen = this.state.get('seen', {}); const heard = this.state.get('heard', {});
    for (const f of got.files) { (seen[f.pc] ??= { all: 0, new: 0 })[f.kind] = f.n; for (const e of f.entries) if (e.d === f.pc && e.t > (heard[f.pc] || 0)) heard[f.pc] = e.t; }
    this.state.set('seen', seen); this.state.set('heard', heard); this.state.set('pcs', got.pcs);
  }

  #merge(got, first = false) {
    const best = new Map(); for (const f of got.files) for (const e of f.entries) { const b = best.get(e.k); if (!b || newer(e, b) > 0) best.set(e.k, e); if (e.t > this.clock) this.clock = e.t; }
    const heard = this.state.get('heard', {}); const stamp = () => this.#stamp(); const touched = new Set();
    if (first) for (const part of this.parts) part.join?.(new Map([...best].filter(([k, e]) => k.startsWith(`${part.name}/`) && e.v !== null).map(([k, e]) => [k.slice(part.name.length + 1), e.v])), this.#ctx(part));
    for (const part of this.parts) {
      const p = `${part.name}/`; const list = [];
      this.state.tx(() => {
        for (const [k, inc] of best) {
          if (!k.startsWith(p)) continue;
          const cur = this.state.map.get(k); const k0 = k.slice(p.length); const order = cur ? newer(inc, cur) : 1;
          if (order === 0) continue;
          const same = cur && cur.h === hash(inc.v) && !cur.held;
          if (same) { if (order > 0) this.state.put(k, inc.v, inc); continue; }
          let v = inc.v; const mine = cur && cur.h !== null ? this.state.value(k) : null;
          const knew = !cur || cur.d === inc.d || (order > 0 ? inc.bt === cur.t && inc.bd === cur.d : (cur.bt === inc.t && cur.bd === inc.d) || inc.t <= (heard[inc.d] || 0));
          const both = mine !== null && v !== null && !cur.held && part.merge?.(k0, mine, v);
          if (both) {
            if (hash(both) === cur.h) { if (order > 0) this.state.put(k, both, { t: this.#tock(), d: this.me, bt: inc.t, bd: inc.d }); continue; }
            if (hash(both) !== hash(v)) { this.state.put(k, both, { t: this.#tock(), d: this.me, bt: inc.t, bd: inc.d }); list.push({ k: k0, v: both }); continue; }
            if (order < 0) { this.state.put(k, both, { t: this.#tock(), d: this.me, bt: inc.t, bd: inc.d }); list.push({ k: k0, v: both }); continue; }
          } else if (!knew && !part.quiet?.(k0)) { if (order > 0) this.state.keep(k, mine, cur.t, cur.d, stamp); else this.state.keep(k, v, inc.t, inc.d, stamp); }
          if (order < 0) continue;
          this.state.put(k, v, inc); list.push({ k: k0, v });
        }
        // what was waiting for something gets another chance
        if (list.length) for (const [k, e] of this.state.map) if (e.held && k.startsWith(p) && !list.some((x) => p + x.k === k)) list.push({ k: k.slice(p.length), v: e.h === null ? null : this.state.value(k) });
      });
      if (!list.length) continue;
      const held = new Set(part.apply(list, this.#ctx(part)) || []); touched.add(part.name);
      this.state.tx(() => { for (const { k } of list) { const e = this.state.map.get(p + k); if (e && Boolean(e.held) !== held.has(k)) this.state.put(p + k, e.h === null ? null : this.state.value(p + k), { ...e, held: held.has(k) ? 1 : 0 }); } });
    }
    this.state.tx(() => { for (const [k, inc] of best) if (k.startsWith(OLDER)) { const cur = this.state.map.get(k); if (!cur || newer(inc, cur) > 0) this.state.put(k, inc.v, inc); } });
    this.#seen(got);
    if (touched.size) { this.tokens = {}; this.scan({ sure: true }); this.applied(touched); } // what putting it in place changed on the way
  }

  #head() { return { schema: this.schema, app: this.app, name: this.host, at: this.now() }; }

  /** What changed on this computer since its last complete file. */
  #mine() {
    const base = this.state.get('base') || 0; let fresh = false; const out = [];
    for (const [k, e] of this.state.map) if (e.d === this.me && (e.s === 0 || e.s > base)) { if (e.s === 0) fresh = true; out.push({ k, t: e.t, d: e.d, bt: e.bt, bd: e.bd }); }
    if (!fresh) return [];
    for (const e of out) e.v = this.state.value(e.k);
    return out;
  }

  async #publish(folder) {
    const base = this.state.get('base'); const n = (this.state.get('n') || 0) + 1;
    const mine = base && !this.gone ? this.#mine() : null; // no complete file yet, or someone emptied the folder
    if (mine && !mine.length) return;
    this.state.set('n', n);
    if (mine && mine.length <= Math.max(REBASE, this.state.map.size / 5)) {
      await folder.write('new', n, this.#head(), mine); if (this.closed) return;
      this.state.sent(mine, n); await folder.tidy(base, n).catch(() => {}); return;
    }
    const all = [...this.state.all()].map(({ k, v, t, d, bt, bd }) => ({ k, v, t, d, bt, bd }));
    await folder.write('all', n, this.#head(), all); if (this.closed || folder !== this.folder) return;
    this.state.sent(all.filter((e) => e.d === this.me), n); this.state.set('base', n); await folder.tidy(n, n).catch(() => {});
  }

  // --- what the page shows

  status() {
    const pcs = this.state.get('pcs', {});
    return {
      on: this.on, folder: this.folder?.dir || null, me: this.host, joined: Boolean(this.state.get('joined')), at: this.last, waiting: this.waiting, problem: this.problem, newerApp: this.newerApp, question: this.question,
      pcs: this.on ? Object.entries(pcs).map(([id, p]) => ({ id, ...p })).sort((a, b) => b.at - a.at) : [], older: this.state.olderCount(),
    };
  }

  older() {
    const pcs = this.state.get('pcs', {});
    return this.state.older().map((o) => {
      const part = this.parts.find((p) => o.k.startsWith(`${p.name}/`)); let what = null; try { what = part?.label(o.k.slice(part.name.length + 1), JSON.parse(o.v)); } catch { /* shown without a name */ }
      return { id: o.id, what: what?.what || 'Entry', name: what?.name || '', detail: what?.detail || '', at: o.t > 1e12 ? o.t : null, pc: o.d === this.me ? null : pcs[o.d]?.name || 'another computer' };
    });
  }

  /** Puts an older version back. That's a change like any other, so it reaches every computer. */
  bring(id) {
    const o = this.state.older().find((x) => x.id === id); const part = o && this.parts.find((p) => o.k.startsWith(`${p.name}/`)); if (!part) throw new Error('That version isn’t here any more.');
    if (!this.scan()) throw new Error('First answer the question above.');
    const k = o.k.slice(part.name.length + 1); const e = this.state.map.get(o.k); const now = e && e.h !== null ? this.state.value(o.k) : null;
    if ((part.apply([{ k, v: o.v }], this.#ctx(part)) || []).length) throw new Error('What this belonged to isn’t there any more.');
    this.state.tx(() => { const stamp = () => this.#stamp(); this.state.dropOlder(id, stamp); if (now !== null) this.state.keep(o.k, now, e.t, e.d, stamp); });
    this.tokens = {}; this.scan({ sure: true }); this.applied(new Set([part.name])); this.soon(50);
  }
}

module.exports = { Sync, SAME };
