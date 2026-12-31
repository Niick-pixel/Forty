import { meta, pickPuzzles, themeLabel, scoreRound } from './logic.js';
import { Chess } from '../../../vendor/chess/chess.js';
import { chessBoard, checkedKing, parseUci, changeLook, tray } from '../_engine/chessboard.js';
import { h, extLink, fill } from '../../../ui/dom.js';
import { clock, loadPack } from '../_engine/common.js';
import { places, showHud, tool } from '../../stage/stage.js';

export { meta };

const SHOW_THEMES = new Set(['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'sacrifice', 'deflection', 'decoy', 'interference', 'xRayAttack', 'zugzwang', 'quietMove', 'intermezzo', 'clearance', 'attraction', 'backRankMate', 'smotheredMate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'promotion', 'underPromotion', 'hangingPiece', 'trappedPiece', 'capturingDefender', 'exposedKing', 'enPassant', 'castling']);

export function start(root, ctx) {
  const time = clock(); const results = []; let destroyed = false; let board = null; let timers = []; const at = places(root, ctx, 'cp-chess'); const { s: stage, msg: status, sound } = at; const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const make = (name, label, fn) => (stage ? tool(name, label, fn) : h('button', { class: 'btn small', type: 'button', onclick: fn }, label)); const word = (b, t) => { (b.querySelector('span') || b).textContent = t; }; status.textContent = 'Loading puzzles…';

  board = chessBoard({ legalFrom: () => [], onMove() {} }); board.lock(true); fill(at.board, board.el); stage?.grid(8, 8, { cap: 140, frame: 14 }); // the board stands there while the puzzles load
  loadPack('lichess-puzzles').then((pack) => {
    if (destroyed) return; const puzzles = pickPuzzles(ctx.rng, ctx.difficulty, pack); let i = 0;
    const next = () => (i < puzzles.length ? play(puzzles[i++], i, puzzles.length, next) : finish()); next();
  }).catch(() => { status.textContent = ''; fill(at.board, h('div', { class: 'quiz-card' }, h('p', { class: 'g-msg bad' }, 'The chess puzzle pack is missing from this build.'), h('p', { class: 'muted' }, 'It is built from the Lichess puzzle database by a CI job. Reinstall the app, or try another game.'))); });

  function play(pz, n, total, done) {
    board?.destroy(); const chess = new Chess(pz.fen); const player = chess.turn() === 'w' ? 'b' : 'w'; // the first move is the opponent's
    let k = 0; let mistakes = 0; let revealed = false; let over = false; const lockLeft = () => Math.ceil(ctx.hints.lockedFor() / 1000);
    const solveBtn = make('key', 'Show solution', reveal); const nextBtn = h('button', { class: 'btn primary big', type: 'button', hidden: true, onclick: () => done() }, n < total ? 'Next puzzle' : 'Finish'); const themes = pz.themes.filter((t) => SHOW_THEMES.has(t)).map(themeLabel);
    board = chessBoard({ orientation: player, legalFrom: (sq) => (over || chess.turn() !== player ? [] : chess.moves({ square: sq, verbose: true })), onMove: tryMove });
    const lock = () => { const left = lockLeft(); solveBtn.disabled = left > 0 || over; word(solveBtn, left > 0 ? `Show solution (${left}s)` : 'Show solution'); }; const tick = setInterval(lock, 250); lock(); timers.push({ clear: () => clearInterval(tick) });
    fill(at.board, board.el); stage?.grid(8, 8, { cap: 140, frame: 14 }); fill(at.tools, solveBtn, make('panel', 'Change the board', () => changeLook())); showHud(at.hud, [['Puzzle', `${n} of ${total}`], ['Rated', pz.rating]]); status.className = 'g-msg'; status.textContent = `${player === 'w' ? 'White' : 'Black'} to play.`; const lost = h('div', { class: 'cb-trays' });
    fill(at.side, h('h2', { class: 'cb-turn' }, h('i', { class: player === 'w' ? 'w' : 'b' }), `${player === 'w' ? 'White' : 'Black'} to play`), lost, h('details', { class: 'cb-hint' }, h('summary', {}, 'Hint: the idea'), h('p', {}, themes.length ? themes.join(', ') : 'No idea is named for this one.')), nextBtn, h('p', { class: 'muted small' }, 'From the ', extLink(`https://lichess.org/training/${pz.id}`, `Lichess puzzle database (#${pz.id})`), ', CC0.'));

    const render = (m) => {
      board.set(chess.board());
      board.last(m?.from, m?.to);
      board.check(checkedKing(chess)); fill(lost, tray(chess.board(), player === 'w' ? 'b' : 'w', 'You took'), tray(chess.board(), player, 'They took'));
    };
    render();
    board.lock(true);
    later(() => { if (revealed) return; render(chess.move(parseUci(pz.moves[k++]))); board.lock(false); status.textContent = 'Your move.'; }, 700); // the solution plays the reply itself

    function tryMove(from, to, promotion) {
      if (over) return;
      const want = parseUci(pz.moves[k]);
      const trial = new Chess(chess.fen());
      const m = trial.move({ from, to, promotion: promotion || 'q' });
      const isLast = k === pz.moves.length - 1;
      const ok = (from === want.from && to === want.to && (promotion || 'q') === (want.promotion || 'q')) || (isLast && trial.isCheckmate());
      if (!ok) {
        mistakes += 1;
        board.flash(to, 'bad'); sound('no');
        status.textContent = `${m.san} isn't it. Try again.`;
        status.className = 'g-msg bad';
        return;
      }
      render(chess.move(m.san));
      board.flash(to, 'good'); sound('note', { note: 2 + k, after: 0.12 });
      k += 1;
      status.textContent = 'Best move.';
      status.className = 'g-msg ok';
      if (k >= pz.moves.length) return solved();
      board.lock(true);
      later(() => { if (revealed) return; render(chess.move(parseUci(pz.moves[k++]))); board.lock(false); status.textContent = 'Keep going: your move.'; status.className = 'g-msg'; }, 500);
    }

    function reveal() {
      if (over || revealed || ctx.hints.lockedFor() > 0) return;
      revealed = true;
      board.lock(true);
      const stepOut = () => {
        if (k >= pz.moves.length) return solved();
        render(chess.move(parseUci(pz.moves[k++])));
        later(stepOut, 420);
      };
      stepOut();
    }

    function solved() {
      over = true;
      board.lock(true);
      const outcome = revealed ? 'revealed' : mistakes ? 'mistakes' : 'clean';
      results.push({ outcome, rating: pz.rating }); window.api.chessPuzzle(pz.themes, outcome === 'clean').catch(() => {});
      status.textContent = revealed ? 'That was the solution.' : mistakes ? `Solved, after ${mistakes} wrong ${mistakes === 1 ? 'try' : 'tries'}.` : 'Solved first time!';
      status.className = `g-msg ${outcome === 'clean' ? 'ok' : ''}`;
      solveBtn.hidden = true; nextBtn.hidden = false; nextBtn.focus(); if (!revealed) replay();
    }

    /** What you found, once more from the start and without a stop. */
    function replay() {
      const c = new Chess(pz.fen); c.move(parseUci(pz.moves[0])); let i = 1; const show = (m) => { board.set(c.board()); board.last(m?.from, m?.to); board.check(checkedKing(c)); };
      if (pz.moves.length < 4) return; later(() => { show(); const go = () => { if (i < pz.moves.length) { show(c.move(parseUci(pz.moves[i++]))); later(go, 350); } }; later(go, 500); }, 900);
    }
  }

  function finish() {
    destroyed = true;
    time.pause();
    ctx.onFinish({ ...scoreRound(results, ctx.difficulty), timeMs: time.ms(), difficulty: ctx.difficulty });
  }

  return {
    pause() { time.pause(); root.style.visibility = 'hidden'; },
    resume() { time.resume(); root.style.visibility = ''; },
    destroy() {
      destroyed = true;
      timers.forEach((t) => (typeof t === 'object' ? t.clear() : clearTimeout(t)));
      board?.destroy();
    },
  };
}
