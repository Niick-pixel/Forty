import { meta, sizeFor, scrambleFor, scramble, slide, isSolved, manhattan, scoreRound } from './logic.js';
import { h } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { pieces, layer, refuse } from '../../stage/pieces.js';
import { places, showHud } from '../../stage/stage.js';

export { meta };
/** A wooden tray with loose tiles. A whole row can be pushed at once. */
export function start(root, ctx) {
  const n = sizeFor(ctx.difficulty); const board = scramble(ctx.rng, n, scrambleFor(ctx.difficulty)); const time = clock(); const wait = waits(); let moves = 0; let done = false;
  // par: somewhere between the Manhattan lower bound and the scramble length
  const par = Math.max(manhattan(board, n), Math.round((manhattan(board, n) + scrambleFor(ctx.difficulty)) / 2));
  const at = places(root, ctx, 'ff-game'); const { s: stage, sound } = at; const top = layer(n, n, 'ff-tiles'); at.board.append(h('div', { class: 'ff m-wood' }, h('div', { class: 'ff-well' }, top)));
  const p = pieces(top, { make: ({ key }) => h('button', { type: 'button', class: 'ff-t', 'aria-label': `Tile ${key}`, onclick: () => press(board.indexOf(key)) }, h('b', { class: 'm-tile' }, String(key))), face: (el, x) => el.classList.toggle('home', x.face) });
  const draw = (quick) => { p.show(board.flatMap((v, i) => (v ? [{ key: v, x: i % n, y: Math.floor(i / n), face: v === i + 1 }] : [])), { quick }); showHud(at.hud, [['Moves', moves], ['Aim for', par]]); };
  function press(i) {
    if (done) return; const m = slide(board, n, i); if (!m) { refuse(p.el(board[i])?.firstChild); sound('no', { gain: 0.5 }); return; }
    moves += m; sound('slide', { gain: 0.6 + m * 0.15 }); sound('wood', { after: 0.13, gain: 0.7 }); draw(false); at.msg.textContent = ''; if (isSolved(board)) finish();
  }
  function finish() {
    done = true; time.pause(); at.msg.textContent = `Solved in ${moves} moves.`; at.msg.className = 'g-msg ok'; stage?.celebrate(true, { cells: [...top.children].map((x) => x.firstChild), colors: ['#d9a55f', '#f6ecd6', '#5fc29b'] });
    wait.after(1500, () => ctx.onFinish({ ...scoreRound({ moves, par, difficulty: ctx.difficulty, n }), timeMs: time.ms(), difficulty: ctx.difficulty }));
  }
  function onKey(e) {
    if (done || e.ctrlKey || e.metaKey || e.altKey) return; const gap = board.indexOf(0); const r = Math.floor(gap / n); const c = gap % n;
    // the arrow moves a TILE in that direction, into the gap
    const from = { ArrowLeft: c < n - 1 ? gap + 1 : -1, ArrowRight: c > 0 ? gap - 1 : -1, ArrowUp: r < n - 1 ? gap + n : -1, ArrowDown: r > 0 ? gap - n : -1 }[e.key]; if (from === undefined) return;
    e.preventDefault(); if (from >= 0) press(from);
  }
  document.addEventListener('keydown', onKey); stage?.grid(n, n, { frame: 40, cap: 260 }); draw(true); at.note.textContent = 'Put 1, 2, 3… in reading order, with the gap at the end.';
  return { pause() { time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { if (!done) time.resume(); wait.resume(); root.style.visibility = ''; }, destroy() { done = true; wait.clear(); document.removeEventListener('keydown', onKey); } };
}
