// Lines that show how one thing went over time, and which things go together. Body and Habits draw them.
import { h } from '../ui/dom.js';
import { nothing } from '../ui/kit.js';
import { nice } from './forms.js';
import { RESTED } from './feel.js';
import { patterns, MIN_DAYS } from '../../shared/patterns.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); e.append(...kids); return e; };
const hours = (m) => `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)}` : ''}`; const five = (v) => `${v.toFixed(1)} of 5`;
export const KINDS = {
  sleep_q: { name: 'How rested', lo: 1, hi: 3, say: (v) => RESTED[Math.min(2, Math.max(0, Math.round(v) - 1))][1].toLowerCase(), more: 'Feeling rested', on: (v) => (v >= 3 ? 'feeling rested' : 'feeling okay') }, mood: { name: 'Mood', lo: 1, hi: 5, say: five, good: 'a better mood' }, energy: { name: 'Energy', lo: 1, hi: 5, say: five, good: 'more energy' },
  water: { name: 'Water', lo: 0, hi: 8, goal: 'water', say: (v) => `${v.toFixed(1).replace('.0', '')} glasses`, more: 'More water', on: (v) => `${v} glasses` }, move_min: { name: 'Move', lo: 0, hi: 30, goal: 'moveMin', say: (v) => `${Math.round(v)} min`, more: 'Moving more', on: (v) => `${Math.round(v)} minutes of moving` }, habits: { name: 'Habits', lo: 0, hi: 1, say: (v) => `${Math.round(v * 100)} % done`, more: 'More habits done', on: (v) => `${Math.round(v * 100)} % of habits` },
};

/** One line over time, fainter where nothing was noted. Hover or arrow keys read a day. It takes the size of its card. */
/** The average of the days around each one, so one odd day isn't a peak. Nothing noted near it: no line there. */
const smooth = (vals, r) => vals.map((_, i) => { const near = vals.slice(Math.max(0, i - r), i + r + 1).filter((v) => v !== null); return near.length >= Math.min(3, r) ? near.reduce((a, b) => a + b, 0) / near.length : null; });
/** A soft curve through points: straight pieces would show corners that aren't in the days. */
const curve = (pts) => pts.reduce((d, [x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const [a, b] = pts[i - 1]; const mid = (a + x) / 2; return `${d}C${mid.toFixed(1)} ${b.toFixed(1)} ${mid.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }, '');
const pieces = (vals, x, y) => { const out = [[]]; vals.forEach((v, i) => { if (v === null) { if (out.at(-1).length) out.push([]); } else out.at(-1).push([x(i), y(v)]); }); return out.filter((p) => p.length); };

export function trendBody(kind, t, n, other = null) {
  const k = KINDS[kind]; const days = [...Array(n)].map((_, i) => addDays(t.to, i + 1 - n)); const vals = days.map((d) => t.days[d]?.[kind] ?? null); const have = vals.filter((v) => v !== null); const goal = k.goal ? t.goals[k.goal] : null;
  if (have.length < 3) return nothing(kind === 'habits' ? 'The line starts after three days with a habit due.' : `${have.length ? `${have.length === 1 ? 'One day' : 'Two days'} noted. ` : ''}The line starts after three${n < 365 ? ` in the last ${n} days` : ''}.`, null, 'line');
  const avg = have.reduce((a, b) => a + b, 0) / have.length; const rest = `${have.length} of ${n} days noted`; const read = h('span', { class: 'small muted', role: 'status' }, rest);
  const box = h('div', { class: 'trend-box' }); const known = vals.map((v, i) => (v === null ? null : i)).filter((i) => i !== null); let at = null; let size = '';
  function plot() {
    const W = box.clientWidth; const H = box.clientHeight; if (W < 40 || H < 30 || size === `${W} ${H}`) return; size = `${W} ${H}`;
    const hi = Math.max(k.hi, goal || 0, ...have) * ([1, 3, 5].includes(k.hi) ? 1 : 1.05); const x = (i) => 6 + (i / Math.max(1, n - 1)) * (W - 12); const y = (v) => H - 6 - ((v - k.lo) / (hi - k.lo)) * (H - 16);
    const r = n > 200 ? 10 : n > 60 ? 5 : 2; const parts = pieces(smooth(vals, r), x, y); const d = parts.map(curve).join('');
    const lonely = n > 200 ? [] : vals.map((v, i) => (v !== null ? s('circle', { cx: x(i), cy: y(v), r: n > 60 ? 2.2 : 3.4, class: 't-dot day' }) : null)).filter(Boolean); // the days themselves, behind the line
    const under = s('path', { d: parts.map((p) => `${curve(p)}L${p.at(-1)[0].toFixed(1)} ${H - 6}L${p[0][0].toFixed(1)} ${H - 6}Z`).join(''), class: 't-under' }); const steps = [1, 2, 3, 4, 5].includes(k.hi) ? Array.from({ length: k.hi - k.lo + 1 }, (_, i) => s('line', { x1: 0, x2: W, y1: y(k.lo + i), y2: y(k.lo + i), class: 't-step' })) : [];
    let second = ''; if (other && KINDS[other]) { const o = KINDS[other]; const ov = days.map((q) => t.days[q]?.[other] ?? null); const oh = Math.max(o.hi, ...ov.filter((v) => v !== null)); second = s('path', { d: pieces(smooth(ov, r), x, (v) => H - 6 - ((v - o.lo) / (oh - o.lo)) * (H - 16)).map(curve).join(''), class: 't-line t-second' }); }
    const dot = s('circle', { r: 5, class: 't-here', visibility: 'hidden' }); const rule = s('line', { y1: 0, y2: H, class: 't-rule', visibility: 'hidden' });
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: 'img', 'aria-label': `${k.name}: ${k.say(avg)} on average, ${rest}. Arrow keys read a day.` }, under, s('line', { x1: 0, x2: W, y1: H - 6, y2: H - 6, class: 't-base' }), goal ? s('line', { x1: 0, x2: W, y1: y(goal), y2: y(goal), class: 't-goal' }) : '', rule, ...steps, ...lonely, second, s('path', { d, class: 't-line' }), dot);
    const show = (i) => { at = i; const on = i !== null; for (const e of [dot, rule]) e.setAttribute('visibility', on ? 'visible' : 'hidden'); if (on) { dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(vals[i])); rule.setAttribute('x1', x(i)); rule.setAttribute('x2', x(i)); } read.textContent = on ? `${nice(days[i])}: ${k.say(vals[i])}` : rest; };
    svg.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(); const i = ((e.clientX - r.left) / r.width) * (n - 1); show(known.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a))); });
    svg.addEventListener('pointerleave', () => show(null)); svg.addEventListener('blur', () => show(null));
    svg.addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by) return; e.preventDefault(); const p = at === null ? known.length - 1 : Math.min(known.length - 1, Math.max(0, known.indexOf(at) + by)); show(known[p]); });
    box.replaceChildren(svg);
  }
  new ResizeObserver(plot).observe(box); // it goes with the box
  return h('div', { class: 'trend trend-card' }, h('div', { class: 'trend-sum' }, h('span', { class: 'figure' }, k.say(avg)), h('span', { class: 'label' }, 'on average')), box, h('footer', { class: 'row', style: { justifyContent: 'space-between' } }, read, h('span', { class: 'row' }, other && KINDS[other] ? h('span', { class: 'small t-key two' }, KINDS[other].name) : null, goal ? h('span', { class: 'small muted t-key' }, `goal ${k.say(goal)}`) : null)));
}

