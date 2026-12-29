// Focus sessions: one task, one timer. The running one is on disk, so closing the window, or a
// restart, never loses it; while the PC sleeps or Forty is closed it is paused.
const crypto = require('crypto');
const { keyOf, addDays } = require('../../shared/recurrence.js');

const KINDS = ['plan', 'list', 'top', 'task', 'project'];
const text = (v) => { const s = String(v ?? '').trim().slice(0, 200); if (!s) throw new Error('What will you work on?'); return s; };

class Focus {
  /** @param {{ now?, onTime?: (session) => void, complete?: (session) => void }} deps  onTime: the planned minutes are over */
  constructor(life, { now = Date.now, onTime = () => {}, complete = () => {} } = {}) { Object.assign(this, { life, db: life.db, now, onTime, complete }); this.#plan(); }

  #get() { return this.life.getSetting('focus', null); }

  #set(s) { this.life.setSetting('focus', s); this.#plan(); return this.current(); }

  current() { const s = this.#get(); return s ? { ...s, ms: this.#ms(s), at: this.now(), over: this.#ms(s) >= s.plannedMin * 60000 } : null; }

  #ms(s) { return s.banked + (s.runningSince ? Math.max(0, this.now() - s.runningSince) : 0); }

  start({ title, plannedMin = 25, kind = null, refId = null, refDate = null, rounds = 0 }) {
    if (this.#get()) throw new Error('A session is already running. Finish it first.');
    const min = Math.min(240, Math.max(1, Math.round(Number(plannedMin)) || 25));
    const known = KINDS.includes(kind);
    return this.#set({ id: crypto.randomUUID(), title: text(title), plannedMin: min, kind: known ? kind : null, refId: known ? String(refId ?? '').slice(0, 60) : null, refDate: known && refDate ? String(refDate).slice(0, 10) : null, startedAt: this.now(), runningSince: this.now(), banked: 0, told: false, ...(rounds > 1 && { round: 1, rounds: Math.min(12, Math.round(rounds)) }) });
  }

  /** How you like to work: minutes on, minutes off, how many rounds. */
  rounds() { return { work: 25, rest: 5, n: 4, ...this.life.getSetting('focusRounds', {}) }; }

  setRounds(x) { const c = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || d)); this.life.setSetting('focusRounds', { work: c(x.work, 5, 120, 25), rest: c(x.rest, 1, 60, 5), n: c(x.n, 1, 12, 4) }); }

  /** The time is up and it's a round: this part is saved, and the break or the next round begins. */
  next() {
    const s = this.#get(); if (!s?.round) return this.current(); const r = this.rounds();
    if (s.rest) return this.#set({ ...s, id: crypto.randomUUID(), rest: false, round: s.round + 1, plannedMin: s.workMin, startedAt: this.now(), runningSince: this.now(), banked: 0, told: false });
    const last = s.round >= s.rounds; this.finish(); if (last) return null;
    return this.#set({ ...s, id: crypto.randomUUID(), rest: true, workMin: s.plannedMin, plannedMin: r.rest, startedAt: this.now(), runningSince: this.now(), banked: 0, told: false });
  }

  /** Another task for the rounds that are left; kept from the break. */
  switchTo({ title, kind = null, refId = null, refDate = null }) { const s = this.#get(); if (!s) return null; const known = KINDS.includes(kind); return this.#set({ ...s, title: text(title), kind: known ? kind : null, refId: known ? String(refId ?? '').slice(0, 60) : null, refDate: known && refDate ? String(refDate).slice(0, 10) : null }); }

  pause() { const s = this.#get(); if (!s?.runningSince) return this.current(); return this.#set({ ...s, banked: this.#ms(s), runningSince: null }); }

  resume() { const s = this.#get(); if (!s || s.runningSince) return this.current(); return this.#set({ ...s, runningSince: this.now() }); }

  extend(min) { const s = this.#get(); if (!s) return null; return this.#set({ ...s, plannedMin: Math.min(480, s.plannedMin + Math.min(60, Math.max(1, Math.round(Number(min)) || 5))), told: false }); }

  /** Saves it. `done` also ticks the task. Under a minute isn't a session, unless the task got done. */
  finish({ done = false } = {}) {
    const s = this.#get(); if (!s) return null; if (s.rest) { this.#set(null); if (done) this.complete({ kind: s.kind, ref_id: s.refId, ref_date: s.refDate, title: s.title }); return null; } // a break isn't work
    const ms = this.#ms(s); const row = { id: s.id, date: keyOf(new Date(s.startedAt)), title: s.title, kind: s.kind, ref_id: s.refId, ref_date: s.refDate, planned_min: s.plannedMin, started_at: s.startedAt, ended_at: this.now(), ms: Math.round(ms), finished: done ? 1 : 0 };
    const keep = ms >= 60000 || done;
    if (keep) this.db.prepare('INSERT INTO focus_sessions (id, date, title, kind, ref_id, ref_date, planned_min, started_at, ended_at, ms, finished) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...Object.values(row));
    this.#set(null);
    if (done) this.complete(row);
    return keep ? row : null;
  }

  cancel() { this.#set(null); }

  remove(id) { const r = this.db.prepare('SELECT * FROM focus_sessions WHERE id = ?').get(id); this.db.prepare('DELETE FROM focus_sessions WHERE id = ?').run(id); return r ? { ...r } : null; }

  restore(r) { this.db.prepare('INSERT OR IGNORE INTO focus_sessions (id, date, title, kind, ref_id, ref_date, planned_min, started_at, ended_at, ms, finished) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(String(r.id).slice(0, 60), String(r.date).slice(0, 10), text(r.title), r.kind ?? null, r.ref_id ?? null, r.ref_date ?? null, Number(r.planned_min), Number(r.started_at), Number(r.ended_at), Number(r.ms), r.finished ? 1 : 0); }

  /** The page: what runs, today's sessions, two weeks of minutes, and how good your guesses are. */
  page() {
    const today = keyOf(new Date(this.now())); const from = addDays(today, -13);
    const rows = this.db.prepare('SELECT * FROM focus_sessions WHERE date >= ? ORDER BY started_at DESC').all(from).map((r) => ({ ...r }));
    const days = Array.from({ length: 14 }, (_, i) => { const d = addDays(from, i); return { date: d, min: Math.round(rows.filter((r) => r.date === d).reduce((a, r) => a + r.ms, 0) / 60000) }; });
    const judged = this.db.prepare('SELECT planned_min, ms FROM focus_sessions WHERE finished = 1 ORDER BY started_at DESC LIMIT 20').all();
    const month = this.db.prepare('SELECT * FROM focus_sessions WHERE date >= ?').all(addDays(today, -29)); const hours = Array(24).fill(0); const what = new Map();
    const project = this.db.prepare(`SELECT p.title FROM projects p WHERE p.id = ?1 AND ?2 = 'project' OR p.id = (SELECT project_id FROM project_tasks WHERE (?2 = 'task' AND id = ?1) OR (?2 = 'plan' AND plan_id = ?1))`);
    for (const r of month) { const h = new Date(r.started_at).getHours(); hours[h] += r.ms / 60000; const name = (r.kind && r.ref_id && project.get(r.ref_id, r.kind)?.title) || r.title; what.set(name, (what.get(name) || 0) + r.ms / 60000); }
    return { hours: hours.map(Math.round), what: [...what].map(([name, min]) => ({ name, min: Math.round(min) })).sort((a, b) => b.min - a.min).slice(0, 6), rounds: this.rounds(), today, current: this.current(), sessions: rows.filter((r) => r.date === today), days, guess: judged.length >= 5 ? judged.reduce((a, r) => a + r.ms / 60000 / r.planned_min, 0) / judged.length : null, judged: judged.length };
  }

  /** Hours, days and what it went to, for a month. */
  month(from, to) {
    const rows = this.db.prepare('SELECT * FROM focus_sessions WHERE date BETWEEN ? AND ?').all(from, to); const hours = Array(24).fill(0); for (const r of rows) hours[new Date(r.started_at).getHours()] += r.ms / 60000; const top = Math.max(...hours);
    return { min: Math.round(rows.reduce((a, r) => a + r.ms, 0) / 60000), sessions: rows.length, hours: hours.map(Math.round), hour: top > 0 ? hours.indexOf(top) : null };
  }

  /** One timer for the moment the planned minutes are over. */
  #plan() {
    clearTimeout(this.timer);
    const s = this.#get();
    if (!s?.runningSince || s.told) return;
    this.timer = setTimeout(() => {
      const cur = this.#get();
      if (!cur || cur.id !== s.id || !cur.runningSince || cur.told) return;
      if (cur.round && !cur.rest) { const was = this.current(); const then = this.next(); this.onTime({ ...was, then: then ? 'break' : 'over', restMin: then?.plannedMin || 0 }); return; } // a round: saved, and the break begins by itself. The next round waits for you
      this.life.setSetting('focus', { ...cur, told: true });
      this.onTime(this.current());
    }, Math.min(2 ** 31 - 1, Math.max(0, s.plannedMin * 60000 - this.#ms(s))));
    this.timer.unref?.();
  }

  stop() { try { this.pause(); } catch { /* the database may be gone */ } clearTimeout(this.timer); }
}

module.exports = { Focus };
