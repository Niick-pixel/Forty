import { meta, N, NB, initial, moves, play, winner, ai, count, lead } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { stones, owners } from '../_engine/stones.js';
import { h } from '../../../ui/dom.js';

export { meta };
const name = (i) => `${'ABCDEFGHJ'[i % N]}${N - Math.floor(i / N)}`;
const bowl = (s, ui) => { const by = lead(s); return h('div', { class: 'sides' },
  h('p', { class: ui.mine ? 'on' : '' }, h('i', { class: 'm-stone dark' }), h('b', {}, 'You'), h('span', {}, `${s.taken[1]} taken`)), h('p', { class: ui.mine || ui.over ? '' : 'on' }, h('i', { class: 'm-stone light' }), h('b', {}, 'Computer'), h('span', {}, `${s.taken[2]} taken`)),
  h('small', {}, `If it ended now: ${by > 0 ? 'you' : 'the computer'} by ${Math.abs(by)}. The computer gets ${s.komi} points for going second.`), h('button', { type: 'button', class: 'stg-tool', disabled: !ui.mine, onclick: () => ui.act(-1) }, 'Pass')); };
export const game = versusGame({
  meta, initial, moves, play, winner, ai, cls: 'st-game', mount: stones(N, { stars: [20, 24, 40, 56, 60], name, owners: (b) => owners(b, NB) }), grid: [N, N, { frame: 20, cap: 118 }], colors: ['#20232b', '#fffdf6', '#dcb57f'], share: (s) => count(s.b)[1] / 81,
  sound: (_b, _s, m) => (m === -1 ? 'tap' : 'stone'), end: (s, won) => { const c = count(s.b); return `${won === 1 ? 'You win' : 'The computer wins'}: you ${c[1]}, computer ${c[2]} + ${s.komi} for going second.`; },
  note: (s, ui) => (ui.mine ? (s.passes ? 'The computer passed. Pass too to count, or play on.' : 'Your turn.') : 'The computer is thinking…'), side: bowl, extra: (s, ui) => (document.querySelector('.stg-side') ? null : bowl(s, ui)),
});
export const start = game.start;
