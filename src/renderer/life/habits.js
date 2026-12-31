// Habits: all of them with half a year side by side, by part of the day; four numbers, twelve weeks, the days since, and what you could add.
import { h, fill, plural } from '../ui/dom.js';
import { pill, nothing, ring } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { barsChart } from '../ui/charts.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { act, nice, habitForm, undoToast } from './forms.js';
import { CARDS as TODAY_CARDS } from './today.js';
import { READY } from '../../shared/ready-habits.js';
import { removedPill } from './removed.js';
import { daysOff } from './off.js';
import { habitPic, habitControl, habitSay, own, readyHabits } from './habit-parts.js';
import { addDays, weekStart } from '../../shared/recurrence.js';
import { segmented } from '../ui/kit.js';

const life = window.api.life; const DAYS = 182;
const PARTS = [['morning', 'Morning'], ['day', 'During the day'], ['evening', 'Evening'], [null, 'Any time']];

/** One line per habit: its picture and name, today's tick or number, a square for each day, and its run. */
function rows(d, keep) {
  if (!d.habits.length) return nothing('One line for each habit, one square for each day.', h('div', { class: 'row' }, h('button', { class: 'btn small primary', type: 'button', onclick: () => readyHabits() }, 'Choose from thirty'), h('button', { class: 'btn small', type: 'button', onclick: () => habitForm(null, d.date) }, 'Write your own')), 'heat');
  const list = keep.show ? d.habits.filter((x) => (x.rule.freq === 'times' ? true : x.due || x.done)) : d.habits; const parts = PARTS.filter(([p]) => list.some((x) => (x.part || null) === p));
  // half a year in seven thin rows while there's room for it, else the last five weeks in one
  const big = innerHeight > 900 && list.length * 86 + parts.length * 34 < innerHeight - 210; const weeks = innerWidth > 1700 ? 26 : 13; const from = big ? addDays(weekStart(d.date), -7 * (weeks - 1)) : addDays(d.date, -34); const days = Array.from({ length: big ? weeks * 7 : 35 }, (_, i) => addDays(from, i));
  const line = (x) => { const done = new Set(x.days); const some = new Set(x.valueDays || []); const n = days.filter((q) => done.has(q)).length;
    return h('div', { class: `hb-row ${own(x)}` }, habitPic(x), h('a', { class: 'name', href: `#/life/habit/${x.id}` }, x.name, h('span', { class: 'label' }, habitSay(x, d))), h('div', { class: 'hb-do' }, x.small && !x.done && x.due ? h('button', { class: 'btn small ghost', type: 'button', title: `Counts too: ${x.small}`, onclick: act(() => life.habit(x.id, d.date, true, 'small')) }, 'Smaller') : null, habitControl(x, d.date)),
      h('span', { class: 'squares', role: 'img', 'aria-label': `${n} of the last ${big ? plural(weeks, 'week') : '35 days'}` }, days.map((q) => h('i', { class: [q > d.date ? 'ahead' : done.has(q) ? 'on' : some.has(q) && 'some', q === d.date && 'today', q < x.start && 'before'].filter(Boolean).join(' ') || null, title: q > d.date ? null : `${nice(q)}: ${done.has(q) ? 'done' : some.has(q) ? 'part of it' : 'not done'}` }))),
      h('span', { class: 'hb-run', title: x.run.n ? `${plural(x.run.n, x.run.unit)} in a row` : null }, h('span', { class: 'figure' }, x.run.n ? String(x.run.n) : '–'), h('span', { class: 'label', style: { display: 'block' } }, x.run.n ? plural(x.run.n, x.run.unit).replace(/^\d+ /, '') : ''))); };
  return h('div', { class: `hb ${big ? 'half' : ''}`.trim(), style: { '--weeks': weeks } }, h('div', { class: 'hb-list scroll-in' }, parts.map(([p, name]) => { const mine = list.filter((x) => (x.part || null) === p); return [parts.length > 1 ? h('div', { class: 'hb-part' }, h('b', {}, name), h('span', { class: 'label' }, `${mine.filter((x) => x.done).length} of ${mine.length}`)) : null, mine.map(line)]; }), list.length ? null : h('p', { class: 'muted' }, 'Nothing is due today.')));
}

