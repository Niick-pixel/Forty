import { meta, generate, candidates, nextStep, applyStep, scoreRound, TECHNIQUES, ROW, COL, BOX, UNITS, PEERS, cellName } from './logic.js';
import { h, fill } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { hand } from '../_engine/hand.js';
import { places, showHud, tool, waiting } from '../../stage/stage.js';
import { refuse, still } from '../../stage/pieces.js';

export { meta };

const bit = (d) => 1 << d;

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** With cages this is Killer Sudoku: the same paper, notes and hints. */
export function start(root, ctx, make = generate) {
  const d = ctx.difficulty; const time = clock(); const wait = waits(); let destroyed = false; let paused = false; let cleanup = () => {}; const at = places(root, ctx, 'sd-root'); const { s: stage, sound, msg } = at;
  msg.textContent = 'Making a puzzle with exactly one solution…'; const ready = waiting(at);

  // generating a hard puzzle can take a moment: let the message paint first
  setTimeout(() => { if (destroyed) return; const p = make(ctx.rng, d); ready(); cleanup = play(p); }, 30);

  function play({ puzzle, solution, tier, cages, own }) {
    const grid = puzzle.slice(); const notes = new Array(81).fill(0); const given = puzzle.map(Boolean); const elims = new Set(); // "cell:digit" removed by hints, so hint steps build on each other
    let sel = puzzle.findIndex((v) => !v); let noteMode = false; let mistakes = 0; let hints = 0; let hintStep = null; let done = false; let fresh = -1; const past = []; const seen = new Array(81).fill(''); // hintStep: shown "where to look"; the next press explains and applies
    const cells = Array.from({ length: 81 }, (_, i) => h('button', { type: 'button', tabindex: '-1', class: `sd-c${given[i] ? ' given' : ''}${COL(i) % 3 === 2 && COL(i) < 8 ? ' br' : ''}${ROW(i) % 3 === 2 && ROW(i) < 8 ? ' bb' : ''}`, onclick: () => select(i) }));
    const board = h('div', { class: 'sd-paper m-paper', role: 'group', 'aria-label': 'Sudoku grid' }, cells); at.board.append(board); stage?.grid(9, 9, { frame: 16 }); if (cages) cage(); at.note.textContent = cages ? 'The small number is the sum of its cage. No digit twice in a cage.' : `Needs ${['', 'singles', 'locked candidates', 'pairs', 'triples, wings and fish'][tier]}`; msg.textContent = '';
    /** Dashed borders a little inside the cells, and the sum in the first one. */
    function cage() { board.classList.add('killer'); cells.forEach((el, i) => { const x = i % 9; const same = (j, ok) => ok && own[j] === own[i]; const open = [same(i - 9, i > 8), same(i + 1, x < 8), same(i + 9, i < 72), same(i - 1, x > 0)]; const c = cages[own[i]]; el.append(h('i', { class: 'sd-cage', style: { borderWidth: open.map((o) => (o ? '0' : '1.5px')).join(' '), inset: open.map((o) => (o ? '0' : '3px')).join(' ') } }), c.cells[0] === i ? h('span', { class: 'sd-sum' }, String(c.sum)) : null); }); }
    const inner = (el, ...x) => { const stay = cages ? [...el.children].filter((k) => k.matches('.sd-cage, .sd-sum')) : []; el.replaceChildren(...stay, ...x); };
    const make = (name, label, fn, attrs = {}) => (stage ? tool(name, label, fn, attrs) : h('button', { class: 'btn small', type: 'button', onclick: fn, ...attrs }, label));
    const undoBtn = make('undo', 'Undo', undo); const noteBtn = make('notes', 'Notes', () => toggleNotes(), { 'aria-pressed': 'false', key: 'N' }); const hintBtn = make('search', 'Hint', hint); at.tools.append(undoBtn, noteBtn, make('list', 'Fill in notes', autoNotes), hintBtn, make('trash', 'Erase', () => input(0)));
    const keys = ALL.map((n) => h('button', { class: 'sd-key', type: 'button', onclick: () => input(n) }, h('b', {}, String(n)), h('small', {}))); at.side.append(h('div', { class: 'sd-pad' }, keys));
    const say = (t, cls = '') => { msg.textContent = t; msg.className = `g-msg ${cls}`; }; const save = () => { past.push({ grid: grid.slice(), notes: notes.slice(), sel }); };
    function undo() { const b = past.pop(); if (!b || done || paused) return; b.grid.forEach((v, i) => { grid[i] = v; notes[i] = b.notes[i]; }); sel = b.sel; hintStep = null; say(''); sound('paper'); draw(); }

    function candidatesNow() {
      const c = candidates(grid);
      for (const key of elims) {
        const [cell, digit] = key.split(':').map(Number);
        c[cell] &= ~bit(digit);
      }
      return c;
    }

    function draw() {
      const v = grid[sel];
      for (let i = 0; i < 81; i++) {
        const el = cells[i]; const wrong = grid[i] && grid[i] !== solution[i]; const near = i !== sel && (ROW(i) === ROW(sel) || COL(i) === COL(sel)); const box = i !== sel && BOX(i) === BOX(sel); const names = { sel: i === sel, line: near, box, same: Boolean(v) && grid[i] === v && i !== sel, wrong: Boolean(wrong), focus: Boolean(hintStep?.focus.includes(i)) }; for (const [k, on] of Object.entries(names)) el.classList.toggle(k, on);
        const look = `${grid[i]}|${grid[i] ? '' : `${notes[i]}|${v || 0}`}`; if (look === seen[i]) continue; seen[i] = look;
        if (grid[i]) { inner(el, given[i] ? h('b', {}, String(grid[i])) : hand(grid[i], { written: fresh === i && !still() })); el.setAttribute('aria-label', `${cellName(i)}: ${grid[i]}${given[i] ? ' (given)' : ''}`); }
        else if (notes[i]) { const list = ALL.filter((n) => notes[i] & bit(n)); inner(el, h('span', { class: 'sd-notes' }, ALL.map((n) => (notes[i] & bit(n) ? hand(n, { cls: v === n ? 'hit' : '' }) : h('i'))))); el.setAttribute('aria-label', `${cellName(i)}: notes ${list.join(' ')}`); } else { inner(el); el.setAttribute('aria-label', `${cellName(i)}: empty`); } if (cages) el.setAttribute('aria-label', `${el.getAttribute('aria-label')}, cage of ${cages[own[i]].sum}`);
      }
      fresh = -1; keys.forEach((k, i) => { const n = 9 - grid.filter((x, j) => x === i + 1 && x === solution[j]).length; k.lastChild.textContent = n ? `${n} left` : 'done'; k.disabled = done || !n; k.classList.toggle('on', v === i + 1); }); undoBtn.disabled = done || !past.length;
      showHud(at.hud, [['To go', grid.filter((x, i) => !x || x !== solution[i]).length], ['Mistakes', mistakes], ['Hints', hints]]);
    }
    /** A row, a column or a box that has just been finished lights up from the digit you wrote. */
    function finished(i) { if (still()) return; let n = 0; for (const u of UNITS) if (u.includes(i) && u.every((k) => grid[k] === solution[k])) { sound('note', { note: 4 + n * 2, after: 0.08 + n * 0.1 }); n++; for (const k of u) { const far = Math.abs(ROW(k) - ROW(i)) + Math.abs(COL(k) - COL(i)); cells[k].animate([{ backgroundColor: 'rgb(255 196 74 / 0)' }, { backgroundColor: 'rgb(255 196 74 / .62)', offset: 0.35 }, { backgroundColor: 'rgb(255 196 74 / 0)' }], { duration: 520, delay: far * 34 }); } } }

    function select(i) {
      if (paused || done) return;
      sel = i;
      draw();
    }

    function toggleNotes(on = !noteMode) {
      noteMode = on;
      noteBtn.setAttribute('aria-pressed', String(on));
      noteBtn.classList.toggle('on', on); board.classList.toggle('noting', on); sound('tap');
    }

    function input(n) {
      if (paused || done) return; if (given[sel]) { refuse(cells[sel].lastChild); return; } if (!n && !grid[sel] && !notes[sel]) return;
      hintStep = null; save();
      if (n === 0) { grid[sel] = 0; notes[sel] = 0; sound('paper'); draw(); return; }
      if (noteMode && !grid[sel]) { notes[sel] ^= bit(n); sound('pencil', { gain: 0.6 }); draw(); return; }
      grid[sel] = n; fresh = sel;
      notes[sel] = 0;
      if (n !== solution[sel]) {
        mistakes += 1;
        say(`${n} doesn’t go there.`, 'bad'); sound('no');
      } else {
        say(''); sound('pencil');
        for (const j of PEERS[sel]) notes[j] &= ~bit(n); // tidy notes the placement rules out
      }
      draw(); if (n === solution[sel]) finished(sel); else refuse(cells[sel].lastChild);
      if (grid.every((x, i) => x === solution[i])) finish();
    }

    function autoNotes() {
      if (paused || done) return;
      save(); const c = candidatesNow();
      for (let i = 0; i < 81; i++) if (!grid[i]) notes[i] = c[i];
      hints += 0.5;
      say('Notes filled with every possible digit. Now look for cells and units with only one option.');
      draw();
    }

    function hint() {
      if (paused || done) return;
      const left = Math.ceil(ctx.hints.lockedFor() / 1000);
      if (left > 0) { say(`Try on your own for ${left} more seconds.`); return; }
      // a wrong digit first: logic can't start from a contradiction
      const wrong = grid.findIndex((x, i) => x && x !== solution[i]);
      if (wrong >= 0) {
        sel = wrong;
        say(`First, ${cellName(wrong)} is wrong: ${grid[wrong]} doesn't go there.`, 'bad');
        draw();
        return;
      }
      const c = candidatesNow();
      if (!hintStep) {
        hintStep = nextStep(grid, c);
        if (!hintStep && cages) { const free = [...grid.keys()].filter((i) => !grid[i]).sort((a, b) => cages[own[a]].cells.filter((k) => !grid[k]).length - cages[own[b]].cells.filter((k) => !grid[k]).length); const i = free[0]; save(); sel = i; grid[i] = solution[i]; fresh = i; notes[i] = 0; for (const j of PEERS[i]) notes[j] &= ~bit(grid[i]); hints += 1; sound('pencil'); say(`${cellName(i)} is ${grid[i]}: its cage of ${cages[own[i]].sum} had the fewest places left.`, 'ok'); draw(); if (grid.every((x, k) => x === solution[k])) finish(); return; }
        if (!hintStep) { msg.textContent = 'No step left that these techniques can find.'; return; }
        hints += 0.5;
        say(`Look at the marked cells: there is a ${TECHNIQUES[hintStep.technique].name.toLowerCase()}. Press Hint again for the explanation.`);
        draw();
        return;
      }
      const step = hintStep;
      hintStep = null; save();
      hints += 0.5;
      say(`${TECHNIQUES[step.technique].name}: ${step.text}`, 'ok');
      if (step.kind === 'place') {
        sel = step.cell;
        grid[step.cell] = step.digit; fresh = step.cell; sound('pencil');
        notes[step.cell] = 0;
        for (const j of PEERS[step.cell]) notes[j] &= ~bit(step.digit);
      } else {
        for (const { cell, digit } of step.eliminations) {
          elims.add(`${cell}:${digit}`);
          notes[cell] &= ~bit(digit);
        }
      }
      draw();
      if (grid.every((x, i) => x === solution[i])) finish();
    }

    function finish() {
      done = true; const timeMs = time.ms(); time.pause(); draw(); board.classList.add('done'); say('Solved!', 'ok'); stage?.celebrate(true, { cells, from: cells[sel] });
      wait.after(2000, () => ctx.onFinish({ ...scoreRound({ d, timeMs, mistakes, hints, solved: true }), timeMs, hints, difficulty: d }));
    }

    function onKey(e) {
      if (paused || done || e.target.closest?.('dialog')) return; if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
      const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 };
      if (moves[e.key] != null) {
        e.preventDefault();
        const r = ROW(sel); const c = COL(sel);
        const nr = (r + (moves[e.key] === -9 ? -1 : moves[e.key] === 9 ? 1 : 0) + 9) % 9;
        const nc = (c + (moves[e.key] === -1 ? -1 : moves[e.key] === 1 ? 1 : 0) + 9) % 9;
        select(nr * 9 + nc);
      } else if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        input(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        input(0);
      } else if (e.key.toLowerCase() === 'n') {
        toggleNotes();
      }
    }
    document.addEventListener('keydown', onKey);
    draw();
    return () => document.removeEventListener('keydown', onKey);
  }

  return {
    pause() { paused = true; time.pause(); wait.pause(); root.style.visibility = 'hidden'; },
    resume() { paused = false; time.resume(); wait.resume(); root.style.visibility = ''; },
    destroy() { destroyed = true; wait.clear(); cleanup(); },
  };
}
