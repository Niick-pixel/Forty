// Body: how you're doing. What you note daily is in the check-in and on Today; this page shows where it goes.
import { h, fill, fieldRow as field } from '../ui/dom.js';
import { segmented, nothing } from '../ui/kit.js';
import { spark } from '../ui/charts.js';
import { icon } from '../ui/icons.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { waterTile } from './today.js';
import { trendBody, patternBody } from './trends.js';
import { moveCard } from './measure.js';
import { countCard } from './count.js';
import { shelfCard } from './books.js';
import { showDay } from './day.js';
import { act } from './forms.js';
import { affects } from './affects.js';
import { FEEL, ENERGY, RESTED, face } from './feel.js';
import { openCheckin } from './checkin.js';
import { dataSection } from '../views/data.js';
import { reasons, NEEDS } from '../../shared/mood-reasons.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const LINES = [['mood', 'Mood'], ['energy', 'Energy'], ['sleep_q', 'Rested'], ['water', 'Water'], ['move_min', 'Moving']];
const kept = () => { try { const v = localStorage.getItem('body.over'); return LINES.some(([k]) => k === v) ? v : 'mood'; } catch { return 'mood'; } };
const second = () => { try { const v = localStorage.getItem('body.with') || ''; return LINES.some(([k]) => k === v) ? v : ''; } catch { return ''; } };
const WORDS = { mood: FEEL.map((x) => x[1]), energy: ENERGY };

/** Five weeks as faces, today last. A dot says there's a line for that day. */
function moodDays(d) {
  const from = addDays(d.date, -34); const days = Array.from({ length: 35 }, (_, i) => addDays(from, i)); const m = (x) => d.trends.days[x]?.mood ?? null; const mood = Object.fromEntries(Object.entries(d.trends.days).map(([k, x]) => [k, x.mood ?? null])); const r = reasons(mood, d.tagDays);
  const words = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`).toLowerCase();
  if (!days.some((x) => m(x) !== null)) return nothing('Five weeks as faces, one for each day you say how you feel.', h('button', { class: 'btn small', type: 'button', onclick: act(() => openCheckin()) }, 'Check in'), 'heat');
  const now = ['mood', 'energy'].filter((k) => d[k]).map((k) => `${k === 'mood' ? 'Mood' : 'Energy'} ${WORDS[k][d[k] - 1].toLowerCase()}`).join(', ');
  return h('div', { class: 'mood-days' }, now ? h('p', { class: 'small', style: { margin: 0 } }, h('b', {}, 'Today: '), now.toLowerCase(), '.') : null, h('div', { class: 'mood-grid', role: 'group', 'aria-label': 'Mood, five weeks' }, days.map((x) => h('button', { type: 'button', class: [m(x) !== null && `m${m(x)}`, x === d.date && 'today', d.lines[x] && 'has'].filter(Boolean).join(' '), title: d.lines[x] || null, 'aria-label': `${new Date(`${x}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })}: ${m(x) === null ? 'no mood noted' : WORDS.mood[m(x) - 1].toLowerCase()}${d.lines[x] ? `. ${d.lines[x]}` : ''}`, onclick: act(() => showDay(x)) }, m(x) !== null ? face(m(x) - 1) : null, h('span', {}, String(Number(x.slice(8))))))),
    h('div', { class: 'mood-key', 'aria-hidden': 'true' }, 'Low', [1, 2, 3, 4, 5].map((i) => h('i', { class: `m${i}` })), 'Great'),
    h('p', { class: 'small' }, r.more === null ? `What good days have in common shows after ${NEEDS} days with a mood and a word. ${NEEDS - r.n} to go.` : r.more.length ? `Good days often had: ${words(r.more.map((x) => x.tag))}. From ${r.n} days.` : `Nothing stands out on your good days yet. From ${r.n} days.`));
}

/** Four things at a glance: the last value, thirty days as a line, and how that is against the thirty before. */
function numbers(d) {
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length; const days = (from, len) => Array.from({ length: len }, (_, i) => addDays(d.date, from + i)); const at = (k, q) => d.trends.days[q]?.[k] ?? null;
  const one = (k, name, ic, say, share) => { const line = days(-29, 30).map((q) => at(k, q)); const have = line.filter((v) => v !== null); const was = days(-59, 30).map((q) => at(k, q)).filter((v) => v !== null); const last = line.findLastIndex((v) => v !== null); const v = last < 0 ? null : line[last];
    const by = have.length >= 7 && was.length >= 7 ? mean(have) - mean(was) : null; const same = by !== null && Math.abs(by) < share; const rest = by === null ? (have.length ? `${have.length} of 30 days noted` : 'nothing noted yet') : same ? 'about the same as the month before' : `${by > 0 ? 'higher' : 'lower'} than the month before`;
    return h('a', { class: 'lg-card hb-num body-num', href: `#/life/body/${k}` }, k === 'mood' && v ? h('span', { class: `num-pic face-pic m${v}` }, face(v - 1)) : h('span', { class: 'num-pic' }, icon(ic)), h('div', {}, h('h2', {}, name), h('div', { class: 'figure' }, v === null ? '–' : say(v)), h('p', { class: 'small muted' }, v !== null && last < 29 ? `${last === 28 ? 'yesterday' : `${29 - last} days ago`}, ${rest}` : rest)), have.length > 2 ? h('span', { class: 'num-line' }, spark(line, `${name}, 30 days`)) : null); };
  return h('div', { class: 'body-nums' }, one('mood', 'Mood', 'heart', (v) => WORDS.mood[v - 1], .15), one('energy', 'Energy', 'spark', (v) => ENERGY[v - 1], .15), d.me?.rested === false ? one('water', 'Water', 'drop', (v) => `${Math.round(v * 10) / 10}`, .4) : one('sleep_q', 'Rested', 'moon', (v) => RESTED[v - 1][1], .1), one('move_min', 'Moving', 'route', (v) => `${v} min`, 3));
}
/** The books you have open, with how far you are. */
const nowReading = (d) => { const list = (d.shelf?.books || []).filter((b) => !b.finished_at).slice(0, 4); return list.length ? h('div', { class: 'items books-now' }, list.map((b) => h('div', { class: 'item' }, h('a', { class: 'name', href: '#/life/books' }, b.title, h('span', { class: 'label' }, b.pages ? `page ${b.current_page} of ${b.pages}` : `page ${b.current_page || 0}`), b.pages ? h('div', { class: 'meter' }, h('div', { style: { width: `${Math.min(100, (b.current_page / b.pages) * 100)}%` } })) : null), h('button', { class: 'btn small', type: 'button', 'aria-label': `${b.title}: 10 pages more`, onclick: act(() => life.read(b.id, 10)) }, '+10')))) : shelfCard.draw(d); };

