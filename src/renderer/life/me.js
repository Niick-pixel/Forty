// Progress: a few lines that show how things have been going. Goals, reminders and your data are in Settings.
import { h, fill, fieldRow as field } from '../ui/dom.js';
import { segmented } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { nice } from './forms.js';
import { SLEPT } from './feel.js';
import { dataSection } from '../views/data.js';
import { patterns, MIN_DAYS } from '../../shared/patterns.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); e.append(...kids); return e; };
const hours = (m) => `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)}` : ''}`; const five = (v) => `${v.toFixed(1)} of 5`;
const KINDS = {
  sleep_q: { name: 'Sleep', lo: 1, hi: 3, say: (v) => SLEPT[Math.min(2, Math.max(0, Math.round(v) - 1))][1].toLowerCase() },
  sleep_min: { name: 'Hours of sleep', lo: 0, hi: 600, goal: 'sleepMin', say: hours, more: 'More sleep', on: (v) => `${hours(v)} of sleep` }, mood: { name: 'Mood', lo: 1, hi: 5, say: five, good: 'a better mood' }, energy: { name: 'Energy', lo: 1, hi: 5, say: five, good: 'more energy' },
  water: { name: 'Water', lo: 0, hi: 8, goal: 'water', say: (v) => `${v.toFixed(1).replace('.0', '')} glasses`, more: 'More water', on: (v) => `${v} glasses` }, move_min: { name: 'Move', lo: 0, hi: 30, goal: 'moveMin', say: (v) => `${Math.round(v)} min`, more: 'Moving more', on: (v) => `${Math.round(v)} minutes of moving` }, habits: { name: 'Habits', lo: 0, hi: 1, say: (v) => `${Math.round(v * 100)} % done`, more: 'More habits done', on: (v) => `${Math.round(v * 100)} % of habits` },
};

/** One line over time, fainter where nothing was noted. Hover or arrow keys read a day. */
function trend(kind, t, n) {
  const k = KINDS[kind]; const days = [...Array(n)].map((_, i) => addDays(t.to, i + 1 - n)); const vals = days.map((d) => t.days[d]?.[kind] ?? null); const have = vals.filter((v) => v !== null); const goal = k.goal ? t.goals[k.goal] : null;
  const W = 560; const H = 120; const hi = Math.max(k.hi, goal || 0, ...have) * ([1, 3, 5].includes(k.hi) ? 1 : 1.05); const x = (i) => 4 + (i / Math.max(1, n - 1)) * (W - 8); const y = (v) => H - 6 - ((v - k.lo) / (hi - k.lo)) * (H - 16);
  const read = h('span', { class: 'small muted' }); const rest = have.length ? `${have.length} of ${n} days noted` : ''; read.textContent = rest;
  const avg = have.reduce((a, b) => a + b, 0) / have.length;
  const head = h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, k.name), have.length ? h('span', { class: 'figure' }, k.say(avg)) : null);
  if (have.length < 3) return h('section', { class: 'lg-card trend' }, head, h('p', { class: 'muted small' }, kind === 'habits' ? have.length ? 'The line starts after three days.' : 'No habits yet. Add one on Today.' : have.length ? `${have.length === 1 ? 'One day' : 'Two days'} noted. The line starts after three.` : { sleep_q: 'Tap how you slept in the morning check-in.', mood: 'Tap how you feel in the morning check-in.', water: 'Tap the glasses on Today.' }[kind] || 'Nothing noted in this time.'));
  let d = ''; vals.forEach((v, i) => { if (v !== null) d += `${vals[i - 1] == null ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; });
  const lonely = vals.map((v, i) => (v !== null && vals[i - 1] == null && vals[i + 1] == null ? s('circle', { cx: x(i), cy: y(v), r: 3.5, class: 't-dot' }) : null)).filter(Boolean);
  const gap = s('path', { d: vals.map((v, i) => (v === null ? '' : `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).join('').replace('L', 'M'), class: 't-gap' }); // a faint thread over the days without a note
  const dot = s('circle', { r: 5, class: 't-here', visibility: 'hidden' }); const rule = s('line', { y1: 0, y2: H, class: 't-rule', visibility: 'hidden' });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: 'img', 'aria-label': `${k.name}: ${k.say(avg)} on average, ${rest}. Arrow keys read a day.` }, s('line', { x1: 0, x2: W, y1: H - 6, y2: H - 6, class: 't-base' }), goal ? s('line', { x1: 0, x2: W, y1: y(goal), y2: y(goal), class: 't-goal' }) : '', rule, gap, s('path', { d, class: 't-line' }), ...lonely, dot);
  let at = null; const known = vals.map((v, i) => (v === null ? null : i)).filter((i) => i !== null);
  const show = (i) => { at = i; const on = i !== null; for (const e of [dot, rule]) e.setAttribute('visibility', on ? 'visible' : 'hidden'); if (on) { dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(vals[i])); rule.setAttribute('x1', x(i)); rule.setAttribute('x2', x(i)); } read.textContent = on ? `${nice(days[i])}: ${k.say(vals[i])}` : rest; };
  svg.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(); const i = ((e.clientX - r.left) / r.width) * (n - 1); show(known.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a))); });
  svg.addEventListener('pointerleave', () => show(null)); svg.addEventListener('blur', () => show(null));
  svg.addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by) return; e.preventDefault(); const p = at === null ? known.length - 1 : Math.min(known.length - 1, Math.max(0, known.indexOf(at) + by)); show(known[p]); });
  read.setAttribute('role', 'status');
  return h('section', { class: 'lg-card trend' }, head, svg, h('footer', { class: 'row', style: { justifyContent: 'space-between' } }, read, goal ? h('span', { class: 'small muted t-key' }, `goal ${k.say(goal)}`) : null));
}

function patternCard(t) {
  const { found, waiting } = patterns(t.days); const best = waiting.sort((a, b) => b.n - a.n)[0];
  return h('section', { class: 'lg-card' }, h('h2', {}, 'What goes with what'),
    found.map((p) => { const X = KINDS[p.x]; const Y = KINDS[p.y]; return h('p', {}, h('b', {}, p.r > 0 ? `${X.more} goes with ${Y.good}.` : `${X.more} goes with ${Y.good.replace(/^a better/, 'a lower').replace(/^more/, 'less')}.`), ` ${Y.name} was ${p.high.toFixed(1)} on days with ${X.on(p.at)} or more, and ${p.low.toFixed(1)} on the others. From ${p.n} days.`); }),
    !found.length ? h('p', {}, waiting.length === 6 ? `Too early to say. A pattern needs at least ${MIN_DAYS} days where both things were noted${best.n ? `; ${KINDS[best.x].name.toLowerCase()} and ${KINDS[best.y].name.toLowerCase()} have ${best.n}` : ''}.` : 'Nothing clear in the last year. That’s an answer too.') : null,
    h('p', { class: 'small muted', style: { margin: 0 } }, 'Two things going together doesn’t say that one leads to the other. Medicine is never part of this.'));
}

const ALWAYS = ['sleep_q', 'mood', 'habits', 'water']; // the others appear once you note them

export async function renderMe(view, params) {
  if (params?.get('at') === 'data') { location.replace('#/settings/data'); return; }
  const page = h('div', { class: 'life fills me' }); view.append(page);
  let year;
  try { year = await life.trends(365); } catch (err) { fill(page, h('h1', {}, 'Progress'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), h('section', { id: 'data' }, h('h2', {}, 'Your data'), await dataSection(field))); return; } // this has to work when life.db doesn't
  let n = 30; const charts = h('div', { class: 'trends' }); const has = (k) => Object.values(year.days).some((x) => x[k] != null);
  const draw = () => fill(charts, [...ALWAYS, ...Object.keys(KINDS).filter((k) => !ALWAYS.includes(k) && has(k))].map((k) => trend(k, year, n)), patterns(year.days).found.length ? patternCard(year) : null);
  fill(page, pageHead('Progress', 'How the last weeks went.', segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: '30', onChange: (v) => { n = Number(v); draw(); } }), h('a', { class: 'btn', href: '#/settings/life' }, 'Goals and reminders')), charts);
  draw();
}
