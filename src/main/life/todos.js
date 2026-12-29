// What a to-do can carry: a list with a colour, steps, a priority and how long. A to-do is either a line
// without a day (item) or a plan on one; both kinds carry the same things, and changing one into the
// other takes them along. Everything done here can be taken back as one step.
const crypto = require('crypto');
const { isDate, addDays, weekStart, weekday } = require('../../shared/recurrence.js');

const COLOURS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
const MORE = [['todo_more', 'ref_id', 'kind'], ['todo_steps', 'ref_id', 'kind']];
const TABLES = { item: [['list_items', 'id'], ...MORE], plan: [['plans', 'id'], ['plan_changes', 'plan_id'], ['plan_done', 'plan_id'], ...MORE] };
const text = (v, max, ask) => { const s = String(v ?? '').trim().slice(0, max); if (!s) throw new Error(ask); return s; };
const minutesOf = (v) => { if (v == null || v === '') return null; const n = Math.round(Number(v)); if (!(n >= 1 && n <= 1440)) throw new Error('How many minutes?'); return n; };

class Todos {
  constructor(life, { day, plans, now = Date.now }) { Object.assign(this, { life, db: life.db, day, plans, now, undos: [], count: 0 }); }

  #q(sql) { return this.db.prepare(sql); }

  // --- your lists

