// 4.2: the longer games, and putting games away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, BASE, BEFORE, GAMES, byId, canGo, choose } from '../src/renderer/gym/games/registry.js';
import { RETIRED, FAMILIES, PART_OF } from '../src/shared/retired.js';
import { matches } from '../src/shared/browse.js';
import { BORDERS } from '../src/renderer/gym/games/_data/borders.js';
import { makeRng } from '../src/shared/rng.js';
import { estimateSec } from '../src/shared/mix-plan.js';
import { SKILLS } from '../src/shared/game-contract.js';
import { fiveFor } from '../src/shared/daily-five.js';
import { pathOf, levelsOf } from '../src/shared/paths.js';
import { shelf } from '../src/shared/awards.js';
import storeModule from '../src/main/core/store.js';

const NEW = 'falling-blocks brick-wall rail-yard mini-golf bubble-cannon hold-the-road deep-cave lantern-maze short-orders five-dice lemonade-stand small-town border-run mahjong-tiles'.split(' ');
const G = Object.fromEntries(await Promise.all(NEW.map(async (id) => [id, await import(`../src/renderer/gym/games/${id}/logic.js`)])));
const plain = (x) => JSON.stringify(x, (k, v) => (k === 'rng' ? undefined : v instanceof Set || v instanceof Map ? [...v] : v));

test('the new games: longer than two minutes, the same deal for the same seed, and stopping always gives a fair result', () => {
  for (const id of NEW) {
    const { meta, make, over } = G[id]; assert.equal(meta.id, id); assert.ok(estimateSec(meta) >= 120, id); assert.ok(BASE.some((g) => g.meta.id === id), id);
    for (const d of [1, 5, 10]) { const a = make(makeRng(`x${d}`), d); assert.equal(plain(a), plain(make(makeRng(`x${d}`), d)), `${id} level ${d}`); if (id !== 'five-dice') assert.notEqual(plain(a), plain(make(makeRng(`y${d}`), d)), id); assert.equal(over(a), null, `${id} is over before it began`); const r = over(a, true); if (r) { assert.ok(r.text, id); for (const k of ['accuracy', 'performance']) assert.ok(r[k] >= 0 && r[k] <= 0.5, `${id} ${k} ${r[k]} for doing nothing`); } }
  }
});

test('borders: both ways, and every trip can be made on its shortest way', () => {
  for (const [a, list] of Object.entries(BORDERS)) for (const b of list) assert.ok(BORDERS[b]?.includes(a), `${a}-${b}`);
  const m = G['border-run']; for (let d = 1; d <= 10; d++) { const s = m.make(makeRng(`b${d}`), d); for (const t of s.trips) { for (const c of m.shortest(t.from, t.to).slice(1)) m.cross(s, c); assert.ok(s.done); assert.equal(s.steps, t.best); m.next(s); } assert.equal(m.over(s).performance, 1); }
});

test('mahjong: every deal is cleared by the way it was made, and undo gives the pair back', () => {
  const m = G['mahjong-tiles']; for (let d = 1; d <= 10; d++) for (let i = 0; i < 5; i++) { const s = m.make(makeRng(`m${d}${i}`), d); assert.equal(new Set(s.at.map(String)).size, s.at.length); for (const [a, b] of s.way) { m.tap(s, a); assert.equal(m.tap(s, b), 'pair'); } assert.equal(m.over(s).ok, true); m.undo(s); assert.equal(m.left(s), 2); assert.equal(m.over(s), null); }
});

