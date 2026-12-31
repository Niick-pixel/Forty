// What to do in a game before its picture is taken:
//   { level, seed, first: ms before anything, do: [ms, or a line of script with cv], of: selector of what to show,
//     wide: px of room for the game, zoom: how much of a tall board to show (1 = all) top … 1 bottom, settle: ms, twice: start again for the dark one }
// cv.click(selector, n), cv.some(selector, how many), cv.key(key, times), cv.at(selector, x, y), cv.type(text)
const quiz = { of: '.quiz-prompt, .answers, .options, svg, .flag-big, blockquote', wide: 430 };
const typed = (text, more = {}) => ({ of: '.quiz-prompt, .g-answer', wide: 420, do: [`cv.type(${JSON.stringify(text)})`], ...more });
const cells = (n, of = '.pz-board', more = {}) => ({ of, do: [`cv.some('.pz-cell:not(.given):not(.clue):not(.fixed):not(.wall)', ${n})`], ...more });
const versus = (sel, n, of, more = {}) => ({ of, do: Array.from({ length: n }, (_, i) => [`cv.some(${JSON.stringify(sel)}, 1, ${i * 7 + 3})`, 900]).flat(), ...more });
const spots = (list) => list.map(([x, y]) => [`cv.click('.st-hit', ${y} * cv.cols + ${x})`, 700]).flat();
// a tower at the first free places beside the road, found by trying
const HOLD = "for (let i = 0; i < 40; i++) { cv.key(String(1 + (i % 3))); cv.at('.arc-pic', .16 + ((i * 7) % 11) * .062, .42 + ((i * 5) % 7) * .07); } cv.key('n')";
module.exports = {
  // new in 6.0
  'night-mail': { do: ["const go = (...d) => { cv.key('Enter'); for (const k of d) { cv.key('Arrow' + k); cv.key('Enter'); } cv.key('Enter'); }; cv.key('ArrowUp', 2); go('Down', 'Left', 'Left'); go('Up', 'Right', 'Right'); cv.key('f')", 9000] },
  'lantern-valley': { level: 3, do: ["const A = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']; let q = 0; for (let i = 0; i < 74; i++) { cv.key(A[(q = (q * 7 + 3 + i) % 4)]); for (let r = 0; r < 6; r++) { cv.key('Enter'); cv.key('r'); } }", 2600] },
  clockmaker: { level: 7, seed: 3, do: ["cv.key('h', 3)", 900] }, 'stairs-of-glass': { level: 7, seed: 2, first: 1500 }, 'hands-of-fortune': { first: 1400, do: ["cv.key('1'); cv.key('2'); cv.key('3')", 500], of: '.hf' },
  'lost-page': { level: 3, first: 1300, do: ["const s = window.cvRun.state; for (const w of s.words.slice(0, 5)) for (let i = 0; i < w.word.length; i++) { s.at = { w: s.words.indexOf(w), i }; cv.key(w.word[i]); }", 2200], of: '.lp' },
  // new in 4.2
  'falling-blocks': { do: ["for (let i = 0; i < 11; i++) { cv.key('ArrowLeft', [4, 0, 2, 0, 3, 0, 1, 0, 4, 0, 0][i]); cv.key('ArrowRight', [0, 4, 0, 2, 0, 3, 0, 1, 0, 4, 2][i]); cv.key(' '); }", 200] },
  'brick-wall': { do: ["cv.key(' ')", 2600] }, 'rail-yard': { do: [5200] }, 'mini-golf': { seed: 3 },
  'bubble-cannon': { do: ["cv.key('ArrowLeft', 9); cv.key(' ')", 1300, "cv.key('ArrowRight', 16); cv.key(' ')", 1300] },
  'hold-the-road': { level: 3, do: [HOLD, 6500, HOLD, 2500] },
  'deep-cave': { do: ["for (const k of 'RRRRDDDDLLLLUURRRRRRRDDDDDRRRRUUUU') cv.key({ R: 'ArrowRight', L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown' }[k])", 200] },
  'lantern-maze': { do: ["cv.key(' '); for (const k of 'RDRDRURDDRRDRURD') cv.key({ R: 'ArrowRight', L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown' }[k])"] },
  'short-orders': { first: 1500, do: ["cv.click('.so-box', 0)", "cv.click('.so-box', 1)", "cv.click('.so-box', 2)"], of: '.so-seat:first-child, .so-plate, .so-box', wide: 700 },
  'five-dice': { do: ["cv.click('.fd-dice .btn')", "cv.click('.fd-die', 1)", "cv.click('.fd-die', 3)"], of: '.fd-die, .fd-card' },
  'lemonade-stand': { do: ["cv.click('.ls-side .btn.primary')"], of: '.ls-scene', seed: 2 },
  'small-town': { do: [...Array.from({ length: 14 }, (_, i) => [`cv.click('.st-lot button, button.st-lot', ${i * 7 + 2})`, 260]).flat(), 900], of: '.st-town' }, 'mahjong-tiles': { level: 2, of: '.mj-pile' }, 'border-run': { of: '.map-frame', first: 900 },
  // questions
  capitals: { ...quiz, seed: 4 }, trivia: quiz, landmarks: quiz, 'bones-organs': quiz, constellations: { of: 'svg', seed: 3 }, 'country-shapes': { of: 'svg', seed: 3 }, flags: { of: '.flag-big' }, 'decision-lab': quiz, 'how-sure': { of: '.quiz-prompt, .answers, .options', wide: 460 },
  'cube-nets': { ...quiz, of: 'svg, .options' }, 'cross-sections': { ...quiz, of: 'svg, .options' }, 'paper-folding': { of: '.pf-open', do: ["cv.click('.answer', 0)", 1900] }, 'mental-rotation': { first: 2200, of: '.trial-stage' },
  fermi: typed('12000'), sequences: typed('42'), 'game-24': typed('8 × 2 + 8'), 'countdown-numbers': typed('(75 − 5) × 3'), 'mental-math': { of: '.mm', wide: 720, do: ["cv.type('2')"] }, probability: { of: '.riddle, .prob-slider, output', wide: 460 },
  chronology: { of: '.chrono' }, 'memory-palace': { of: '.mp-route' }, 'explain-back': { of: '.quiz-prompt, textarea', wide: 520, do: ["cv.type('Two things can rise together because a third thing moves both. Ice cream and sunburn, for example: it is the sun.')"] },
  'map-quiz': { of: '.map-frame' }, 'countdown-letters': { of: '.cl-room', first: 1200, do: ["cv.click('.cl-t', 1)", "cv.click('.cl-t', 4)", "cv.click('.cl-t', 6)", 500] },
  // words
  wordle: { of: '.wd-felt', do: ['crane', 'spoil', 'muddy'].flatMap((w) => [`for (const c of '${w}') cv.key(c); cv.key('Enter')`, 2300]) }, 'word-ladder': { of: '.wl-ladder', first: 900, do: ["for (const c of 'abcdefghijklmnoprstuvwy') if (cv.root.querySelectorAll('.wl-rung').length < 4) cv.key(c)", 500] }, 'word-search': { of: '.pz-board', do: ["const cells = [...cv.root.querySelectorAll('.pz-cell')]; const n = Math.sqrt(cells.length); for (let a = 0; a < cells.length; a++) for (const d of [1, n, n + 1]) for (let k = 4; k < 11; k++) { const b = a + d * (k - 1); if (b >= cells.length || (d !== n && (a % n) + k > n) || cv.root.querySelectorAll('.ws-ink path').length > 2) continue; cv.click('.pz-cell', a); cv.click('.pz-cell', b); }", 900] }, 'word-groups': { of: '.wg', do: ["cv.click('.wg-w', 1)", "cv.click('.wg-w', 6)", "cv.click('.wg-w', 11)", 300] },
  'spelling-hive': { of: '.hive', do: ["cv.click('.hive-c', 1)"] }, 'letter-grid': { of: '.lgrid', do: ["cv.click('.lg-c', 5)", "cv.click('.lg-c', 6)", "cv.click('.lg-c', 10)"] }, 'spanish-pairs': { of: '.sp', first: 500, wide: 520, do: ["cv.click('.sp-card', 2)"] },
  // memory and attention
  'card-pairs': { seed: 2, of: '.cp-table', do: ["cv.click('.cp-card', 5)", 150, "cv.click('.cp-card', 6)", 450] }, nback: { of: '.nback-grid', first: 800, twice: true }, 'double-task': { of: '.dt-letter, .dt-field', first: 2600 }, 'melody-memory': { of: '.ml-row', first: 700, wide: 320 }, 'order-scenes': { of: '.os-stage', first: 1500 },
  'track-dots': { of: '.td-field' }, 'count-crowd': { of: '.cc-field', first: 600 }, simon: { of: '.sm-board', first: 1100 }, 'where-was-it': { of: '.ob-grid' }, 'what-changed': { of: '.ob-grid' }, 'dark-path': { of: '.dp-grid' }, 'kims-game': { of: '.kim-tray', wide: 460 }, 'names-faces': { of: '.nf-row' }, 'set-game': { of: '.set-table', first: 1300, do: ["cv.click('.set-card', 1)", "cv.click('.set-card', 6)", 400] },
  // against the computer
  'connect-four': versus('.c4-hit', 6, '.c4-all', {}), reversi: versus('.rv-hit.can', 6, '.rv-baize', {}), checkers: { of: '.ck', do: ["cv.click('.ck-hit.may', 1)", 300] }, go9: { of: '.st-board', do: ['cv.cols = 9', ...spots([[4, 4], [3, 2], [5, 5], [2, 5], [6, 3]])] }, gomoku: { of: '.st-board', do: ["cv.cols = Math.sqrt(cv.root.querySelectorAll('.st-hit').length)", ...spots([[7, 4], [6, 5], [8, 5], [7, 6]])] },
  hex: { of: '.hxb', do: ["cv.click('.hx', 24)", 800, "cv.click('.hx', 17)", 800, "cv.click('.hx', 31)", 800, "cv.click('.hx', 11)", 800] }, 'dots-boxes': versus('.dbb .db-l:not(:disabled)', 9, '.dbb'), 'ultimate-ttt': versus('.ut-c:not(:disabled)', 9, '.utb', {}), morris: versus('.mo-hit.can', 5, '.mob'), battleship: { of: '.btb', do: ["cv.click('.bt-ready .btn')", 700, ...Array.from({ length: 10 }, (_, i) => [`cv.some('.bt-hit:not(:disabled)', 1, ${i * 5 + 1})`, 1500]).flat()] },
  quarto: { of: '.qub', do: ["cv.click('.qu-c', 5)", 300, "cv.click('.qu-t', 3)", 1100, "cv.click('.qu-c:not(:disabled)', 6)", 300, "cv.click('.qu-t:not(:disabled)', 5)", 1100] }, backgammon: { of: '.bk' }, 'fox-hounds': { of: '.fh-b' }, mancala: { of: '.mab', do: ["cv.click('.ma-pit.can', 2)", 2600] }, 'chess-puzzles': { of: '.cb-board', first: 2500 }, nim: { of: '.nim-heaps', wide: 360 },
  // boards
  sudoku: { of: '.sd-paper' }, 'killer-sudoku': { of: '.sd-paper' }, kakuro: { of: '.pz-board' }, zebra: { of: '.zebra-grid', do: ["for (const n of [2, 21, 4, 40, 19]) cv.click('.zebra-grid td', n)", 300] }, 'number-pyramid': { of: '.pyramid' }, twenty48: { of: '.t48-tray', do: ["for (let i = 0; i < 46; i++) cv.key(['ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowDown'][i % 5])", 250] },
  nurikabe: cells(9), hitori: cells(6), heyawake: cells(6), yajilin: cells(5), 'star-battle': cells(6), battleships: cells(6), shikaku: { of: '.pz-board' }, numberlink: { of: '.pz-board' }, 'laser-mirrors': { of: '.pz-board', do: ["cv.some('.pz-cell', 2)"] }, 'lights-out': { of: '.pz-board' }, 'peg-solitaire': { of: '.pz-board' }, sokoban: { of: '.pz-board' }, 'hue-sort': { of: '.pz-board' }, jigsaw: { of: '.jg-table', first: 900 }, 'magic-squares': { of: '.pz-board' },
  'broken-calculator': { of: '.calc', wide: 380, do: ["cv.click('.calc-keys .btn', 2)"] }, 'make-change': { of: '.till .quiz-prompt, .till-row', wide: 520 }, 'water-jugs': { of: '.wj', do: ["cv.click('.wj-do .btn')", 900] }, 'river-crossing': { of: '.riv' }, mastermind: { of: '.mb', do: ['for (let k = 0; k < 3; k++) { for (const c of [[0, 1, 2, 3], [2, 1, 4, 0], [5, 1, 0, 2]][k]) cv.click(".mb-pick", c); cv.click(".mb-go"); }', 1500, "cv.click('.mb-pick', 3); cv.click('.mb-pick', 1)"] },
  hanoi: { of: '.hn', do: ["cv.click('.hn-hit', 0); cv.click('.hn-hit', 1)", 500, "cv.click('.hn-hit', 0); cv.click('.hn-hit', 2)", 500, "cv.click('.hn-hit', 1); cv.click('.hn-hit', 2)", 500] }, fifteen: { of: '.ff' }, 'rush-hour': { of: '.rh-yard', first: 700 }, 'block-fit': { of: '.pc-board, .pc-tray' }, pentominoes: { of: '.pc-board, .pc-tray' }, tangram: { of: '.pc-board, .pc-tray' }, klondike: { of: '.ca-felt', first: 1600 }, freecell: { of: '.ca-felt', first: 1600 },
  // Simon Tatham's: solved, so you see what you're after. These look better at the start
  'tatham-solo': { start: true }, 'tatham-keen': { start: true }, 'tatham-mines': { start: true, tap: true }, 'tatham-map': { slow: 1300 },
};