/** The share of what was due, for each of the last weeks. Weeks before your first habit are left out. */
function weekly(d, n) {
  const mon = weekStart(d.date); return Array.from({ length: n }, (_, i) => { const a = addDays(mon, -7 * (n - 1 - i)); const v = Array.from({ length: 7 }, (_, k) => d.trends.days[addDays(a, k)]?.habits ?? null).filter((x) => x !== null); return { start: a, value: v.length ? v.reduce((p, q) => p + q, 0) / v.length : null }; });
}
/** How often you took a habit up again after a missed day, this half year. */
const comebacks = (d) => d.habits.filter((x) => x.rule.freq !== 'times').reduce((sum, x) => { const xs = [...x.days].sort(); return sum + xs.slice(1).filter((q, i) => { const gap = (new Date(q) - new Date(xs[i])) / 864e5; return gap > 1 && gap < 22; }).length; }, 0);

function numbers(d) {
  const due = d.habits.filter((x) => x.due); const done = due.filter((x) => x.done).length; const [last, now] = weekly(d, 2); const best = [...d.habits].filter((x) => x.run.n).sort((a, b) => b.run.n * (b.run.unit === 'week' ? 7 : 1) - a.run.n * (a.run.unit === 'week' ? 7 : 1))[0]; const back = comebacks(d); const pc = (v) => `${Math.round(v * 100)}%`;
  const tile = (pic, name, big, sub) => h('div', { class: 'lg-card hb-num' }, pic, h('div', {}, h('h2', {}, name), h('div', { class: 'figure', 'data-roll': '' }, big), h('p', { class: 'small muted' }, sub)));
  const pic = (ic) => h('span', { class: 'num-pic' }, icon(ic));
  return h('div', { class: 'hb-nums' }, tile(due.length ? ring(done / due.length, `${done} of ${due.length} done today`) : pic('moon'), 'Today', due.length ? `${done} of ${due.length}` : 'Free', due.length ? (done === due.length ? 'all done' : `${due.length - done} to go`) : 'nothing is due'), tile(now.value === null ? pic('calendar') : ring(now.value, 'This week'), 'This week', now.value === null ? '–' : pc(now.value), last.value === null ? 'of what was due' : `${pc(last.value)} last week`),
    tile(pic('flame'), 'Longest run now', best ? plural(best.run.n, best.run.unit) : '–', best ? best.name : 'starts with one day'), tile(pic('repeat'), 'Back after a miss', String(back), back ? 'times in half a year. That’s what counts' : 'A missed day costs nothing'));
}

/** Six you don't have yet, as big buttons. One tap adds it, one more takes it back. */
function ideas(d) {
  const have = new Set(d.habits.map((x) => x.name.toLowerCase())); const free = READY.flatMap(([group, xs]) => xs.map((x) => ({ ...x, group }))).filter((x) => !have.has(x.name.toLowerCase())); const seed = Number(d.date.slice(8)); const groups = new Map(); for (const x of free) groups.set(x.group, [...(groups.get(x.group) || []), x]);
  const six = []; for (let k = 0; six.length < 6 && k < 30; k++) { const gs = [...groups.values()]; const g = gs[k % gs.length]; const x = g?.[(seed + Math.floor(k / gs.length)) % g.length]; if (x && !six.includes(x)) six.push(x); }
  return h('div', { class: 'hb-ideas' }, six.map(({ group, ...x }) => h('button', { type: 'button', onclick: act(async () => { const id = await life.addHabit({ annoy: 'quiet', ...x }); undoToast(`“${x.name}” added.`, () => life.archiveHabit(id)); }) }, h('span', { class: 'num-pic' }, icon(x.icon)), h('span', {}, h('b', {}, x.name), h('span', { class: 'small muted' }, x.kind === 'number' ? `${x.target} ${x.unit} a day` : x.kind === 'limit' ? `at most ${x.target} ${x.unit}` : x.rule.freq === 'times' ? `${x.rule.times} times a week` : group)), icon('plus'))));
}

