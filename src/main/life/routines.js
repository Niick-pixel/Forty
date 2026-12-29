// Routines: small steps you run one after another. A whole routine is one tick on the day, and each run
// remembers how long it really took. The one that's running is on disk, so a restart never loses it.
const crypto = require('crypto');
const { addDays, isDate, keyOf, weekday } = require('../../shared/recurrence.js');
const { TIME } = require('./plans');

const text = (v, n, ask) => { const s = String(v ?? '').trim().slice(0, n); if (!s && ask) throw new Error(ask); return s; };
const ICONS = ['sun', 'moon', 'gauge', 'door', 'repeat', 'heart', 'list'];
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const SOON = 3; // runs before "usually" means something

class Routines {
  constructor(life, { now = Date.now } = {}) { Object.assign(this, { life, db: life.db, now }); }

  #q(sql) { return this.db.prepare(sql); }

  #today() { return keyOf(new Date(this.now())); }

  #row(id) { const r = this.#q('SELECT * FROM routines WHERE id = ? AND archived_at IS NULL').get(id); if (!r) throw new Error('That routine isn’t here any more.'); return r; }

  #clean(x) {
    const steps = (Array.isArray(x.steps) ? x.steps : []).slice(0, 30).map((s) => ({ title: text(s?.title, 120), min: Math.min(180, Math.max(1, Math.round(Number(s?.min)) || 5)) })).filter((s) => s.title);
    if (!steps.length) throw new Error('Add at least one step.');
    const days = [...new Set((Array.isArray(x.days) ? x.days : []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b); const at = TIME.test(x.at || '') ? x.at : null;
    if (x.remind && !at) throw new Error('Choose a time, so it knows when to remind you.');
    return { name: text(x.name, 80, 'What’s it called?'), icon: ICONS.includes(x.icon) ? x.icon : null, steps_json: JSON.stringify(steps), days_json: days.length && days.length < 7 ? JSON.stringify(days) : null, at, remind: x.remind ? 1 : 0 };
  }

  /** Adds one, or changes one (x.id). Returns its id. */
  save(x) {
    const r = this.#clean(x);
    if (x.id) { this.#row(x.id); this.#q('UPDATE routines SET name = ?, icon = ?, steps_json = ?, days_json = ?, at = ?, remind = ? WHERE id = ?').run(...Object.values(r), x.id); return x.id; }
    if (this.#q('SELECT count(*) n FROM routines WHERE archived_at IS NULL').get().n >= 12) throw new Error('Twelve routines is the limit.');
    const id = crypto.randomUUID(); const pos = this.#q('SELECT max(position) m FROM routines').get().m ?? 0;
    this.#q('INSERT INTO routines (id, name, icon, steps_json, days_json, at, remind, position, created_at, archived_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)').run(id, ...Object.values(r), pos + 1, this.now());
    return id;
  }

  /** Removing hides it; its runs stay, so it can come back whole. */
  remove(id, yes = true) { if (yes && this.life.getSetting('routine', null)?.id === id) this.life.setSetting('routine', null); this.#q('UPDATE routines SET archived_at = ? WHERE id = ?').run(yes ? this.now() : null, id); }

  /** All of them, with what today knows: is it due, was it done, and how long it usually takes. */
  list(day = this.#today()) {
    const dow = weekday(day);
    return this.#q('SELECT * FROM routines WHERE archived_at IS NULL ORDER BY at IS NULL, at, position').all().map((r) => {
      const steps = JSON.parse(r.steps_json); const days = r.days_json ? JSON.parse(r.days_json) : null;
      const runs = this.#q('SELECT date, ms FROM routine_runs WHERE routine_id = ? ORDER BY started_at DESC LIMIT 20').all(r.id); const real = runs.filter((x) => x.ms >= 30000).slice(0, 10).map((x) => x.ms / 60000);
      const today = this.#q('SELECT id, ms, ended_at FROM routine_runs WHERE routine_id = ? AND date = ? ORDER BY ended_at DESC LIMIT 1').get(r.id, day);
      return { id: r.id, name: r.name, icon: r.icon, steps, days, at: r.at, remind: Boolean(r.remind), min: steps.reduce((a, s) => a + s.min, 0), usual: real.length >= SOON ? Math.max(1, Math.round(median(real))) : null, last: real.slice(0, 7).map((x) => Math.round(x)).reverse(), runs: runs.length, due: !days || days.includes(dow), done: today ? { id: today.id, min: Math.round(today.ms / 60000), at: today.ended_at } : null };
    });
  }

  // --- running one

  /** { id, startedAt, step, stepAt, extra, log } plus what's needed to show it, or null. A run of another day is over. */
  current() {
    const c = this.life.getSetting('routine', null); if (!c) return null;
    const r = this.#q('SELECT * FROM routines WHERE id = ? AND archived_at IS NULL').get(c.id); if (!r || this.now() - c.stepAt > 6 * 3600000) return null;
    const steps = JSON.parse(r.steps_json); if (c.step >= steps.length) return null; // it was changed meanwhile
    return { ...c, name: r.name, steps, now: this.now() };
  }

  start(id) { this.#row(id); const now = this.now(); this.life.setSetting('routine', { id, startedAt: now, step: 0, stepAt: now, extra: 0, log: [] }); return this.current(); }

  more(min = 2) { const c = this.current(); if (!c) return null; this.#keep(c, { extra: Math.min(120, c.extra + Math.min(30, Math.max(1, Math.round(Number(min)) || 2))) }); return this.current(); }

  #keep(c, patch) { const { id, startedAt, step, stepAt, extra, log } = { ...c, ...patch }; this.life.setSetting('routine', { id, startedAt, step, stepAt, extra, log }); }

  /** The next step. After the last one the run is saved, as long as something was done. → { run } or { done, ms, name } */
  next(what) {
    const c = this.current(); if (!c) throw new Error('No routine is running.');
    const now = this.now(); const log = [...c.log, { title: c.steps[c.step].title, min: c.steps[c.step].min, ms: Math.max(0, now - c.stepAt), did: what !== 'skip' }];
    if (c.step + 1 < c.steps.length) { this.#keep(c, { step: c.step + 1, stepAt: now, extra: 0, log }); return { run: this.current() }; }
    return this.#finish(c, log);
  }

  #finish(c, log) {
    this.life.setSetting('routine', null); const did = log.filter((x) => x.did); if (!did.length) return { done: null, name: c.name };
    const id = crypto.randomUUID(); const ms = this.now() - c.startedAt;
    this.#q('INSERT INTO routine_runs (id, routine_id, date, started_at, ended_at, ms, steps_json) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, c.id, keyOf(new Date(c.startedAt)), c.startedAt, this.now(), ms, JSON.stringify(log));
    return { done: id, ms, name: c.name, steps: did.length, of: c.steps.length };
  }

  /** Stop early: what was done so far counts, if you say so. */
  stop({ keep = false } = {}) { const c = this.current(); if (!c || !keep) { this.life.setSetting('routine', null); return null; } return this.#finish(c, c.log); }

  removeRun(id) { this.#q('DELETE FROM routine_runs WHERE id = ?').run(id); }

  /** Ticked by hand on the day, without running it. Length unknown, so it never counts for "usually". */
  tick(id, day, on) {
    this.#row(id); if (!isDate(day)) throw new Error('That isn’t a date.');
    if (!on) this.#q('DELETE FROM routine_runs WHERE routine_id = ? AND date = ?').run(id, day);
    else if (!this.#q('SELECT 1 FROM routine_runs WHERE routine_id = ? AND date = ?').get(id, day)) this.#q('INSERT INTO routine_runs (id, routine_id, date, started_at, ended_at, ms, steps_json) VALUES (?, ?, ?, ?, ?, 0, ?)').run(crypto.randomUUID(), id, day, this.now(), this.now(), '[]');
  }

  /** How often each was done on each of the last days, for its row: { id: [bool × n] } */
  days(n, to = this.#today()) { const from = addDays(to, 1 - n); const out = {}; for (const r of this.#q('SELECT DISTINCT routine_id, date FROM routine_runs WHERE date BETWEEN ? AND ?').all(from, to)) (out[r.routine_id] ||= []).push(r.date); return out; }
}

module.exports = { Routines };
