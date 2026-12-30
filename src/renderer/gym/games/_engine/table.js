// Turn-based games made of ordinary buttons: a shop, a town, dice. The logic changes its state `s`;
// the picture is drawn again after every step.
//   make(rng, d) → s   draw(s, ui) → node   hud(s) → [[name, value], …]   over(s) → null | { text, ok, accuracy, performance }
//   key?(s, name, ui)   ui: { act(fn), after(ms, fn): act later, tickIn(ms, fn): later, without drawing, say(text, kind), busy, over, d, view }   view: yours to keep things in
import { h, fill } from '../../../ui/dom.js';
import { clock, waits, clamp01 } from './common.js';
import { jump } from './versus.js';

export function tableGame(G) {
  return { meta: G.meta, start(root, ctx) {
    const d = ctx.difficulty; const s = G.make(ctx.rng, d); const time = clock(); const wait = waits(); let paused = false; let done = false;
    const hud = h('div', { class: 'arc-hud' }); const board = h('div', { class: `tb-board ${G.cls || ''}` }); const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' });
    const quit = h('button', { type: 'button', class: 'btn small', onclick: () => { if (!done && !paused) finish(G.giveUp?.(s) || { text: 'Not this time.', ok: false, accuracy: 0, performance: 0 }); } }, 'Give up');
    root.append(h('div', { class: 'g-center tb' }, hud, board, msg, h('div', { class: 'row pz-tools' }, quit)));
    const ui = { d, view: {}, rng: ctx.rng, busy: false, over: false, say(t, kind = '') { msg.textContent = t || ''; msg.className = `g-msg ${kind}`; }, act(fn) { if (done || paused) return; fn?.(s); redraw(); const o = G.over(s); if (o) finish(o); }, after(ms, fn) { wait.after(ms, () => { if (!done) ui.act(fn); }); }, tickIn(ms, fn) { wait.after(ms, () => { if (!done) fn(); }); } };
    function redraw() { const key = board.contains(document.activeElement) ? document.activeElement.dataset.k : null; fill(board, G.draw(s, ui)); fill(hud, G.hud(s).map(([a, b]) => h('span', {}, h('small', {}, a), h('b', {}, String(b))))); if (key) board.querySelector(`[data-k="${key}"]:not([disabled])`)?.focus({ preventScroll: true }); }
    function finish(o) { done = true; ui.over = true; time.pause(); redraw(); quit.disabled = true; ui.say(o.text, o.ok ? 'ok' : ''); const performance = clamp01(o.performance); wait.after(2400, () => ctx.onFinish({ score: Math.round(o.score ?? performance * 500 * (1 + d / 5)), accuracy: clamp01(o.accuracy ?? performance), performance, timeMs: time.ms(), difficulty: d })); }
    const onKey = (e) => { if (paused || done || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return; if (G.key?.(s, e.key.length === 1 ? e.key.toLowerCase() : e.key, ui)) { e.preventDefault(); return; } if (!e.key.startsWith('Arrow')) return; const at = document.activeElement; e.preventDefault(); if (board.contains(at)) jump(board, at, e.key); else board.querySelector('button:not([disabled])')?.focus(); };
    document.addEventListener('keydown', onKey); redraw(); G.begin?.(s, ui);
    return { state: s, ui, pause() { if (paused) return; paused = true; time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { if (!paused) return; paused = false; root.style.visibility = ''; if (!done) time.resume(); wait.resume(); }, destroy() { done = true; wait.clear(); G.end?.(ui); document.removeEventListener('keydown', onKey); } };
  } };
}
