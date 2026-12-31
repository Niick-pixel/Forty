import { meta, initial, allMoves, play, winner, ai, wins, LINES, share } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { svg } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer } from '../../stage/pieces.js';

export { meta };
export const words = (p) => `${p & 1 ? 'tall' : 'short'}, ${p & 2 ? 'dark' : 'light'}, ${p & 4 ? 'square' : 'round'}, ${p & 8 ? 'hollow' : 'solid'}`;
const piece = (p) => { const top = p & 1 ? 8 : 34; const dark = p & 2; const fill = dark ? '#8a5532' : '#f3dcae'; const side = `url(#qs${dark ? 'd' : 'l'})`; const hole = p & 8;
  const cap = p & 4 ? ['path', { d: `M12 ${top + 9}L32 ${top}L52 ${top + 9}L32 ${top + 18}Z`, fill, stroke: dark ? '#a66b42' : '#fff3d4', 'stroke-width': 0.8 }] : ['ellipse', { cx: 32, cy: top + 9, rx: 20, ry: 9, fill, stroke: dark ? '#a66b42' : '#fff3d4', 'stroke-width': 0.8 }];
  const body = p & 4 ? [['path', { d: `M12 ${top + 9}V63L32 72V${top + 18}Z`, fill: dark ? '#5d371e' : '#cfae74' }], ['path', { d: `M52 ${top + 9}V63L32 72V${top + 18}Z`, fill: dark ? '#44260f' : '#b48f55' }]] : [['path', { d: `M12 ${top + 9}V63A20 9 0 0 0 52 63V${top + 9}Z`, fill: side }]];
  return svg([64, 76], [['ellipse', { cx: 34, cy: 66, rx: 25, ry: 9, fill: 'rgb(0 0 0 / .3)' }], ...body, cap, hole ? ['ellipse', { cx: 32, cy: top + 9, rx: 9, ry: 4.2, fill: '#15110d' }] : null], '', { width: '100%', height: '100%', 'aria-hidden': 'true' }); };
const defs = () => { const s = svg([1, 1], [], '', { class: 'qu-defs', 'aria-hidden': 'true', width: 0, height: 0 }); s.innerHTML = '<defs><linearGradient id="qsd"><stop offset="0" stop-color="#6b4124"/><stop offset=".3" stop-color="#7d4d2c"/><stop offset="1" stop-color="#3c210c"/></linearGradient><linearGradient id="qsl"><stop offset="0" stop-color="#d6b67e"/><stop offset=".3" stop-color="#ecd2a0"/><stop offset="1" stop-color="#a88349"/></linearGradient></defs>'; return s; };
const TRAY = 5.95; const K = 0.78; const HAND = { x: 4.62, y: 1.5 };
/** All sixteen pieces are on the table all the time: they go from the tray to a hand, and from the hand to the board. */
function mount(board, { sound }) {
  const top = layer(9.1, 4, 'qu-men'); let act = null; const cells = Array.from({ length: 16 }, (_, i) => h('button', { type: 'button', 'data-k': `b${i}`, class: 'qu-c', style: { '--x': i % 4, '--y': Math.floor(i / 4) }, onclick: () => act.put(i) }, h('i')));
  const rest = Array.from({ length: 16 }, (_, p) => h('button', { type: 'button', 'data-k': `p${p}`, class: 'qu-t', 'aria-label': words(p), style: { '--x': TRAY + (p % 4) * K, '--y': 0.44 + Math.floor(p / 4) * K }, onclick: () => act.give(p) })); const hand = h('div', { class: 'qu-hand', role: 'img', style: { '--x': HAND.x, '--y': HAND.y } }); const who = h('span', { class: 'qu-who' });
  board.append(h('div', { class: 'qub' }, defs(), h('div', { class: 'qu-wood m-wood' }), h('div', { class: 'qu-tray' }), hand, who, cells, rest, top)); const men = pieces(top, { make: ({ key }) => h('div', { class: 'qu-p' }, piece(key)), move: 'hop' });
  return { draw(s, ui, before) {
    const at = ui.sel; const free = ui.mine; act = { put: (i) => { const b = s.b.slice(); b[i] = s.hand; if (wins(b, i) || !s.left.length) ui.act({ at: i, give: -1 }); else { sound('wood'); ui.select(at === i ? null : i); } }, give: (p) => ui.act({ at, give: p }) };
    const list = []; s.b.forEach((p, i) => { if (p >= 0) list.push({ key: p, x: i % 4, y: Math.floor(i / 4), z: Math.floor(i / 4) }); }); if (s.hand >= 0) list.push(at == null ? { key: s.hand, ...HAND, z: 9 } : { key: s.hand, x: at % 4, y: Math.floor(at / 4), z: 9 }); s.left.forEach((p) => list.push({ key: p, x: TRAY + (p % 4) * K - (1 - K) / 2, y: 0.44 + Math.floor(p / 4) * K - (1 - K) / 2, z: Math.floor(p / 4) })); men.show(list, { quick: !before }); for (const [k, m] of men.now) m.el.classList.toggle('small', s.left.includes(k));
    cells.forEach((el, i) => { const p = at === i ? s.hand : s.b[i]; el.disabled = !free || s.b[i] >= 0; el.classList.toggle('sel', at === i); el.classList.toggle('last', ui.last?.at === i); el.setAttribute('aria-label', `Row ${Math.floor(i / 4) + 1}, column ${(i % 4) + 1}: ${p >= 0 ? words(p) : 'empty'}`); });
    rest.forEach((el, p) => { const here = s.left.includes(p); el.hidden = !here; el.disabled = !free || at == null; }); hand.setAttribute('aria-label', s.hand >= 0 && at == null ? words(s.hand) : 'none'); hand.classList.toggle('on', s.hand >= 0 && at == null); who.textContent = ui.over ? '' : at != null ? '' : s.p === 1 ? 'Yours' : 'Computer’s'; board.classList.toggle('give', free && at != null);
  }, end(_w, s) { const l = s.won && LINES.find((x) => share(x.map((c) => s.b[c]))); l?.forEach((c, k) => { cells[c].style.animationDelay = `${k * 90}ms`; cells[c].classList.add('win'); }); } };
}
export const game = versusGame({ meta, mount, initial, moves: allMoves, play, winner, ai, cls: 'qua', grid: [9.35, 4.4, { cap: 260 }], delay: 700, colors: ['#8a5532', '#f3dcae', '#5fc29b'], sound: () => 'wood', share: (s) => 1 - s.left.length / 16,
  note: (_s, ui) => (!ui.mine ? 'The computer is thinking…' : ui.sel == null ? 'Place the piece you were given.' : 'Now choose a piece for the computer.'), end: (s, won) => (won === 1 ? 'Four that share something: you win!' : won === 2 ? 'The computer has four that share something.' : 'Every piece is on the board: a draw.') });
export const start = game.start;