export async function renderHabits(view) {
  let gone = false; let n = 12; let d = null; let only = false; const keep = { show: false };
  const cards = {
    lines: { name: 'All your habits', w: 13 + 1 / 3, h: 12, tall: 900, icon: 'repeat', part: (x) => [x.date, x.habits, x.off, only, new Date().getHours()], fact: (x) => { const due = x.habits.filter((q) => q.due); return due.length ? `${due.filter((q) => q.done).length} of ${due.length} today` : ''; },
      actions: () => segmented({ label: 'Which', options: [['', 'All'], ['due', 'Today']], value: only ? 'due' : '', onChange: (v) => { only = v === 'due'; keep.show = only; board.update(d); } }), draw: (x) => rows(x, keep) },
    numbers: { name: 'Four numbers', w: 6 + 2 / 3, h: 5, tall: 300, bare: true, part: (x) => [x.date, x.habits, x.trends], draw: numbers },
    ideas: { name: 'Ideas for you', w: 13 + 1 / 3, h: 4, tall: 270, icon: 'sparkles', part: (x) => [x.date, x.habits.map((q) => q.name)], actions: () => pill('All thirty', () => readyHabits(d?.habits)), draw: ideas },
    streaks: { ...TODAY_CARDS.streaks, name: 'Days since', w: 6 + 2 / 3, h: 6, tall: 480 },
    trend: { name: 'How it goes', w: 6 + 2 / 3, h: 7, icon: 'gauge', part: (x) => [n, x.date, x.trends], actions: () => segmented({ label: 'Time', options: [['12', '12 weeks'], ['26', 'Half a year']], value: String(n), onChange: (v) => { n = Number(v); board.update(d); } }),
      draw: (x) => { const w = weekly(x, n); const k = w.findIndex((q) => q.value !== null); const on = k < 0 ? [] : w.slice(Math.min(k, n - 6)); return on.length ? barsChart(on.map((q) => ({ label: `Week of ${nice(q.start)}`, short: String(Number(q.start.slice(8))) + (Number(q.start.slice(8)) < 8 ? ` ${new Date(`${q.start}T12:00`).toLocaleDateString('en', { month: 'short' })}` : ''), value: q.value === null ? 0 : Math.round(q.value * 100) })), { format: (v) => `${v}%`, max: 100, name: 'Done', ariaLabel: 'The share of habits done each week' }) : nothing('Bars start with your first week.', null, 'bars'); } },
    today: { ...TODAY_CARDS.habits, name: 'Today' },
  };
  for (const [id, m] of Object.entries({ today: 5, lines: 6, trend: 5, streaks: 4, numbers: 4, ideas: 5 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-habits', cards, least: 34, first: [['lines', 13 + 1 / 3, 13], ['numbers', 6 + 2 / 3, 5], ['trend', 6 + 2 / 3, 7], ['ideas', 13 + 1 / 3, 5], ['streaks', 6 + 2 / 3, 6]].map(([id, w, x]) => ({ id, w, h: x })) });
  const back = removedPill('habits');
  view.append(h('div', { class: 'life habits' }, pageHead('Habits', 'Small things, often. A missed day costs nothing but the day.', toolbar(back, pill('Days off', act(() => daysOff(d.date))), pill('New habit', () => habitForm(null, d?.date), { ic: 'plus' }), board.button)), board.el));
  async function draw() { const [t, trends, days] = await Promise.all([life.today(), life.trends(365), life.habitDays(DAYS)]); if (gone) return; d = { ...t, trends, habits: t.habits.map((x) => ({ ...x, ...days[x.id] })) }; board.update(d); back.look(); }
  try { await draw(); } catch (err) { fill(view, h('div', { class: 'life' }, h('h1', {}, 'Habits'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')))); return undefined; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
