import { meta, pads, startLength, stepMs, lives, makeSequence, scoreRound } from './logic.js';
import { h } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { node } from '../_engine/draw.js';
import { places, showHud } from '../../stage/stage.js';
import { refuse } from '../../stage/pieces.js';

export { meta };
const COLOURS = { 4: ['#3dbf78', '#e8564a', '#f0c23c', '#4588ea'], 6: ['#3dbf78', '#e8564a', '#f0c23c', '#4588ea', '#a463e0', '#f08a3c'], 9: ['#3dbf78', '#e8564a', '#f0c23c', '#4588ea', '#a463e0', '#f08a3c', '#2fbfc0', '#c9ccd6', '#ea6fae'] };
/** One lamp of the ring: a slice between two circles, with a gap to its neighbours. */
export function slice(i, n, r0 = 52, r1 = 98, gap = 2.2) {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2 - (n === 4 ? 0 : Math.PI / n); const b = a + (Math.PI * 2) / n; const at = (r, t) => `${(100 + Math.cos(t) * r).toFixed(2)} ${(100 + Math.sin(t) * r).toFixed(2)}`; const [o, k] = [gap / r1, gap / r0];
  return { d: `M${at(r1, a + o)}A${r1} ${r1} 0 0 1 ${at(r1, b - o)}L${at(r0, b - k)}A${r0} ${r0} 0 0 0 ${at(r0, a + k)}Z`, mid: [100 + Math.cos((a + b) / 2) * ((r0 + r1) / 2), 100 + Math.sin((a + b) / 2) * ((r0 + r1) / 2)] };
}

export function start(root, ctx) {
  const d = ctx.difficulty; const n = pads(d); const seq = makeSequence(ctx.rng, d); const time = clock(); const wait = waits(); let length = startLength(d); let pos = 0; let best = 0; let mistakes = 0; let left = lives(d); let phase = 'show'; let paused = false; let turn = 0;
  const at = places(root, ctx, 'sm-root'); const { s: stage, sound, note } = at; const count = h('b', {}, String(length)); const word = h('span', { 'aria-live': 'polite' }, 'Watch'); const ring = node('svg', { viewBox: '0 0 200 200', class: 'sm-ring', role: 'group', 'aria-label': `${n} lamps` });
  const lamps = COLOURS[n].map((css, i) => { const s = slice(i, n); const g = node('g', { class: 'sm-lamp', role: 'button', tabindex: '0', 'aria-label': `Lamp ${i + 1}`, style: `--c:${css}` }); g.append(node('path', { d: s.d, class: 'sm-glow' }), node('path', { d: s.d, class: 'sm-glass' }), node('text', { x: s.mid[0], y: s.mid[1] + 3.4 }, String(i + 1))); g.addEventListener('pointerdown', (e) => { if (e.isTrusted) press(i); }); g.addEventListener('click', (e) => { if (!e.isTrusted) press(i); }); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(i); } }); ring.append(g); return g; });
  const core = h('div', { class: 'sm-core' }, count, word); const board = h('div', { class: 'sm-board' }, ring, core); at.board.append(board); stage?.grid(10, 10, { cap: 110, frame: 10 });
  const hud = () => showHud(at.hud, [['Longest', best], ['Lives', left]]); hud(); note.textContent = 'Watch the order, then repeat it.'; const say = (w, c = length) => { word.textContent = w; count.textContent = c; };
  function flash(i, ms) { const mine = ++turn; lamps[i].dataset.t = mine; lamps[i].classList.add('lit'); sound('lamp', { note: i }); wait.after(ms * 0.72, () => { if (lamps[i].dataset.t === String(mine)) lamps[i].classList.remove('lit'); }); }

  function show() { phase = 'show'; pos = 0; say('Watch'); board.classList.add('watching'); const step = Math.max(260, stepMs(d) - length * 12); for (let k = 0; k < length; k++) wait.after(500 + k * step, () => flash(seq[k], step)); wait.after(520 + length * step, () => { phase = 'input'; board.classList.remove('watching'); say('Your turn'); }); }
  function press(i) {
    if (phase !== 'input' || paused) return;
    if (i === seq[pos]) { flash(i, 260); pos += 1; count.textContent = length - pos || '✓'; if (pos === length) { best = length; length += 1; phase = 'show'; hud(); word.textContent = 'Right'; stage?.fx.ring(...stage.fx.mid(core).slice(0, 2), COLOURS[n][i], { from: 40, to: 260, life: 0.7 }); if (length > seq.length) { finish(true); return; } wait.after(850, show); } return; }
    mistakes += 1; left -= 1; hud(); sound('no'); refuse(core); lamps[i].classList.add('wrong'); wait.after(420, () => lamps[i].classList.remove('wrong')); phase = 'show';
    const right = seq[pos]; wait.after(480, () => flash(right, 620)); if (left <= 0) { say('It was this one'); wait.after(1300, () => finish(false)); return; } say('Once more'); wait.after(1500, show);
  }
  function finish(ok) {
    phase = 'done'; const timeMs = time.ms(); time.pause(); const r = scoreRound({ d, best, mistakes }); say(best === 1 ? 'light in a row' : 'lights in a row', best); at.msg.textContent = `You remembered ${best} in a row.`; const good = ok || r.performance >= 0.6; if (good) stage?.celebrate(true, { colors: COLOURS[n] }); else { lamps.forEach((_, k) => wait.after(140 * k, () => { lamps[n - 1 - k].classList.add('dead'); sound('lamp', { note: n - k - 2, gain: 0.5 }); })); }
    wait.after(good ? 1700 : 900 + n * 140, () => ctx.onFinish({ ...r, timeMs, difficulty: d }));
  }
  function onKey(e) { const k = Number(e.key); if (k >= 1 && k <= n && !e.target.closest?.('dialog')) { e.preventDefault(); press(k - 1); } }
  document.addEventListener('keydown', onKey); wait.after(300, show);
  return {
    pause() { paused = true; time.pause(); wait.pause(); root.style.visibility = 'hidden'; },
    resume() { paused = false; root.style.visibility = ''; if (phase === 'done') { wait.resume(); return; } time.resume(); if (phase === 'input') { wait.resume(); return; } wait.clear(); wait.resume(); lamps.forEach((x) => x.classList.remove('lit', 'wrong')); if (left <= 0) finish(false); else wait.after(300, show); }, // you see the order again from the start
    destroy() { phase = 'done'; wait.clear(); document.removeEventListener('keydown', onKey); },
  };
}
