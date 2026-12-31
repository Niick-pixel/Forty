// How you are: what you drink, when you slept, what moved you, what was part of a day, and anything you count.
// The plain numbers stay in `metrics`, so everything that reads them keeps working; this keeps the detail.
const crypto = require('crypto');
const { addDays, isDate, weekStart } = require('../../shared/recurrence.js');
const { TIME } = require('./plans');
const { bedtime } = require('../../shared/sleep-times.js');

const text = (v, max, ask) => { const s = String(v ?? '').trim().slice(0, max); if (!s && ask) throw new Error(ask); return s; };
const date = (v) => { if (!isDate(v)) throw new Error('That isn’t a date.'); return v; };
const one = (n) => Math.round(n * 10) / 10;
const DRINKS = { glassMl: 250, unit: 'glasses', sizes: [{ name: 'Cup', ml: 150 }, { name: 'Glass', ml: 250 }, { name: 'Bottle', ml: 500 }], coffee: 1 };
const MOVES = ['Walk', 'Run', 'Gym', 'Bike'];
const TAGS = ['Outside', 'Friends', 'Family', 'Work', 'Quiet time', 'Moved', 'Ill', 'Slept badly', 'Stress'];

// how an answer of the check-ins reads as a word of the day
const SAID = {
  body: { headache: 'Headache', sore: 'Sore', back: 'Back pain', stomach: 'Stomach', cold: 'A cold', allergy: 'Allergy' }, kind: { work: 'Work', free: 'A free day', away: 'On the way', people: 'People', ill: 'Ill' },
  evening: { people: 'People', work: 'Work', food: 'Good food', outside: 'Outside', quiet: 'Quiet', finished: 'Something finished', learned: 'Learned', laughed: 'Laughed' },
};

class Body {
  constructor(life, { day, now = Date.now }) { Object.assign(this, { life, db: life.db, day, now }); }

  #q(sql) { return this.db.prepare(sql); }

  // --- drinks

  drinkSettings() { return { ...DRINKS, ...this.life.getSetting('drinks', {}) }; }

  setDrinks(p) {
    const s = this.drinkSettings();
    if ('glassMl' in p) { const n = Math.round(Number(p.glassMl)); if (!(n >= 50 && n <= 1000)) throw new Error('A glass holds between 50 and 1000 ml.'); s.glassMl = n; }
    if ('unit' in p) s.unit = p.unit === 'litres' ? 'litres' : 'glasses';
    if ('coffee' in p) s.coffee = [0, 0.5, 1].includes(p.coffee) ? p.coffee : 1;
    if ('sizes' in p) { const l = (Array.isArray(p.sizes) ? p.sizes : []).slice(0, 6).map((x) => ({ name: text(x?.name, 24, 'Give each size a name.'), ml: Math.round(Number(x?.ml)) })); if (l.some((x) => !(x.ml >= 20 && x.ml <= 3000))) throw new Error('A drink holds between 20 and 3000 ml.'); if (l.length) s.sizes = l; }
    this.life.setSetting('drinks', s); return s;
  }

  /** One drink of any size. It's added to the day's glasses as far as it counts. Returns its id, for Undo. */
  drink({ ml, kind = 'water', on = this.day.today() }) {
    date(on); const size = Math.round(Number(ml)); if (!(size >= 20 && size <= 3000)) throw new Error('A drink holds between 20 and 3000 ml.');
    const s = this.drinkSettings(); const k = kind === 'coffee' ? 'coffee' : 'water'; const glasses = one((size / s.glassMl) * (k === 'coffee' ? s.coffee : 1));
    return this.life.tx(() => {
      const id = this.day.drinkId(); this.#q('INSERT INTO drinks (id, date, at, kind, ml, glasses) VALUES (?, ?, ?, ?, ?, ?)').run(id, on, on === this.day.today() ? this.now() : null, k, size, glasses);
      if (glasses) this.day.putMetric(on, 'water', one((this.day.metric(on, 'water') || 0) + glasses)); return id;
    });
  }

