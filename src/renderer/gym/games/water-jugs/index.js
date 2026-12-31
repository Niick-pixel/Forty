import { meta, generate, init, fillUp, empty, pour, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h, fill } from '../../../ui/dom.js';
import { still } from '../../stage/pieces.js';

export { meta };
/** Glass jugs on a counter. A pour is really poured: the jug goes over, leans, and both levels move together. */
function mount(board, ui) {
  const { p, act, sound, d } = ui; void d; const most = Math.max(...p.jugs); const W = p.jugs.length * 4.4; const high = (n) => 2.6 + (n / most) * 5.2; const wide = (n) => 2 + (n / most) * 0.9; let s = null; let busy = 0;
  const jugs = p.jugs.map((size, i) => {
    const water = h('span', { class: 'wj-water' }, h('i')); const body = h('button', { type: 'button', class: 'wj-jug', style: { '--jw': wide(size), '--jh': high(size) }, onclick: () => press(i) }, h('span', { class: 'wj-glass' }, water, h('span', { class: 'wj-marks' }, Array.from({ length: size }, (_, k) => h('i', { style: { bottom: `${((k + 1) / size) * 88}%` } })))), h('span', { class: 'wj-lip' })); const read = h('b');
    const f = h('button', { type: 'button', class: 'btn', onclick: () => { if (!ui.done) { sound('pour'); act({ j: fillUp(p, s.j, i), sel: -1, how: 'tap', to: i }); } } }, 'Fill'); const e = h('button', { type: 'button', class: 'btn', onclick: () => { if (!ui.done) { sound('splash'); act({ j: empty(p, s.j, i), sel: -1 }); } } }, 'Empty'); return { size, body, water, read, f, e, col: h('div', { class: 'wj-col' }, h('div', { class: 'wj-stand' }, body), read, h('div', { class: 'wj-do' }, f, e)) };
  });
  const stream = h('div', { class: 'wj-stream', 'aria-hidden': 'true' }); const scene = h('div', { class: 'wj', style: { '--w': W } }, h('div', { class: 'wj-wall', 'aria-hidden': 'true' }), h('div', { class: 'wj-goal' }, h('small', {}, 'Measure'), h('strong', {}, String(p.goal)), h('small', {}, p.goal === 1 ? 'litre' : 'litres')), h('div', { class: 'wj-row' }, jugs.map((j) => j.col)), stream); board.append(scene);
  function press(i) { if (ui.done) return; if (s.sel < 0) { if (s.j[i]) act({ ...s, sel: i, from: null }); else act({ j: fillUp(p, s.j, i), sel: -1, to: i }); return; } if (s.sel === i) { act({ ...s, sel: -1, from: null }); return; } if (s.j[i] === p.jugs[i]) { act({ ...s, sel: i, from: null }); return; } act({ j: pour(p, s.j, s.sel, i), sel: -1, from: s.sel, to: i }); }
  return {
    fit: (st) => st.grid(W, 12.6, { cap: 84, frame: 0 }),
    draw(next, before) {
      s = next; jugs.forEach((j, i) => { j.water.style.setProperty('--level', String((s.j[i] / j.size) * 0.88)); fill(j.read, `${s.j[i]} of ${j.size}`); j.body.classList.toggle('sel', s.sel === i); j.body.setAttribute('aria-label', `Jug of ${j.size}, holds ${s.j[i]}`); j.f.disabled = ui.done || s.j[i] === j.size; j.e.disabled = ui.done || !s.j[i]; j.col.classList.toggle('goal', s.j[i] === p.goal); });
      if (!before || s.from == null || before.sel !== s.from || still()) return; const a = jugs[s.from].body; const b = jugs[s.to].body; const ra = a.getBoundingClientRect(); const rb = b.getBoundingClientRect(); const box = scene.getBoundingClientRect(); const side = ra.x < rb.x ? 1 : -1; const mine = ++busy; sound('pour', { at: b });
      const x = rb.x + rb.width / 2 - (ra.x + ra.width / 2) - side * (ra.width * 0.5 + ra.height * 0.42); const y = rb.y - ra.y - ra.height * 0.42 - 10; const lean = side * 62; a.parentElement.style.zIndex = 6;
      a.animate([{ transform: 'none' }, { transform: `translate(${x}px, ${y}px)`, offset: 0.2 }, { transform: `translate(${x}px, ${y}px) rotate(${lean}deg)`, offset: 0.36 }, { transform: `translate(${x}px, ${y}px) rotate(${lean}deg)`, offset: 0.76 }, { transform: `translate(${x}px, ${y}px)`, offset: 0.86 }, { transform: 'none' }], { duration: 1150, easing: 'ease-in-out' }).finished.catch(() => {}).then(() => { a.parentElement.style.zIndex = ''; });
      jugs[s.from].water.firstChild.animate([{ rotate: '0deg' }, { rotate: '0deg', offset: 0.2 }, { rotate: `${-lean}deg`, offset: 0.36 }, { rotate: `${-lean}deg`, offset: 0.76 }, { rotate: '0deg', offset: 0.88 }, { rotate: '0deg' }], { duration: 1150, easing: 'ease-in-out' }); jugs[s.to].water.firstChild.animate([{ rotate: '0deg' }, { rotate: '1.6deg' }, { rotate: '-1.2deg' }, { rotate: '.6deg' }, { rotate: '0deg' }], { duration: 700, delay: 760 });
      for (const j of [jugs[s.from], jugs[s.to]]) j.water.classList.add('slow'); setTimeout(() => { if (mine === busy) for (const j of jugs) j.water.classList.remove('slow'); }, 1150); stream.style.left = `${rb.x + rb.width / 2 - box.x}px`; stream.style.top = `${rb.y - box.y - 8}px`; stream.style.height = `${rb.height * 0.96}px`; stream.animate([{ opacity: 0, scale: '1 0' }, { opacity: 1, scale: '1 1', offset: 0.14 }, { opacity: 1, scale: '1 1', offset: 0.84 }, { opacity: 0, scale: '.3 1' }], { duration: 640, delay: 350 });
    },
  };
}
export const game = puzzleGame({
  meta, make: generate, init, solved, mount, best: (p) => p.best, skin: 'plain', sound: (_p, a, b) => (b.sel >= 0 || a.sel >= 0 ? (b.from == null ? 'tap' : null) : null), key: () => null, ending: 2200,
  note: (p, s) => (s.sel < 0 ? 'Click an empty jug to fill it, a full one to pour it.' : 'Now the jug to pour into.'), won: (p) => `Exactly ${p.goal} ${p.goal === 1 ? 'litre' : 'litres'}.`,
});
export const start = game.start;
