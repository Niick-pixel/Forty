// One thing over time, on its own page: 30 days, 90 or a year, and any day can be put right from its bar.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, choices, segmented, iconButton, nothing, pill } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { svg, niceTicks } from '../ui/charts.js';
import { act, nice, undoToast, howLong } from './forms.js';
import { showDay } from './day.js';
import { SLEPT, FEEL } from './feel.js';
import { sleepSheet, moveSheet, bedSay, hoursOf, drunk, drunkUnit, drinkSettings, hm, tagRow } from './measure.js';
import { trackerForm, valueControl, typeNumber, said, metGoal } from './count.js';
import { addDays, weekday } from '../../shared/recurrence.js';
import { clock } from '../../shared/sleep-times.js';

const life = window.api.life; const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** What each kind is called, how a value reads, and whether a value meets the goal. d is this page's data. */
function about(kind, d) {
  if (kind.startsWith('t-')) { const t = d.trackers.find((x) => x.id === kind.slice(2)); if (!t) return null; return { name: t.name, key: `t:${t.id}`, t, lo: t.kind === 'five' ? 1 : 0, hi: { yes: 1, five: 5 }[t.kind] || null, from0: t.kind !== 'number' || t.good !== 'none' || (t.step || 1) >= 1, goal: t.goal, say: (v) => said(t, v), avg: (v) => (t.kind === 'yes' ? `${Math.round(v * 100)} % of days` : said(t, v)), good: (v) => metGoal(t, v) }; }
  const g = d.goals; const five = (words) => (v) => `${words[Math.round(v) - 1]?.toLowerCase()}, ${Math.round(v * 10) / 10} of 5`;
  return { sleep_min: { name: 'Sleep', goal: g.sleepMin, say: (v) => `${hoursOf(Math.round(v))} h`, axis: (v) => String(Math.round(v / 6) / 10), good: (v) => v >= g.sleepMin }, water: { name: 'Water', goal: g.water, say: (v) => `${drunk(d, v)} ${drunkUnit(d, v)}`, axis: (v) => drunk(d, v), good: (v) => v >= g.water },
    move_min: { name: 'Moving', goal: g.moveMin, say: (v) => howLong(Math.round(v)) || '0 min', good: (v) => v >= g.moveMin }, mood: { name: 'Mood', lo: 0, hi: 5, say: five(FEEL.map((x) => x[1])), good: (v) => v >= 4 }, energy: { name: 'Energy', lo: 0, hi: 5, say: five(['Empty', 'Low', 'Okay', 'High', 'Full']), good: (v) => v >= 4 }, sleep_q: { name: 'How you slept', lo: 0, hi: 3, say: (v) => SLEPT[Math.min(2, Math.max(0, Math.round(v) - 1))][1].toLowerCase(), good: (v) => v >= 3 } }[kind] || null;
}

