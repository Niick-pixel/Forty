// Coming back after some days away: one card instead of a pile. You keep up to three plans, and the rest
// is let go: it stays on its day, unticked, and Forty stops bringing it up. Nothing is deleted.
const { addDays, daysBetween, keyOf } = require('../../shared/recurrence.js');

const AWAY = 3; // full days with nothing noted
const KEEP = 3;
const FAR = 90; // plans older than this aren't brought up

class Back {
  constructor(space) { this.space = space; this.before = null; }

  #get(k, d = null) { return this.space.life.getSetting(k, d); }

  #set(k, v) { this.space.life.setSetting(k, v); }

  /** The last day before today that you used Life. A dose doesn't count: the alarm asks for that one. */
  #lastDay(today) {
    const { db } = this.space.life; const midnight = new Date(this.space.now()).setHours(0, 0, 0, 0);
    const days = ['metrics', 'habit_log', 'daily_line', 'reading_log'].map((t) => db.prepare(`SELECT max(date) d FROM ${t} WHERE date < ?`).get(today).d);
    const at = [['plan_done', 'done_at'], ['plans', 'created_at'], ['list_items', 'created_at'], ['list_items', 'done_at'], ['focus_sessions', 'started_at'], ['notes', 'updated_at']].map(([t, c]) => db.prepare(`SELECT max(${c}) m FROM ${t} WHERE ${c} < ?`).get(midnight).m);
    return [...days, ...at.filter(Boolean).map((x) => keyOf(new Date(x)))].filter(Boolean).sort().at(-1) || null;
  }

  /** Old plans still open. What you let go of before stays let go. */
  left(today, days = FAR) {
    const from = [addDays(today, -days), this.#get('leftFrom', '')].sort().at(-1);
    return from < today ? this.space.plans.between(from, addDays(today, -1)).filter((p) => !p.doneAt && !p.repeats) : [];
  }

  /** What the card shows, or null. It asks once for each time away. */
  page(today = this.space.day.today()) {
    const last = this.#lastDay(today); if (!last) return null;
    const days = daysBetween(last, today) - 1; if (days < AWAY || this.#get('backDone') === last) return null;
    const open = this.left(today).reverse().map((p) => ({ id: p.id, date: p.date, title: p.title, on: p.on, time: p.time }));
    const off = this.space.day.off(); const from = addDays(last, 1); const to = addDays(today, -1); let rest = false; for (let d = from; d <= to; d = addDays(d, 1)) if (!off.has(d)) rest = true;
    const runs = rest && days <= 366 ? this.space.day.habits(last).filter((h) => h.run.n >= 2).map((h) => h.name) : [];
    return open.length || runs.length ? { last, days, from, to, open, runs } : null;
  }

  /** keep: ids of up to three plans for today. off: count the days away as days off, so runs go on. */
  answer({ keep = [], off = false }) {
    const today = this.space.day.today(); const p = this.page(today); if (!p) throw new Error('That was already answered.');
    const { plans, day } = this.space; const d = new Date(this.space.now()); const now = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const chosen = p.open.filter((x) => Array.isArray(keep) && keep.includes(x.id)).slice(0, KEEP);
    const before = { leftFrom: this.#get('leftFrom', ''), moved: [], off: [] };
    for (const x of chosen) { // an hour that has already passed today would ring at once, so it comes without one
      plans.edit(x.id, x.date, { date: today, fresh: true, ...(x.time && x.time <= now ? { time: null, annoy: 'quiet' } : {}) }, 'all'); before.moved.push(plans.last());
    }
    if (off === true && p.runs.length) before.off = day.addDaysOff(p.from, p.to, 'Away').added;
    this.#set('leftFrom', today); this.#set('backDone', p.last); this.before = before; this.space.touch();
    return { kept: chosen.length, rest: p.open.length - chosen.length };
  }

  undo() {
    const b = this.before; if (!b) throw new Error('That can’t be taken back any more.');
    for (const n of b.moved.reverse()) try { this.space.plans.undo(n); } catch { /* you changed that one since, so it stays as you left it */ }
    if (b.off.length) this.space.day.putBackDaysOff(b.off);
    this.#set('leftFrom', b.leftFrom); this.#set('backDone', null); this.before = null; this.space.touch();
  }
}

module.exports = { Back, AWAY, KEEP };
