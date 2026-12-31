import { meta, discsFor, optimalMoves, move, solved } from './logic.js';
import { h } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { places, showHud, tool } from '../../stage/stage.js';
import { layer, put, refuse, still } from '../../stage/pieces.js';

export { meta };
const W = 27; const H = 12; const PEG = [4.7, 13.5, 22.3]; // everything in units of --cell
const HUE = ['#d9534a', '#e0813a', '#e3b341', '#6fae55', '#3d9a8b', '#4a86c8', '#7a68c4', '#b85f97'];

export function start(root, ctx) {
  const n = discsFor(ctx.difficulty); const T = Math.min(1.6, (H - 5.1) / n); let pegs = [Array.from({ length: n }, (_, i) => n - i), [], []]; let held = null; let past = []; let moves = 0; let over = false; let paused = false; const time = clock(); const wait = waits();
  const at = places(root, ctx, 'hn-root'); const { s: stage, sound, msg, note } = at; const best = optimalMoves(n); const table = layer(W, H, 'hn');
  const wide = (d) => 2.5 + (d / n) * 5.5; const discs = Array.from({ length: n }, (_, k) => { const d = k + 1; const el = h('i', { class: 'pc hn-disc', style: { width: `calc(var(--cell) * ${wide(d)})`, height: `calc(var(--cell) * ${T})`, '--c': HUE[(k * (n > 5 ? 1 : 2)) % 8] } }, h('b', {}, String(d))); table.append(el); return el; });
  table.append(h('div', { class: 'hn-base m-wood', 'aria-hidden': 'true' }), ...PEG.map((x) => h('div', { class: 'hn-peg', 'aria-hidden': 'true', style: { left: `calc(var(--cell) * ${x})`, height: `calc(var(--cell) * ${T * n + 1.5})` } })));
  const hits = PEG.map((x, i) => h('button', { type: 'button', class: 'hn-hit', 'data-k': i, style: { left: `calc(var(--cell) * ${x - 4.3})` }, onclick: () => pick(i) }, h('span', {}, String(i + 1)))); table.append(...hits); at.board.append(table); stage?.grid(W, H, { cap: 66, frame: 8 });
  const back = () => { if (over || !past.length) return; held = null; const was = pegs; pegs = past.pop(); moves += 1; draw(was); sound('wood'); }; const undo = stage ? tool('undo', 'Undo', back) : h('button', { type: 'button', class: 'btn small', onclick: back }, 'Undo'); at.tools.append(undo);
  const giveUp = () => { if (!over && ctx.hints.lockedFor() <= 0) end(false); }; const quit = stage ? tool('flag', 'Give up', giveUp) : h('button', { type: 'button', class: 'btn small', onclick: giveUp }, 'Give up'); at.tools.append(quit);
  const spot = (d, list = pegs) => { const p = list.findIndex((s) => s.includes(d)); const k = list[p].indexOf(d); const up = held === p && k === list[p].length - 1; return { x: PEG[p] - wide(d) / 2, y: up ? H - 1.1 - T * n - 2.5 : H - 1.1 - T * (k + 1) }; };
  const place = ({ x, y }) => `calc(${x} * var(--cell)) calc(${y} * var(--cell))`; const now = discs.map((el, k) => { const p = spot(k + 1); put(el, p.x, p.y); return p; });

  function draw(before = null) {
    discs.forEach((el, k) => {
      const a = now[k]; const b = spot(k + 1); if (a.x === b.x && a.y === b.y) return; now[k] = b; put(el, b.x, b.y); if (still()) return;
      if (a.x === b.x) el.animate([{ translate: place(a) }, { translate: place(b) }], { duration: 150, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      else { const top = Math.min(a.y, H - 1.1 - T * n - 2.5); el.style.zIndex = 5; el.animate([{ translate: place(a), easing: 'ease-out' }, { translate: place({ x: a.x, y: top }), offset: 0.2, easing: 'ease-in-out' }, { translate: place({ x: (a.x + b.x) / 2, y: top - 0.6 }), offset: 0.42, easing: 'ease-in-out' }, { translate: place({ x: b.x, y: top }), offset: 0.64, easing: 'cubic-bezier(.5, 0, .9, .6)' }, { translate: place(b), offset: 0.93, easing: 'ease-out' }, { translate: place(b), scale: '1.02 .92', offset: 0.96 }, { translate: place(b), scale: '1' }], { duration: 380 }).finished.catch(() => {}).then(() => { el.style.zIndex = ''; }); }
    });
    hits.forEach((b, i) => { b.setAttribute('aria-label', `Peg ${i + 1}: ${pegs[i].length ? `discs ${pegs[i].join(', ')}` : 'empty'}${held === i ? ', lifted' : ''}`); b.classList.toggle('held', held === i); b.classList.toggle('ok', held !== null && held !== i && Boolean(move(pegs, held, i))); });
    showHud(at.hud, [['Moves', moves], ['Fewest', best]]); note.textContent = held === null ? 'Click a peg to lift its top disc.' : 'Now click where it goes.'; undo.disabled = over || !past.length; void before;
  }
  function pick(i) {
    if (over || paused) return; msg.textContent = '';
    if (held === null) { if (!pegs[i].length) { refuse(hits[i]); return; } held = i; sound('tap'); draw(); return; }
    const from = held; const disc = pegs[from].at(-1); const next = move(pegs, from, i); if (from === i) { held = null; draw(); sound('wood', { gain: 0.6 }); return; }
    if (!next) { refuse(discs[disc - 1]); sound('no'); msg.textContent = 'A larger disc can’t lie on a smaller one.'; msg.className = 'g-msg'; return; }
    past.push(pegs); held = null; pegs = next; moves += 1; sound('drop', { note: 11 - disc, after: still() ? 0 : 0.33 }); draw(); if (solved(pegs, n)) end(true);
  }
  function end(ok) {
    over = true; time.pause(); quit.disabled = undo.disabled = true; hits.forEach((b) => { b.disabled = true; }); note.textContent = ''; const performance = ok ? Math.min(1, best / moves) : 0; msg.textContent = ok ? (moves === best ? `Done in ${moves} moves. It can’t be done in fewer.` : `Done in ${moves} moves. The fewest is ${best}.`) : 'Not this time.'; msg.className = `g-msg ${ok ? 'ok' : ''}`;
    wait.after(420, () => { if (ok && stage) discs.slice().reverse().forEach((_, k) => sound('note', { note: k + 1, after: k * 0.07 })); stage?.celebrate(ok, { cells: ok ? discs : [], from: discs[0], colors: HUE }); }); wait.after(ok ? 2100 : 1600, () => ctx.onFinish({ score: Math.round(performance * 200 * n), accuracy: performance, performance, timeMs: time.ms(), difficulty: ctx.difficulty }));
  }
  const lock = setInterval(() => { const left = Math.ceil(ctx.hints.lockedFor() / 1000); quit.disabled = over || left > 0; (quit.querySelector('span') || quit).textContent = left > 0 ? `Give up (${left}s)` : 'Give up'; }, 250);
  const onKey = (e) => { if (e.target.closest?.('dialog')) return; if (['1', '2', '3'].includes(e.key)) pick(Number(e.key) - 1); else if (e.ctrlKey && e.key.toLowerCase() === 'z') back(); }; document.addEventListener('keydown', onKey); draw();
  return { pause() { paused = true; time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { paused = false; if (!over) time.resume(); wait.resume(); root.style.visibility = ''; }, destroy() { over = true; clearInterval(lock); wait.clear(); document.removeEventListener('keydown', onKey); } };
}