/** Bars for every day. Click one, or walk with the arrow keys and press Enter. */
export function dayBars(days, k, onPick, onRead) {
  const box = h('div', { class: 'day-bars' }); let at = null; let size = '';
  const plot = () => {
    const W = box.clientWidth; const H = box.clientHeight; if (W < 60 || H < 60 || size === `${W} ${H}`) return; size = `${W} ${H}`;
    const have = days.map((x) => x.value).filter((v) => v != null); const top0 = k.hi || Math.max(k.goal || 0, ...have, 1); let lo = 0; if (k.from0 === false && have.length) { const min = Math.min(...have, k.goal ?? Infinity); const max = Math.max(...have, k.goal ?? -Infinity); lo = Math.max(0, min - (max - min || 1) * 0.6); } // a weight that moves between 71 and 73 needs its own floor
    const ticks = k.hi ? Array.from({ length: k.hi + 1 }, (_, i) => i) : niceTicks(top0 - lo, 3).map((v) => v + (lo ? Math.floor(lo) : 0)); const hi = Math.max(...ticks, top0); const base = lo ? Math.floor(lo) : 0; const L = 34; const B = 22; const y = (v) => H - B - ((v - base) / (hi - base || 1)) * (H - B - 10); const step = (W - L) / days.length; const w = Math.max(1.5, Math.min(26, step * 0.72)); const every = Math.ceil(days.length / Math.max(2, Math.floor((W - L) / 88)));
    const bars = days.map((x, i) => { const cx = L + step * (i + 0.5); const v = x.value; const yy = v == null ? H - B - 3 : Math.min(H - B - 3, y(v)); const g = svg('g', { 'data-i': i }, svg('rect', { x: cx - w / 2, y: yy, width: w, height: H - B - yy, rx: Math.min(4, w / 2), class: v == null ? 'empty' : `db ${k.good?.(v) ? 'good' : ''}` }), svg('rect', { x: L + step * i, y: 0, width: step, height: H - B, class: 'hit' })); return g; });
    const names = days.map((x, i) => { if ((days.length - 1 - i) % every || i < every / 3) return null; const t = svg('text', { x: Math.min(W - 2, L + step * (i + 0.5) + 14), y: H - 5, 'text-anchor': 'end' }); t.textContent = new Date(`${x.date}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'short' }); return t; });
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: 'group', 'aria-roledescription': 'chart', 'aria-label': `${k.name}, ${days.length} days, ${have.length} noted. Arrow keys read a day, Enter changes it.` }, ticks.map((v) => [svg('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'grid' }), (() => { const t = svg('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }); t.textContent = (k.axis || ((n) => String(Math.round(n * 100) / 100)))(v); return t; })()]), bars, k.goal != null ? svg('line', { x1: L, x2: W, y1: y(k.goal), y2: y(k.goal), class: 'goal' }) : null, names);
    const show = (i) => { bars[at]?.classList.remove('on'); at = i; bars[i]?.classList.add('on'); onRead(i === null ? null : days[i]); };
    const which = (e) => { const g = e.target.closest('g[data-i]'); return g ? Number(g.dataset.i) : null; };
    s.addEventListener('pointermove', (e) => { const i = which(e); if (i !== null && i !== at) show(i); }); s.addEventListener('pointerleave', () => show(null)); s.addEventListener('blur', () => show(null)); s.addEventListener('click', (e) => { const i = which(e); if (i !== null) onPick(days[i]); });
    s.addEventListener('keydown', (e) => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); show(Math.min(days.length - 1, Math.max(0, (at ?? days.length) + n))); } else if ((e.key === 'Enter' || e.key === ' ') && at !== null) { e.preventDefault(); onPick(days[at]); } });
    const held = box.contains(document.activeElement); box.replaceChildren(s); if (held) s.focus();
  };
  let due = 0; new ResizeObserver(() => { cancelAnimationFrame(due); due = requestAnimationFrame(plot); }).observe(box); // the next frame: drawing here would resize what's being measured
  return box;
}

/** Puts one day right. */
export function fixDay(kind, d, date) {
  const v = d.trends.days[date]?.[about(kind, d).key || kind] ?? null; const today = date === d.date;
  if (kind.startsWith('t-')) { const { t } = about(kind, d); return t.kind === 'number' ? typeNumber(t, date, v) : sheet((close) => [h('h2', {}, t.name), h('p', { class: 'muted' }, nice(date)), choices({ label: t.name, clear: true, cols: 5, value: v, options: t.kind === 'yes' ? [[1, 'Yes'], [0, 'No']] : [1, 2, 3, 4, 5].map((n) => [n, String(n)]), onChange: act(async (n) => { await life.track(t.id, date, n); close(true); }) })], { label: t.name }); }
  if (kind === 'sleep_min') { const s = d.sleepYear[date]; const up = s?.up || d.me.wake; const [hh, mm] = up.split(':').map(Number); return sleepSheet(date, { bed: s?.bed || clock(hh * 60 + mm - (v ?? d.goals.sleepMin)), up, goal: d.goals.sleepMin, sleep: v }); }
  if (kind === 'mood' || kind === 'energy' || kind === 'sleep_q') { const words = kind === 'mood' ? FEEL : kind === 'sleep_q' ? SLEPT : [[1, 'Empty'], [2, 'Low'], [3, 'Okay'], [4, 'High'], [5, 'Full']];
    return sheet((close) => [h('h2', {}, `${about(kind, d).name}, ${nice(date)}`), choices({ label: about(kind, d).name, clear: true, cols: words.length, value: v, options: words, onChange: act((n) => life.metric(date, kind, n)) }), kind === 'mood' ? [h('p', { class: 'label', style: { margin: '14px 0 6px' } }, 'What was part of it?'), tagRow(date, d.tagWords, d.tagDays[date] || [])] : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: () => { close(); showDay(date); } }, 'The whole day'), h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, 'Done'))], { label: about(kind, d).name }); }
  let n = v || 0; const step = kind === 'water' ? 1 : 5; const big = h('div', { class: 'figure', style: { fontSize: '52px' }, role: 'status' }); const say = () => { big.textContent = kind === 'water' ? drunk(d, n) : String(n); }; say(); const by = (x) => act(async () => { n = Math.max(0, Math.round((n + x) * 10) / 10); await life.metric(date, kind, n || null); say(); });
  return sheet((close) => [h('h2', {}, `${about(kind, d).name}, ${nice(date)}`), h('div', { class: 'row', style: { gap: '18px', justifyContent: 'center', margin: '8px 0' } }, iconButton('minus', 'Less', by(-step)), h('div', { style: { textAlign: 'center' } }, big, h('div', { class: 'label' }, kind === 'water' ? drunkUnit(d) : 'minutes')), iconButton('plus', 'More', by(step))),
    h('div', { class: 'actions' }, kind === 'move_min' ? h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: () => { close(); moveSheet({ ...d, moves: today ? d.moves : [] }, date); } }, 'Say what it was') : null, v === null ? null : h('button', { class: 'btn', type: 'button', onclick: act(async () => { await life.metric(date, kind, null); close(true); undoToast('Taken away.', () => life.metric(date, kind, v)); }) }, 'Not noted'), h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Done'))], { label: about(kind, d).name });
}

export async function renderThing(view, params) {
  const kind = { sleep: 'sleep_min', move: 'move_min' }[params.id] || params.id; const page = h('div', { class: 'life thing-page fills' }); view.append(page); let gone = false; let n = 90; let sig = '';
  const read = h('span', { class: 'small', role: 'status' });
  function paint(d) {
    const k = about(kind, d); if (!k) { fill(page, pageHead('Body', null), h('section', { class: 'lg-card grow-card' }, nothing('That isn’t here any more.', h('a', { class: 'btn', href: '#/life/body' }, 'Open Body'), 'list'))); return; }
    const all = Array.from({ length: n }, (_, i) => { const date = addDays(d.date, i + 1 - n); return { date, value: d.trends.days[date]?.[k.key || kind] ?? null }; }); const first = all.findIndex((x) => x.value !== null); const days = n > 30 && first > 0 && n - first < n * 0.6 ? all.slice(Math.min(first, n - 30)) : all; // no months of nothing before you began
    const have = all.filter((x) => x.value !== null); const avg = have.length ? mean(have.map((x) => x.value)) : null; const down = k.t?.good === 'down'; const best = have.toSorted((a, b) => (down ? a.value - b.value : b.value - a.value) || b.date.localeCompare(a.date))[0]; const met = k.goal != null ? have.filter((x) => k.good(x.value)).length : null;
    const before = Object.entries(d.trends.days).filter(([q, x]) => q <= addDays(d.date, -n) && q > addDays(d.date, -2 * n) && x[k.key || kind] != null).map(([, x]) => x[k.key || kind]); const change = have.length >= 7 && before.length >= 7 ? avg - mean(before) : null;
    const by = NAMES.map((name, i) => { const xs = have.filter((x) => weekday(x.date) === i).map((x) => x.value); return { name, v: xs.length >= 2 ? mean(xs) : null }; }); const top = Math.max(...by.map((x) => x.v || 0), 1e-9); const low = k.from0 === false ? Math.min(...by.filter((x) => x.v !== null).map((x) => x.v)) * 0.98 : 0;
    const rest = `${have.length} of ${n} days noted. Click a day to change it.`; read.textContent = rest;
    const f = (name, v, sub = null) => h('div', {}, h('div', { class: 'label' }, name), h('div', { class: 'figure' }, v), sub ? h('div', { class: 'small muted' }, sub) : null);
    const extra = kind === 'sleep_min' ? bedSay(d.bedtime) || 'Set the clock on a few nights, and it says here how regular your bedtime is.' : kind === 'move_min' ? movesSay(d) : kind === 'water' ? whenSay(d) : null;
    fill(page, h('a', { class: 'back small', href: '#/life/body' }, '← Body'), pageHead(k.name, k.goal != null ? `Goal: ${k.say(k.goal)}` : null, segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: String(n), onChange: (v) => { n = Number(v); sig = ''; draw(); } }), kind === 'water' ? pill('Sizes and goal', () => drinkSettings(d)) : null, k.t ? pill('Change', act(async () => { if (await trackerForm(k.t) === 'gone') location.hash = '#/life/body'; })) : null),
      h('div', { class: 'thing-grid' }, h('section', { class: 'lg-card', 'aria-label': k.name }, dayBars(days, k, (x) => fixDay(kind, d, x.date), (x) => { read.textContent = x ? `${nice(x.date)}: ${x.value === null ? 'nothing noted' : k.say(x.value)}` : rest; }), h('div', { class: 'thing-foot' }, read, k.t ? valueControl(k.t, d.date, k.t.days[d.date] ?? null) : h('button', { class: 'btn small', type: 'button', onclick: () => fixDay(kind, d, d.date) }, 'Note today'))),
        h('div', { class: 'thing-side' }, h('section', { class: 'lg-card' }, h('h2', {}, 'In short'), have.length ? h('div', { class: 'facts' }, f('On average', (k.avg || k.say)(Math.round(avg * (k.t?.kind === 'yes' ? 100 : 10)) / (k.t?.kind === 'yes' ? 100 : 10)).replace(/^(\w+), /, ''), kind === 'mood' || kind === 'energy' ? k.say(avg).split(',')[0] : null), k.t?.kind === 'yes' ? f('Days with it', String(have.filter((x) => x.value).length)) : f(down ? 'Lowest' : k.t?.good === 'none' ? 'Highest' : 'Best', k.say(best.value).replace(/^(\w+), /, ''), nice(best.date)), met === null ? null : f('Goal reached', plural(met, 'day'), `of ${have.length}`), change === null || k.t?.kind === 'yes' ? null : f('Before that', k.say(Math.round((avg - change) * 10) / 10).replace(/^(\w+), /, ''), `the ${n} days before`)) : h('p', { class: 'muted' }, 'It starts with the first day you note.'), extra ? h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, extra) : null),
          h('section', { class: 'lg-card' }, h('h2', {}, 'By day of the week'), by.some((x) => x.v !== null) ? h('div', { class: 'by-day' }, [1, 2, 3, 4, 5, 6, 0].map((i) => [h('span', { class: 'small' }, by[i].name.slice(0, 3)), h('div', { class: 'meter' }, h('div', { style: { width: `${by[i].v === null ? 0 : Math.max(2, ((by[i].v - low) / (top - low || 1)) * 100)}%` } })), h('span', { class: 'label' }, by[i].v === null ? '–' : (k.avg || k.say)(Math.round(by[i].v * 10) / 10).replace(/^\w+, /, '').replace(/ (of days|of 5|glasses|litres)$/, ''))])) : h('p', { class: 'muted small' }, 'Shows here after two of the same weekday.')))));
  }
  async function draw() { const d = await life.body(); if (gone) return; const now = JSON.stringify([n, d.trends, d.goals, d.trackers, d.moves, d.sleepYear, d.tagDays, d.drinkSettings]); if (now === sig) return; sig = now; paint(d); }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {})); return () => { gone = true; off(); };
}

/** "Mostly walking: 4 h 20 of the last 30 days." */
function movesSay(d) { const sum = {}; for (const x of d.moveMonth || []) sum[x.kind] = (sum[x.kind] || 0) + x.minutes; const list = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 3); return list.length ? `Last 30 days: ${list.map(([k, m]) => `${k.toLowerCase()} ${howLong(m)}`).join(', ')}.` : 'Tap “I moved” on Body to say what it was.'; }
/** When most of it is drunk. */
function whenSay(d) { const xs = (d.drinkMonth || []).filter((x) => x.at); if (xs.length < 10) return null; const parts = [['before noon', 0, 12], ['in the afternoon', 12, 18], ['in the evening', 18, 24]].map(([name, a, b]) => [name, xs.filter((x) => { const q = Number(hm(x.at).slice(0, 2)); return q >= a && q < b; }).reduce((s, x) => s + x.glasses, 0)]); const all = parts.reduce((a, x) => a + x[1], 0) || 1; const [name, v] = parts.sort((a, b) => b[1] - a[1])[0]; return `Mostly ${name}: ${Math.round((v / all) * 100)} % of the last 30 days.`; }