  lists() { return this.#q('SELECT id, name, colour FROM lists WHERE archived_at IS NULL ORDER BY position').all().map((r) => ({ ...r })); }

  saveList({ id = null, name, colour = null }) {
    const n = text(name, 40, 'What’s the list called?'); const c = COLOURS.includes(colour) ? colour : null;
    if (id) { this.#q('UPDATE lists SET name = ?, colour = ? WHERE id = ?').run(n, c, id); return id; }
    if (this.lists().length >= 20) throw new Error('Twenty lists is the limit.');
    const nid = crypto.randomUUID();
    this.#q('INSERT INTO lists VALUES (?, ?, ?, ?, ?, NULL)').run(nid, n, c, (this.#q('SELECT max(position) m FROM lists').get().m ?? 0) + 1, this.now());
    return nid;
  }

  /** What was on it stays, without a list, and finds it again when it comes back. */
  archiveList(id, on = true) { this.#q('UPDATE lists SET archived_at = ? WHERE id = ?').run(on ? this.now() : null, id); }

  // --- what a to-do carries

  /** { 'item:ID': { list, priority, minutes, steps: [{ id, text, doneOn }] } }. A step of a repeating plan counts for the day it was done on. */
  all() {
    const out = {}; const known = new Set(this.lists().map((l) => l.id));
    const at = (r) => { const k = `${r.kind}:${r.ref_id}`; out[k] ||= { list: null, priority: 0, minutes: null, steps: [] }; return out[k]; };
    for (const r of this.#q('SELECT * FROM todo_more').all()) Object.assign(at(r), { list: known.has(r.list_id) ? r.list_id : null, priority: r.priority, minutes: r.minutes });
    for (const r of this.#q('SELECT * FROM todo_steps ORDER BY position').all()) at(r).steps.push({ id: r.id, text: r.text, doneOn: r.done_on });
    return out;
  }

  more(kind, id) { return this.all()[`${kind}:${id}`] || { list: null, priority: 0, minutes: null, steps: [] }; }

  setMore(kind, id, patch) {
    if (!TABLES[kind]) throw new Error('That isn’t a to-do.');
    const cur = this.#q('SELECT * FROM todo_more WHERE kind = ? AND ref_id = ?').get(kind, id) || { list_id: null, priority: 0, minutes: null };
    const list = 'list' in patch ? (patch.list ? String(patch.list).slice(0, 60) : null) : cur.list_id;
    const priority = 'priority' in patch ? Math.min(3, Math.max(0, Math.round(Number(patch.priority)) || 0)) : cur.priority;
    const minutes = 'minutes' in patch ? minutesOf(patch.minutes) : cur.minutes;
    if (!list && !priority && !minutes) { this.#q('DELETE FROM todo_more WHERE kind = ? AND ref_id = ?').run(kind, id); return; }
    this.#q('INSERT INTO todo_more VALUES (?, ?, ?, ?, ?) ON CONFLICT(kind, ref_id) DO UPDATE SET list_id = excluded.list_id, priority = excluded.priority, minutes = excluded.minutes').run(kind, id, list, priority, minutes);
  }

  addStep(kind, id, t) {
    if (!TABLES[kind]) throw new Error('That isn’t a to-do.');
    const n = this.#q('SELECT count(*) n, max(position) m FROM todo_steps WHERE kind = ? AND ref_id = ?').get(kind, id);
    if (n.n >= 50) throw new Error('Fifty steps is the limit. Make it a project?');
    const sid = crypto.randomUUID();
    this.#q('INSERT INTO todo_steps VALUES (?, ?, ?, ?, NULL, ?)').run(sid, kind, id, text(t, 200, 'What’s the step?'), (n.m ?? 0) + 1);
    return sid;
  }

  editStep(id, patch) {
    const r = this.#q('SELECT * FROM todo_steps WHERE id = ?').get(id); if (!r) throw new Error('That step isn’t here any more.');
    const done = 'done' in patch ? (patch.done ? (isDate(patch.on) ? patch.on : this.day.today()) : null) : r.done_on;
    this.#q('UPDATE todo_steps SET text = ?, done_on = ? WHERE id = ?').run('text' in patch ? text(patch.text, 200, 'What’s the step?') : r.text, done, id);
  }

  removeStep(id) { const r = this.#q('SELECT * FROM todo_steps WHERE id = ?').get(id); this.#q('DELETE FROM todo_steps WHERE id = ?').run(id); return r ? { ...r } : null; }

  restoreStep(r) {
    if (!TABLES[r?.kind]) return;
    this.#q('INSERT OR IGNORE INTO todo_steps VALUES (?, ?, ?, ?, ?, ?)').run(String(r.id).slice(0, 60), r.kind, String(r.ref_id).slice(0, 60), text(r.text, 200, 'Empty.'), isDate(r.done_on) ? r.done_on : null, Number(r.position) || 0);
  }

  // --- one step back

  #copy(refs) { return refs.map(({ kind, id }) => ({ kind, id, rows: TABLES[kind].map(([t, col, k]) => [t, this.#q(`SELECT * FROM ${t} WHERE ${col} = ?${k ? ' AND kind = ?' : ''}`).all(...(k ? [id, kind] : [id])).map((r) => ({ ...r }))]) })); }

  #put(copies) {
    for (const c of copies) {
      for (const [t, col, k] of [...TABLES[c.kind]].reverse()) this.#q(`DELETE FROM ${t} WHERE ${col} = ?${k ? ' AND kind = ?' : ''}`).run(...(k ? [c.id, c.kind] : [c.id]));
      for (const [t, rows] of c.rows) for (const r of rows) this.#q(`INSERT INTO ${t} (${Object.keys(r).join(', ')}) VALUES (${Object.keys(r).map(() => '?').join(', ')})`).run(...Object.values(r));
    }
  }

  /** Runs fn, which returns the to-dos it made. Gives back a number for undo(). */
  change(refs, fn) {
    const before = this.#copy(refs); const made = this.life.tx(() => fn() || []);
    const fresh = made.filter((m) => !refs.some((r) => r.kind === m.kind && r.id === m.id)); const all = [...refs, ...fresh];
    this.undos.push({ n: ++this.count, before: [...fresh.map((m) => ({ ...m, rows: [] })), ...before], after: JSON.stringify(this.#copy(all)), all });
    if (this.undos.length > 50) this.undos.shift();
    return this.count;
  }

  undo(n) {
    const i = this.undos.findIndex((x) => x.n === n); if (i < 0) throw new Error('That was already taken back.');
    const u = this.undos[i]; if (JSON.stringify(this.#copy(u.all)) !== u.after) throw new Error('One of these has changed since, so it can’t be taken back in one step.');
    this.undos.splice(i, 1); this.life.tx(() => this.#put(u.before));
  }

  #carry(from, to) { for (const [t] of MORE) this.#q(`UPDATE ${t} SET kind = ?, ref_id = ? WHERE kind = ? AND ref_id = ?`).run(to.kind, to.id, from.kind, from.id); }

  /**
   * One thing for one to-do or many. refs: [{ kind, id, date }]. what: 'done' (value true or false), 'day' (a date), 'week', 'someday',
   * 'list', 'priority', 'minutes' or 'remove'. Returns { undo, kept }: kept is how many had to stay on their day.
   */
  apply(refs, what, value = null) {
    const today = this.day.today(); const end = addDays(weekStart(today), weekday(today) === 0 ? 13 : 6); let kept = 0;
    const mine = (Array.isArray(refs) ? refs : []).slice(0, 200).filter((r) => TABLES[r?.kind] && typeof r.id === 'string').map((r) => ({ kind: r.kind, id: r.id, date: isDate(r.date) ? r.date : today }));
    if (!mine.length) throw new Error('Choose something first.');
    if (what === 'day' && !isDate(value)) throw new Error('That isn’t a date.');
    const one = (r) => {
      const plan = r.kind === 'plan';
      switch (what) {
        case 'list': case 'priority': this.setMore(r.kind, r.id, { [what]: value }); return [];
        case 'minutes': this.minutes(r, value); return [];
        case 'done': if (plan) this.plans.setDone(r.id, r.date, value !== false); else this.day.editItem(r.id, { done: value !== false }); return [];
        case 'remove': if (plan) this.plans.remove(r.id, r.date, 'one'); else this.day.removeItem(r.id); return [];
        case 'day': return this.toDay(r, value);
        case 'week': case 'someday': { const made = this.toItem(r, what === 'week' ? end : null); if (!made) kept++; return made || []; }
        default: throw new Error('That can’t be done with a to-do.');
      }
    };
    const only = mine.map(({ kind, id }) => ({ kind, id })).filter((r, i, xs) => xs.findIndex((x) => x.kind === r.kind && x.id === r.id) === i);
    return { undo: this.change(only, () => mine.flatMap(one)), kept };
  }

  minutes(r, value) { const n = minutesOf(value); if (r.kind === 'plan') this.plans.edit(r.id, r.date, { durationMin: n === null ? null : Math.max(5, n) }, 'all'); else this.setMore('item', r.id, { minutes: n }); }

  /** Onto a day, with an hour or without. Returns what it made. */
  toDay(r, date, time = undefined, minutes = undefined) {
    if (r.kind === 'plan') { this.plans.edit(r.id, r.date, { date, ...(time !== undefined && { time }), ...(minutes && { durationMin: Math.max(5, minutes) }) }, 'one'); return []; }
    const it = this.#q('SELECT * FROM list_items WHERE id = ?').get(r.id); if (!it) throw new Error('That isn’t on the list any more.');
    if (time === undefined && date === this.day.today()) { this.day.editItem(r.id, { sendTo: date }); return []; } // today without an hour: it stays a line
    const long = minutes || this.more('item', r.id).minutes;
    const id = this.plans.create({ title: it.text.slice(0, 300), date, time: time || null, durationMin: long ? Math.max(5, long) : null });
    this.#carry(r, { kind: 'plan', id }); this.setMore('plan', id, { minutes: null }); this.day.removeItem(r.id);
    return [{ kind: 'plan', id }];
  }

  /** Off its day. A repeating plan, or one with notes, a goal or a project, needs its day: null. */
  toItem(r, sendTo) {
    if (r.kind === 'item') { this.day.editItem(r.id, { sendTo }); return []; }
    const p = this.#q('SELECT * FROM plans WHERE id = ? AND deleted_at IS NULL').get(r.id); if (!p) throw new Error('That plan isn’t here any more.');
    if (p.rule_json || p.notes || p.goal_id || this.#q('SELECT 1 FROM project_tasks WHERE plan_id = ?').get(r.id)) return null;
    const id = this.day.addToList(p.title, { sendTo }); this.#carry(r, { kind: 'item', id });
    if (p.duration_min) this.setMore('item', id, { minutes: p.duration_min });
    this.plans.remove(r.id, r.date, 'all');
    return [{ kind: 'item', id }];
  }

  /** A line gets a day, or a plan loses it, from the dialog. Everything it carries goes along. Returns { undo, ref }. */
  turn(r, x) {
    if (!TABLES[r?.kind]) throw new Error('That isn’t a to-do.'); let ref = null;
    const undo = this.change([{ kind: r.kind, id: r.id }], () => {
      if (r.kind === 'plan') { const id = this.day.addToList(x.title, { sendTo: x.sendTo || null }); this.#carry(r, { kind: 'item', id }); if (x.minutes) this.setMore('item', id, { minutes: x.minutes }); this.plans.remove(r.id, r.date, 'all'); ref = { kind: 'item', id }; } else {
        const id = this.plans.create({ title: x.title, date: x.date, time: x.time || null, annoy: x.annoy, rule: x.rule || null, durationMin: x.minutes ? Math.max(5, x.minutes) : null }); this.#carry(r, { kind: 'plan', id }); this.setMore('plan', id, { minutes: null }); this.day.removeItem(r.id); ref = { kind: 'plan', id };
      }
      return [ref];
    });
    return { undo, ref };
  }

  /** Puts several on hours at once: what "Plan it for me" and a normal week do. xs: [{ ref } or { title }, with date, time, minutes]. */
  place(xs) {
    const list = (Array.isArray(xs) ? xs : []).slice(0, 100); if (!list.length) throw new Error('Nothing to plan.');
    for (const x of list) if (x.ref && !TABLES[x.ref.kind]) throw new Error('That isn’t a to-do.');
    return this.change(list.filter((x) => x.ref).map((x) => ({ kind: x.ref.kind, id: x.ref.id })), () => list.flatMap((x) => (x.ref ? this.toDay(x.ref, x.date, x.time, x.minutes)
      : [{ kind: 'plan', id: this.plans.create({ title: x.title, date: x.date, time: x.time, durationMin: x.minutes || null }) }])));
  }
}
module.exports = { Todos, COLOURS };