  undrink(id) {
    const r = this.#q('SELECT * FROM drinks WHERE id = ?').get(Number(id)); if (!r) return;
    this.life.tx(() => { this.#q('DELETE FROM drinks WHERE id = ?').run(r.id); const left = one((this.day.metric(r.date, 'water') || 0) - r.glasses); this.day.putMetric(r.date, 'water', left > 0 ? left : null); });
  }

  // --- sleep

  sleepTimes(from, to) { return Object.fromEntries(this.#q('SELECT * FROM sleep_times WHERE date BETWEEN ? AND ?').all(from, to).map((r) => [r.date, { bed: r.bed, up: r.up }])); }

  /** When you went to bed and got up. The hours follow. The day is the one you woke up on. */
  setSleep(on, bed, up) {
    date(on); if (bed === null) { this.#q('DELETE FROM sleep_times WHERE date = ?').run(on); return null; }
    if (!TIME.test(bed || '') || !TIME.test(up || '')) throw new Error('That isn’t a time.');
    const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); const min = (m(up) - m(bed) + 1440) % 1440; if (!min) throw new Error('Those are the same time.');
    this.life.tx(() => { this.day.putMetric(on, 'sleep_min', min); this.#q('INSERT INTO sleep_times VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET bed = excluded.bed, up = excluded.up').run(on, bed, up); });
    return min;
  }

  // --- moving

  moveKinds() { return [...MOVES, ...this.life.getSetting('moveKinds', [])]; }

  addMove({ kind, minutes, on = this.day.today() }) {
    date(on); const k = text(kind, 30, 'What was it?'); const n = Math.round(Number(minutes)); if (!(n >= 1 && n <= 1440)) throw new Error('Choose how many minutes.');
    const mine = this.life.getSetting('moveKinds', []); if (![...MOVES, ...mine].some((x) => x.toLowerCase() === k.toLowerCase())) this.life.setSetting('moveKinds', [...mine, k].slice(-12));
    const id = crypto.randomUUID();
    this.life.tx(() => { this.#q('INSERT INTO moves VALUES (?, ?, ?, ?, ?)').run(id, on, k, n, on === this.day.today() ? this.now() : null); this.day.addMetric(on, 'move_min', n); }); return id;
  }

  removeMove(id) { const r = this.#q('SELECT * FROM moves WHERE id = ?').get(id); if (r) this.life.tx(() => { this.#q('DELETE FROM moves WHERE id = ?').run(id); this.day.addMetric(r.date, 'move_min', -r.minutes); }); }

  dropMoveKind(k) { this.life.setSetting('moveKinds', this.life.getSetting('moveKinds', []).filter((x) => x !== k)); }

  moves(from, to) { return this.#q('SELECT * FROM moves WHERE date BETWEEN ? AND ? ORDER BY date, at').all(from, to).map((r) => ({ ...r })); }

  // --- what was part of a day

  tagWords() { return [...TAGS, ...this.life.getSetting('dayTags', [])]; }

  setTag(on, tag, yes) {
    date(on); const t = text(tag, 30, 'What was it?');
    if (yes) { const mine = this.life.getSetting('dayTags', []); const known = [...TAGS, ...mine].find((x) => x.toLowerCase() === t.toLowerCase()); if (!known) this.life.setSetting('dayTags', [...mine, t].slice(-20)); this.#q('INSERT OR IGNORE INTO day_tags VALUES (?, ?)').run(on, known || t); } else this.#q('DELETE FROM day_tags WHERE date = ? AND tag = ?').run(on, t);
  }

  dropTagWord(t) { this.life.setSetting('dayTags', this.life.getSetting('dayTags', []).filter((x) => x !== t)); }

  tags(from, to) { const out = {}; for (const r of this.#q('SELECT * FROM day_tags WHERE date BETWEEN ? AND ? ORDER BY tag').all(from, to)) (out[r.date] ||= []).push(r.tag); return out; }

  /** The words you gave a day, plus what you tapped in the check-ins: both say what was part of it. */
  #withAnswers(out, from, to) {
    for (const r of this.#q("SELECT date, q, v FROM day_answers a WHERE q IN ('body', 'kind', 'evening') AND date BETWEEN ? AND ? AND at = (SELECT max(at) FROM day_answers b WHERE b.date = a.date AND b.q = a.q)").all(from, to)) {
      for (const x of [JSON.parse(r.v)].flat()) { const word = SAID[r.q][x]; if (word && !out[r.date]?.includes(word)) (out[r.date] ||= []).push(word); }
    }
    return out;
  }

  // --- anything you count

  #tracker(x) {
    const kind = ['number', 'yes', 'five'].includes(x.kind) ? x.kind : 'number'; const num = (v) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); if (!Number.isFinite(n) || Math.abs(n) > 1e7) throw new Error('That isn’t a number.'); return n; };
    return { name: text(x.name, 60, 'What do you want to count?'), kind, unit: kind === 'number' ? text(x.unit, 16) || null : null, goal: kind === 'number' ? num(x.goal) : null, good: ['up', 'down'].includes(x.good) ? x.good : 'none', step: kind === 'number' ? Math.abs(num(x.step) || 0) || null : null, icon: text(x.icon, 20) || null };
  }

  addTracker(x) { const id = crypto.randomUUID(); const t = this.#tracker(x); const pos = (this.#q('SELECT max(position) m FROM trackers').get().m ?? 0) + 1; this.#q('INSERT INTO trackers (id, name, kind, unit, goal, good, step, icon, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, ...Object.values(t), pos, this.now()); return id; }

  editTracker(id, x) { const cur = this.#q('SELECT * FROM trackers WHERE id = ?').get(id); if (!cur) throw new Error('That isn’t here any more.'); this.#q('UPDATE trackers SET name = ?, kind = ?, unit = ?, goal = ?, good = ?, step = ?, icon = ? WHERE id = ?').run(...Object.values(this.#tracker({ ...x, kind: cur.kind })), id); }

  archiveTracker(id, on = true) { this.#q('UPDATE trackers SET archived_at = ? WHERE id = ?').run(on ? this.now() : null, id); }

  logTracker(id, on, value) {
    date(on); const t = this.#q('SELECT * FROM trackers WHERE id = ?').get(id); if (!t) throw new Error('That isn’t here any more.');
    if (value === null || value === '') { this.#q('DELETE FROM tracker_log WHERE tracker_id = ? AND date = ?').run(id, on); return null; }
    const n = Number(value); if (!Number.isFinite(n) || Math.abs(n) > 1e7) throw new Error('That isn’t a number.');
    const v = t.kind === 'yes' ? (n ? 1 : 0) : t.kind === 'five' ? Math.min(5, Math.max(1, Math.round(n))) : Math.round(n * 100) / 100;
    this.#q('INSERT INTO tracker_log VALUES (?, ?, ?, ?) ON CONFLICT(tracker_id, date) DO UPDATE SET value = excluded.value, at = excluded.at').run(id, on, v, this.now()); return v;
  }

  /** Everything counted, each with its values by day since `from`. */
  trackers(from = '0000') {
    return this.#q('SELECT * FROM trackers WHERE archived_at IS NULL ORDER BY position').all().map((t) => ({ id: t.id, name: t.name, kind: t.kind, unit: t.unit, goal: t.goal, good: t.good, step: t.step, icon: t.icon, days: Object.fromEntries(this.#q('SELECT date, value FROM tracker_log WHERE tracker_id = ? AND date >= ? ORDER BY date').all(t.id, from).map((r) => [r.date, r.value])) }));
  }

  /** What the cards on Today and Body need beyond the plain numbers. */
  today(day) {
    const mon = weekStart(day); const week = this.day.metrics(mon, day).filter((x) => x.kind === 'move_min').reduce((a, x) => a + x.value, 0); const times = this.sleepTimes(addDays(day, -13), day);
    return { drinkSettings: this.drinkSettings(), sleepTimes: times, bedtime: bedtime(Object.values(times).map((x) => x.bed)), moves: this.moves(day, day), moveKinds: this.moveKinds(), moveWeek: week, tags: this.tags(day, day)[day] || [], tagWords: this.tagWords(), trackers: this.trackers(addDays(day, -29)) };
  }

  /** What Body shows below that: four weeks of days with their tags and lines, and the whole tag history. */
  page(day) {
    const from = addDays(day, -365); const lines = Object.fromEntries(this.#q('SELECT date, text FROM daily_line WHERE date >= ?').all(addDays(day, -27)).map((r) => [r.date, r.text]));
    const month = addDays(day, -29); return { lines, tagDays: this.#withAnswers(this.tags(from, day), from, day), moveMonth: this.moves(month, day), drinkMonth: this.#q('SELECT at, kind, glasses FROM drinks WHERE date >= ? AND at IS NOT NULL').all(month).map((r) => ({ ...r })) };
  }
}

module.exports = { Body, MOVES, TAGS };
