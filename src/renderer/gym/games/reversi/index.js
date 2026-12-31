import { meta, initial, legal, play, count, isOver, aiMove, scoreGame } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer, flip, refuse } from '../../stage/pieces.js';

export { meta };
const name = (i) => `${'abcdefgh'[i % 8]}${8 - Math.floor(i / 8)}`;
const far = (a, b) => Math.max(Math.abs((a % 8) - (b % 8)), Math.abs(Math.floor(a / 8) - Math.floor(b / 8)));
/** Green baize and discs with two sides. The turned ones go over in a wave away from the move, each a note higher. */
function mount(board, { sound }) {
  const top = layer(8, 8, 'rv-discs'); let act = null; let ok = [];
  const hits = Array.from({ length: 64 }, (_, i) => h('button', { type: 'button', 'data-k': i, class: 'rv-hit', onclick: (e) => { if (ok.includes(i)) act(i); else refuse(e.currentTarget.firstChild); } }, h('i')));
  board.append(h('div', { class: 'rv-baize m-felt' }, h('div', { class: 'rv-hits' }, hits), top)); let from = 27;
  const p = pieces(top, { make: () => h('i', { class: 'rv-d' }), face: (el, x) => { el.classList.toggle('dark', x.face === 1); }, enter: 'place', turn: (el, x, _was, change) => flip(el, change, { delay: 90 + far(x.i, from) * 60, ms: 300, axis: (x.i % 8) === (from % 8) ? 'x' : 'y', lift: 0.12 }) });
  return { draw(s, ui, before) {
    act = ui.act; ok = ui.moves.filter((m) => !m.pass); if (typeof ui.last === 'number') from = ui.last;
    if (before && before.b !== s.b) { const turned = s.b.map((v, i) => (before.b[i] && v !== before.b[i] ? i : -1)).filter((i) => i >= 0).sort((a, b) => far(a, from) - far(b, from)); turned.slice(0, 7).forEach((i, k) => sound('bead', { note: k, after: 0.2 + far(i, from) * 0.06, at: hits[i] })); }
    p.show(s.b.flatMap((v, i) => (v ? [{ key: i, i, x: i % 8, y: Math.floor(i / 8), face: v }] : [])), { quick: !before });
    hits.forEach((b, i) => { b.disabled = !ui.mine || Boolean(s.b[i]); b.classList.toggle('can', ok.includes(i)); b.classList.toggle('last', ui.last === i); b.setAttribute('aria-label', `${name(i)}: ${s.b[i] === 1 ? 'black' : s.b[i] === 2 ? 'white' : ok.includes(i) ? 'legal move' : 'empty'}`); });
  } };
}
const counts = (s) => [count(s.b, 1), count(s.b, 2)];
export const game = versusGame({
  meta, mount, cls: 'rv-game', grid: [8, 8, { frame: 26, cap: 124 }], delay: 900, colors: ['#1d2027', '#ffffff', '#5fc29b'], initial: () => initial(),
  moves: (s) => { const m = legal(s); return m.length || isOver(s) ? m : [{ pass: true }]; }, play: (s, m) => play(s, m.pass ? -1 : m),
  winner: (s) => { if (!isOver(s)) return null; const [a, b] = counts(s); return a > b ? 1 : a < b ? 2 : 0; }, ai: aiMove, sound: () => 'stone',
  note: (s, ui) => (ui.mine ? 'Your turn: you are black. Corners can never be turned.' : 'The computer is thinking…'),
  end: (s, won) => { const [a, b] = counts(s); return won === 1 ? `You win, ${a} to ${b}!` : won === 2 ? `The computer wins, ${b} to ${a}.` : `A draw, ${a} all.`; },
  side: (s, ui) => { const [a, b] = counts(s); return h('div', { class: 'sides' }, h('p', { class: ui.mine ? 'on' : '' }, h('i', { class: 'rv-d dark' }), h('b', {}, 'You'), h('strong', {}, String(a))), h('p', { class: ui.mine || ui.over ? '' : 'on' }, h('i', { class: 'rv-d' }), h('b', {}, 'Computer'), h('strong', {}, String(b))), h('div', { class: 'rv-share', style: { '--a': `${(a / (a + b)) * 100}%` } })); },
  share: (s) => counts(s)[0] / 64, score: (won, share, d) => { const you = Math.round(share * 64); return scoreGame({ you, them: won === 1 ? you - 1 : won === 0 ? you : you + 1, d }); },
});
export const start = game.start;
