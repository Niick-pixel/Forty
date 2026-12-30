// Body: how you're doing. What you note daily is in the check-in and on Today; this page shows where it goes.
import { h, fill, fieldRow as field } from '../ui/dom.js';
import { segmented, nothing } from '../ui/kit.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { CARDS as TODAY_CARDS, waterTile } from './today.js';
import { trendBody, patternBody } from './trends.js';
import { sleepCard, moveCard } from './measure.js';
import { countCard } from './count.js';
import { shelfCard } from './books.js';
import { showDay } from './day.js';
import { act } from './forms.js';
import { affects } from './affects.js';
import { openCheckin } from './checkin.js';
import { dataSection } from '../views/data.js';
import { reasons, NEEDS } from '../../shared/mood-reasons.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const LINES = [['sleep', 'Sleep'], ['mood', 'Mood'], ['energy', 'Energy'], ['water', 'Water'], ['move_min', 'Moving']];
const kept = () => { try { const v = localStorage.getItem('body.over'); return LINES.some(([k]) => k === v) ? v : 'sleep'; } catch { return 'sleep'; } };
const WORDS = { mood: ['Awful', 'Low', 'Okay', 'Good', 'Great'], energy: ['Empty', 'Low', 'Okay', 'High', 'Full'] };

/** Four weeks as squares, the current week last. A dot says there's a line for that day. */
function moodDays(d) {
  const from = addDays(d.date, -27); const days = Array.from({ length: 28 }, (_, i) => addDays(from, i)); const m = (x) => d.trends.days[x]?.mood ?? null; const mood = Object.fromEntries(Object.entries(d.trends.days).map(([k, x]) => [k, x.mood ?? null])); const r = reasons(mood, d.tagDays);
  const words = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`).toLowerCase();
  if (!days.some((x) => m(x) !== null)) return nothing('Four weeks as squares, one for each day you say how you feel.', h('button', { class: 'btn small', type: 'button', onclick: act(() => openCheckin()) }, 'Check in'), 'heat');
  const now = ['mood', 'energy'].filter((k) => d[k]).map((k) => `${k === 'mood' ? 'Mood' : 'Energy'} ${WORDS[k][d[k] - 1].toLowerCase()}`).join(', ');
  return h('div', { class: 'mood-days' }, now ? h('p', { class: 'small', style: { margin: 0 } }, h('b', {}, 'Today: '), now.toLowerCase(), '.') : null, h('div', { class: 'mood-grid', role: 'group', 'aria-label': 'Mood, four weeks' }, days.map((x) => h('button', { type: 'button', class: [m(x) !== null && `m${m(x)}`, x === d.date && 'today', d.lines[x] && 'has'].filter(Boolean).join(' '), title: d.lines[x] || null, 'aria-label': `${new Date(`${x}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })}: ${m(x) === null ? 'no mood noted' : WORDS.mood[m(x) - 1].toLowerCase()}${d.lines[x] ? `. ${d.lines[x]}` : ''}`, onclick: act(() => showDay(x)) }, String(Number(x.slice(8)))))),
    h('div', { class: 'mood-key', 'aria-hidden': 'true' }, 'Low', [1, 2, 3, 4, 5].map((i) => h('i', { class: `m${i}` })), 'Great'),
    h('p', { class: 'small' }, r.more === null ? `What good days have in common shows after ${NEEDS} days with a mood and a word. ${NEEDS - r.n} to go.` : r.more.length ? `Good days often had: ${words(r.more.map((x) => x.tag))}. From ${r.n} days.` : `Nothing stands out on your good days yet. From ${r.n} days.`));
}

export async function renderBody(view, params) {
  if (params?.get('at') === 'data') { location.replace('#/settings/data'); return undefined; } // an old link
  let gone = false; let n = 30; let d = null; const thing = (id) => `#/life/body/${id}`;
  /** One card for every line over time. It remembers which one you looked at. */
  const over = { name: 'Over time', icon: 'gauge', part: (x) => [n, kept(), x.trends], draw(x) { const has = (k) => Object.values(x.trends.days).some((y) => y[k] != null); return trendBody(kept() !== 'sleep' ? kept() : has('sleep_min') || !has('sleep_q') ? 'sleep_min' : 'sleep_q', x.trends, n); },
    actions: () => segmented({ label: 'What to show', options: LINES, value: kept(), onChange: (v) => { try { localStorage.setItem('body.over', v); } catch { /* fine */ } board.update(d); } }) };
  const cards = {
    water: { name: 'Water', w: 5, h: 13, ...waterTile(), href: thing('water') },
    sleep: { ...TODAY_CARDS.sleep, sized: undefined, name: 'Last night', href: thing('sleep_min'), part: (x) => [x.date, x.sleep, x.sleepTimes, x.recent, x.goals.sleepMin, x.bedtime], draw: (x, keep) => sleepCard(x, keep) },
    move: { name: 'Moving', icon: 'gauge', href: thing('move_min'), part: (x) => [x.move, x.moveWeek, x.moves, x.recent, x.goals.moveMin, x.moveKinds], draw: moveCard },
    count: { ...countCard, name: 'What you count' }, days: { name: 'How you’ve felt', icon: 'heart', href: thing('mood'), part: (x) => [x.date, x.mood, x.energy, x.trends, x.lines, x.tagDays], actions: () => h('button', { class: 'btn small', type: 'button', onclick: act(() => openCheckin()) }, 'Check in'), draw: moodDays }, books: { ...shelfCard, name: 'Books', href: '#/life/books' },
    over,
    goes: { name: 'What goes with what', w: 13, h: 10, icon: 'link', part: (x) => [x.trends, x.history.days], sized: { S: [215, 135], L: [760, 440] }, draw: (x, keep, size) => (size === 'L' ? [h('div', { class: 'goes-line' }, patternBody(x.trends, true)), affects(x.history.days)] : patternBody(x.trends)) },
  };
  const first = [['sleep', 9, 9], ['days', 6, 9], ['count', 5, 9], ['move', 8, 8], ['over', 12, 8], ['goes', 14, 11], ['books', 6, 11]].map(([id, w, x]) => ({ id, w, h: x })); // the glass of water is on Today; here it’s a line, and a card on the shelf
  for (const [id, m] of Object.entries({ water: 8, sleep: 7, move: 5, count: 5, days: 8, books: 6, over: 6, goes: 7 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-body', cards, first, least: 34 });
  const span = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: '30', onChange: (v) => { n = Number(v); board.update(d); } });
  const page = h('div', { class: 'life body-page' }, pageHead('Body', 'How you’re doing. A card’s name opens its own page.', toolbar(span, h('a', { class: 'btn small', href: '#/settings/life' }, 'Goals and reminders'), board.button)), board.el);
  view.append(page);
  async function draw() { const [t, shelf] = await Promise.all([life.body(), life.shelf()]); if (gone) return; d = { ...t, shelf }; board.update(d); }
  // this page has to help when life.db doesn't open: here you can bring a backup back
  try { await draw(); } catch (err) { board.stop(); page.classList.add('fills'); fill(page, h('h1', {}, 'Body'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), h('section', { id: 'data' }, h('h2', {}, 'Your data'), await dataSection(field))); return () => { gone = true; }; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
