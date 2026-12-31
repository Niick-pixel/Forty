// The path of a goal: steps by month, smaller steps by week. A week's step can be sent to a day as a
// plan; finishing that plan finishes the step.
const crypto = require('crypto');
const { isDate, weekStart, keyOf } = require('../../shared/recurrence.js');
const { MONTH, progress, splitAmount, monthsLeft, weeksOf } = require('../../shared/goal-path.js');

const text = (v) => { const s = String(v ?? '').trim().slice(0, 200); if (!s) throw new Error('What’s the step?'); return s; };
const COLS = 'id, goal_id, parent_id, period, title, done_at, plan_id, plan_date, position';

class Goals {
  constructor(life, plans, { now = Date.now } = {}) { Object.assign(this, { life, db: life.db, plans, now }); }

  #q(sql) { return this.db.prepare(sql); }

  #goal(id) { const g = this.#q('SELECT * FROM goals WHERE id = ?').get(id); if (!g) throw new Error('That goal isn’t here any more.'); return { ...g }; }

  steps(goalId) {
    return this.#q(`SELECT s.*, p.deleted_at AS gone, p.id AS there, (SELECT done_at FROM plan_done d WHERE d.plan_id = s.plan_id AND d.date = p.start_date) AS plan_done, p.start_date AS plan_on
      FROM goal_steps s LEFT JOIN plans p ON p.id = s.plan_id WHERE s.goal_id = ? ORDER BY s.period, s.position`).all(goalId)
      .map((r) => { const linked = Boolean(r.plan_id && r.there && r.gone === null); return { id: r.id, parentId: r.parent_id, period: r.period, title: r.title, done: Boolean(r.done_at || (linked && r.plan_done)), planned: linked ? r.plan_on : null }; });
  }

  path(id) { const goal = this.#goal(id); const steps = this.steps(id); return { goal, steps, ...progress(steps), number: this.number(id), sources: this.sources() }; }

  /** Every goal of a year with its progress, for Home and the Year page. */
  /** The next few stops of a path, for its card. */
  #ahead(id) { const xs = this.steps(id); const kids = new Set(xs.map((x) => x.parentId).filter(Boolean)); const when = (x) => (x.period.length === 7 ? `${x.period}-99` : x.period); return xs.filter((x) => !x.done && !kids.has(x.id)).sort((a, b) => when(a).localeCompare(when(b))).slice(0, 4).map((x) => ({ id: x.id, title: x.title, period: x.period })); }

  shares(year) { return Object.fromEntries(this.#q('SELECT id FROM goals WHERE year = ?').all(Number(year)).map((g) => [g.id, { ...progress(this.steps(g.id)), number: this.number(g.id), ahead: this.#ahead(g.id) }])); }

  add(goalId, { title, period, parentId = null }) {
    this.#goal(goalId);
    const parent = parentId ? this.#q('SELECT * FROM goal_steps WHERE id = ? AND goal_id = ?').get(parentId, goalId) : null;
    if (parentId && (!parent || parent.parent_id)) throw new Error('Weeks go inside a month.');
    if (parent ? !(isDate(period) && weekStart(period) === period) : !MONTH.test(period)) throw new Error('That isn’t a month or a week.');
    if (this.#q('SELECT count(*) n FROM goal_steps WHERE goal_id = ?').get(goalId).n >= 200) throw new Error('That’s a lot of steps. Finish or remove some first.');
    const id = crypto.randomUUID();
    const pos = this.#q('SELECT max(position) m FROM goal_steps WHERE goal_id = ?').get(goalId).m ?? 0;
    this.#q(`INSERT INTO goal_steps (${COLS}) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?)`).run(id, goalId, parentId, period, text(title), pos + 1);
    return id;
  }

  // --- a goal with a number: 24 books, 500 km, 2,000 saved

  /** Where a number can come from. A tracker of yours is 't:ID', a habit with a number 'h:ID'; by hand you add to it yourself. */
  sources() {
    return [['hand', 'I add it myself'], ['books', 'Books I finish'], ['pages', 'Pages I read'], ['move', 'Minutes I move'], ['focus', 'Hours I focus'],
      ...this.#q('SELECT id, name FROM trackers WHERE archived_at IS NULL AND kind = \'number\' ORDER BY position').all().map((t) => [`t:${t.id}`, `${t.name}, added up`]),
      ...this.#q('SELECT id, name FROM trackers WHERE archived_at IS NULL AND kind = \'number\' ORDER BY position').all().map((t) => [`l:${t.id}`, `${t.name}, the last one`]),
      ...this.#q("SELECT id, name FROM habits WHERE archived_at IS NULL AND kind = 'number' ORDER BY position").all().map((x) => [`h:${x.id}`, x.name])];
  }

  setNumber(goalId, x) {
    this.#goal(goalId); if (!x) { this.#q('DELETE FROM goal_numbers WHERE goal_id = ?').run(goalId); return; }
    const target = Number(x.target); const start = Number(x.start) || 0; if (!Number.isFinite(target) || target === start || Math.abs(target) > 1e9) throw new Error('Which number do you want to reach?');
    const source = this.sources().some(([k]) => k === x.source) ? x.source : 'hand';
    this.#q('INSERT INTO goal_numbers VALUES (?, ?, ?, ?, ?) ON CONFLICT(goal_id) DO UPDATE SET target = excluded.target, unit = excluded.unit, source = excluded.source, start = excluded.start').run(goalId, target, String(x.unit ?? '').trim().slice(0, 20) || null, source, start);
  }

  addNumber(goalId, value, on) { const v = Number(value); if (!Number.isFinite(v) || !v) throw new Error('How much?'); const id = crypto.randomUUID(); this.#q('INSERT INTO goal_log VALUES (?, ?, ?, ?)').run(id, goalId, isDate(on) ? on : keyOf(new Date(this.now())), v); return id; }

  removeNumber(id) { const r = this.#q('SELECT * FROM goal_log WHERE id = ?').get(id); this.#q('DELETE FROM goal_log WHERE id = ?').run(id); return r ? { ...r } : null; }

  /** The number of a goal so far: { target, unit, source, start, now, points: [[date, total]] } by day in its year, or null. */
  number(goalId) {
    const n = this.#q('SELECT * FROM goal_numbers WHERE goal_id = ?').get(goalId); if (!n) return null; const y = this.#goal(goalId).year; const [a, b] = [`${y}-01-01`, `${y}-12-31`]; const [k, ref] = n.source.split(/:(.*)/s);
    const sql = { hand: ['SELECT date d, sum(value) v FROM goal_log WHERE goal_id = ? AND date BETWEEN ? AND ? GROUP BY date ORDER BY date', goalId], pages: ['SELECT date d, sum(pages) v FROM reading_log WHERE date BETWEEN ? AND ? GROUP BY date ORDER BY date'], move: ["SELECT date d, value v FROM metrics WHERE kind = 'move_min' AND date BETWEEN ? AND ? ORDER BY date"], focus: ['SELECT date d, sum(ms) / 3600000.0 v FROM focus_sessions WHERE date BETWEEN ? AND ? GROUP BY date ORDER BY date'], t: ['SELECT date d, value v FROM tracker_log WHERE tracker_id = ? AND date BETWEEN ? AND ? ORDER BY date', ref], l: ['SELECT date d, value v FROM tracker_log WHERE tracker_id = ? AND date BETWEEN ? AND ? ORDER BY date', ref], h: ['SELECT date d, value v FROM habit_values WHERE habit_id = ? AND date BETWEEN ? AND ? ORDER BY date', ref] }[k];
    const rows = k === 'books' ? this.#q('SELECT finished_at t FROM books WHERE finished_at IS NOT NULL ORDER BY finished_at').all().map((r) => ({ d: keyOf(new Date(r.t)), v: 1 })).filter((r) => r.d >= a && r.d <= b) : this.#q(sql[0]).all(...sql.slice(1), a, b);
    let sum = n.start; const points = rows.map((r) => { sum = k === 'l' ? r.v : sum + r.v; return [r.d, Math.round(sum * 100) / 100]; });
    return { target: n.target, unit: n.unit || '', source: n.source, start: n.start, now: points.length ? points.at(-1)[1] : n.start, points, log: k === 'hand' ? this.#q('SELECT id, date, value FROM goal_log WHERE goal_id = ? ORDER BY date DESC, rowid DESC LIMIT 40').all(goalId).map((r) => ({ ...r })) : null };
  }

  /** "24 books" → one step for each month that's left. */
  split(goalId, { total, unit, today }) {
    const g = this.#goal(goalId); const n = Math.round(Number(total)); const months = monthsLeft(g.year, today);
    if (!months.length) throw new Error('That year is over.');
    if (!(n >= 1 && n <= 100000)) throw new Error('How many? Choose a number from 1 to 100,000.');
    const what = text(unit).slice(0, 60); const each = splitAmount(n, months.length);
    return this.life.tx(() => months.flatMap((m, i) => (each[i] ? [this.add(goalId, { title: `${each[i]} ${what}`, period: m })] : [])));
  }

  edit(id, { title, done }) {
    const s = this.#q('SELECT * FROM goal_steps WHERE id = ?').get(id); if (!s) throw new Error('That step isn’t here any more.');
    if (title !== undefined) this.#q('UPDATE goal_steps SET title = ? WHERE id = ?').run(text(title), id);
    if (done !== undefined) {
      this.#q('UPDATE goal_steps SET done_at = ? WHERE id = ?').run(done ? this.now() : null, id);
      const plan = s.plan_id && this.#q('SELECT start_date d FROM plans WHERE id = ? AND deleted_at IS NULL').get(s.plan_id);
      if (plan) this.plans.setDone(s.plan_id, plan.d, Boolean(done));
    }
  }

  /** Puts a step on a day, as a plan. */
  schedule(id, day) {
    const s = this.#q('SELECT * FROM goal_steps WHERE id = ?').get(id); if (!s) throw new Error('That step isn’t here any more.');
    if (!isDate(day)) throw new Error('That isn’t a date.');
    const plan = this.plans.create({ title: s.title, date: day, goalId: s.goal_id });
    this.#q('UPDATE goal_steps SET plan_id = ?, plan_date = ? WHERE id = ?').run(plan, day, id);
    return plan;
  }

  /** Copies what's still open to a goal of another year: the first month with something open becomes January, and so on. Plans stay where they are. */
  copyOpen(from, to, year) {
    const all = this.steps(from); const kids = (s) => all.filter((k) => k.parentId === s.id);
    const open = all.filter((s) => !s.parentId && (kids(s).length ? kids(s).some((k) => !k.done) : !s.done)); const months = [...new Set(open.map((s) => s.period))].sort();
    for (const s of open) {
      const month = `${year}-${String(Math.min(12, months.indexOf(s.period) + 1)).padStart(2, '0')}`; const weeks = weeksOf(month); const left = kids(s).filter((k) => !k.done); const was = [...new Set(left.map((k) => k.period))].sort();
      const id = this.add(to, { title: s.title, period: month });
      for (const k of left) this.add(to, { title: k.title, period: weeks[Math.min(weeks.length - 1, was.indexOf(k.period))], parentId: id });
    }
  }

  /** Returns the rows, so they can be put back. */
  remove(id) { const rows = this.#q('SELECT * FROM goal_steps WHERE id = ? OR parent_id = ?').all(id, id).map((r) => ({ ...r })); this.#q('DELETE FROM goal_steps WHERE id = ? OR parent_id = ?').run(id, id); return rows; }

  restore(rows) {
    for (const r of (Array.isArray(rows) ? rows : []).slice(0, 200)) this.#q(`INSERT OR IGNORE INTO goal_steps (${COLS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(String(r.id).slice(0, 60), String(r.goal_id).slice(0, 60), r.parent_id ?? null, String(r.period).slice(0, 10), text(r.title), r.done_at ?? null, r.plan_id ?? null, r.plan_date ?? null, Number(r.position) || 0);
  }
}

module.exports = { Goals };