export async function renderBody(view, params) {
  if (params?.get('at') === 'data') { location.replace('#/settings/data'); return undefined; } // an old link
  let gone = false; let n = 30; let d = null; const thing = (id) => `#/life/body/${id}`;
  /** One card for every line over time. It remembers which one you looked at. */
  const over = { name: 'Over time', icon: 'gauge', part: (x) => [n, kept(), second(), x.trends], draw: (x) => { const k = kept(); const two = second(); const pick = h('div', { class: 'with-row two-pick' }, h('span', { class: 'small muted' }, 'with'), segmented({ label: 'A second line', options: [['', 'Nothing'], ...LINES.filter(([q]) => q !== k)], value: two === k ? '' : two, onChange: (v) => { try { localStorage.setItem('body.with', v); } catch { /* fine */ } board.update(d); } })); const el = trendBody(k, x.trends, n, two === k ? null : two); el.querySelector?.('.trend-sum')?.append(pick); return el; },
    actions: () => segmented({ label: 'What to show', options: LINES, value: kept(), onChange: (v) => { try { localStorage.setItem('body.over', v); } catch { /* fine */ } board.update(d); } }) };
  const cards = {
    numbers: { name: 'At a glance', w: 20, h: 4, tall: 150, bare: true, part: (x) => [x.date, x.trends, x.me?.rested], draw: numbers },
    water: { name: 'Water', w: 5, h: 13, ...waterTile(), href: thing('water') },
    move: { name: 'Moving', icon: 'gauge', href: thing('move_min'), part: (x) => [x.move, x.moveWeek, x.moves, x.recent, x.goals.moveMin, x.moveKinds], draw: moveCard },
    count: { ...countCard, name: 'What you count' }, days: { name: 'How you’ve felt', icon: 'heart', href: thing('mood'), part: (x) => [x.date, x.mood, x.energy, x.trends, x.lines, x.tagDays], actions: () => h('button', { class: 'btn small', type: 'button', onclick: act(() => openCheckin()) }, 'Check in'), draw: moodDays }, books: { ...shelfCard, name: 'Books', href: '#/life/books', draw: nowReading },
    over,
    goes: { name: 'What goes with what', w: 13, h: 10, icon: 'link', part: (x) => [x.trends, x.history.days], sized: { S: [215, 135], L: [760, 440] }, draw: (x, keep, size) => (size === 'L' ? [h('div', { class: 'goes-line' }, patternBody(x.trends, true)), affects(x.history.days)] : patternBody(x.trends)) },
  };
  const first = [['numbers', 20, 4], ['over', 40 / 3, 12], ['days', 20 / 3, 12], ['goes', 20 / 3, 10], ['move', 20 / 3, 10], ['count', 10 / 3, 10], ['books', 10 / 3, 10]].map(([id, w, x, under]) => ({ id, w, h: x, ...(under && { under }) })); // the glass of water is on Today; here it’s a line, and a card on the shelf
  for (const [id, m] of Object.entries({ numbers: 3, water: 8, move: 5, count: 5, days: 7, books: 5, over: 6, goes: 6 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-body', cards, first, least: 34 });
  const span = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: '30', onChange: (v) => { n = Number(v); board.update(d); } });
  const page = h('div', { class: 'life body-page' }, pageHead('Body', 'How you are, from what you tapped.', toolbar(span, h('a', { class: 'btn small', href: '#/settings/life' }, 'Goals and reminders'), board.button)), board.el);
  view.append(page);
  async function draw() { const [t, shelf] = await Promise.all([life.body(), life.shelf()]); if (gone) return; d = { ...t, shelf }; board.update(d); }
  // this page has to help when life.db doesn't open: here you can bring a backup back
  try { await draw(); } catch (err) { board.stop(); page.classList.add('fills'); fill(page, h('h1', {}, 'Body'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), h('section', { id: 'data' }, h('h2', {}, 'Your data'), await dataSection(field))); return () => { gone = true; }; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
