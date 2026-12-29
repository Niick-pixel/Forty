// The Forty score as a card: the number, the shape, the lowest part and one thing to do about it.
import { h } from './dom.js';
import { sheet, pill, nothing } from './kit.js';
import { radarChart } from './charts.js';
import { PARTS } from '../../shared/score.js';

const say = (r) => r.parts.map((p) => `${p.name} ${p.value ?? 'not enough days yet'}`).join(', ');

export const explainScore = (r) => sheet((close) => [h('h2', {}, 'How the score is made'),
  h('p', { class: 'muted' }, 'The plain average of these parts, over the last four weeks. A part counts once there’s enough of it; nothing is guessed.'),
  h('div', { class: 'scroll' }, r.parts.map((p) => h('div', { class: 'score-part' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, p.name), h('span', { class: 'figure' }, p.value === null ? '–' : String(p.value))),
    h('div', { class: 'meter' }, h('div', { style: { width: `${p.value ?? 0}%` } })), h('div', { class: 'small muted' }, p.why, p.value === null ? ' Not enough yet.' : '')))),
  h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))], { label: 'How the score is made', cls: 'wide' });

const signed = (n) => (n > 0 ? `+${n}` : `−${-n}`);
/** moved: what changed since last week (scoreMoved), or null. */
export const scoreCard = (r, moved = null) => r.score === null ? nothing(`${r.known} of ${PARTS} parts have enough days.`, pill('How?', () => explainScore(r), { 'aria-label': 'How the score is made' }), 'radar') : h('div', { class: 'score' },
  h('div', { class: 'score-top' }, h('div', { class: 'figure' }, String(r.score)), h('div', { class: 'label' }, 'out of 100, last four weeks'), pill('How?', () => explainScore(r), { cls: 'ghost', 'aria-label': 'How the score is made' })),
  radarChart(r.parts, `Forty score: ${say(r)}`),
  moved ? h('p', { class: 'score-moved small' }, h('b', {}, moved.by ? `${signed(moved.by)} since last week. ` : 'The same as last week. '), moved.top && moved.by ? `Most of it: ${moved.top.name.toLowerCase()}, ${signed(moved.top.by)}.` : '') : null,
  r.low ? h('p', { class: 'score-low' }, h('b', {}, `Lowest: ${r.low.name}, ${r.low.value}. `), r.low.raise) : null);
