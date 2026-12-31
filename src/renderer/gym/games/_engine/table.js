// Turn-based games made of ordinary buttons: a shop, a town, dice. The logic changes its state `s`;
// the picture is drawn again after every step.
//   make(rng, d) → s   draw(s, ui) → node   hud(s) → [[name, value], …]   over(s) → null | { text, ok, accuracy, performance }
//   mount?(board, ui, s) → { draw(s, ui) }   a board that stays, instead of draw · side?(s, ui) → node for the right rail · wide: true   no rails · sound: what a step sounds like
//   freeze?(s) → plain data, thaw?(data, rng) → s: a long game that can be left and gone on with
//   key?(s, name, ui)   ui: { act(fn), after(ms, fn): act later, tickIn(ms, fn): later, without drawing, say(text, kind), busy, over, d, view }   view: yours to keep things in
import { h, fill } from '../../../ui/dom.js';
import { clock, waits, clamp01 } from './common.js';
import { jump } from './versus.js';
import { places, showHud, tool } from '../../stage/stage.js';

export function tableGame(G) {
  return { meta: G.meta, start(root, ctx) {
    const d = ctx.difficulty; const kept = G.thaw ? ctx.kept : null; const s = kept ? G.thaw(kept.s, ctx.rng) : G.make(ctx.rng, d, ctx.seed); const before = kept?.ms || 0; const time = clock(); const wait = waits(); let paused = false; let done = false;
    const at = places(root, ctx, 'tb'); const { s: stage, msg, hud, sound } = at; const board = h('div', { class: `tb-board ${G.cls || ''}` }); at.board.append(board);
    const giveUp = () => { if (!done && !paused) finish(G.giveUp?.(s) || { text: 'Not this time.', ok: false, accuracy: 0, performance: 0 }); }; const quit = stage && !G.wide ? tool('flag', 'Give up', giveUp) : h('button', { type: 'button', class: 'btn small', onclick: giveUp }, 'Give up'); if (stage && G.wide) { stage.wide(); stage.strip.querySelector('.stg-keys').before(quit); quit.classList.add('stg-out'); } else at.tools.append(quit);
    const ui = { d, view: {}, rng: ctx.rng, stage, sound, busy: false, over: false, say(t, kind = '') { msg.textContent = t || ''; msg.className = `g-msg ${kind}`; }, act(fn, noise = G.sound ?? 'tap') { if (done || paused) return; fn?.(s); if (noise) sound(...[noise].flat()); redraw(); const o = G.over(s); if (o) finish(o); else keep(); }, after(ms, fn) { wait.after(ms, () => { if (!done) ui.act(fn, null); }); }, tickIn(ms, fn) { wait.after(ms, () => { if (!done) fn(); }); } };
    const keep = () => { if (G.freeze && !done && !G.over(s)) ctx.keep?.({ s: G.freeze(s), ms: before + time.ms() }); }; const view = G.mount?.(board, ui, s); if (stage && G.grid) stage.grid(...[G.grid].flat()); if (stage) G.stage?.(stage, s);
    function redraw() { const key = board.contains(document.activeElement) ? document.activeElement.dataset.k : null; if (view) view.draw(s, ui); else fill(board, G.draw(s, ui)); showHud(hud, G.hud(s)); if (stage && G.side) fill(at.side, G.side(s, ui)); if (key) board.querySelector(`[data-k="${key}"]:not([disabled])`)?.focus({ preventScroll: true }); }
    function finish(o) { done = true; ui.over = true; time.pause(); redraw(); quit.disabled = true; ui.say(o.text, o.ok ? 'ok' : ''); stage?.celebrate(Boolean(o.ok), { colors: G.colors }); const performance = clamp01(o.performance); wait.after(o.ok ? 1800 : 2400, () => ctx.onFinish({ score: Math.round(o.score ?? performance * 500 * (1 + d / 5)), accuracy: clamp01(o.accuracy ?? performance), performance, timeMs: before + time.ms(), difficulty: d })); }
    const onKey = (e) => { if (paused || done || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return; if (G.key?.(s, e.key.length === 1 ? e.key.toLowerCase() : e.key, ui)) { e.preventDefault(); return; } if (!e.key.startsWith('Arrow')) return; const at = document.activeElement; e.preventDefault(); if (board.contains(at)) jump(board, at, e.key); else board.querySelector('button:not([disabled])')?.focus(); };
    document.addEventListener('keydown', onKey); redraw(); G.begin?.(s, ui);
    return { state: s, ui, pause() { if (paused) return; paused = true; keep(); time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { if (!paused) return; paused = false; root.style.visibility = ''; if (!done) time.resume(); wait.resume(); }, destroy() { keep(); done = true; quit.remove(); view?.stop?.(); wait.clear(); G.end?.(ui); document.removeEventListener('keydown', onKey); } };
  } };
}
