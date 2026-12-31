// 4.0: the daily five, skill paths, milestones, every game's own drawing, lessons from your own chess games,
// the light of the day, your year as a story, and what the small desktop window shows and may do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fiveFor, usual, against, medal, shareText } from '../src/shared/daily-five.js';
import { levelsOf, pathOf, weakest, LEVELS } from '../src/shared/paths.js';
import { AWARDS, shelf, reachedBy } from '../src/shared/awards.js';
import { art, drawn } from '../src/shared/cover-art.js';
import { lightAt } from '../src/shared/day-light.js';
import { ALL, GAMES } from '../src/renderer/gym/games/registry.js';
import { PICTURES } from '../src/renderer/gym/covers/list.js';
import { SKILLS } from '../src/shared/game-contract.js';
import { addDays } from '../src/shared/recurrence.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js'); const { LifeSpace } = require('../src/main/life/space.js'); const { story, longest } = require('../src/main/life/story.js');
const { nextThing, createSmall } = require('../src/main/life/small-window.js'); const { Daily } = require('../src/main/gym/daily.js'); const { OwnChess } = require('../src/main/gym/own-chess.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'forty-'));
const METAS = GAMES.map((g) => g.meta);

test('the daily five: the same for everyone on a date, five skills, never the same day after day', () => {
  const a = fiveFor('2027-01-05', METAS); assert.deepEqual(a, fiveFor('2027-01-05', [...METAS].reverse()), 'the order of the list doesn’t matter');
  assert.equal(a.length, 5); assert.equal(new Set(a.map((x) => METAS.find((m) => m.id === x.gameId).skills[0])).size, 5); assert.notDeepEqual(a.map((x) => x.gameId), fiveFor('2027-01-06', METAS).map((x) => x.gameId));
  let day = '2027-01-01'; for (let i = 0; i < 366; i++, day = addDays(day, 1)) for (const x of fiveFor(day, METAS)) { const m = METAS.find((y) => y.id === x.gameId); assert.ok(x.difficulty >= m.difficultyRange[0] && x.difficulty <= m.difficultyRange[1], `${day} ${x.gameId}`); assert.equal(m.offline !== false, true); }
});

test('medals: against your own average, and only for a whole day', () => {
  const r = (performance, u) => ({ performance, usual: u }); assert.equal(against(r(0.7, 0.6)), 2); assert.equal(against(r(0.55, 0.6)), 1); assert.equal(against(r(0.3, 0.6)), 0); assert.equal(against(r(0.7, null)), 2, 'without an average, 60 % is good');
  assert.equal(medal([r(1, 0.5)]), null); assert.equal(medal(Array(5).fill(r(1, 0.5))), 'gold'); assert.equal(medal(Array(5).fill(r(0.5, 0.5))), 'silver'); assert.equal(medal(Array(5).fill(r(0.1, 0.5))), 'bronze');
  assert.equal(usual([], 'x', 'logic'), null); const text = shareText('2027-01-05', Array(5).fill({ gameId: 'sudoku', performance: 1, usual: 0.5 })); assert.doesNotMatch(text, /sudoku/i, 'no names, no answers');
});

test('the daily five is one try each, and only for today or the day you began', () => {
  const now = new Date('2027-01-05T10:00').getTime(); const key = (t) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 10); const dir = tmp(); const d = new Daily(dir, { now: () => now, dateKey: key }); const r = { gameId: 'sudoku', difficulty: 3, performance: 0.4, accuracy: 0.4, timeMs: 1000, usual: null };
  d.save('2027-01-05', r); d.save('2027-01-05', { ...r, performance: 1 }); assert.equal(d.all()['2027-01-05'].length, 1); assert.equal(d.all()['2027-01-05'][0].performance, 0.4); d.save('2027-01-04', r);
  assert.throws(() => d.save('2027-01-02', r)); assert.throws(() => d.save('nope', r)); assert.deepEqual(new Daily(dir, { dateKey: key }).all(), d.all(), 'it’s on disk');
});

test('skill paths: ten levels for each skill, each one can be finished, and old rounds count', () => {
  for (const s of SKILLS) {
    const levels = levelsOf(s, METAS); assert.equal(levels.length, LEVELS, s);
    levels.forEach((ids, i) => { const can = ids.filter((id) => METAS.find((m) => m.id === id).difficultyRange[1] >= i + 1); assert.ok(can.length >= Math.min(3, ids.length), `${s} level ${i + 1} can be finished: ${ids}`); });
  }
  const first = levelsOf('logic', METAS)[0]; const round = (gameId, difficulty, performance = 0.8) => ({ gameId, difficulty, performance, at: 1 });
  const p = pathOf('logic', METAS, first.slice(0, 3).map((id) => round(id, 1))); assert.equal(p.level, 1); assert.ok(p.next); assert.equal(pathOf('logic', METAS, first.slice(0, 3).map((id) => round(id, 1, 0.5))).level, 0, 'a weak round isn’t a good one');
  assert.equal(weakest(SKILLS.map((s) => (s === 'math' ? { ...pathOf(s, METAS, []), level: 0 } : { ...pathOf(s, METAS, []), level: 4 })), {}).skill, 'math');
});

