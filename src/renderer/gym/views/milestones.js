// Milestones: what you've reached, and how far the rest is. Worked out from your rounds, so old ones count.
// Steps that belong together share one emblem, which gains a ring with each of them.
import { h, plural } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { sheet, iconButton } from '../../ui/kit.js';
import { svg } from '../../ui/charts.js';
import { shelf as pages } from '../../ui/pages.js';
import { BASE } from '../games/registry.js';
import { LESSONS } from '../academy/lessons.js';
import { shelf, reachedBy } from '../../../shared/awards.js';

const all = (rec) => ({ ...rec, games: BASE.map((g) => g.meta.id), lessonsAll: LESSONS.length });
/** The lines for under a result: what this round finished. */
export const finished = async (at) => reachedBy(all(await window.api.gymRecords()), at);
export const stones = (rec) => shelf(all(rec));
/** What's closest, the nearest first. Things not begun come last. */
export const nearly = (list, n = 4) => list.filter((a) => !a.done).sort((a, b) => b.have / b.n - a.have / a.n || a.n - b.n).slice(0, n);

const FAMILY = { r: 'Rounds', d: 'Days trained', s: 'Days in a row', h: 'Hours', g: 'Different games', w: 'Wins', p: 'Clean rounds', e: 'Ratings', f: 'Daily fives', gold: 'Gold days', k: 'Keywords', c: 'Reviews', a: 'Chess lessons', l: 'Hard levels' };
const when = (t) => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });

/** @returns [{ name, icon, steps }] the families, then everything that stands alone */
export function families(list) {
  const by = new Map(); const rest = []; for (const a of list) { const k = a.id.match(/^([a-z]+)\d/)?.[1]; if (FAMILY[k]) by.set(k, [...(by.get(k) || []), a]); else rest.push(a); }
  return [...[...by].map(([k, steps]) => ({ name: FAMILY[k], icon: steps[0].icon, steps })), { name: 'One of a kind', icon: 'star', steps: rest }];
}

function emblem(f) {
  const n = Math.min(6, f.steps.length); const got = f.steps.filter((a) => a.done).length; const next = f.steps.find((a) => !a.done); const full = Math.floor((got / f.steps.length) * n + 1e-6); const part = f.steps.length > 6 ? (got / f.steps.length) * n - full : next ? next.have / next.n : 0;
  return h('span', { class: `ms-emblem ${got ? 'got' : ''}`, 'aria-hidden': 'true' }, svg('svg', { viewBox: '0 0 120 120' }, Array.from({ length: n }, (_, i) => { const r = 26 + i * (30 / Math.max(1, n - 1 || 1)); const c = 2 * Math.PI * r; const v = i < full ? 1 : i === full ? part : 0; return [svg('circle', { cx: 60, cy: 60, r, class: 'track' }), v ? svg('circle', { cx: 60, cy: 60, r, class: 'val', 'stroke-dasharray': `${c * v} ${c}`, transform: 'rotate(-90 60 60)' }) : null]; }).flat()), icon(f.icon));
}
const steps = (f) => sheet((close) => [h('header', { class: 'row' }, h('h2', { class: 'grow' }, f.name), iconButton('close', 'Close', () => close())), h('div', { class: 'ms-steps', 'data-scroll': '' }, f.steps.map((a) => h('div', { class: a.done ? 'got' : null }, h('span', { class: 'ms-tick', 'aria-hidden': 'true' }, a.done ? icon('check') : null), h('div', {}, h('strong', {}, a.title), h('span', { class: 'muted small' }, a.text)), h('span', { class: 'label' }, a.done ? a.at ? when(a.at) : 'reached' : `${a.have} of ${a.n}`))))], { cls: 'ms-sheet', label: f.name });

export const nearCard = (a) => h('div', { class: 'lg-card ms-near' }, h('span', { class: 'ms-pic', 'aria-hidden': 'true' }, icon(a.icon)), h('div', {}, h('strong', {}, a.title), h('span', { class: 'muted small' }, a.text), h('span', { class: 'meter' }, h('div', { style: { width: `${(100 * a.have) / a.n}%` } })), h('span', { class: 'label' }, `${a.have} of ${a.n}`)));

/** The view inside Stats. */
export function milestonesView(rec) {
  const list = stones(rec); const fams = families(list); const last = list.filter((a) => a.done).sort((a, b) => (b.at || 0) - (a.at || 0))[0]; const big = innerHeight > 1150; const box = pages({ minW: big ? 330 : 220, height: big ? 285 : 165, gap: 16, label: 'Milestones' });
  box.show(fams, (f) => { const got = f.steps.filter((a) => a.done).length; const next = f.steps.find((a) => !a.done); return h('button', { class: 'lg-card ms-fam', type: 'button', onclick: () => steps(f) }, emblem(f), h('strong', {}, f.name), h('span', { class: 'label' }, `${got} of ${f.steps.length}${next && f.name !== 'One of a kind' ? `, next: ${next.title.toLowerCase()}` : ''}`)); });
  return { el: h('div', { class: 'ms' }, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Nearly there'), h('span', { class: 'label' }, `${plural(list.filter((a) => a.done).length, 'milestone')} reached${last ? `. The last one: ${last.title}` : ''}`)), h('div', { class: 'ms-four' }, nearly(list).map(nearCard)), box.el), stop: () => box.stop() };
}
