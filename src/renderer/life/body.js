// Body: how you are. Quick to note, worth looking at. The first page is what you tap; the next ones show how it goes.
import { h, fill, fieldRow as field } from '../ui/dom.js';
import { segmented, nothing } from '../ui/kit.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { CARDS as TODAY_CARDS, waterTile, face, battery } from './today.js';
import { trendBody, patternBody, KINDS } from './trends.js';
import { sleepCard, moveCard, tagRow } from './measure.js';
import { countCard } from './count.js';
import { shelfCard } from './books.js';
import { showDay } from './day.js';
import { act } from './forms.js';
import { affects } from './affects.js';
import { dataSection } from '../views/data.js';
import { reasons, NEEDS } from '../../shared/mood-reasons.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const WORDS = { mood: ['Awful', 'Low', 'Okay', 'Good', 'Great'], energy: ['Empty', 'Low', 'Okay', 'High', 'Full'] };

/** The faces, the energy, and under them what was part of the day. */
const feel = (d) => h('div', { class: 'feel-in' }, [['mood', 'Mood', face], ['energy', 'Energy', battery]].map(([kind, name, pic]) => h('div', { class: 'five', role: 'group', 'aria-label': name }, h('div', { class: 'label' }, name, d[kind] ? `: ${WORDS[kind][d[kind] - 1].toLowerCase()}` : ''),
  h('div', {}, WORDS[kind].map((w, i) => h('button', { type: 'button', 'aria-label': `${name}: ${w}`, title: w, 'aria-pressed': String(d[kind] === i + 1), onclick: act(() => life.metric(d.date, kind, d[kind] === i + 1 ? null : i + 1)) }, pic(i)))))),
h('div', {}, h('div', { class: 'label', style: { marginBottom: '6px' } }, 'What was part of it?'), tagRow(d.date, d.tagWords, d.tags, { most: 9 })));

/** Four weeks as squares, the current week last. A dot says there's a line for that day. */
function moodDays(d) {
  const from = addDays(d.date, -27); const days = Array.from({ length: 28 }, (_, i) => addDays(from, i)); const m = (x) => d.trends.days[x]?.mood ?? null; const mood = Object.fromEntries(Object.entries(d.trends.days).map(([k, x]) => [k, x.mood ?? null])); const r = reasons(mood, d.tagDays);
  const words = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`).toLowerCase();
  if (!days.some((x) => m(x) !== null)) return nothing('Four weeks as squares, one for each day you note your mood.', null, 'heat');
  return h('div', { class: 'mood-days' }, h('div', { class: 'mood-grid', role: 'group', 'aria-label': 'Mood, four weeks' }, days.map((x) => h('button', { type: 'button', class: [m(x) !== null && `m${m(x)}`, x === d.date && 'today', d.lines[x] && 'has'].filter(Boolean).join(' '), title: d.lines[x] || null, 'aria-label': `${new Date(`${x}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })}: ${m(x) === null ? 'no mood noted' : WORDS.mood[m(x) - 1].toLowerCase()}${d.lines[x] ? `. ${d.lines[x]}` : ''}`, onclick: act(() => showDay(x)) }, String(Number(x.slice(8)))))),
    h('div', { class: 'mood-key', 'aria-hidden': 'true' }, 'Low', [1, 2, 3, 4, 5].map((i) => h('i', { class: `m${i}` })), 'Great'),
    h('p', { class: 'small' }, r.more === null ? `What good days have in common shows after ${NEEDS} days with a mood and a word. ${NEEDS - r.n} to go.` : r.more.length ? `Good days often had: ${words(r.more.map((x) => x.tag))}. From ${r.n} days.` : `Nothing stands out on your good days yet. From ${r.n} days.`));
}

export async function renderBody(view, params) {
  if (params?.get('at') === 'data') { location.replace('#/settings/data'); return undefined; } // an old link
  let gone = false; let n = 30; let d = null; const thing = (id) => `#/life/body/${id}`;
  const line = (kind, name, w = 5) => ({ name, w, h: 8, href: thing(kind === 'sleep' ? 'sleep_min' : kind), icon: { sleep: 'moon', mood: 'heart', energy: 'spark', water: 'drop', move_min: 'gauge' }[kind], part: (x) => [n, x.trends], draw: (x) => trendBody(kind === 'sleep' ? (Object.values(x.trends.days).some((y) => y.sleep_min != null) ? 'sleep_min' : 'sleep_q') : kind, x.trends, n) });
  const cards = {
    water: { name: 'Water', w: 5, h: 13, ...waterTile(), href: thing('water') },
    sleep: { ...TODAY_CARDS.sleep, sized: undefined, name: 'Last night', href: thing('sleep_min'), part: (x) => [x.date, x.sleep, x.sleepTimes, x.recent, x.goals.sleepMin, x.bedtime], draw: (x, keep) => sleepCard(x, keep) },
    feel: { name: 'How you feel', icon: 'heart', href: thing('mood'), part: (x) => [x.date, x.mood, x.energy, x.tagWords, x.tags], draw: feel },
    move: { name: 'Moving', icon: 'gauge', href: thing('move_min'), part: (x) => [x.move, x.moveWeek, x.moves, x.recent, x.goals.moveMin, x.moveKinds], draw: moveCard },
    count: { ...countCard, name: 'What you count' }, days: { name: 'Four weeks', icon: 'calendar', part: (x) => [x.date, x.trends, x.lines, x.tagDays], draw: moodDays }, books: { ...shelfCard, name: 'Books', href: '#/life/books' },
    sleepline: line('sleep', 'Sleep over time'), mood: line('mood', KINDS.mood.name), energy: line('energy', KINDS.energy.name), waterline: line('water', 'Water over time'), moveline: line('move_min', 'Moving over time'),
    goes: { name: 'What goes with what', w: 10, h: 8, icon: 'link', part: (x) => x.trends, draw: (x) => patternBody(x.trends) },
    affects: { name: 'What affects what', w: 20, h: 9, icon: 'sliders', part: (x) => x.trends, draw: (x) => affects(x.history.days) },
  };
  const first = [['water', 4, 16], ['sleep', 8, 9], ['feel', 8, 9], ['move', 7, 7], ['count', 9, 7], ['days', 6, 11], ['goes', 7, 11], ['books', 7, 11], ['sleepline', 5, 8], ['mood', 5, 8], ['energy', 5, 8], ['waterline', 5, 8], ['moveline', 20, 8], ['affects', 20, 9]].map(([id, w, x]) => ({ id, w, h: x }));
  for (const [id, m] of Object.entries({ water: 8, sleep: 7, feel: 7, move: 5, count: 5, days: 8, books: 6, sleepline: 5, mood: 5, energy: 5, waterline: 5, moveline: 5, goes: 7, affects: 11 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-body', cards, first, least: 34 });
  const span = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: '30', onChange: (v) => { n = Number(v); board.update(d); } });
  const page = h('div', { class: 'life body-page' }, pageHead('Body', 'How you are, in a few taps. A card’s name opens its own page.', toolbar(span, h('a', { class: 'btn small', href: '#/settings/life' }, 'Goals and reminders'), board.button)), board.el);
  view.append(page);
  async function draw() { const [t, shelf] = await Promise.all([life.body(), life.shelf()]); if (gone) return; d = { ...t, shelf }; board.update(d); }
  // this page has to help when life.db doesn't open: here you can bring a backup back
  try { await draw(); } catch (err) { board.stop(); page.classList.add('fills'); fill(page, h('h1', {}, 'Body'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), h('section', { id: 'data' }, h('h2', {}, 'Your data'), await dataSection(field))); return () => { gone = true; }; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
