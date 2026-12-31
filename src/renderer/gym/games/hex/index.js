import { meta, initial, moves, play, winner, ai, near } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { sides } from '../_engine/men.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer } from '../../stage/pieces.js';

export { meta };
const R = 1 / Math.sqrt(3); const DY = 0.866; const at = (i, n) => ({ x: (i % n) + Math.floor(i / n) / 2, y: Math.floor(i / n) * DY });
const corners = (cx, cy, r = R) => Array.from({ length: 6 }, (_, k) => [cx + r * Math.sin((k * Math.PI) / 3), cy - r * Math.cos((k * Math.PI) / 3)]);
/** The stones that join the two sides, in order: for the light that runs along them. */
export function chain(b, n, p) {
  const nb = near(n); const from = new Map(); const todo = []; for (let k = 0; k < n; k++) { const i = p === 1 ? k * n : k; if (b[i] === p) { todo.push(i); from.set(i, -1); } }
  while (todo.length) { const i = todo.shift(); if (p === 1 ? i % n === n - 1 : i >= n * (n - 1)) { const out = []; for (let k = i; k >= 0; k = from.get(k)) out.unshift(k); return out; } for (const j of nb[i]) if (b[j] === p && !from.has(j)) { from.set(j, i); todo.push(j); } } return [];
}
function mount(board, { stage, sound }) {
  let p = null; let hits = []; let n = 0; let act = null;
  const build = (s) => {
    n = s.n; const W = n + (n - 1) / 2; const H = (n - 1) * DY + 2 * R; const cy = (y) => y + R - 0.5 + 0.5; const pic = node('svg', { viewBox: `-0.3 -0.3 ${W + 0.6} ${H + 0.6}`, class: 'hx-pic', 'aria-hidden': 'true' }); const line = (pts, cls) => pic.append(node('polyline', { points: pts.map((q) => q.join()).join(' '), class: cls }));
    const mid = (i) => { const a = at(i, n); return [a.x + 0.5, cy(a.y)]; }; const pick = (i, ks) => { const c = corners(...mid(i)); return ks.map((k) => c[k]); };
    line(Array.from({ length: n }, (_, k) => pick(k, [5, 0, 1])).flat(), 'hx-e two'); line(Array.from({ length: n }, (_, k) => pick(n * (n - 1) + k, [4, 3, 2])).flat(), 'hx-e two'); line(Array.from({ length: n }, (_, k) => pick(k * n, [5, 4, 3])).flat(), 'hx-e one'); line(Array.from({ length: n }, (_, k) => pick(k * n + n - 1, [0, 1, 2])).flat(), 'hx-e one');
    s.b.forEach((_, i) => pic.append(node('polygon', { points: corners(...mid(i), R * 0.965).map((q) => q.join()).join(' '), class: `hx-t t${(i % n + Math.floor(i / n) * 2) % 3}` })));
    hits = s.b.map((_, i) => { const a = at(i, n); return h('button', { type: 'button', 'data-k': i, class: 'hx', style: { '--x': a.x, '--y': a.y }, onclick: () => act(i) }); }); const top = layer(W, H, 'hx-men');
    board.append(h('div', { class: 'hxb', style: { '--w': W, '--h': H } }, pic, h('div', { class: 'hx-hits' }, hits), top)); p = pieces(top, { make: (x) => h('div', { class: `hx-m p${x.face}` }, h('i')), enter: (el) => el.animate([{ scale: '1.5', opacity: 0, translate: `${el.style.translate.replace(/\)$/, ' - 30px)')}` }, { opacity: 1, offset: 0.3 }, { scale: '.94', offset: 0.7 }, { scale: '1' }], { duration: 260, easing: 'ease-in' }) }); stage?.grid(W + 0.6, H + 0.6, { cap: 190 });
  };
  return {
    draw(s, ui, before) { if (!p) build(s); act = ui.act; p.show(s.b.flatMap((v, i) => (v ? [{ key: i, face: v, x: at(i, n).x, y: at(i, n).y + R - 0.5 }] : [])), { quick: !before }); hits.forEach((b, i) => { b.disabled = !ui.mine || Boolean(s.b[i]); b.classList.toggle('last', ui.last === i); b.setAttribute('aria-label', `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}: ${['empty', 'blue, yours', 'orange'][s.b[i]]}`); }); for (const [k, x] of p.now) x.el.classList.toggle('last', k === ui.last); },
    end(won, s) { chain(s.b, n, s.won).forEach((i, k) => { const el = p.el(i); el.style.animationDelay = `${k * 70}ms`; el.classList.add('win'); sound('note', { note: k % 8, after: k * 0.07, gain: 0.5 }); }); },
  };
}
const count = (s, p) => s.b.filter((v) => v === p).length;
export const game = versusGame({ meta, mount, initial, moves, play, winner, ai, cls: 'hexg', delay: 480, colors: ['#4aa3e0', '#e69f00', '#ffffff'], sound: () => 'stone', share: (s) => 1 - s.left / s.b.length, note: (_s, ui) => (ui.mine ? 'Your turn: join left and right.' : 'The computer is thinking…'),
  end: (_s, won) => (won === 1 ? 'Joined from side to side: you win!' : 'The computer joined top and bottom.'), side: (s, ui) => sides(ui, { you: h('i', { class: 'hx-m p1' }, h('i')), pc: h('i', { class: 'hx-m p2' }, h('i')), a: count(s, 1), b: count(s, 2), text: 'You join left and right, the computer top and bottom.' }) });
export const start = game.start;
