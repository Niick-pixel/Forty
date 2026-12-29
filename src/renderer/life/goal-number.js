// A goal that's a number: 24 books, 500 km, 2,000 saved. It fills up from what you already note, or by hand,
// and a line shows where this pace ends in December.
import { h, fill, plural } from '../ui/dom.js';
import { choices, iconButton, nothing } from '../ui/kit.js';
import { svg, fit } from '../ui/charts.js';
import { act, field, field2, undoToast, nice, reason } from './forms.js';
import { daysBetween, addDays } from '../../shared/recurrence.js';

const life = window.api.life; const round = (v) => Math.round(v * 100) / 100;
export const say = (v) => round(v).toLocaleString('en', { maximumFractionDigits: 1 });
export const numberShare = (n) => Math.max(0, Math.min(1, (n.now - n.start) / (n.target - n.start)));

/** Where today's pace ends on December 31. Null while there's too little to say. */
export function pace(n, year, today) {
  const from = `${year}-01-01`; const end = `${year}-12-31`; if (today < from || today > end || n.points.length < 2) return null;
  const first = n.points[0][0]; const begin = daysBetween(from, first) > 30 ? first : from; const gone = daysBetween(begin, today) + 1; if (gone < 14) return null;
  const perDay = (n.now - n.start) / gone; const at = round(n.now + perDay * daysBetween(today, end)); const up = n.target > n.start; const there = perDay && (up ? perDay > 0 : perDay < 0) ? addDays(today, Math.max(0, Math.ceil((n.target - n.now) / perDay))) : null;
  return { at, perDay, there: there && there <= end ? there : null, left: daysBetween(today, end) };
}

const chart = (n, year, today, p) => fit((W, H) => {
  const days = daysBetween(`${year}-01-01`, `${year}-12-31`); const vals = [n.start, n.target, n.now, p?.at ?? n.now, ...n.points.map((x) => x[1])]; let lo = Math.min(...vals); let hi = Math.max(...vals); const pad = (hi - lo) * 0.08 || 1; lo -= lo === 0 ? 0 : pad; hi += pad;
  const x = (d) => 8 + (daysBetween(`${year}-01-01`, d) / days) * (W - 16); const y = (v) => H - 22 - ((v - lo) / (hi - lo)) * (H - 34); const now = today < `${year}-01-01` ? `${year}-01-01` : today > `${year}-12-31` ? `${year}-12-31` : today;
  let path = `M${x(`${year}-01-01`)},${y(n.start)}`; for (const [d, v] of n.points) path += `H${x(d).toFixed(1)}V${y(v).toFixed(1)}`; path += `H${x(now).toFixed(1)}`;
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart goal-line', role: 'img', 'aria-label': `${say(n.now)} of ${say(n.target)} ${n.unit}${p ? `. At this pace ${say(p.at)} by the end of December` : ''}` },
    svg('line', { class: 'gl-target', x1: 8, x2: W - 8, y1: y(n.target), y2: y(n.target) }), svg('text', { class: 'gl-text', x: 8, y: y(n.target) - 5 }, `Goal ${say(n.target)}`),
    [0, 3, 6, 9].map((m) => { const d = `${year}-${String(m + 1).padStart(2, '0')}-01`; return svg('text', { class: 'gl-text', x: x(d), y: H - 5 }, new Date(`${d}T12:00`).toLocaleDateString('en', { month: 'short' })); }), svg('path', { class: 'gl-path', d: path }),
    p ? svg('line', { class: 'gl-pace', x1: x(now), y1: y(n.now), x2: x(`${year}-12-31`), y2: y(p.at) }) : null, svg('circle', { class: 'gl-now', cx: x(now), cy: y(n.now), r: 4.5 }));
}, { min: 120 });

