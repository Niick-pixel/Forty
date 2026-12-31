// Black and white stones on the crossings of a wooden board, for Go and Five in a row.
//   stones(n, { stars, name(i), blank(s, i), count? }) → mount for versusGame     state: { b: [0 empty, 1 you, 2 computer] }
import { h } from '../../../ui/dom.js';
import { svg } from './draw.js';
import { pieces, layer } from '../../stage/pieces.js';

/** Stones never lie perfectly: a hair to one side, always the same for the same place. */
const loose = (i, k) => (((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) * 0.05);
export const stones = (n, { stars = [], name, blank = (s, i) => !s.b[i], owners = null, say = ['empty', 'black', 'white'] }) => (board, { stage, sound }) => {
  let act = null; const line = Array.from({ length: n }, (_, k) => [['line', { x1: 5, x2: n * 10 - 5, y1: k * 10 + 5, y2: k * 10 + 5 }], ['line', { y1: 5, y2: n * 10 - 5, x1: k * 10 + 5, x2: k * 10 + 5 }]]).flat();
  const lines = svg([n * 10, n * 10], [...line, ...stars.map((i) => ['circle', { cx: (i % n) * 10 + 5, cy: Math.floor(i / n) * 10 + 5, r: 1.1 }])], 'The board', { class: 'st-lines' }); const top = layer(n, n, 'st-top');
  const hits = Array.from({ length: n * n }, (_, i) => h('button', { type: 'button', 'data-k': i, class: 'st-hit', onclick: () => act?.(i) }, h('i'))); const land = h('div', { class: 'st-land', 'aria-hidden': 'true' });
  const wood = h('div', { class: 'st-board m-wood', style: { '--n': n } }, lines, land, h('div', { class: 'st-hits' }, hits), top); board.append(wood); let left = 0;
  const p = pieces(top, { make: (x) => h('i', { class: `m-stone st ${x.v === 1 ? 'dark' : 'light'}` }), enter: 'place', exit: (el) => { const wait = left++ * 30; return el.animate([{ scale: '1', opacity: 1, offset: 0 }, { scale: '1.15', opacity: 1, offset: 0.35 }, { scale: '.9', opacity: 0 }], { duration: 300, delay: wait, easing: 'ease-in', fill: 'both' }); } });
  return {
    draw(s, ui, before) {
      act = ui.act; left = 0; const can = new Set(ui.moves.filter((m) => typeof m === 'number')); if (before) { const took = before.b.filter((v, i) => v && !s.b[i]).length; for (let k = 0; k < Math.min(5, took); k++) sound('stone', { after: 0.12 + k * 0.05, gain: 0.6 }); }
      p.show(s.b.flatMap((v, i) => (v ? [{ key: `${i}-${v}`, v, x: (i % n) + loose(i, 1), y: Math.floor(i / n) + loose(i, 2) }] : [])), { quick: !before });
      for (const [key, { el }] of p.now) el.classList.toggle('last', key.startsWith(`${ui.last}-`)); hits.forEach((b, i) => { b.disabled = !ui.mine || !blank(s, i) || !can.has(i); b.setAttribute('aria-label', `${name(i)}: ${say[s.b[i]]}`); });
    },
    end(won, s) { const line_ = s.line || []; line_.forEach((i) => p.el(`${i}-${s.b[i]}`)?.classList.add('win')); const own = owners?.(s.b); if (own) land.replaceChildren(...own.flatMap((v, i) => (v && !s.b[i] ? [h('i', { class: v === 1 ? 'dark' : 'light', style: { '--x': i % n, '--y': Math.floor(i / n), animationDelay: `${((i % n) + Math.floor(i / n)) * 35}ms` } })] : []))); void stage; },
  };
};
/** Who has walled in each empty point: 1, 2, or 0 for nobody. */
export function owners(b, near) { const out = b.slice(); const seen = new Set(); for (let i = 0; i < b.length; i++) { if (b[i] || seen.has(i)) continue; const area = [i]; seen.add(i); let by = 0; for (const a of area) for (const j of near[a]) { if (b[j]) by |= b[j]; else if (!seen.has(j)) { seen.add(j); area.push(j); } } for (const a of area) out[a] = by === 3 ? 0 : by; } return out; }