/** Two groups of days, one dot for each, and a line at each group's average: this is how sure it is. */
function twoGroups(p, X, Y) {
  const W = 420; const x = (v) => 104 + ((v - 1) / 4) * (W - 120); const row = (vals, avg, y, cls, name) => { const seen = {}; const g = s('g', { class: cls }); const step = Math.min(5, 78 / Math.max(1, ...Object.values(vals.reduce((o, v) => { o[v] = (o[v] || 0) + 1; return o; }, {}))));
    for (const v of vals) { const n = seen[v] = (seen[v] || 0) + 1; g.append(s('circle', { cx: x(v) + (n % 2 ? 1 : -1) * Math.floor(n / 2) * step, cy: y, r: 3.4 })); } const t = s('text', { x: 0, y: y + 4 }); t.textContent = name; g.append(t, s('line', { x1: x(avg), x2: x(avg), y1: y - 13, y2: y + 13, class: 'avg' })); return g; };
  return s('svg', { viewBox: `-2 0 ${W} 74`, class: 'two-groups', role: 'img', 'aria-label': `${Y.name}, one dot for each day. ${p.highs.length} days with more: ${p.high.toFixed(1)} on average. ${p.lows.length} other days: ${p.low.toFixed(1)}.` }, row(p.highs, p.high, 20, 'high', `${p.highs.length} with more`), row(p.lows, p.low, 54, 'low', `${p.lows.length} others`));
}

/** What goes with what, in words. short: only the strongest one, or nothing. */
export function patternBody(t, short = false) {
  const own = Object.fromEntries((t.trackers || []).map((x) => [`t:${x.id}`, { name: x.name, more: x.kind === 'yes' ? x.name : `More ${x.name.toLowerCase()}`, on: (v) => (x.kind === 'yes' ? x.name.toLowerCase() : `${Math.round(v * 100) / 100}${x.unit ? ` ${x.unit}` : ''} of ${x.name.toLowerCase()}`), yes: x.kind === 'yes' }])); const all = { ...KINDS, ...own };
  const { found, waiting, pairs } = patterns(t.days, Object.keys(own)); const best = waiting.sort((a, b) => b.n - a.n)[0];
  const said = (p) => { const X = all[p.x]; const Y = KINDS[p.y]; return h('p', {}, h('b', {}, p.r > 0 ? `${X.more} goes with ${Y.good}.` : `${X.more} goes with ${Y.good.replace(/^a better/, 'a lower').replace(/^more/, 'less')}.`), ` ${Y.name} was ${p.high.toFixed(1)} on days with ${X.on(p.at)}${X.yes ? '' : ' or more'}, and ${p.low.toFixed(1)} on the others. From ${p.n} days.`); };
  if (short) return found.length ? said(found[0]) : null;
  return h('div', { class: `goes ${found.length ? 'many scroll-in' : ''}` },
    found.map((p) => { const X = all[p.x]; const Y = KINDS[p.y]; return h('div', { class: 'goes-one' }, said(p), twoGroups(p, X, Y)); }),
    !found.length ? h('p', {}, waiting.length === pairs ? `Too early to say. A pattern needs at least ${MIN_DAYS} days where both things were noted.` : 'Nothing clear in the last year. That’s an answer too.') : null,
    !found.length && best?.n ? h('div', { class: 'goes-wait' }, waiting.filter((p) => p.n).slice(0, 5).map((p) => h('div', {}, h('div', { class: 'row' }, h('span', { class: 'grow small' }, `${all[p.x].name} and ${KINDS[p.y].name.toLowerCase()}`), h('span', { class: 'label' }, `${p.n} of ${MIN_DAYS} days`)), h('div', { class: 'meter' }, h('div', { style: { width: `${(p.n / MIN_DAYS) * 100}%` } }))))) : null,
    h('p', { class: 'small muted', style: { margin: 0 } }, 'Two things going together doesn’t say that one leads to the other. Medicine is never part of this.'));
}