/** The card. d: life.path(id). redraw(): paint it again after a change of mind. */
export function numberCard(d, id, state, redraw) {
  const n = d.number; const year = d.goal.year;
  if (!n && !state.edit) return h('section', { class: 'lg-card goal-num none' }, h('h2', {}, 'Is it a number?'), nothing('24 books, 500 km, 2,000 saved. Forty can count along with what you already note.', h('button', { class: 'btn', type: 'button', onclick: () => { state.edit = true; redraw(); } }, 'Make it a number'), 'line'));
  if (state.edit) {
    const target = h('input', { type: 'number', step: 'any', required: true, value: n?.target ?? '', placeholder: '24', autofocus: true }); const unit = h('input', { type: 'text', maxlength: 20, value: n?.unit || '', placeholder: 'books' }); const start = h('input', { type: 'number', step: 'any', value: n?.start || '', placeholder: '0' }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
    const source = choices({ label: 'What fills it up?', options: d.sources, value: n?.source || 'hand', cols: 3 });
    return h('section', { class: 'lg-card goal-num edit' }, h('form', { onsubmit: async (e) => { e.preventDefault(); try { await life.setNumber(id, { target: Number(target.value), unit: unit.value, start: Number(start.value) || 0, source: source.value }); state.edit = false; redraw(); } catch (err) { msg.textContent = reason(err); msg.hidden = false; } } }, h('h2', {}, 'The number'), h('div', { class: 'three' }, field('How many?', target), field('Of what?', unit), field('Starting at', start)), field2('What fills it up?', h('div', { class: 'num-from' }, source)), msg,
      h('div', { class: 'actions' }, n ? h('button', { class: 'btn danger', type: 'button', onclick: act(async () => { await life.setNumber(id, null); state.edit = false; redraw(); undoToast('It’s no number any more.', () => life.setNumber(id, n)); }) }, 'No number') : null, h('span', { class: 'grow' }), h('button', { class: 'btn', type: 'button', onclick: () => { state.edit = false; redraw(); } }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))));
  }
  const p = pace(n, year, d.today); const share = numberShare(n); const base = 10 ** Math.floor(Math.log10(Math.max(1e-6, Math.abs(n.target - n.start) / 15))); const nice1 = [base, base * 2, base * 5].map(round); const minus = n.target < n.start ? -1 : 1;
  const add = act(async (v) => { const row = await life.addNumber(id, v, d.today); undoToast(`${v > 0 ? 'Added' : 'Taken off'}: ${say(Math.abs(v))}${n.unit ? ` ${n.unit}` : ''}.`, () => life.removeNumber(row)); });
  const other = h('input', { type: 'number', step: 'any', placeholder: 'Other', 'aria-label': 'Another amount', 'data-key': 'num' });
  const words = share >= 1 ? 'You’re there.' : p ? (p.there ? `At this pace you’re there around ${nice(p.there)}.` : `At this pace it’s ${say(p.at)}${n.unit ? ` ${n.unit}` : ''} by the end of December.`) : n.points.length ? 'After two weeks a line shows where this pace ends.' : n.source === 'hand' ? 'Add the first one.' : 'It fills up by itself.';
  return h('section', { class: 'lg-card goal-num' }, h('header', { class: 'row' }, h('div', { class: 'figure' }, say(n.now)), h('div', { class: 'grow' }, h('div', {}, `of ${say(n.target)}${n.unit ? ` ${n.unit}` : ''}`), h('div', { class: 'small muted' }, d.sources.find(([k]) => k === n.source)?.[1] || '')), iconButton('more', 'Change the number', () => { state.edit = true; redraw(); })),
    h('span', { class: 'meter' }, h('div', { style: { width: `${share * 100}%` } })), chart(n, year, d.today, p), h('p', { class: 'small muted' }, words),
    n.source === 'hand' ? h('form', { class: 'row num-add', onsubmit: (e) => { e.preventDefault(); const v = Number(other.value); if (v) { other.value = ''; add(v); } } }, nice1.map((v) => h('button', { class: 'btn small', type: 'button', onclick: () => add(v * minus) }, `${minus > 0 ? '+' : '−'}${say(v)}`)), other, h('button', { class: 'btn small', type: 'submit' }, 'Add')) : null,
    n.log.length ? h('details', { class: 'num-log', open: state.log || null, ontoggle: (e) => { state.log = e.target.open; } }, h('summary', {}, plural(n.log.length, 'entry', 'entries')), h('div', { class: 'items' }, n.log.map((r) => h('div', { class: 'item' }, h('span', { class: 'name' }, `${r.value > 0 ? '+' : '−'}${say(Math.abs(r.value))}`), h('span', { class: 'label' }, nice(r.date)), iconButton('close', `Remove ${say(r.value)} of ${nice(r.date)}`, act(async () => { await life.removeNumber(r.id); undoToast('Removed.', () => life.addNumber(id, r.value, r.date)); }), { class: 'icon-btn mini' }))))) : null);
}

/** The next stop: the earliest step that's still open, with a way into your week. */
export function nextStop(d, week) {
  const kids = new Set(d.steps.map((s) => s.parentId).filter(Boolean)); const when = (s) => (s.period.length === 7 ? `${s.period}-99` : s.period); const open = d.steps.filter((s) => !s.done && !kids.has(s.id)).sort((a, b) => when(a).localeCompare(when(b))); const s = open[0]; if (!s) return null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(d.today, i));
  return h('section', { class: 'lg-card next-stop', 'aria-label': 'Next stop' }, h('div', { class: 'label' }, 'Next stop'), h('h2', {}, s.title), s.planned ? h('p', { class: 'small muted' }, `Planned: ${nice(s.planned)}.`) : [h('p', { class: 'small muted' }, 'Tap a day and it’s in your week. Ticking it there finishes the stop.'), h('div', { class: 'stop-days' }, choices({ label: `A day for “${s.title}”`, options: days.map((x, i) => [x, i === 0 ? 'Today' : new Date(`${x}T12:00`).toLocaleDateString('en', { weekday: 'short' })]), clear: true, cols: 7, onChange: (v) => v && week(s, v) }))],
    h('div', { class: 'row' }, h('button', { class: 'btn small primary', type: 'button', onclick: act(() => life.editStep(s.id, { done: true })) }, 'Done'), open.length > 1 ? h('span', { class: 'small muted' }, `Then: ${open[1].title}`) : null));
}