test('deep cave: the stairs and everything else can be reached, and a careful player gets down', () => {
  const m = G['deep-cave']; for (let i = 0; i < 40; i++) { const f = m.floor(makeRng(`f${i}`), i % 5, 1 + (i % 10)); const far = m.steps(f.map, f.start); for (const x of [f.stairs, ...f.beasts.map((b) => b.i), ...f.things.map((t) => t.i)]) assert.ok(far[x] < Infinity); }
  let won = 0; for (let i = 0; i < 12; i++) { const s = m.make(makeRng(`w${i}`), 1); for (let n = 0; n < 2000 && !m.over(s); n++) { const from = m.steps(s.f.map, s.at); const near = s.f.beasts.find((b) => b.awake && from[b.i] === 1); const want = s.f.things.filter((t) => t.k !== 'gold' && (t.k !== 'potion' || s.hp < s.max - 6) && from[t.i] < 14).sort((a, b) => from[a.i] - from[b.i])[0]; const far = m.steps(s.f.map, want ? want.i : s.f.stairs); m.move(s, near ? near.i : [1, -1, m.COLS, -m.COLS].map((v) => s.at + v).filter((j) => !s.f.map[j]).sort((a, b) => far[a] - far[b])[0]); } won += s.won ? 1 : 0; } assert.ok(won >= 8, `${won} of 12`);
});

test('lantern maze: every key can be fetched, and the shortest tour gets all of it', () => {
  const m = G['lantern-maze']; for (const d of [1, 6, 10]) { const s = m.make(makeRng(`l${d}`), d); while (!m.over(s)) { const n = s.n; const goal = [...s.left].sort((a, b) => m.far(s.m.open, s.m.w, s.at)[a] - m.far(s.m.open, s.m.w, s.at)[b])[0] ?? s.m.door; const f = m.far(s.m.open, s.m.w, goal); assert.ok(f[s.at] < Infinity); const k = [0, 1, 2, 3].find((v) => (s.m.open[s.at] & (1 << v)) && f[s.at + [1, s.m.w, -1, -s.m.w][v]] === f[s.at] - 1); m.move(s, k); if (s.n === n) assert.ok(s.steps < 400); } assert.ok(m.over(s).performance >= 0.8); }
});

test('five dice: the boxes count right, and the computer finishes its card', () => {
  const m = G['five-dice']; const p = (b, ...d) => m.points(b, d); assert.equal(p(0, 1, 1, 3, 4, 1), 3); assert.equal(p(6, 3, 3, 3, 4, 5), 18); assert.equal(p(7, 3, 3, 3, 4, 5), 0); assert.equal(p(8, 2, 2, 5, 5, 5), 25); assert.equal(p(9, 1, 2, 3, 4, 6), 30); assert.equal(p(10, 2, 3, 4, 5, 6), 40); assert.equal(p(10, 1, 2, 3, 4, 6), 0); assert.equal(p(11, 6, 6, 6, 6, 6), 50); assert.equal(m.total([3, 6, 9, 12, 15, 18, ...Array(7).fill(0)]), 98);
  const s = m.make(makeRng('d'), 8); while (!m.over(s)) if (s.who) m.computer(s); else { m.roll(s); m.write(s, s.cards[0].indexOf(null)); } assert.ok(s.cards[1].every((v) => v !== null));
});

test('lemonade: money never goes below nothing, and a careful stand always earns', () => {
  const m = G['lemonade-stand']; for (let i = 0; i < 6; i++) { const s = m.make(makeRng(`s${i}`), 1 + i); assert.ok(m.careful(s) > 50); while (!m.over(s)) { for (let k = 0; k < 60; k++) m.change(s, 'cups', 1); m.open(s); assert.ok(s.money >= 0); m.morning(s); } }
});

test('small town: what a place promises is what it brings', () => {
  const m = G['small-town']; const rng = makeRng('t'); const s = m.make(rng, 6); while (!m.over(s)) { s.pick = rng.int(0, 2); const free = s.map.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); const i = rng.pick(free); const said = m.brings(s, m.now(s)[s.pick], i); const was = m.score(s); m.put(s, i); assert.equal(m.score(s) - was, said); } assert.ok(m.greedy(s) > 0);
});

