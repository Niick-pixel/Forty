import { meta, initial, legal, play, owner, isKing, aiMove, scoreGame, GAME } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { sides, names } from '../_engine/men.js';
import { svg } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer, refuse } from '../../stage/pieces.js';

export { meta };
const xy = (i) => ({ x: i % 8, y: Math.floor(i / 8) }); const to = (m) => m.path[m.path.length - 1]; const HOP = 230;
const crown = () => svg([40, 40], [['path', { d: 'M7 29L5 13l8 6 7-11 7 11 8-6-2 16Z', fill: '#ffd36b', stroke: '#8a5a12', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }]], '', { class: 'ck-crown', 'aria-hidden': 'true' });
/** A wooden board and turned draughtsmen. A man walks, jumps in arcs over those he takes, and gets a crown on the last row. */
function mount(board, { sound }) {
  const top = layer(8, 8, 'ck-men'); const id = names(owner); let ui = null; let path = null; let caps = 0;
  const pick = (i) => { if (!ui.mine) return; const mine = ui.moves.filter((m) => m.path[0] === ui.sel && to(m) === i).sort((a, b) => b.caps.length - a.caps.length); if (mine.length) { ui.act(mine[0]); return; } if (ui.moves.some((m) => m.path[0] === i)) ui.select(ui.sel === i ? null : i); else { refuse(p.el(ids[i])?.firstChild); sound('no', { gain: 0.4 }); if (ui.sel != null) ui.select(null); } };
  const hits = Array.from({ length: 64 }, (_, i) => ((i + Math.floor(i / 8)) % 2 ? h('button', { type: 'button', 'data-k': i, class: 'ck-hit', onclick: () => pick(i) }) : h('span'))); let ids = [];
  board.append(h('div', { class: 'ck m-wood' }, h('div', { class: 'ck-hits' }, hits), top));
  const walk = (el) => { const steps = path || []; if (steps.length < 2) return null; const n = steps.length - 1; const jump = caps > 0; const kf = [{ translate: `calc(${steps[0].x} * var(--cell)) calc(${steps[0].y} * var(--cell))`, scale: '1' }];
    for (let k = 1; k <= n; k++) { const a = steps[k - 1]; const b = steps[k]; if (jump) kf.push({ translate: `calc(${(a.x + b.x) / 2} * var(--cell)) calc(${(a.y + b.y) / 2 - 0.55} * var(--cell))`, scale: '1.16', offset: (k - 0.5) / n }); kf.push({ translate: `calc(${b.x} * var(--cell)) calc(${b.y} * var(--cell))`, scale: '1', offset: k / n }); }
    return el.animate(kf, { duration: (jump ? HOP : 210) * n, easing: jump ? 'linear' : 'cubic-bezier(.22, 1, .36, 1)' }); };
  const p = pieces(top, { make: (x) => h('div', { class: `ck-man p${x.owner}` }, h('i', {}, crown())), face: (el, x) => el.classList.toggle('king', x.face), move: walk, exit: (el, _a, _b, x) => el.animate([{ scale: '1', opacity: 1 }, { scale: '1.15', opacity: 1, offset: 0.3 }, { scale: '.5', opacity: 0 }], { duration: 300, delay: HOP * (0.4 + (x.order || 0)), easing: 'ease-in', fill: 'forwards' }) });
  return { draw(s, u, before) {
    ui = u; path = u.last?.path?.map(xy); caps = u.last?.caps?.length || 0; if (before && caps) u.last.caps.forEach((c, k) => { const el = p.now.get(ids[c]); if (el) el.p.order = k; sound('wood', { after: HOP * (k + 1) / 1000, gain: 0.9, note: k }); });
    ids = id(s.b); p.show(s.b.flatMap((v, i) => (v ? [{ key: ids[i], owner: owner(v), face: isKing(v), ...xy(i) }] : [])), { quick: !before });
    const from = new Set(u.moves.map((m) => m.path[0])); const goals = new Set(u.moves.filter((m) => m.path[0] === u.sel).map(to));
    for (const [, x] of p.now) x.el.classList.toggle('up', u.sel != null && x.p.y * 8 + x.p.x === u.sel);
    hits.forEach((b, i) => { if (b.tagName !== 'BUTTON') return; const v = s.b[i]; b.disabled = !u.mine || (!goals.has(i) && owner(v) !== 1); b.classList.toggle('can', goals.has(i)); b.classList.toggle('may', u.sel == null && from.has(i)); b.classList.toggle('last', Boolean(u.last?.path?.includes(i))); b.setAttribute('aria-label', `${'abcdefgh'[i % 8]}${8 - Math.floor(i / 8)}: ${v ? `${owner(v) === 1 ? 'your' : 'the computer’s'} ${isKing(v) ? 'king' : 'man'}` : goals.has(i) ? 'you can go here' : 'empty'}`); });
  } };
}
const have = (s, p) => s.b.filter((x) => owner(x) === p).length; const worth = (s) => s.b.reduce((a, x) => a + (owner(x) === 1 ? (isKing(x) ? 175 : 100) : owner(x) === 2 ? -(isKing(x) ? 175 : 100) : 0), 0);
export const game = versusGame({
  meta, mount, cls: 'ck-game', grid: [8, 8, { frame: 30, cap: 150 }], delay: 620, colors: ['#c8412f', '#f0d9ae', '#ffd36b'], initial: () => initial(), moves: legal, play, ai: aiMove,
  winner: (s) => { const end = GAME.over(s); return end == null ? null : end === 0 ? 0 : 3 - s.p; }, sound: (_s, _t, m) => (m.caps.length ? 'slide' : 'wood'),
  note: (_s, ui) => (!ui.mine ? 'The computer is thinking…' : ui.moves[0]?.caps.length ? 'You must take.' : ui.sel != null ? 'Now click where it goes.' : 'Your turn: you play red.'),
  side: (s, ui) => sides(ui, { you: h('i', { class: 'ck-man p1' }, h('i')), pc: h('i', { class: 'ck-man p2' }, h('i')), a: have(s, 1), b: have(s, 2), text: 'men on the board' }),
  end: (_s, won) => (won === 1 ? 'You win!' : won === 2 ? 'The computer wins.' : 'A draw: forty moves with no progress.'), share: worth, score: (won, material, d) => scoreGame({ outcome: won === 1 ? 'win' : won === 2 ? 'loss' : 'draw', d, material: Number(material) || 0 }),
});
export const start = game.start;
