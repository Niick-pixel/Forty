import { meta, COLS, ROWS, empty, canDrop, drop, winLine, full, bestMove } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer, put, fallMs } from '../../stage/pieces.js';

export { meta };
const NAME = ['empty', 'yours', 'the computer’s'];
/** A blue rack with real holes. The discs fall behind it; the row above it is air, where your next disc waits. */
function mount(board, { sound }) {
  const discs = layer(COLS, ROWS + 1, 'c4-discs'); const rack = h('div', { class: 'c4-rack', 'aria-hidden': 'true' }); const ghost = put(h('i', { class: 'pc c4-disc p1 c4-next', 'aria-hidden': 'true' }), 3, 0); let act = null; let mine = false;
  const hits = Array.from({ length: COLS }, (_, c) => h('button', { type: 'button', 'data-k': c, class: 'c4-hit', style: { '--c': c }, onclick: () => act?.(c), onpointerenter: () => hover(c), onfocus: () => hover(c) }));
  const hover = (c) => put(ghost, c, 0); discs.append(ghost); const all = h('div', { class: 'c4-all' }, h('div', { class: 'c4-back' }), discs, rack, h('div', { class: 'c4-hits' }, hits)); board.append(all);
  const p = pieces(discs, { make: (x) => h('i', { class: `c4-disc p${x.p}` }), enter: 'fall', from: (x) => ({ x: x.x, y: 0 }) });
  return { draw(s, ui) {
    act = ui.act; mine = ui.mine; ghost.classList.toggle('off', !mine); const list = []; s.b.forEach((row, r) => row.forEach((v, c) => { if (v) list.push({ key: `${r},${c}`, x: c, y: r + 1, p: v }); })); p.show(list);
    hits.forEach((b, c) => { b.disabled = !mine || !canDrop(s.b, c); b.setAttribute('aria-label', `Column ${c + 1}: ${s.b.map((row) => row[c]).filter(Boolean).reverse().map((v) => NAME[v]).join(', ') || 'empty'}`); });
  }, end(won, s) { s.line?.forEach(([r, c], i) => { p.el(`${r},${c}`)?.classList.add('win'); sound('note', { note: 3 + i, after: 0.35 + i * 0.09 }); }); } };
}
export const game = versusGame({
  meta, mount, cls: 'c4-game', grid: [COLS, ROWS + 1, { frame: 26, cap: 132 }], delay: 760, colors: ['#e2483d', '#f5c33b', '#3b6fd8'],
  initial: (rng) => ({ b: empty(), p: rng.chance(0.5) ? 1 : 2, n: 0, last: null, line: null }),
  moves: (s) => [...Array(COLS).keys()].filter((c) => canDrop(s.b, c)),
  play(s, c) { const b = s.b.map((r) => r.slice()); const r = drop(b, c, s.p); const line = winLine(b, r, c); return { b, p: 3 - s.p, n: s.n + 1, last: r, line, won: line ? s.p : full(b) ? 0 : null }; },
  winner: (s) => s.won ?? null, ai: (s, d, rng) => bestMove(s.b, 2, d, rng), sound: (_b, s) => ['drop', { note: 7 - s.last, after: fallMs(s.last + 1) / 1000 }],
  note: (s, ui) => (ui.mine ? (s.n < 2 ? 'Your turn. Click a column, or press 1 to 7.' : 'Your turn.') : 'The computer is thinking…'),
  end: (_s, won) => (won === 1 ? 'Four in a row: you win!' : won === 0 ? 'Board full: a draw.' : 'The computer connected four.'),
  side: (s, ui) => h('div', { class: 'sides' }, h('p', { class: ui.mine ? 'on' : '' }, h('i', { class: 'c4-disc p1' }), h('b', {}, 'You'), h('span', {}, `${s.b.flat().filter((v) => v === 1).length} discs`)), h('p', { class: ui.mine || ui.over ? '' : 'on' }, h('i', { class: 'c4-disc p2' }), h('b', {}, 'Computer'), h('span', {}, `${s.b.flat().filter((v) => v === 2).length} discs`))),
  score: (won, _s, d) => { const performance = won === 1 ? 1 : won === 0 ? 0.5 : 0.1; return { score: Math.round(performance * 100 * d), accuracy: won === 1 ? 1 : won === 0 ? 0.5 : 0, performance }; },
  key: (s, k) => (/^[1-7]$/.test(k) && canDrop(s.b, k - 1) ? k - 1 : null),
});
export const start = game.start;
