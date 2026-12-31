import { meta, deck, boardSize, target, findSets, dealBoard, refill, isSet, describe, scoreRound } from './logic.js';
import { h, fill } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { places, showHud, tool } from '../../stage/stage.js';
import { pieces, layer, refuse, still } from '../../stage/pieces.js';

export { meta };

const svgNs = 'http://www.w3.org/2000/svg';
const PATHS = [
  'M10 4 H30 A6 6 0 0 1 30 16 H10 A6 6 0 0 1 10 4 Z', // oval
  'M20 2 L38 10 L20 18 L2 10 Z', // diamond
  'M4 13 C6 2 16 4 20 7 C24 10 30 2 36 5 C38 14 28 16 22 13 C16 10 10 18 4 13 Z', // wave
];

function symbol(card) {
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 40 20');
  svg.setAttribute('class', `set-sym c${card[3]} f${card[2]}`);
  const p = document.createElementNS(svgNs, 'path');
  p.setAttribute('d', PATHS[card[1]]);
  svg.append(p);
  return svg;
}

const W = 1.5; // a card is half again as wide as it is high
const LETTERS = 'abcdefghijklmno';

/** Cards on felt. A set you find flies off the table and lies at the side; new ones are dealt into the gaps. */
export function start(root, ctx) {
  const d = ctx.difficulty; const pile = ctx.rng.shuffle(deck(d)); let board = dealBoard(ctx.rng, pile, boardSize(d)); let picked = []; const sets = []; let mistakes = 0; let hints = 0; let done = false;
  const time = clock(); const wait = waits(); const goal = target(d); const cols = board.length > 9 ? 4 : 3; const rows = Math.ceil(board.length / cols); const at = places(root, ctx, 'set-root'); const { s: stage, sound, msg } = at;
  const table = layer(cols * W, rows, 'set-table m-felt'); at.board.append(table); stage?.grid(cols * W, rows, { frame: 56, cap: 330 }); msg.textContent = 'Find three cards that make a set.';
  const pics = (c) => Array.from({ length: c[0] + 1 }, () => symbol(c)); const spot = (key) => board.findIndex((c) => c?.join('') === key);
  const p = pieces(table, { make: (x) => h('button', { type: 'button', class: 'set-card', onclick: () => toggle(spot(x.key)) }, h('span', { class: 'set-key', 'aria-hidden': 'true' }), pics(x.card)), move: 'slide', exit: 'lift',
    enter: (el, a, b, x, i) => el.animate([{ translate: `calc(${(cols - 1) * W} * var(--cell)) calc(${rows - 1} * var(--cell))`, rotate: '18deg', opacity: 0 }, { opacity: 1, offset: 0.3 }, { translate: `calc(${b.x} * var(--cell)) calc(${b.y} * var(--cell))`, rotate: '0deg' }], { duration: 380, delay: i * 45, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }) });
  const hintBtn = stage ? tool('search', 'Hint', hint) : h('button', { class: 'btn small', type: 'button', onclick: hint }, 'Hint'); at.tools.append(hintBtn);
  function draw() {
    showHud(at.hud, [['Sets', `${sets.length} of ${goal}`]]); p.show(board.flatMap((c, i) => (c ? [{ key: c.join(''), card: c, x: (i % cols) * W, y: Math.floor(i / cols) }] : [])));
    board.forEach((c, i) => { if (!c) return; const el = p.el(c.join('')); const on = picked.includes(i); el.classList.toggle('picked', on); el.setAttribute('aria-pressed', String(on)); el.setAttribute('aria-label', `${LETTERS[i].toUpperCase()}: ${describe(c)}`); el.querySelector('.set-key').textContent = LETTERS[i].toUpperCase(); });
    fill(at.side, h('div', { class: 'set-found', 'aria-label': `${sets.length} found` }, sets.map((s) => h('p', {}, s.map((c) => h('i', {}, pics(c)))))));
  }
  function toggle(i) {
    if (done || !board[i]) return; picked = picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i]; sound('card', { note: picked.length }); draw(); if (picked.length === 3) check();
  }
  function check() {
    const used = picked; const three = used.map((i) => board[i]); const els = three.map((c) => p.el(c.join(''))); picked = [];
    if (isSet(...three)) {
      sets.push(three); msg.textContent = 'A set!'; msg.className = 'g-msg ok'; sound('note', { note: 2 + sets.length * 2 }); if (stage && !still()) for (const el of els) { const [x, y, w] = stage.fx.mid(el); stage.fx.ring(x, y, '#f6d36b', { from: w * 0.4, to: w * 0.66, wide: 4 }); }
      if (sets.length >= goal) { finish(els); return; } board = refill(ctx.rng, board, used, pile); if (!findSets(board).length) { finish(els); return; } // the pile ran out
    } else {
      mistakes += 1; const why = ['number', 'shape', 'fill', 'colour'].filter((_, k) => (three[0][k] + three[1][k] + three[2][k]) % 3 !== 0); els.forEach(refuse); sound('no');
      msg.textContent = `Not a set: the ${why.join(' and ')} ${why.length > 1 ? 'are' : 'is'} two the same, one different.`; msg.className = 'g-msg bad';
    }
    draw();
  }
  function hint() { if (done || ctx.hints.lockedFor() > 0) return; const all = findSets(board); if (!all.length) return; hints += 1; picked = [all[0][0]]; msg.textContent = 'This card is part of a set.'; msg.className = 'g-msg'; draw(); }
  function finish(els) { done = true; time.pause(); draw(); const timeMs = time.ms(); wait.after(250, () => stage?.celebrate(true, { cells: els })); wait.after(1500, () => ctx.onFinish({ ...scoreRound({ d, found: sets.length, mistakes, hints, timeMs }), timeMs, difficulty: d })); }
  function onKey(e) { if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('dialog')) return; const i = LETTERS.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && i >= 0 && i < board.length) { e.preventDefault(); toggle(i); } }
  document.addEventListener('keydown', onKey);
  const lockTick = setInterval(() => { const left = Math.ceil(ctx.hints.lockedFor() / 1000); hintBtn.disabled = left > 0 || done; (hintBtn.querySelector('span') || hintBtn).textContent = left > 0 ? `Hint (${left}s)` : 'Hint'; }, 250); draw();
  return { pause() { time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { if (!done) time.resume(); wait.resume(); root.style.visibility = ''; }, destroy() { done = true; wait.clear(); clearInterval(lockTick); document.removeEventListener('keydown', onKey); } };
}
