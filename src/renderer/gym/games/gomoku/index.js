import { meta, N, initial, moves, play, winner, ai } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { stones } from '../_engine/stones.js';
import { h } from '../../../ui/dom.js';

export { meta };
/** The stones that made five. */
function five(b) { for (let i = 0; i < b.length; i++) if (b[i]) for (const [x, y] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const run = []; for (let k = 0; k < 5; k++) { const c = (i % N) + x * k; const r = Math.floor(i / N) + y * k; if (c < 0 || c >= N || r >= N || b[r * N + c] !== b[i]) break; run.push(r * N + c); } if (run.length === 5) return run; } return null; }
export const game = versusGame({
  meta, initial, winner, ai, cls: 'st-game', moves, play: (s, m) => { const t = play(s, m); return t.won ? { ...t, line: five(t.b) } : t; }, mount: stones(N, { stars: [42, 48, 84, 120, 126], name: (i) => `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}` }), grid: [N, N, { frame: 18, cap: 86 }], colors: ['#20232b', '#fffdf6', '#dcb57f'],
  share: (s) => s.n / 60, sound: () => 'stone', note: (s, ui) => (ui.mine ? 'Your turn: five black stones in a row win.' : 'The computer is thinking…'),
  side: (s, ui) => h('div', { class: 'sides' }, h('p', { class: ui.mine ? 'on' : '' }, h('i', { class: 'm-stone dark' }), h('b', {}, 'You')), h('p', { class: ui.mine || ui.over ? '' : 'on' }, h('i', { class: 'm-stone light' }), h('b', {}, 'Computer')), h('small', {}, `${s.n} ${s.n === 1 ? 'stone' : 'stones'} on the board`)),
});
export const start = game.start;
