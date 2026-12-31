import { meta, N, LINES, generate, init, move, slide, solved, stuck, scoreRound } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer, refuse, still } from '../../stage/pieces.js';

export { meta };
let id = 0;
const named = (b, ids = []) => b.map((v, i) => (v ? ids[i] || ++id : 0));
const first = (p) => { const s = init(p); return { ...s, ids: named(s.b), gone: [], joined: [] }; };
/** The same move as in the logic, but it also remembers which tile went where. */
function push(p, s, dir) {
  const next = move(p, s, dir); if (!next) return null; const ids = new Array(N * N).fill(0); const gone = []; const joined = [];
  for (let k = 0; k < N; k++) { const at = LINES[dir](k); const full = at.filter((i) => s.b[i]); let to = 0; for (let i = 0; i < full.length; i++) { const cell = at[to]; ids[cell] = s.ids[full[i]]; if (i + 1 < full.length && s.b[full[i]] === s.b[full[i + 1]]) { gone.push({ id: s.ids[full[i + 1]], v: s.b[full[i]], at: cell }); joined.push(cell); i++; } to++; } }
  return { ...next, ids: named(next.b, ids), gone, joined, dir };
}
const TILT = { left: [0, -1], right: [0, 1], up: [1, 0], down: [-1, 0] };
function mount(board, ui) {
  const tray = layer(N, N, 't48-tiles'); const holes = h('div', { class: 't48-holes', 'aria-hidden': 'true' }, Array.from({ length: N * N }, () => h('i'))); const box = h('div', { class: 't48-tray' }, holes, tray); board.append(box); let now = null; let wait = 0; let finish = null; let drag = null;
  const p = pieces(tray, {
    make: () => h('div', {}, h('b')), enter: 'pop', exit: () => null, move: (el, a, b) => el.animate([{ translate: `calc(${a.x} * var(--cell)) calc(${a.y} * var(--cell))` }, { translate: `calc(${b.x} * var(--cell)) calc(${b.y} * var(--cell))` }], { duration: 115, easing: 'cubic-bezier(.3, .1, .3, 1)' }),
    face: (el, x) => { el.className = `pc t48 v${Math.min(11, Math.log2(x.face))}`; el.firstChild.textContent = x.face; el.firstChild.style.fontSize = `calc(var(--cell) * ${[0.46, 0.46, 0.42, 0.34, 0.27, 0.22][String(x.face).length] ?? 0.2})`; el.firstChild.dataset.n = x.face; },
  });
  const xy = (i) => ({ x: i % N, y: Math.floor(i / N) }); const tiles = (s, only = () => true) => s.b.flatMap((v, i) => (v && only(i) ? [{ key: s.ids[i], face: v, ...xy(i), z: 2 }] : []));
  const settle = (s) => { finish = null; clearTimeout(wait); p.show(tiles(s)); for (const i of s.joined) { const el = p.el(s.ids[i]); if (el && !still()) el.animate([{ scale: '1' }, { scale: '1.14' }, { scale: '1' }], { duration: 190, easing: 'ease-out' }); } const best = Math.max(0, ...s.joined.map((i) => s.b[i])); if (best >= 64 && ui.stage) { const el = p.el(s.ids[s.joined.find((i) => s.b[i] === best)]); const [x, y, w] = ui.stage.fx.mid(el); ui.stage.fx.ring(x, y, getComputedStyle(el.firstChild).backgroundColor, { from: w * 0.4, to: w * 1.1 }); } };
  const tilt = (dir, k = 1) => { const [a, b] = dir ? TILT[dir] : [0, 0]; box.style.rotate = dir ? `${a} ${b} 0 ${5 * k}deg` : ''; };
  const hint = (dir) => { const marks = new Set(); if (dir && now) { const r = push(ui.p, now, dir); r?.gone.forEach((g) => { marks.add(String(g.id)); marks.add(String(r.ids[g.at])); }); } for (const [key, { el }] of p.now) el.classList.toggle('will', marks.has(String(key))); };
  const way = (e) => { const x = e.clientX - drag.x; const y = e.clientY - drag.y; const n = Math.max(Math.abs(x), Math.abs(y)); return n < 14 ? [null, 0] : [Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down', n]; };
  box.addEventListener('pointerdown', (e) => { if (e.button || ui.done) return; drag = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', (e) => { if (!drag) return; const [dir, n] = way(e); tilt(dir, Math.min(1, n / 60)); if (dir !== drag.dir) { drag.dir = dir; hint(dir); } });
  const drop = (e) => { if (!drag) return; const [dir, n] = way(e); drag = null; tilt(null); hint(null); if (e.type === 'pointerup' && dir && n > 38) { const next = push(ui.p, now, dir); if (next) ui.act(next); else refuse(box); } }; box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  return {
    fit: (stage) => stage.grid(N, N, { frame: 22, cap: 262 }), refuse: () => { refuse(box); ui.sound('no'); }, stop: () => clearTimeout(wait),
    draw(s, before) {
      finish?.(); const back = !before || !s.dir || s.n <= before.n; now = s; if (back) { p.show(tiles(s), { quick: !before }); return; }
      const born = s.b.findIndex((v, i) => v && !before.ids.includes(s.ids[i])); const old = new Map(before.ids.map((x, i) => [x, before.b[i]]));
      p.show([...tiles(s, (i) => i !== born).map((t) => ({ ...t, face: old.get(t.key) ?? t.face })), ...s.gone.map((g) => ({ key: g.id, face: g.v, ...xy(g.at), z: 1 }))]); finish = () => settle(s); if (still()) settle(s); else wait = setTimeout(() => finish?.(), 105);
    },
  };
}
export const game = puzzleGame({
  meta, make: generate, init: first, solved, key: push, score: scoreRound, cls: 't48-game', skin: 'plain', mount, colors: ['#e9b872', '#e0794a', '#c94f4f', '#f3d27a'],
  sound: (_p, _s, s) => (s.joined?.length ? ['note', { note: Math.min(12, Math.log2(Math.max(...s.joined.map((i) => s.b[i]))) - 1) }] : 'slide'),
  hud: (p, s) => [['Points', s.points], ['Biggest', Math.max(...s.b)], ['Reach', p.target]], note: () => 'Arrow keys, or drag the board and let go.', over: (p, s) => (stuck(s) ? 'No moves left. Undo, start over, or give up.' : null),
});
export const start = game.start; export { push, first, slide };