test('milestones: about sixty, counted from what happened, with the day they happened', () => {
  assert.ok(AWARDS.length >= 55 && AWARDS.length <= 75); assert.equal(new Set(AWARDS.map((a) => a.id)).size, AWARDS.length);
  const rounds = Array.from({ length: 12 }, (_, i) => ({ at: Date.parse('2027-01-01T12:00') + i * 86400000, gameId: i === 11 ? 'go9' : 'sudoku', skills: ['logic'], accuracy: 1, performance: 1, difficulty: 3, timeMs: 60000 })); const x = { rounds, ratings: {}, daily: {}, reviews: [], keywords: [], watched: [], games: METAS.map((m) => m.id), lessons: 0 };
  let got; try { got = shelf(x); } catch (err) { assert.fail(`records need another field: ${err.message}`); }
  assert.equal(got.find((a) => a.id === 'r10').done, true); assert.equal(got.find((a) => a.id === 'r10').at, rounds[9].at); assert.equal(got.find((a) => a.id === 'r50').done, false); assert.ok(reachedBy(x, rounds[9].at).some((a) => a.id === 'r10')); assert.equal(shelf({ ...x, rounds: [] }).filter((a) => a.done).length, 0);
});

test('every game has a picture: a photo in light and in dark, or a drawing of its own', () => {
  const seen = new Map();
  for (const { meta: { id } } of ALL) {
    if (PICTURES.has(id)) { for (const tone of ['light', 'dark']) { const f = fs.readFileSync(new URL(`../src/renderer/gym/covers/${id}-${tone}.webp`, import.meta.url)); assert.equal(f.toString('latin1', 8, 12), 'WEBP', id); assert.ok(f.length > 900 && f.length < 40000, `${id}: ${f.length}`); const big = fs.readFileSync(new URL(`../src/renderer/gym/covers/large/${id}-${tone}.webp`, import.meta.url)); assert.ok(big.length > 1500 && big.length < 110000, `${id}, large: ${big.length}`); } continue; }
    assert.ok(drawn(id), id); const key = JSON.stringify(art(id)); assert.ok(art(id).length > 1, id); assert.equal(seen.get(key), undefined, `${id} looks like ${seen.get(key)}`); seen.set(key, id);
  }
  assert.deepEqual(METAS.map((m) => m.id).filter((id) => !PICTURES.has(id)), ['chess-engine', 'art-quiz', 'species-quiz', 'apod-quiz'].filter((id) => METAS.some((m) => m.id === id)));
  assert.equal(fs.readdirSync(new URL('../src/renderer/gym/covers/', import.meta.url)).length, PICTURES.size * 2 + 2, 'no picture without a game'); assert.equal(fs.readdirSync(new URL('../src/renderer/gym/covers/large/', import.meta.url)).length, PICTURES.size * 2);
});

test('your own chess games: the costly moves, checked, each position once, solved ones go first', () => {
  const dir = tmp(); const o = new OwnChess(dir, { now: () => 5 }); const m = (i, lost = 100) => ({ fen: `r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 ${i}`, best: 'f3f7', played: 'Nc3', lost });
  assert.equal(o.add([m(1, 10), m(2, 900), m(3), m(4), m(5), m(6)]), 4, 'four from a game'); assert.equal(o.all().moments[0].lost, 900); assert.equal(o.add([m(2, 900)]), 0); assert.equal(o.add([{ fen: '<b>', best: 'f3f7', played: 'x' }, null, { ...m(9), best: 'zz' }]), 0);
  o.solved(o.all().moments[0].id); for (let i = 10; i < 90; i++) o.add([m(i)]); assert.equal(o.all().moments.length, 60); assert.equal(o.all().moments.some((x) => x.solvedAt), false); assert.equal(new OwnChess(dir).all().games, o.all().games);
});

test('the light of the day is weak, never jumps, and is nothing at noon', () => {
  assert.equal(lightAt(13).a, 0); let before = lightAt(0); for (let x = 0; x <= 24.5; x += 0.1) { const v = lightAt(x); assert.ok(v.a >= 0 && v.a <= 0.16); assert.ok(Math.abs(v.a - before.a) < 0.02, `at ${x}`); before = v; } assert.ok(lightAt(21).r > lightAt(21).b, 'warm in the evening');
});

const make = (t, start) => { const c = { t: new Date(start).getTime() }; const life = new LifeDb(tmp()); const s = new LifeSpace({ life, meds: null, now: () => c.t }); t.after(() => { s.focus.stop(); life.close(); }); return { s, c, life }; };

