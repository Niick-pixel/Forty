// The pure parts behind the 6.0 game stage: sizes, sentences, families of awards, decks and tiles.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { makeRng } from '../src/shared/rng.js'; import { roundLine } from '../src/shared/round-line.js';
import { cellFor } from '../src/renderer/gym/stage/stage.js'; import { families } from '../src/renderer/gym/views/milestones.js'; import { shelf } from '../src/shared/awards.js';
import { deckOf } from '../src/renderer/gym/games/_engine/pictures.js'; import { owners } from '../src/renderer/gym/games/_engine/stones.js'; import { taken } from '../src/renderer/gym/games/_engine/chessboard.js';
import * as t48 from '../src/renderer/gym/games/twenty48/index.js'; import { init } from '../src/renderer/gym/games/twenty48/logic.js';
import { places as klondike } from '../src/renderer/gym/games/klondike/index.js'; import { generate as dealK, turn } from '../src/renderer/gym/games/klondike/logic.js';
import { places as freecell } from '../src/renderer/gym/games/freecell/index.js'; import { generate as dealF } from '../src/renderer/gym/games/freecell/logic.js';
const { Stats } = createRequire(import.meta.url)('../src/main/gym/stats.js');

test('a cell fills the room, never more than its cap, never less than you can hit', () => {
  assert.equal(cellFor({ w: 1000, h: 800 }, 8, 8, { cap: 200 }), 100); assert.equal(cellFor({ w: 1000, h: 800 }, 8, 8, { cap: 90 }), 90);
  assert.equal(cellFor({ w: 1000, h: 800 }, 8, 8, { cap: 200, frame: 20 }), 95); assert.equal(cellFor({ w: 100, h: 100 }, 20, 20), 26);
  assert.equal(cellFor({ w: 500, h: 2000 }, 10, 5, { cap: 200 }), 50, 'the narrow side decides');
});
test('the sentence after a round is true', () => {
  const r = { score: 500, performance: 0.8, accuracy: 0.9, timeMs: 60000 };
  assert.match(roundLine({ r, before: { rounds: 3, best: { score: 420 } }, best: true }), /80 more/); assert.match(roundLine({ r, before: { rounds: 9, usualMs: 90000 } }), /1:00, 30 s faster/);
  assert.match(roundLine({ r }), /first round, and it went well/); assert.match(roundLine({ r: { ...r, performance: 0.1 }, before: { rounds: 4 } }), /Not this time/);
  assert.match(roundLine({ r, before: { rounds: 3, last: [{ performance: 0.3 }, { performance: 0.5 }, { performance: 0.7 }] } }), /best of the last 4/);
  assert.match(roundLine({ r: { ...r, performance: 0.4 }, before: { rounds: 4, last: [{ performance: 0.9 }, { performance: 0.5 }, { performance: 0.7 }] } }), /Close/);
});
test('awards: every one is in exactly one family, and none is lost', () => {
  const all = shelf({}); const f = families(all); assert.equal(f.reduce((n, x) => n + x.steps.length, 0), all.length); assert.equal(new Set(f.flatMap((x) => x.steps.map((a) => a.id))).size, all.length);
});
test('pairs: a deck has as many different pictures as it says', () => {
  for (const n of [6, 8, 12, 15, 18, 24]) { const d = deckOf(makeRng(`deck${n}`), n); assert.equal(d.length, n); assert.equal(new Set(d.map((x) => x.glyph)).size, n); assert.equal(new Set(d.map((x) => x.name)).size, n, 'names differ too'); }
});
test('2048: a tile keeps its name while it moves, and two become one', () => {
  const p = { rng: makeRng('t'), target: 64 }; let s = { ...init(p), b: [2, 2, 0, 4, ...Array(12).fill(0)], ids: [91, 92, 0, 93, ...Array(12).fill(0)], gone: [], joined: [] };
  s = t48.push(p, s, 'left'); assert.equal(s.ids[0], 91); assert.equal(s.ids[1], 93); assert.deepEqual(s.gone.map((g) => g.id), [92]); assert.deepEqual(s.joined, [0]);
  for (let i = 0; i < 80; i++) { const n = t48.push(p, s, ['left', 'down', 'right', 'up'][i % 4]); if (!n) continue; s = n; const have = s.ids.filter(Boolean); assert.equal(new Set(have).size, have.length); s.b.forEach((v, k) => assert.equal(Boolean(v), Boolean(s.ids[k]))); }
});
test('go: an empty place belongs to whoever surrounds it, or to nobody', () => {
  const near = [[1], [0, 2], [1, 3], [2, 4], [3]]; assert.deepEqual(owners([0, 1, 0, 2, 0], near), [1, 1, 0, 2, 2]);
});
test('patience: all 52 cards are on the table once, whatever has been turned', () => {
  const once = (cards) => { assert.equal(cards.length, 52); assert.equal(new Set(cards.map((x) => x.c)).size, 52); };
  const k = dealK(makeRng('k'), 7); let s = k.start; once(klondike(s, k).cards); for (let i = 0; i < 12; i++) { s = turn(s, k.by) || s; const at = klondike(s, k).cards; once(at); assert.ok(at.filter((x) => x.from === 'w').length <= 1); }
  once(freecell(dealF(makeRng('f'), 10).start).cards);
});
test('chess: the tray holds what was taken, and who is ahead', () => {
  const men = (t) => t.split('').map((c) => (c === '.' ? null : { type: c.toLowerCase(), color: c === c.toLowerCase() ? 'b' : 'w' })); const board = ['rnb.kbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPP.', 'RNBQKBNR'].map(men);
  assert.deepEqual(taken(board, 'b').gone, ['bq']); assert.deepEqual(taken(board, 'w').gone, ['wp']);
});
test('chess themes and the page of a game are counted from what happened', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-st-')); const s = new Stats(dir, { now: () => Date.UTC(2027, 0, 5, 12), dateKey: (t) => new Date(t).toISOString().slice(0, 10) });
  s.recordThemes(['fork', 'fork', 'pin'], true); s.recordThemes(['fork'], false); assert.deepEqual(s.themes(), { fork: { n: 2, clean: 1 }, pin: { n: 1, clean: 1 } });
  assert.deepEqual(s.ofGame('sudoku'), { rounds: 0, wins: 0, last: [], best: null, usualMs: null });
});
