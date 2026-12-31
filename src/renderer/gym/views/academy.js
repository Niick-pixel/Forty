// Chess Academy: a course from "how does the knight move?" to tactics, openings and endgames.
// The course itself is data (../academy/lessons.js); this file runs it on the shared board.
import { h, fill, toast, plural, pct } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHead } from '../../ui/board.js';
import { pill, nothing, goTo } from '../../ui/kit.js';
import { spark } from '../../ui/charts.js';
import { pickPuzzles, targetRating } from '../games/chess-puzzles/logic.js';
import { state } from '../../state.js';
import { Chess } from '../../vendor/chess/chess.js';
import { chessBoard, checkedKing } from '../games/_engine/chessboard.js';
import { loadPack } from '../games/_engine/common.js';
import { makeRng, localDateKey } from '../../../shared/rng.js';
import { UNITS, LESSONS, lessonById, nextLesson, starFen, starPar, whiteAgain, starsFor, puzzlesFor, defenderMove } from '../academy/lessons.js';

const progress = () => state.settings.chessProgress || {};
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

const uci = (s) => ({ from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] });
/** Up to six positions from your own games, the ones you haven't solved first. */
const ownLesson = (d) => { const open = d.moments.filter((m) => !m.solvedAt); const xs = (open.length ? open : d.moments).slice(-6).reverse(); return xs.length ? { id: 'own', title: 'From your own games', intro: ['Positions from your games against Stockfish where another move was much better. You played the move; now find the better one.'], exercises: xs.map((m) => ({ type: 'own', m })) } : null; };

const DAY_KEY = 'chess.day'; const dayState = () => { try { const x = JSON.parse(localStorage.getItem(DAY_KEY)); return x?.date === localDateKey() ? x : null; } catch { return null; } }; const keepDay = (x) => { try { localStorage.setItem(DAY_KEY, JSON.stringify({ date: localDateKey(), ...x })); } catch { /* it starts over next time */ } };
/** What puzzles are about, in words a beginner knows. */
const THEMES = [['fork', 'Forks', 'One piece attacks two', '♞'], ['pin', 'Pins', 'It can’t move away', '♝'], ['skewer', 'Skewers', 'The one behind falls', '♜'], ['discoveredAttack', 'Discovered attacks', 'Step aside and strike', '♗'], ['hangingPiece', 'Loose pieces', 'Take what’s free', '♟'], ['mateIn1', 'Mate in one', 'End it now', '♛'], ['mateIn2', 'Mate in two', 'One quiet step first', '♚'], ['backRankMate', 'Back rank', 'No way out for the king', '♖'], ['deflection', 'Deflection', 'Lure a defender away', '♕'], ['sacrifice', 'Sacrifices', 'Give to get more', '♘'], ['promotion', 'Promotion', 'A pawn becomes a queen', '♙'], ['pawnEndgame', 'Pawn endings', 'Kings and pawns only', '♔']];
const near = (pack, theme, target, n, rng) => { const all = pack.puzzles.filter((p) => p[4].split(' ').includes(theme)); let xs = []; for (let by = 120; xs.length < n * 5 && by < 2400; by += 120) xs = all.filter((p) => Math.abs(p[3] - target) <= by); return rng.shuffle(xs).slice(0, n).sort((a, b) => a[3] - b[3]).map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes.split(' ') })); };
const levelNow = () => window.api.suggestDifficulty(['strategy', 'logic'], [1, 10]);

