import { meta, TRIES, generate, init, toggle, group, solved, lost } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer, refuse, still } from '../../stage/pieces.js';

export { meta };
const TONE = ['#8cc7ee', '#f3bd5b', '#7fd3b0', '#e3a3c4'];
/** Sixteen word cards. Four that belong together slide into one row and melt into a bar. */
function mount(board, { p, act, sound }) {
  const top = layer(8, 4, 'wg-cards'); const bars = h('div', { class: 'wg-bars' }); board.append(h('div', { class: 'wg' }, top, bars)); let s = null; let shown = 0;
  const cards = pieces(top, { make: ({ key }) => h('button', { type: 'button', class: 'wg-w m-card', 'data-k': key, onclick: () => { const n = toggle(p, s, key); if (n) act(n); else refuse(cards.el(key)); } }, key), face: (el, x) => { el.setAttribute('aria-pressed', String(x.face === 1)); el.disabled = x.face === 2; } });
  return { fit: (stage) => stage.grid(8, 4, { cap: 165 }), draw(n, before) {
    s = n; const spot = new Map(); s.done.forEach((g, row) => p.groups[g].words.forEach((w, k) => spot.set(w, { x: k * 2, y: row, face: 2 }))); let k = s.done.length * 4; for (const w of p.words) if (!spot.has(w)) { spot.set(w, { x: (k % 4) * 2, y: Math.floor(k / 4), face: s.pick.includes(w) ? 1 : 0 }); k++; }
    cards.show(p.words.map((w) => ({ key: w, ...spot.get(w) })), { quick: !before }); for (; shown < s.done.length; shown++) { const g = s.done[shown]; const late = s.shown ? shown * 160 : 0; const bar = h('div', { class: 'wg-done', style: { '--y': shown, '--tone': TONE[g] } }, h('b', {}, p.groups[g].name), h('span', {}, p.groups[g].words.join(', '))); bars.append(bar); if (!still()) bar.animate([{ opacity: 0, scale: '.96 .8' }, { opacity: 1, scale: '1.02 1.05', offset: 0.7 }, { opacity: 1, scale: '1' }], { duration: 340, delay: 330 + late, fill: 'backwards', easing: 'ease-out' }); sound('bead', { note: shown * 2 + 1, after: 0.36 + late / 1000 }); }
    if (before && s.slips > before.slips) { before.pick.forEach((w) => refuse(cards.el(w))); sound('no'); }
  } };
}
export const game = puzzleGame({
  meta, make: generate, init, solved, mount, once: true, lost: (p, s) => (lost(p, s) || s.shown ? 'These were the groups.' : ''), answer: () => ({ pick: [], done: [0, 1, 2, 3], slips: 0, last: '', shown: true }), score: ({ solved: ok, d, s }) => { const performance = ok ? 1 - s.slips * 0.15 : 0; return { score: Math.round(performance * 400 * (1 + d / 5)), accuracy: ok ? 1 : 0, performance }; },
  sound: (p, a, b) => (a.pick.length !== b.pick.length && b.slips === a.slips && a.done.length === b.done.length ? 'card' : null), hud: (p, s) => [['Tries left', TRIES - s.slips]], note: (p, s) => s.last || 'Pick four that belong together.',
  extra: (p, s, act) => (solved(p, s) ? null : h('button', { type: 'button', class: 'btn primary', disabled: s.pick.length < 4, onclick: () => act(group(p, s)) }, 'These four belong together')),
});
export const start = game.start;
