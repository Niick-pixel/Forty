// A year, told: what its twelve pages and the poster are made of. Everything is counted from what you noted;
// a page without anything behind it isn't there. Medicine isn't read here at all.
const { at: momentOf } = require('../core/alarms/schedule');
const { addDays, occursOn, weekStart } = require('../../shared/recurrence.js');

const pad = (n) => String(n).padStart(2, '0');

/** The longest run of a habit between two days. Days it wasn't due and days off don't break it. */
function longest(rule, start, days, from, to, off) {
  let n = 0; let top = 0;
  if (rule.freq === 'times') {
    for (let w = weekStart(from); w <= to; w = addDays(w, 7)) { let k = 0; let rest = false; for (let i = 0; i < 7; i++) { const d = addDays(w, i); if (days.has(d)) k++; if (off.has(d)) rest = true; } if (k >= rule.times) top = Math.max(top, ++n); else if (!rest) n = 0; }
    return { n: top, unit: 'week' };
  }
  for (let d = start > from ? start : from; d <= to; d = addDays(d, 1)) { if (days.has(d)) top = Math.max(top, ++n); else if (occursOn(rule, start, d) && !off.has(d)) n = 0; }
  return { n: top, unit: 'day' };
}

function story(space, year) {
  const today = space.day.today(); const y = Number.isInteger(year) && year > 1900 && year < 2300 ? year : Number(today.slice(0, 4)); const from = `${y}-01-01`; const last = `${y}-12-31`; const to = last < today ? last : today;
  const db = space.life.db; const all = (sql, ...a) => db.prepare(sql).all(...a).map((r) => ({ ...r })); const one = (sql, ...a) => db.prepare(sql).get(...a);
  const t0 = momentOf(from, '00:00'); const t1 = momentOf(`${y + 1}-01-01`, '00:00');
  const months = Array.from({ length: 12 }, (_, i) => ({ month: `${y}-${pad(i + 1)}`, nights: 0, sleep: 0, move: 0, pages: 0, water: 0, mood: 0, moods: 0, done: 0, change: '' })); const of = (d) => months[Number(d.slice(5, 7)) - 1];
  const h = from <= to ? space.history(from, to).days : {}; const metrics = all('SELECT date, kind, value FROM metrics WHERE date BETWEEN ? AND ?', from, to); let best = null; let moodDay = null;
  for (const r of metrics) {
    const m = of(r.date);
    if (r.kind === 'sleep_min') { m.nights++; m.sleep += r.value; if (!best || r.value > best.value) best = { date: r.date, value: r.value }; } else if (r.kind === 'move_min') m.move += r.value; else if (r.kind === 'water') m.water += r.value;
    else if (r.kind === 'mood') { m.mood += r.value; m.moods++; if (!moodDay || r.value > moodDay.value) moodDay = { date: r.date, value: r.value }; }
  }
  for (const r of all('SELECT date, sum(pages) n FROM reading_log WHERE date BETWEEN ? AND ? GROUP BY date', from, to)) of(r.date).pages += r.n;
  for (const [d, x] of Object.entries(h)) of(d).done += x.done || 0;
  for (const r of all('SELECT month, change FROM monthly_reviews WHERE month BETWEEN ? AND ?', `${y}-01`, `${y}-12`)) months[Number(r.month.slice(5)) - 1].change = r.change;
  const sum = (k) => months.reduce((a, m) => a + m[k], 0); const off = new Set(all('SELECT date FROM days_off WHERE date BETWEEN ? AND ?', from, to).map((r) => r.date));
  const runs = all('SELECT id, name, rule_json, created_at FROM habits WHERE archived_at IS NULL').map((x) => {
    const days = all('SELECT date FROM habit_log WHERE habit_id = ? AND date BETWEEN ? AND ?', x.id, from, to).map((r) => r.date).sort(); if (!days.length) return null;
    return { name: x.name, days: days.length, ...longest(JSON.parse(x.rule_json), days[0], new Set(days), from, to, off) };
  }).filter((x) => x && x.n > 1).sort((a, b) => b.n * (b.unit === 'week' ? 7 : 1) - a.n * (a.unit === 'week' ? 7 : 1)).slice(0, 4);
  const lines = all("SELECT date, text FROM daily_line WHERE date BETWEEN ? AND ? AND text <> '' ORDER BY date", from, to); const lineOf = new Map(lines.map((l) => [l.date, l.text]));
  const bestDays = Object.entries(h).filter(([, x]) => x.done).sort((a, b) => b[1].done - a[1].done || (a[0] < b[0] ? 1 : -1)).slice(0, 3).map(([date, x]) => ({ date, done: x.done, line: lineOf.get(date) || '' }));
  const info = space.day.year(y); const focus = space.focus.month(from, to); const kinds = all('SELECT kind, sum(minutes) min FROM moves WHERE date BETWEEN ? AND ? GROUP BY kind ORDER BY min DESC LIMIT 4', from, to);
  return {
    year: y, today, to, over: last < today, months, word: info.word, goals: info.goals.map((g) => ({ title: g.title, done: Boolean(g.done_at) })),
    active: Object.values(h).filter((x) => x.done).length, done: sum('done'), nights: sum('nights'), sleep: sum('nights') ? sum('sleep') / sum('nights') : null, best,
    books: all('SELECT title, author FROM books WHERE finished_at >= ? AND finished_at < ? ORDER BY finished_at', t0, t1), pages: sum('pages'), move: sum('move'), kinds, runs, bestDays, focus: { min: focus.min, sessions: focus.sessions, hour: focus.hour },
    water: sum('water'), mood: sum('moods') ? sum('mood') / sum('moods') : null, moods: sum('moods'), moodDay: moodDay && { ...moodDay, line: lineOf.get(moodDay.date) || '' },
    lines: { n: lines.length, some: lines.length <= 4 ? lines : [0, 1, 2, 3].map((i) => lines[Math.floor(((i + 0.5) * lines.length) / 4)]) }, dates: one('SELECT count(*) n FROM plan_done WHERE date BETWEEN ? AND ?', from, to).n,
  };
}

module.exports = { story, longest };