test('your year as a story: counted from what you noted, nothing invented, nothing about medicine', (t) => {
  const { s } = make(t, '2026-12-20T10:00'); const empty = story(s, 2026); assert.equal(empty.active, 0); assert.equal(empty.move, 0); assert.deepEqual(empty.books, []); assert.equal(empty.over, false);
  s.day.setMetric('2026-03-01', 'sleep_min', 480); s.day.setMetric('2026-03-02', 'sleep_min', 420); s.day.setMetric('2026-03-02', 'move_min', 30); s.day.setMetric('2025-12-31', 'move_min', 60); s.saveMonth('2026-03', 'Bed earlier'); s.day.setLine('2026-03-02', 'A good one');
  const h = s.day.addHabit({ name: 'Read', rule: { freq: 'daily' } }); const id = h?.id || h; for (const d of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14']) s.day.setHabit(id, d, true);
  const y = story(s, 2026); assert.equal('sleep' in y || 'nights' in y, false, 'hours of sleep aren’t part of it any more'); assert.equal(y.move, 30); assert.equal(y.months[2].change, 'Bed earlier'); assert.deepEqual([y.runs[0].name, y.runs[0].n], ['Read', 3]); assert.equal(y.lines.n, 1);
  assert.equal(story(s, 2025).move, 60); assert.equal(story(s, 2025).over, true); assert.doesNotMatch(fs.readFileSync(new URL('../src/main/life/story.js', import.meta.url), 'utf8'), /FROM (doses|meds|medicines)/);
  const run = longest({ freq: 'daily' }, '2026-01-01', new Set(['2026-01-01', '2026-01-02', '2026-01-04']), '2026-01-01', '2026-01-05', new Set(['2026-01-03'])); assert.equal(run.n, 3, 'a day off doesn’t break it');
});

test('the small window: the next thing by the clock, and nothing it may do to a dose', (t) => {
  const { s } = make(t, '2026-12-22T10:00'); const T = '2026-12-22'; assert.equal(nextThing(s.today(), new Date('2026-12-22T10:00')), null);
  s.plans.create({ title: 'Early', date: T, time: '08:00' }); s.plans.create({ title: 'Later', date: T, time: '15:00' }); s.day.setTop(T, 1, { text: 'The big one' });
  const at = (x) => nextThing(s.today(), new Date(`2026-12-22T${x}`)); assert.equal(at('10:00').title, 'Later'); assert.equal(at('16:00').title, 'The big one'); s.day.setTop(T, 1, { done: true }); assert.deepEqual([at('16:00').title, at('16:00').late], ['Early', true]);
  const names = []; createSmall({ ipcMain: { handle: (n, f) => names.push([n, f]) }, store: { get: () => ({ small: false }), set() {} }, space: s });
  assert.deepEqual(names.map(([n]) => n.slice(6)).sort(), ['add', 'close', 'drink', 'get', 'open', 'tick', 'undo']); for (const [, f] of names) assert.throws(() => f({ sender: {} }), /Not allowed/);
});

test('count from today: the numbers start at zero, nothing is lost, and the old ones come back on top of the new', () => {
  const dir = tmp(); let at = new Date('2027-01-05T10:00').getTime(); const now = () => at; const dateKey = (t = at) => new Date(t).toISOString().slice(0, 10);
  const { Stats } = require('../src/main/gym/stats.js'); const { Ratings } = require('../src/main/gym/rating.js'); const { Aside } = require('../src/main/gym/aside.js');
  const make = () => { const p = { stats: new Stats(dir, { now, dateKey }), ratings: new Ratings(dir, { now, dateKey }), daily: new Daily(dir, { now, dateKey }), ownChess: new OwnChess(dir, { now }) }; return { ...p, aside: new Aside({ ...p, now }) }; };
  const play = (p, score) => { at += 60000; const r = { gameId: 'simon', score, accuracy: 0.8, performance: 0.8, difficulty: 3, timeMs: 60000, skills: ['memory'] }; p.stats.record(r); p.ratings.record(r); };
  const p = make(); p.aside.keep(); assert.equal(p.aside.since(), null, 'nothing to put aside, nothing kept');
  play(p, 30); play(p, 50); p.aside.keep(); for (const k of ['stats', 'ratings', 'daily', 'ownChess']) p[k].reset();
  assert.equal(p.stats.history().length, 0); assert.equal(p.stats.summary().totals.games, 0); play(p, 40);
  const q = make(); assert.ok(q.aside.since(), 'it’s on disk'); assert.equal(q.aside.bringBack(), 1); assert.equal(q.aside.since(), null);
  const z = make(); assert.equal(z.stats.summary().totals.games, 3); assert.equal(z.stats.history().length, 3); assert.equal(z.stats.data.bests.simon.score, 50); assert.equal(z.stats.data.days['2027-01-05'].games, 3); assert.equal(Object.values(z.ratings.data)[0].n, 3); assert.equal(z.aside.bringBack(), 0, 'only once');
});
