// Habits: all of them with five weeks side by side, by part of the day; how it goes, and the days since.
import { h, fill, plural } from '../ui/dom.js';
import { pill, nothing, segmented } from '../ui/kit.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { act, nice, habitForm } from './forms.js';
import { CARDS as TODAY_CARDS } from './today.js';
import { trendBody } from './trends.js';
import { removedPill } from './removed.js';
import { daysOff } from './off.js';
import { habitPic, habitControl, habitSay, own, readyHabits } from './habit-parts.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life; const DAYS = 35;
const PARTS = [['morning', 'Morning'], ['day', 'During the day'], ['evening', 'Evening'], [null, 'Any time']];

/** One line per habit: its picture and name, today's tick or number, a square for each day, and its run. */
function rows(d, keep) {
  if (!d.habits.length) return nothing('One line for each habit, one square for each day.', h('div', { class: 'row' }, h('button', { class: 'btn small primary', type: 'button', onclick: () => readyHabits() }, 'Choose from thirty'), h('button', { class: 'btn small', type: 'button', onclick: () => habitForm(null, d.date) }, 'Write your own')), 'heat');
  const days = Array.from({ length: DAYS }, (_, i) => addDays(d.date, i + 1 - DAYS)); const list = keep.show ? d.habits.filter((x) => (x.rule.freq === 'times' ? true : x.due || x.done)) : d.habits; const parts = PARTS.filter(([p]) => list.some((x) => (x.part || null) === p));
  const line = (x) => { const done = new Set(x.days); const some = new Set(x.valueDays || []); const n = days.filter((q) => done.has(q)).length;
    return h('div', { class: `hb-row ${own(x)}` }, habitPic(x), h('a', { class: 'name', href: `#/life/habit/${x.id}` }, x.name, h('span', { class: 'label' }, habitSay(x, d))), h('div', { class: 'hb-do' }, x.small && !x.done && x.due ? h('button', { class: 'btn small ghost', type: 'button', title: `Counts too: ${x.small}`, onclick: act(() => life.habit(x.id, d.date, true, 'small')) }, 'Smaller') : null, habitControl(x, d.date)),
      h('span', { class: 'squares', role: 'img', 'aria-label': `${n} of the last ${DAYS} days` }, days.map((q) => h('i', { class: [done.has(q) ? 'on' : some.has(q) && 'some', q === d.date && 'today', q < x.start && 'before'].filter(Boolean).join(' ') || null, title: `${nice(q)}: ${done.has(q) ? 'done' : some.has(q) ? 'part of it' : 'not done'}` }))),
      h('span', { class: 'hb-run', title: x.run.n ? `${plural(x.run.n, x.run.unit)} in a row` : null }, h('span', { class: 'figure' }, x.run.n ? String(x.run.n) : '–'), h('span', { class: 'label', style: { display: 'block' } }, x.run.n ? plural(x.run.n, x.run.unit).replace(/^\d+ /, '') : ''))); };
  return h('div', { class: 'hb' }, h('div', { class: 'hb-list scroll-in' }, parts.map(([p, name]) => { const mine = list.filter((x) => (x.part || null) === p); return [parts.length > 1 ? h('div', { class: 'hb-part' }, h('b', {}, name), h('span', { class: 'label' }, `${mine.filter((x) => x.done).length} of ${mine.length}`)) : null, mine.map(line)]; }), list.length ? null : h('p', { class: 'muted' }, 'Nothing is due today.')));
}

export async function renderHabits(view) {
  let gone = false; let n = 90; let d = null; let only = false; const keep = { show: false };
  const cards = {
    lines: { name: 'All your habits', w: 14, h: 16, icon: 'repeat', part: (x) => [x.date, x.habits, x.off, only, new Date().getHours()], fact: (x) => { const due = x.habits.filter((q) => q.due); return due.length ? `${due.filter((q) => q.done).length} of ${due.length} today` : ''; },
      actions: () => segmented({ label: 'Which', options: [['', 'All'], ['due', 'Today']], value: only ? 'due' : '', onChange: (v) => { only = v === 'due'; keep.show = only; board.update(d); } }), draw: (x) => rows(x, keep) },
    streaks: { ...TODAY_CARDS.streaks, name: 'Days since', w: 6, h: 8 },
    trend: { name: 'How it goes', w: 6, h: 8, icon: 'gauge', part: (x) => [n, x.trends], actions: () => segmented({ label: 'Time', options: [['30', '30'], ['90', '90'], ['365', 'Year']], value: String(n), onChange: (v) => { n = Number(v); board.update(d); } }), draw: (x) => trendBody('habits', x.trends, n) },
    today: { ...TODAY_CARDS.habits, name: 'Today' },
  };
  for (const [id, m] of Object.entries({ today: 5, lines: 6, trend: 5, streaks: 4 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-habits', cards, least: 34, first: [['lines', 14, 16], ['streaks', 6, 8], ['trend', 6, 8]].map(([id, w, x]) => ({ id, w, h: x })) });
  const back = removedPill('habits');
  view.append(h('div', { class: 'life habits' }, pageHead('Habits', 'Small things, often. A missed day costs nothing but the day.', toolbar(back, pill('Ideas', () => readyHabits(d?.habits)), pill('Days off', act(() => daysOff(d.date))), pill('New habit', () => habitForm(null, d?.date), { ic: 'plus' }), board.button)), board.el));
  async function draw() { const [t, trends, days] = await Promise.all([life.today(), life.trends(365), life.habitDays(DAYS)]); if (gone) return; d = { ...t, trends, habits: t.habits.map((x) => ({ ...x, ...days[x.id] })) }; board.update(d); back.look(); }
  try { await draw(); } catch (err) { fill(view, h('div', { class: 'life' }, h('h1', {}, 'Habits'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')))); return undefined; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
