import { meta, generate, init, drop, turn, solved, sides, margin, members, answer } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { paint } from '../_engine/scenes.js';
import { h } from '../../../ui/dom.js';
import { still } from '../../stage/pieces.js';

export { meta };
const EDGE = 0.24; // room for the knobs around a piece
/** One side of a piece along the way from corner to corner; out is the direction of the knob. */
function side(g, sign, at) { if (!sign) { g.lineTo(...at(1, 0)); return; } const k = -sign; g.bezierCurveTo(...at(0.2, 0.02 * k), ...at(0.46, -0.06 * k), ...at(0.4, 0.05 * k)); g.bezierCurveTo(...at(0.3, 0.26 * k), ...at(0.7, 0.26 * k), ...at(0.6, 0.05 * k)); g.bezierCurveTo(...at(0.54, -0.06 * k), ...at(0.8, 0.02 * k), ...at(1, 0)); }
function outline(g, list, u, o) { const P = (x, y) => [o + x * u, o + y * u]; g.beginPath(); g.moveTo(...P(0, 0)); side(g, list[0], (t, d) => P(t, d)); side(g, list[1], (t, d) => P(1 - d, t)); side(g, list[2], (t, d) => P(1 - t, 1 - d)); side(g, list[3], (t, d) => P(d, 1 - t)); g.closePath(); }
function cut(cv, p, i, cell, pic) {
  const z = Math.min(2, devicePixelRatio || 1); const u = cell * z; const full = Math.round(u * (1 + 2 * EDGE)); cv.width = full; cv.height = full; const g = cv.getContext('2d'); const o = u * EDGE; const list = sides(p, i); const step = pic.width / p.n; const x = i % p.n; const y = Math.floor(i / p.n);
  g.save(); outline(g, list, u, o); g.shadowColor = 'rgb(0 0 0 / .5)'; g.shadowBlur = u * 0.05; g.shadowOffsetY = u * 0.02; g.fillStyle = '#777'; g.fill(); g.restore(); g.save(); outline(g, list, u, o); g.clip(); g.drawImage(pic, (x - EDGE) * step, (y - EDGE) * step, step * (1 + 2 * EDGE), step * (1 + 2 * EDGE), 0, 0, full, full);
  g.lineWidth = u * 0.045; g.strokeStyle = 'rgb(255 255 255 / .42)'; g.translate(u * 0.012, u * 0.016); outline(g, list, u, o); g.stroke(); g.translate(-u * 0.024, -u * 0.032); g.strokeStyle = 'rgb(0 0 0 / .3)'; outline(g, list, u, o); g.stroke(); g.restore();
}
function mount(board, ui) {
  const { p, act, sound, stage } = ui; const { n } = p; const pic = paint(p.scene.kind, p.scene.seed, p.scene.hue, 1400); const M = margin(n); const W = n + 2 * M; const H = n + 0.7; let s = null; let cell = 0; let busy = null;
  const at = (x, y) => `calc(${x + M - 0.5 - EDGE} * var(--cell, 90px)) calc(${y + 0.35 - 0.5 - EDGE} * var(--cell, 90px))`; const frame = h('div', { class: 'jg-frame', style: { '--n': n, '--m': M } }, h('img', { src: pic.toDataURL('image/jpeg', 0.6), alt: '', draggable: 'false' }));
  const els = p.at.map((_, i) => h('button', { type: 'button', class: 'jg-p', 'data-i': i }, h('canvas'))); const table = h('div', { class: 'jg-table', style: { '--w': W, '--h': H } }, frame, els); board.append(table);
  const size = (c) => { if (c === cell) return; cell = c; els.forEach((el, i) => cut(el.firstChild, p, i, c, pic)); }; const spin = els.map((_, i) => p.rot[i] * 90);
  els.forEach((el, i) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.button || ui.done || ui.held()) return; e.preventDefault(); el.focus({ preventScroll: true }); if (s.group[i] === 0) return; const mine = members(s, i); const from = [e.clientX, e.clientY]; let on = false; let d = [0, 0]; const u = table.clientWidth / W; el.setPointerCapture(e.pointerId); sound('tap', { gain: 0.5 }); busy = i; for (const k of mine) { els[k].classList.add('held'); els[k].style.zIndex = 900; }
      const move = (ev) => { d = [(ev.clientX - from[0]) / u, (ev.clientY - from[1]) / u]; if (!on && Math.hypot(...d) * u < 5) return; on = true; d[0] = Math.max(-M + 0.4 - s.at[i][0], Math.min(n + M - 0.4 - s.at[i][0], d[0])); d[1] = Math.max(-s.at[i][1], Math.min(n - s.at[i][1], d[1])); for (const k of mine) els[k].style.translate = at(s.at[k][0] + d[0], s.at[k][1] + d[1]); };
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); busy = null; for (const k of mine) els[k].classList.remove('held'); const next = on ? drop(p, s, i, s.at[i][0] + d[0], s.at[i][1] + d[1]) : turn(p, s, i); if (next) act(next); else draw(s, s); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', (e) => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (v) { e.preventDefault(); e.stopPropagation(); const k = e.shiftKey ? 1 : 0.2; const t = drop(p, s, i, s.at[i][0] + v[0] * k, s.at[i][1] + v[1] * k); if (t) act(t); } else if (e.key === 'Enter' || e.key === ' ' || e.key.toLowerCase() === 'r') { e.preventDefault(); e.stopPropagation(); const t = turn(p, s, i); if (t) act(t); } });
  });
  function draw(next, before) {
    s = next; const joined = before && s.joined > before.joined; const fresh = !before; s.top.forEach((i, z) => {
      const el = els[i]; if (busy !== null && el.classList.contains('held')) return; const [x, y] = s.at[i]; el.style.zIndex = s.group[i] === 0 ? 1 : 10 + z; el.style.translate = at(x, y); const deg = s.rot[i] * 90; while (((spin[i] % 360) + 360) % 360 !== deg) spin[i] += 90; el.firstChild.style.rotate = `${spin[i]}deg`; el.classList.toggle('fast', s.group[i] === 0); el.tabIndex = s.group[i] === 0 ? -1 : 0; el.setAttribute('aria-label', `Piece ${i + 1}${s.group[i] === 0 ? ', in its place' : ''}${s.rot[i] ? `, turned ${deg}°` : ''}`);
      if (joined && s.group[i] !== before.group[i] && !still()) el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.45)' }, { filter: 'brightness(1)' }], { duration: 300 }); if (fresh && !still()) el.animate([{ translate: at(n / 2, n / 2), opacity: 0 }, { translate: at(x, y), opacity: 1 }], { duration: 460, delay: 40 + z * (500 / s.top.length), easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
    });
  }
  return { draw, fit: (st) => { st.grid(W, H, { cap: 190, frame: 4, size }); }, end(ok) { table.classList.add('whole'); if (ok) { sound('win'); if (!still()) els.forEach((el, i) => el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.35)' }, { filter: 'brightness(1)' }], { duration: 420, delay: (i % n + Math.floor(i / n)) * 70 })); stage?.celebrate(true); } }, size: () => { if (!cell) size(90); } };
}
export const game = puzzleGame({
  meta, make: generate, init, solved, answer, quiet: true, ending: 2600, par: (p) => p.n * p.n * (p.turns ? 11 : 8), key: () => null, cls: 'jg-game',
  mount(board, ui) { const v = mount(board, ui); if (!ui.stage) v.size(); return v; }, sound: (p, a, b) => (b.joined > a.joined ? ['wood', { note: b.joined }] : b.rot.some((r, i) => r !== a.rot[i]) ? 'slide' : 'paper'),
  hud: (p, s) => [['In place', `${s.group.filter((g) => g === 0).length} of ${p.n * p.n}`], ['Joined', s.joined]], note: (p) => (p.turns ? 'Drag a piece. Click one to turn it.' : 'Drag the pieces into the frame. The ones that fit click together.'),
});
export const start = game.start;
