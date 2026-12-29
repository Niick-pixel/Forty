// Habits: today's ticks, each habit over the last weeks, how the whole goes, and the days since.
import { h, fill, plural } from '../ui/dom.js';
import { pill, nothing, segmented } from '../ui/kit.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { act, nice, habitForm } from './forms.js';
import { CARDS as TODAY_CARDS } from './today.js';
import { trendBody } from './trends.js';
import { removedPill } from './removed.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const WEEKS = 6;
const add = (d) => h('button', { class: 'btn small', type: 'button', onclick: () => habitForm(null, d.date) }, 'Add a habit');

/** One line per habit: its name, a square for each of the last weeks' days, and its run. */
function rows(d) {
  if (!d.habits.length) return nothing('One line for each habit, one square for each day.', add(d), 'heat');
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(d.date, i + 1 - WEEKS * 7));
  return h('div', { class: 'habit-lines' }, d.habits.map((x) => { const done = new Set(x.days); const n = days.filter((q) => done.has(q)).length;
    return h('a', { class: 'habit-line', href: `#/life/habit/${x.id}`, title: `${x.name}: ${n} of the last ${days.length} days` }, h('span', { class: 'name' }, x.name), h('span', { class: 'only-read' }, `, ${n} of the last ${days.length} days, `), h('span', { class: 'squares', 'aria-hidden': 'true' }, days.map((q) => h('i', { class: [done.has(q) && 'on', q === d.date && 'today', q < x.start && 'before'].filter(Boolean).join(' ') || null, title: `${nice(q)}: ${done.has(q) ? 'done' : 'not done'}` }))), h('span', { class: 'figure' }, x.run.n ? String(x.run.n) : '–'), h('span', { class: 'label' }, x.run.n ? plural(x.run.n, x.run.unit).replace(/^\d+ /, '') : '')); }));
}

export async function renderHabits(view) {
  let gone = false; let n = 90; let d = null;
  const cards = {
    today: { ...TODAY_CARDS.habits, name: 'Today' },
    lines: { name: 'Habit by habit', w: 12, h: 9, icon: 'calendar', part: (x) => [x.date, x.habits], draw: rows },
    trend: { name: 'How it goes', w: 12, h: 8, icon: 'gauge', part: (x) => [n, x.trends], actions: () => segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: String(n), onChange: (v) => { n = Number(v); board.update(d); } }), draw: (x) => trendBody('habits', x.trends, n) },
    streaks: { ...TODAY_CARDS.streaks, name: 'Days since' },
  };
  for (const [id, m] of Object.entries({ today: 5, lines: 5, trend: 5, streaks: 4 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-habits', cards, least: 34, first: [['today', 8, 10], ['lines', 12, 9], ['trend', 12, 8], ['streaks', 8, 7]].map(([id, w, x]) => ({ id, w, h: x })) });
  const back = removedPill('habits');
  view.append(h('div', { class: 'life habits' }, pageHead('Habits', 'Small things, often. A missed day costs nothing but the day.', toolbar(back, pill('New habit', () => habitForm(null, d?.date), { ic: 'plus' }), board.button)), board.el));
  async function draw() { const [t, trends, days] = await Promise.all([life.today(), life.trends(365), life.habitDays(WEEKS * 7)]); if (gone) return; d = { ...t, trends, habits: t.habits.map((x) => ({ ...x, ...days[x.id] })) }; board.update(d); back.look(); }
  try { await draw(); } catch (err) { fill(view, h('div', { class: 'life' }, h('h1', {}, 'Habits'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')))); return undefined; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