/** One puzzle on a board you can play right here. Its first move is the opponent's. */
function dayPuzzle(p, solved, onSolved) {
  const chess = new Chess(p.fen); const me = chess.turn() === 'w' ? 'b' : 'w'; let i = 0; let wrong = 0; let hints = 0; let over = false; let off = false; const timers = new Set(); const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if (!off) f(); }, ms); timers.add(t); };
  const line = h('p', { class: 'ch-say', role: 'status' }); const say = (t, cls = '') => { line.textContent = t; line.className = `ch-say ${cls}`; };
  const board = chessBoard({ orientation: me, legalFrom: (sq) => (!over && chess.turn() === me ? chess.moves({ square: sq, verbose: true }) : []), onMove(from, to, promotion) {
    const m = chess.move({ from, to, promotion }); const want = uci(p.moves[i]); if ((m.from === want.from && m.to === want.to && (m.promotion || 'q') === (want.promotion || 'q')) || (i === p.moves.length - 1 && chess.isCheckmate())) { board.mark([], 'hint'); board.flash(to, 'good'); i += 1; step(m); return; }
    wrong += 1; draw(m); board.flash(to, 'bad'); board.lock(true); say(`${m.san} isn’t it. Look for checks, captures and threats.`, 'bad'); later(() => { chess.undo(); draw(null); board.lock(false); }, 650);
  } });
  const draw = (m) => { board.set(chess.board()); board.last(m?.from, m?.to); board.check(checkedKing(chess)); }; const side = me === 'w' ? 'White' : 'Black';
  function step(m) { draw(m); if (i >= p.moves.length) { over = true; board.lock(true); hint.hidden = true; say(wrong || hints ? 'Solved. Tomorrow there’s another one.' : 'Solved at the first try. Tomorrow there’s another one.', 'ok'); onSolved(!wrong && !hints); return; } if (chess.turn() !== me) { board.lock(true); later(() => { const r = chess.move(uci(p.moves[i])); i += 1; board.lock(false); draw(r); say(i === 1 ? `${side} to move. Find the best line.` : 'Right. Keep going.', i === 1 ? '' : 'ok'); }, i ? 520 : 800); } }
  const hint = h('button', { class: 'btn small', type: 'button', onclick: () => { if (over || chess.turn() !== me) return; const w = uci(p.moves[i]); hints += 1; board.mark(hints % 2 ? [w.from] : [w.from, w.to], 'hint'); say(hints % 2 ? 'This piece moves.' : 'And it goes there.'); } }, 'A hint');
  if (solved) { over = true; hint.hidden = true; let m = null; for (const x of p.moves) m = chess.move(uci(x)); draw(m); board.lock(true); say('You solved today’s. This is how it ended.', 'ok'); } else { draw(null); say(`${side} to move in a moment.`); step(null); }
  return { board, line, hint, stop() { off = true; timers.forEach(clearTimeout); board.destroy(); } };
}