test('rail yard: set right, every train arrives; short orders: remembered right, every guest tips', () => {
  const r = G['rail-yard']; const s = r.make(makeRng('r'), 5); const has = (id, c) => { const n = s.nodes[id]; return n.kids ? n.kids.some((k) => has(k, c)) : n.station === c; }; for (let t = 0; t < 400 && !r.over(s); t += 1 / 20) { for (const n of s.nodes.filter((x) => x.kids)) { const q = s.on.filter((x) => x.to === n.id && has(n.id, x.c)).sort((a, b) => b.go - a.go)[0]; if (q && n.set !== (has(n.kids[0], q.c) ? 0 : 1)) r.flip(s, n.id); } r.tick(s, 1 / 20); } assert.equal(s.right, s.trains);
  const k = G['short-orders']; const o = k.make(makeRng('k'), 7); for (let i = 0; i < 9000 && !k.over(o); i++) { k.tick(o, 0.1); const g = o.seats[o.at]; if (g && g.show <= 0 && i % 6 === 0) { if (o.plate.length < g.order.length) k.add(o, g.order[o.plate.length]); else k.serve(o); } } assert.equal(o.tips, o.guests);
});

test('putting games away: 80 of the old ones, nothing forgotten, and your choice counts', () => {
  assert.equal(Object.keys(RETIRED).length, 80); for (const id of Object.keys(RETIRED)) { assert.ok(byId(id), id); assert.ok(BEFORE.some((g) => g.meta.id === id), id); } assert.equal(BEFORE.length, 176); assert.equal(ALL.length, 196); assert.equal(BASE.length, 116);
  for (const s of SKILLS) assert.ok(BASE.filter((g) => g.meta.skills[0] === s).length >= 5, s);
  choose({ gamesBack: ['stroop'], gamesAway: ['hex', 'riddles'] }); assert.ok(GAMES.includes(byId('stroop'))); assert.ok(!GAMES.includes(byId('hex'))); assert.equal(GAMES.length, 116); assert.equal(canGo('explain-back'), false); assert.equal(canGo('set-game'), true); assert.equal(BASE.length, 116, 'the daily five doesn’t change with it');
  choose({}); assert.deepEqual(GAMES, BASE); const s = new storeModule.Store(null); assert.deepEqual(s.get().gamesBack, []); assert.deepEqual(s.set({ gamesAway: ['nim', '<b>', 'nim'] }).gamesAway, ['nim']);
});

test('one game, several ways to play it: every way opens, only the first is in the list', () => {
  for (const [id, f] of Object.entries(FAMILIES)) { assert.ok(BASE.includes(byId(id)), id); assert.equal(Object.keys(f.modes)[0], id); assert.equal(byId(id).meta.name, f.name); for (const m of Object.keys(f.modes)) { assert.ok(byId(m), m); assert.equal(PART_OF[m], id); if (m !== id) assert.ok(!BASE.includes(byId(m)), m); } }
  assert.ok(matches(byId('sudoku').meta, { q: 'killer' }), 'a way to play is found by its name');
});

test('what you finished before stays: path levels, and a list you had completed', () => {
  const now = BASE.map((g) => g.meta); const before = BEFORE.map((g) => g.meta); const rounds = levelsOf('attention', before)[0].slice(0, 3).map((id) => ({ gameId: id, difficulty: 1, performance: 0.9, at: 1 })); assert.equal(pathOf('attention', before, rounds).level, 1); assert.equal(pathOf('attention', now, rounds, before).level >= 1, true);
  const all = shelf({ rounds: BASE.map((g, i) => ({ gameId: g.meta.id, skills: g.meta.skills, at: i + 1, performance: 1, accuracy: 1, difficulty: 1, timeMs: 1 })), games: BASE.map((g) => g.meta.id) }).find((a) => a.id === 'gall'); assert.equal(all.done, true); assert.equal(all.at, 116);
  assert.equal(new Set(fiveFor('2026-12-31', now).map((x) => byId(x.gameId).meta.skills[0])).size, 5);
});
