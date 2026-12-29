// Visits and what you want to ask there. A visit is also a plan, so it's in Today and the week and reminds you.
const crypto = require('crypto');
const { isDate } = require('../../shared/recurrence.js');
const { TIME } = require('./plans');
const text = (v, max, ask) => { const s = String(v ?? '').trim().slice(0, max); if (!s && ask) throw new Error(ask); return s; };

class Doctor {
  constructor(life, plans, { now = Date.now } = {}) { Object.assign(this, { life, db: life.db, plans, now }); }

  #q(sql) { return this.db.prepare(sql); }

  list() { return { visits: this.#q('SELECT a.id, coalesce(p.title, a.title) title, coalesce(p.start_date, a.date) date, CASE WHEN p.id IS NULL THEN a.time ELSE p.start_time END time, a.place, a.notes, a.plan_id FROM appointments a LEFT JOIN plans p ON p.id = a.plan_id AND p.deleted_at IS NULL ORDER BY 3, 4').all().map((r) => ({ ...r })) /* moved in the week, moved here */, questions: this.#q('SELECT * FROM doctor_questions ORDER BY done_at IS NOT NULL, position').all().map((r) => ({ ...r })) }; }

  save(x) {
    const v = { title: text(x.title, 120, 'Who are you seeing?'), date: isDate(x.date) ? x.date : null, time: TIME.test(x.time || '') ? x.time : null, place: text(x.place, 160) || null, notes: text(x.notes, 2000) || null };
    if (!v.date) throw new Error('Which day is it?'); const old = x.id ? this.#q('SELECT * FROM appointments WHERE id = ?').get(x.id) : null; if (x.id && !old) throw new Error('That isn’t here any more.');
    return this.life.tx(() => {
      const plan = { title: v.title, date: v.date, time: v.time, durationMin: 30, annoy: v.time ? 'nudge' : 'quiet' }; let ref = old?.plan_id || null; const there = ref && this.#q('SELECT * FROM plans WHERE id = ? AND deleted_at IS NULL').get(ref);
      if (there) this.plans.edit(ref, there.start_date, { title: v.title, date: v.date, time: v.time, ...(v.time ? {} : { annoy: 'quiet' }) }, 'all'); else ref = this.plans.create(plan);
      if (old) { this.#q('UPDATE appointments SET title = ?, date = ?, time = ?, place = ?, notes = ?, plan_id = ? WHERE id = ?').run(...Object.values(v), ref, old.id); return old.id; }
      const id = crypto.randomUUID(); this.#q('INSERT INTO appointments VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, ...Object.values(v), ref, this.now()); return id;
    });
  }

  /** Returns the row, so it can be put back. */
  remove(id) { const r = this.#q('SELECT * FROM appointments WHERE id = ?').get(id); if (!r) return null; this.life.tx(() => { this.#q('DELETE FROM appointments WHERE id = ?').run(id); if (r.plan_id && this.#q('SELECT 1 FROM plans WHERE id = ? AND deleted_at IS NULL').get(r.plan_id)) this.plans.remove(r.plan_id, r.date, 'all'); }); return { ...r }; }

  putBack(r) { return this.save({ title: r?.title, date: r?.date, time: r?.time, place: r?.place, notes: r?.notes }); }

  ask(t) { const id = crypto.randomUUID(); this.#q('INSERT INTO doctor_questions VALUES (?, ?, NULL, ?, ?, NULL)').run(id, text(t, 400, 'What do you want to ask?'), (this.#q('SELECT max(position) m FROM doctor_questions').get().m ?? 0) + 1, this.now()); return id; }

  editQuestion(id, p) { const r = this.#q('SELECT * FROM doctor_questions WHERE id = ?').get(id); if (!r) throw new Error('That isn’t here any more.'); this.#q('UPDATE doctor_questions SET text = ?, answer = ?, done_at = ? WHERE id = ?').run('text' in p ? text(p.text, 400, 'What do you want to ask?') : r.text, 'answer' in p ? text(p.answer, 1000) || null : r.answer, 'done' in p ? (p.done ? this.now() : null) : r.done_at, id); }

  removeQuestion(id) { const r = this.#q('SELECT * FROM doctor_questions WHERE id = ?').get(id); this.#q('DELETE FROM doctor_questions WHERE id = ?').run(id); return r ? { ...r } : null; }

  restoreQuestion(r) { this.#q('INSERT OR IGNORE INTO doctor_questions VALUES (?, ?, ?, ?, ?, ?)').run(text(r?.id, 60, 'Empty.'), text(r.text, 400, 'Empty.'), text(r.answer, 1000) || null, Number(r.position) || 0, Number(r.created_at) || this.now(), r.done_at ? Number(r.done_at) : null); }
}

module.exports = { Doctor };