export async function renderAcademy(el) {
  const p = progress(); const [own, themes, rec, level, pack] = await Promise.all([window.api.chessMoments(), window.api.chessThemes(), window.api.gymRecords(), levelNow(), loadPack('lichess-puzzles').catch(() => null)]);
  const done = LESSONS.filter((l) => p[l.id]?.done).length; const next = LESSONS.find((l) => !p[l.id]); let live = null; const rounds = rec.rounds.filter((r) => r.gameId === 'chess-puzzles'); const games = rec.rounds.filter((r) => r.gameId === 'chess-engine'); const open = own.moments.filter((m) => !m.solvedAt).length;

  // the puzzle of the day
  const today = h('section', { class: 'lg-card ch-day' }); const was = dayState(); const pick = pack && ((was && pack.puzzles.find((x) => x[0] === was.id)) ? (([id, fen, moves, rating, t]) => ({ id, fen, moves: moves.split(' '), rating, themes: t.split(' ') }))(pack.puzzles.find((x) => x[0] === was.id)) : pickPuzzles(makeRng(`daily-${localDateKey()}`), level, pack, 1)[0]);
  if (pick) { if (!was) keepDay({ id: pick.id, done: false }); live = dayPuzzle(pick, was?.done, (clean) => { keepDay({ id: pick.id, done: true }); window.api.chessPuzzle(pick.themes, clean).catch(() => {}); window.api.recordPractice(60000).catch(() => {}); });
    const lichess = h('button', { class: 'btn small ghost', type: 'button', hidden: true }); window.api.homeExtras().then(({ dailyPuzzle: d }) => { if (!d) return; lichess.hidden = false; lichess.textContent = `Lichess’s own, rated ${d.rating}`; lichess.title = 'Opens in your browser'; lichess.onclick = () => window.api.openExternal(d.url); }).catch(() => {}); // only with a connection
    fill(today, h('div', { class: 'ch-room' }, live.board.el), h('div', { class: 'ch-by' }, h('h2', {}, 'Puzzle of the day'), h('span', { class: 'label' }, `rated ${pick.rating}`), live.line, h('div', { class: 'row' }, live.hint, h('a', { class: 'btn small', href: '#/gym/play/chess-puzzles' }, 'More puzzles'), lichess)));
  } else fill(today, h('div', { class: 'ch-by' }, h('h2', {}, 'Puzzle of the day'), nothing('The puzzles are missing from this build.', goTo('Play Stockfish', '#/gym/play/chess-engine'))));

  // the way: 36 lessons in six parts
  const node = (l) => { const r = p[l.id]; const now = next?.id === l.id; return h('a', { class: `ch-node ${r?.done ? 'done' : r ? 'known' : ''} ${now ? 'now' : ''}`, href: `#/chess/${l.id}`, title: `${l.title}${r?.done ? `, ${r.stars} of 3 stars` : r ? ', you know this' : ''}`, 'aria-label': `${l.title}${r?.done ? `, done, ${r.stars} of 3 stars` : now ? ', next' : ''}` }, h('span', { 'aria-hidden': 'true' }, l.icon), r?.done ? h('i', { 'aria-hidden': 'true' }, starText(r.stars)) : null); };
  const knows = async (yes) => { if (yes) { try { state.settings = await window.api.setSettings({ chessProgress: { ...progress(), ...Object.fromEntries(UNITS.slice(0, 2).flatMap((u) => u.lessons).map((l) => [l.id, { done: false, stars: 0 }])) } }); } catch (err) { toast(`Couldn’t save that: ${err.message}`); return; } live?.stop(); el.replaceChildren(); live = await renderAcademyAgain(el); } else location.hash = `#/chess/${LESSONS[0].id}`; };
  const way = h('section', { class: 'lg-card ch-way' }, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Your way'), h('span', { class: 'label' }, `${done} of ${LESSONS.length} lessons`)),
    Object.keys(p).length ? next ? h('a', { class: 'ch-next', href: `#/chess/${next.id}` }, h('span', { class: 'ch-ic', 'aria-hidden': 'true' }, next.icon), h('div', {}, h('span', { class: 'label' }, UNITS.find((u) => u.id === next.unit).title), h('strong', {}, next.title), h('p', { class: 'muted small' }, next.intro[0])), h('span', { class: 'btn primary' }, done ? 'Go on' : 'Start', icon('arrow'))) : h('p', { class: 'muted' }, 'Every lesson is done. Open any of them again for more stars.')
      : h('div', { class: 'ch-ask' }, h('strong', {}, 'Do you know how the pieces move?'), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => knows(false) }, 'No, show me'), h('button', { class: 'btn', type: 'button', onclick: () => knows(true) }, 'Yes, start with checkmates'))),
    h('div', { class: 'ch-units' }, UNITS.map((u) => { const n = u.lessons.filter((l) => p[l.id]?.done).length; return h('div', { class: `ch-unit ${n === u.lessons.length ? 'all' : ''}` }, h('div', {}, h('strong', {}, u.title), h('span', { class: 'label' }, n === u.lessons.length ? 'all done' : `${n} of ${u.lessons.length}`)), h('div', { class: 'ch-nodes' }, u.lessons.map((l) => node(l)))); })));

  const lvl = targetRating(rounds.at(-1)?.difficulty || level); const won = games.filter((r) => r.accuracy >= 1).length;
  const cards = h('div', { class: 'ch-three' },
    h('section', { class: 'lg-card ch-card' }, h('h2', {}, 'Puzzles'), h('div', { class: 'figure' }, String(lvl)), h('p', { class: 'label' }, rounds.length ? `about your level, after ${plural(rounds.length, 'round')}` : 'where you begin, and it moves with you'), rounds.length > 1 ? h('div', { class: 'ch-line' }, spark(rounds.slice(-14).map((r) => r.accuracy), 'How right your last rounds were')) : null, h('a', { class: 'btn', href: '#/gym/play/chess-puzzles' }, 'Three puzzles')),
    h('section', { class: 'lg-card ch-card' }, h('h2', {}, 'Play Stockfish'), h('div', { class: 'figure' }, games.length ? String(won) : '♞'), h('p', { class: 'label' }, games.length ? `won of ${plural(games.length, 'game')}, the last at level ${games.at(-1).difficulty}` : 'With hints, take-backs and a review of your game'), h('a', { class: 'btn', href: '#/gym/play/chess-engine' }, 'Play a game')),
    h('section', { class: 'lg-card ch-card' }, h('h2', {}, 'Your own games'), h('div', { class: 'figure' }, own.moments.length ? String(open) : '♟'), h('p', { class: 'label' }, own.moments.length ? open ? `${open === 1 ? 'position' : 'positions'} where another move was better` : `All ${own.moments.length} solved` : 'Review a game against Stockfish, and the moves that cost you most come here'), own.moments.length ? h('a', { class: 'btn', href: '#/chess/own' }, open ? 'Solve them' : 'See them again') : null));
  const tiles = h('section', { class: 'lg-card ch-themes' }, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Train one thing'), h('span', { class: 'label' }, 'five puzzles at your level')), h('div', { class: 'ch-grid' }, THEMES.map(([id, name, text, pic]) => { const t = themes[id]; const known = t?.n >= 3; return h('a', { href: `#/chess/theme-${id}`, title: text }, h('span', { class: 'ch-ic', 'aria-hidden': 'true' }, pic), h('div', {}, h('strong', {}, name), h('span', { class: 'label' }, known ? `${pct(t.clean / t.n)} right at once, of ${t.n}` : text), known ? h('span', { class: 'meter' }, h('div', { style: { width: `${(100 * t.clean) / t.n}%` } })) : null)); })));
  el.append(h('div', { class: 'page wide fills ch' }, pageHead('Chess', done ? `${plural(done, 'lesson')} done, ${plural(rounds.length + games.length, 'round')} played` : 'From the first move to endings', pill('Today’s three puzzles', () => { location.hash = `#/gym/play/chess-puzzles?seed=daily-${localDateKey()}`; }, { ic: 'calendar' })), h('div', { class: 'ch-top' }, today, h('div', { class: 'ch-side' }, way, cards)), tiles));
  return () => { if (typeof live === 'function') live(); else live?.stop(); };
}
const renderAcademyAgain = (el) => renderAcademy(el);

