import { meta, N, makeQuestions } from './logic.js';
import { quizGame } from '../_engine/quiz.js';
import { svg, node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const U = 24; const frame = ['rect', { x: 2, y: 2, width: N * U, height: N * U, class: 'pf-ghost' }]; const dot = (x, y) => ['circle', { cx: 2 + (x + 0.5) * U, cy: 2 + (y + 0.5) * U, r: 6, class: 'pf-hole' }]; const box = ([a, b, c, e]) => ['rect', { x: 2 + a * U, y: 2 + b * U, width: (c - a) * U, height: (e - b) * U, class: 'pf-sheet' }]; const S = N * U + 4;
/** After the answer the paper opens again, fold by fold, and every layer shows its holes. */
function unfold(card, q) {
  const room = card.querySelector('.pf-steps'); if (!room) return; const at = (v) => 2 + v * U; const pic = node('svg', { viewBox: `0 0 ${S} ${S}`, class: 'pf-open', role: 'img', 'aria-label': 'The paper, unfolded' }); pic.append(node('rect', { x: 2, y: 2, width: N * U, height: N * U, class: 'pf-ghost' }));
  const part = ([a, b, c, e], spots, cls = '') => { const g = node('g', { class: cls }); g.append(node('rect', { x: at(a), y: at(b), width: (c - a) * U, height: (e - b) * U, class: 'pf-sheet' }), ...spots.map(([x, y]) => node('circle', { cx: at(x + 0.5), cy: at(y + 0.5), r: 6, class: 'pf-hole' }))); return g; };
  let spots = q.spots; let late = 350; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; pic.append(part(q.steps.at(-1), spots));
  for (let k = q.steps.length - 2; k >= 0; k--) { const [a, b, c, e] = q.steps[k]; const [a2, b2, c2, e2] = q.steps[k + 1]; const across = a !== a2 || c !== c2; const crease = across ? (a === a2 ? c2 : a2) : (b === b2 ? e2 : b2); const over = spots.map(([x, y]) => (across ? [2 * crease - 1 - x, y] : [x, 2 * crease - 1 - y])); const box = across ? (a === a2 ? [c2, b, c, e] : [a, b, a2, e]) : (b === b2 ? [a, e2, c, e] : [a, b, c, b2]); const g = part(box, over); g.style.transformOrigin = across ? `${at(crease)}px 0` : `0 ${at(crease)}px`; pic.append(g); if (!calm) { const s = (v) => (across ? `scaleX(${v})` : `scaleY(${v})`); g.animate([{ transform: s(-1), opacity: 0 }, { transform: s(-1), opacity: 1, offset: 0.02 }, { transform: s(1), opacity: 1 }], { duration: 280, delay: late, fill: 'backwards', easing: 'ease-in-out' }); late += 330; } spots = [...spots, ...over]; }
  room.replaceChildren(pic);
}
export const game = quizGame({
  after: unfold,
  meta, makeQuestions, render: (q) => h('div', { class: 'pf-steps' }, q.steps.map((b, i) => [i ? h('span', { 'aria-hidden': 'true' }, '→') : null, svg([S, S], [frame, box(b)], i ? `After fold ${i}` : 'The sheet')]), h('span', { 'aria-hidden': 'true' }, '→'), svg([S, S], [frame, box(q.steps.at(-1)), ...q.spots.map(([x, y]) => dot(x, y))], 'Punched')),
  renderOption: (q, k) => svg([S, S], [box([0, 0, N, N]), ...q.sheets[k].map((i) => dot(i % N, Math.floor(i / N)))], `Holes at ${q.sheets[k].map((i) => `row ${Math.floor(i / N) + 1} column ${(i % N) + 1}`).join(', ')}`),
});
export const start = game.start;