export async function renderLesson(el, params) {
  const theme = /^theme-/.test(params.id) ? THEMES.find(([id]) => `theme-${id}` === params.id) : null;
  const lesson = params.id === 'own' ? ownLesson(await window.api.chessMoments()) : theme ? { id: params.id, title: theme[1], intro: [`${theme[2]}. Five puzzles at your level, each about this one idea.`], exercises: [{ type: 'near', theme: theme[0] }] } : lessonById(params.id);
  if (!lesson) { el.append(h('div', { class: 'page' }, h('p', {}, params.id === 'own' ? 'No positions yet. Play Stockfish and review the game. ' : 'Lesson not found. '), h('a', { href: '#/gym/chess' }, 'Back to chess'))); return; }
  const page = h('div', { class: 'page lesson' });
  el.append(page);

  let destroyed = false;
  let cleanup = () => {};
  let active = 0;
  let last = performance.now();
  const tick = setInterval(() => { const t = performance.now(); if (document.hasFocus()) active += t - last; last = t; }, 1000);

  // expand puzzle sets into single puzzles
  let steps = lesson.exercises;
  if (steps.some((x) => ['puzzles', 'near'].includes(x.type))) {
    page.append(h('p', { class: 'muted' }, 'Loading puzzles…'));
    const pack = await loadPack('lichess-puzzles');
    const rng = makeRng(`${lesson.id}:${Date.now()}`);
    const target = theme ? targetRating(await levelNow()) : 0; steps = steps.flatMap((x) => (x.type === 'near' ? near(pack, x.theme, target, 5, rng).map((p) => ({ type: 'puzzle', p })) : x.type === 'puzzles' ? puzzlesFor(pack, x, rng).map((p) => ({ type: 'puzzle', p })) : [x]));
  }
  if (destroyed) return;
  const results = [];

  const head = h('div', { class: 'page-head' },
    h('div', {}, h('div', { class: 'muted small' }, h('a', { href: '#/gym/chess' }, 'Chess'), ` · ${UNITS.find((u) => u.id === lesson.unit)?.title || (theme ? 'Train one thing' : 'Your own games')}`),
      h('h1', {}, lesson.title)),
    h('div', { class: 'academy-dots', 'aria-hidden': 'true' }));
  const body = h('div', {});
  fill(page, head, body);

  const dots = () => fill(head.querySelector('.academy-dots'), steps.map((_, i) => h('span', { class: i < results.length ? 'done' : i === results.length ? 'now' : '' })));

  function intro() {
    dots();
    fill(body, h('div', { class: 'lg-card ls-open' }, h('span', { class: 'ls-pic', 'aria-hidden': 'true' }, lesson.icon || theme?.[3] || '♞'), h('div', {},
      lesson.intro.map((t) => h('p', {}, t)),
      h('p', { class: 'muted small' }, `${steps.length} ${steps.length === 1 ? 'exercise' : 'exercises'}.`),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => run(0) }, 'Start')))));
    body.querySelector('.btn.primary').focus();
  }

  function run(i) {
    cleanup();
    cleanup = () => {};
    dots();
    if (i >= steps.length) return finish();
    const ex = steps[i];
    const done = (r) => { results.push(r); setTimeout(() => !destroyed && run(i + 1), 900); };
    const runner = { stars: runStars, goal: runGoal, quiz: runQuiz, line: runLine, puzzle: runPuzzle, mate: runMate, own: runOwn }[ex.type];
    cleanup = runner(ex, done, `${i + 1} of ${steps.length}`) || (() => {});
  }

  // ---- shared layout: board on the left, prompt and feedback on the right
  function layout({ board, title, prompt, extra = [] }) {
    const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' });
    const side = h('div', { class: 'chess-side' }, h('div', { class: 'eyebrow' }, title), prompt ? h('h3', { class: 'quiz-prompt' }, prompt) : null, msg, ...extra);
    fill(body, h('div', { class: 'lg-card hero' }, h('div', { class: 'chess-layout' }, board ? board.el : h('div'), side)));
    return { msg, side };
  }
  const say = (msg, text, cls = '') => { msg.textContent = text; msg.className = `g-msg ${cls}`; };

  // ---- collect the stars
  function runStars(ex, done, count) {
    const par = starPar(ex, Chess);
    let chess; let left; let moves;
    const board = chessBoard({
      orientation: 'w',
      legalFrom: (sq) => (left.length ? chess.moves({ square: sq, verbose: true }) : []),
      onMove: (from, to, promotion) => {
        chess.move({ from, to, promotion });
        moves += 1;
        left = left.filter((s) => s !== to);
        chess = new Chess(whiteAgain(chess.fen()), { skipValidation: true });
        draw(from, to);
        if (!left.length) {
          const stars = starsFor({ moves, par });
          say(ui.msg, `${starText(stars)} All stars in ${moves} ${moves === 1 ? 'move' : 'moves'}${moves > par ? ` (it can be done in ${par})` : ''}.`, 'ok');
          done({ stars });
        }
      },
    });
    const counter = h('div', { class: 'muted small' });
    const ui = layout({ board, title: `Exercise ${count}`, prompt: 'Collect all the stars.', extra: [counter, h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: reset }, 'Start over'))] });
    function draw(from, to) {
      board.set(chess.board());
      board.last(from, to);
      board.mark(left, 'star');
      counter.textContent = `Moves: ${moves} · best possible: ${par}`;
    }
    function reset() { chess = new Chess(starFen(ex), { skipValidation: true }); left = ex.stars.slice(); moves = 0; say(ui.msg, ''); draw(); }
    reset();
    return () => board.destroy();
  }

  // ---- one move that achieves a goal
  const GOAL_TEXT = { capture: 'That doesn’t capture anything.', check: 'That isn’t check.', mate: 'Not checkmate: the king can still escape, block or capture.', castle: 'To castle, move the king two squares toward a rook.', enpassant: 'Capture the pawn that just moved two squares, diagonally, onto the square it skipped.', promote: 'Move the pawn to the last rank.', block: 'Put a piece between the attacker and your king.' };
  function reaches(goal, m, c) {
    return { capture: Boolean(m.captured), check: c.inCheck(), mate: c.isCheckmate(), castle: m.flags.includes('k') || m.flags.includes('q'), enpassant: m.flags.includes('e'), promote: Boolean(m.promotion), block: m.piece !== 'k' && !m.captured }[goal];
  }
  function runGoal(ex, done, count) {
    const chess = new Chess(ex.fen);
    let mistakes = 0; let hints = 0; let solved = false;
    const answers = chess.moves({ verbose: true }).filter((m) => { chess.move(m); const r = reaches(ex.goal, m, chess); chess.undo(); return r; });
    const board = chessBoard({
      orientation: chess.turn(),
      legalFrom: (sq) => (solved ? [] : chess.moves({ square: sq, verbose: true })),
      onMove: (from, to, promotion) => {
        const m = chess.move({ from, to, promotion });
        board.set(chess.board()); board.last(from, to); board.check(checkedKing(chess));
        if (reaches(ex.goal, m, chess)) {
          solved = true;
          board.flash(to, 'good');
          say(ui.msg, `Yes: ${m.san}.`, 'ok');
          return done({ stars: starsFor({ mistakes, hints }) });
        }
        mistakes += 1;
        board.flash(to, 'bad');
        say(ui.msg, GOAL_TEXT[ex.goal], 'bad');
        setTimeout(() => { chess.undo(); board.set(chess.board()); board.last(); board.check(checkedKing(chess)); }, 700);
      },
    });
    const hintBtn = h('button', { class: 'btn small', type: 'button', onclick: () => { hints += 1; const a = answers[0]; board.mark(hints === 1 ? [a.from] : [a.from, a.to], 'hint'); say(ui.msg, hints === 1 ? 'Try the highlighted piece.' : `The highlighted move: ${a.san}.`); } }, 'Hint');
    const ui = layout({ board, title: `Exercise ${count}`, prompt: ex.prompt, extra: [h('div', { class: 'row' }, hintBtn)] });
    board.set(chess.board()); board.check(checkedKing(chess));
    return () => board.destroy();
  }

  // ---- multiple choice
  function runQuiz(ex, done, count) {
    let board = null;
    if (ex.fen) {
      const chess = new Chess(ex.fen);
      board = chessBoard({ orientation: 'w', legalFrom: () => [], onMove: () => {} });
      board.set(chess.board()); board.check(checkedKing(chess)); board.lock(true);
    }
    let mistakes = 0;
    const buttons = ex.options.map((o, i) => h('button', { class: 'btn option', type: 'button', onclick: () => pick(i) }, o));
    const ui = layout({ board, title: `Question ${count}`, prompt: ex.question, extra: [h('div', { class: 'options' }, buttons)] });
    function pick(i) {
      if (i !== ex.answer) {
        mistakes += 1;
        buttons[i].classList.add('wrong'); buttons[i].disabled = true;
        say(ui.msg, 'Not quite. Try again.', 'bad');
        return;
      }
      buttons.forEach((b) => { b.disabled = true; });
      buttons[i].classList.add('right');
      say(ui.msg, ex.explain, 'ok');
      ui.side.append(h('button', { class: 'btn primary', type: 'button', onclick: () => done({ stars: starsFor({ mistakes }) }) }, 'Next'));
      ui.side.querySelector('.btn.primary').focus();
    }
    return () => board?.destroy();
  }

  // ---- play one side of an opening line
  function runLine(ex, done, count) {
    const chess = new Chess();
    let i = 0; let mistakes = 0; let misses = 0; let hints = 0;
    const notes = h('ul', { class: 'line-notes' });
    const num = () => { const ply = chess.history().length - 1; return `${Math.floor(ply / 2) + 1}${ply % 2 ? '…' : '.'} `; };
    const board = chessBoard({
      orientation: ex.side,
      legalFrom: (sq) => (chess.turn() === ex.side && i < ex.moves.length ? chess.moves({ square: sq, verbose: true }) : []),
      onMove: (from, to, promotion) => {
        const m = chess.move({ from, to, promotion });
        if (m.san === ex.moves[i]) {
          misses = 0;
          board.mark([], 'hint');
          notes.append(h('li', {}, num(), h('strong', {}, m.san), ` ${ex.notes[m.san] || ''}`));
          notes.scrollTop = notes.scrollHeight;
          say(ui.msg, '✓', 'ok');
          i += 1;
          return advance(m);
        }
        mistakes += 1; misses += 1;
        say(ui.msg, misses >= 3 ? `The move is ${ex.moves[i]}.` : misses === 2 ? 'Not this one. The highlighted piece moves next.' : `${m.san} is a move, but not this line’s. Try again.`, 'bad');
        setTimeout(() => {
          chess.undo(); board.set(chess.board()); board.last();
          if (misses >= 2) { const want = chess.moves({ verbose: true }).find((x) => x.san === ex.moves[i]); hints += 1; board.mark(misses >= 3 ? [want.from, want.to] : [want.from], 'hint'); }
        }, 600);
      },
    });
    const ui = layout({ board, title: `Line ${count}`, prompt: `You play ${ex.side === 'w' ? 'White' : 'Black'}. Play the moves of the line; the other side answers.`, extra: [notes] });
    function advance(m) {
      board.set(chess.board()); board.last(m?.from, m?.to); board.check(checkedKing(chess));
      if (i >= ex.moves.length) {
        say(ui.msg, 'You played the whole line.', 'ok');
        return done({ stars: starsFor({ mistakes: Math.max(0, mistakes - hints), hints }) });
      }
      if (chess.turn() !== ex.side) {
        board.lock(true);
        setTimeout(() => {
          if (destroyed) return;
          const r = chess.move(ex.moves[i]);
          notes.append(h('li', { class: 'muted' }, num(), r.san));
          i += 1;
          board.lock(false);
          advance(r);
        }, 600);
      }
    }
    board.set(chess.board());
    advance(null);
    return () => board.destroy();
  }

  // ---- a Lichess puzzle: the opponent's move, then the winning line
  function runPuzzle({ p }, done, count) {
    const chess = new Chess(p.fen);
    let i = 0; let mistakes = 0; let hints = 0; let over = false;
    const uci = (s) => ({ from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] });
    const me = chess.turn() === 'w' ? 'b' : 'w'; // the puzzle starts with the opponent's move
    const board = chessBoard({
      orientation: me,
      legalFrom: (sq) => (!over && chess.turn() === me ? chess.moves({ square: sq, verbose: true }) : []),
      onMove: (from, to, promotion) => {
        const m = chess.move({ from, to, promotion });
        const want = uci(p.moves[i]);
        const ok = (m.from === want.from && m.to === want.to) || (i === p.moves.length - 1 && chess.isCheckmate());
        if (ok) {
          board.mark([], 'hint');
          board.flash(to, 'good');
          i += 1;
          return step(m);
        }
        mistakes += 1;
        board.flash(to, 'bad');
        say(ui.msg, 'Not the best move. Look for checks, captures and threats.', 'bad');
        setTimeout(() => { chess.undo(); board.set(chess.board()); board.last(); }, 600);
      },
    });
    const hintBtn = h('button', { class: 'btn small', type: 'button', onclick: () => { hints += 1; const w = uci(p.moves[i]); board.mark(hints % 2 ? [w.from] : [w.from, w.to], 'hint'); } }, 'Hint');
    const ui = layout({ board, title: `Puzzle ${count} · rated ${p.rating}`, prompt: `${me === 'w' ? 'White' : 'Black'} to move: find the best line.`, extra: [h('div', { class: 'row' }, hintBtn), h('p', { class: 'muted small' }, 'Puzzle from the Lichess database (CC0).')] });
    function step(m) {
      board.set(chess.board()); board.last(m?.from, m?.to); board.check(checkedKing(chess));
      if (i >= p.moves.length) {
        over = true;
        say(ui.msg, 'Solved!', 'ok'); window.api.chessPuzzle(p.themes, !mistakes && !hints).catch(() => {});
        return done({ stars: starsFor({ mistakes, hints }) });
      }
      if (chess.turn() !== me) {
        board.lock(true);
        setTimeout(() => {
          if (destroyed) return;
          const r = chess.move(uci(p.moves[i]));
          i += 1;
          board.lock(false);
          step(r);
          if (i < p.moves.length) say(ui.msg, i === 1 ? 'Your move.' : 'Good. Keep going.');
        }, i === 0 ? 700 : 500);
      }
    }
    board.set(chess.board());
    step(null);
    return () => board.destroy();
  }

  // ---- a position from your own game: find the move the engine liked better
  function runOwn({ m: x }, done, count) {
    const chess = new Chess(x.fen); const want = uci(x.best); const me = chess.turn(); let mistakes = 0; let hints = 0; let over = false; const better = chess.moves({ verbose: true }).find((v) => v.from === want.from && v.to === want.to && (!want.promotion || v.promotion === want.promotion));
    const board = chessBoard({
      orientation: me, legalFrom: (sq) => (over ? [] : chess.moves({ square: sq, verbose: true })),
      onMove: (from, to, promotion) => {
        const m = chess.move({ from, to, promotion }); board.set(chess.board()); board.last(from, to); board.check(checkedKing(chess));
        if ((from === want.from && to === want.to) || chess.isCheckmate()) { over = true; board.mark([], 'hint'); board.flash(to, 'good'); say(ui.msg, `Yes: ${m.san}. In the game you played ${x.played}.`, 'ok'); window.api.chessSolved(x.id).catch(() => {}); return done({ stars: starsFor({ mistakes, hints }) }); }
        mistakes += 1; board.flash(to, 'bad'); say(ui.msg, m.san === x.played ? 'That’s what you played. There’s something better.' : `${m.san} isn’t the one. Look for checks, captures and threats.`, 'bad');
        setTimeout(() => { if (destroyed) return; chess.undo(); board.set(chess.board()); board.last(); board.check(checkedKing(chess)); }, 700);
      },
    });
    const hintBtn = h('button', { class: 'btn small', type: 'button', onclick: () => { hints += 1; board.mark(hints === 1 ? [want.from] : [want.from, want.to], 'hint'); say(ui.msg, hints === 1 ? 'Try the highlighted piece.' : `The highlighted move: ${better?.san || x.best}.`); } }, 'Hint');
    const ui = layout({ board, title: `Position ${count}`, prompt: `You played ${x.played} here. What was better?`, extra: [h('div', { class: 'row' }, hintBtn), h('p', { class: 'muted small' }, new Date(x.at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }))] });
    board.set(chess.board()); board.check(checkedKing(chess));
    return () => board.destroy();
  }

  // ---- mate a lone king within N moves
  function runMate(ex, done, count) {
    const rng = makeRng(`${lesson.id}:${Date.now()}`);
    let chess; let moves; let tries = 0; let over;
    const counter = h('div', { class: 'muted small' });
    const board = chessBoard({
      orientation: 'w',
      legalFrom: (sq) => (!over && chess.turn() === 'w' ? chess.moves({ square: sq, verbose: true }) : []),
      onMove: (from, to, promotion) => {
        const m = chess.move({ from, to, promotion });
        moves += 1;
        draw(m);
        if (chess.isCheckmate()) {
          over = true;
          say(ui.msg, `Checkmate in ${moves} moves!`, 'ok');
          return done({ stars: Math.max(1, 3 - tries) });
        }
        if (chess.isStalemate()) return fail('Stalemate! The king has no move but isn’t in check: that’s a draw. Leave it a square.');
        if (moves >= ex.within) return fail(`That’s ${ex.within} moves. Try a tighter plan.`);
        board.lock(true);
        setTimeout(() => {
          if (destroyed || over) return;
          const r = chess.move(defenderMove(chess, rng));
          board.lock(false);
          draw(r);
          if (chess.isInsufficientMaterial()) fail(`The king took your ${r.captured === 'q' ? 'queen' : 'rook'}. Keep your pieces protected or far from the king.`);
        }, 450);
      },
    });
    const ui = layout({ board, title: `Exercise ${count}`, prompt: ex.prompt, extra: [counter, h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: reset }, 'Start over'))] });
    function draw(m) {
      board.set(chess.board()); board.last(m?.from, m?.to); board.check(checkedKing(chess));
      counter.textContent = `Moves used: ${moves} of ${ex.within}`;
    }
    function fail(text) { over = true; board.lock(true); tries += 1; say(ui.msg, `${text} Press “Start over”.`, 'bad'); }
    function reset() { chess = new Chess(ex.fen); moves = 0; over = false; board.lock(false); say(ui.msg, ''); draw(null); }
    reset();
    return () => board.destroy();
  }

  async function finish() {
    cleanup = () => {};
    const stars = Math.max(1, Math.round(results.reduce((a, r) => a + r.stars, 0) / Math.max(1, results.length)));
    const prev = progress()[lesson.id]; const mine = lesson.id === 'own' || Boolean(theme);
    const chessProgress = mine ? progress() : { ...progress(), [lesson.id]: { done: true, stars: Math.max(stars, prev?.stars || 0) } };
    state.settings = await window.api.setSettings({ chessProgress });
    window.api.recordPractice(Math.round(active)).catch(() => {});
    active = 0;
    const nxt = mine ? null : nextLesson(lesson.id);
    fill(body, h('div', { class: 'lg-card hero' },
      h('h2', {}, `Lesson complete ${starText(stars)}`),
      h('p', { class: 'muted' }, stars === 3 ? 'Perfect.' : 'Repeat it any time for more stars.'),
      h('div', { class: 'row' },
        nxt ? h('a', { class: 'btn primary', href: `#/chess/${nxt.id}` }, `Next: ${nxt.title}`) : null,
        h('button', { class: 'btn', type: 'button', onclick: () => { results.length = 0; intro(); } }, 'Again'),
        h('a', { class: 'btn', href: '#/gym/chess' }, 'Back to chess'))));
    toast('Saved.');
  }

  intro();
  return () => {
    destroyed = true;
    clearInterval(tick);
    cleanup();
    if (active > 5000) window.api.recordPractice(Math.round(active)).catch(() => {});
  };
}
