// The daily check-in of 6.0: what the answers do to the day, that Undo takes all of it back, and that nothing old gets lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lifeDb from '../src/main/life/db.js';
import spaceModule from '../src/main/life/space.js';
import medsModule from '../src/main/life/meds.js';
import storeModule from '../src/main/core/store.js';
import { WORDS, wordsFor, suggest, checkinDay, GOOD } from '../src/shared/checkin-day.js';

const D = (d) => `2026-06-${String(d).padStart(2, '0')}`; const T = (d, h, m = 0) => new Date(2026, 5, d, h, m).getTime();
function space(t, start) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-ck-')); const life = new lifeDb.LifeDb(dir); t.after(() => life.close());
  const clock = { t: start }; const now = () => clock.t; const meds = new medsModule.Meds({ getLife: () => life, dir, now });
  return Object.assign(new spaceModule.LifeSpace({ life, meds, now }), { clock, db: life });
}
const plan = (id, min, more = {}) => ({ id, title: id, min, time: null, repeats: false, done: false, ...more });
const day = (more = {}) => ({ free: 600, plans: [], habits: [], left: [], ...more });

test('six words for every mix of mood and energy, all different', () => {
  const all = Object.values(WORDS).flatMap((x) => Object.values(x).flat()); assert.equal(all.length, 36); assert.equal(new Set(all).size, 36);
  for (let m = 1; m <= 5; m++) for (let e = 1; e <= 5; e++) assert.equal(wordsFor(m, e).length, 6);
  assert.deepEqual(wordsFor(null, 3), []);
});

test('suggestions fit the answers, and there are none without answers', () => {
  assert.deepEqual(suggest({}), { size: null, habits: null, remind: null });
  assert.deepEqual(suggest({ mood: 4, energy: 2, rest: 1, head: 'full' }), { size: 'little', habits: 'one', remind: 'less' });
  assert.equal(suggest({ mood: 5, energy: 5 }).size, 'lot'); assert.equal(suggest({ mood: 1, energy: 3 }).habits, 'small'); assert.equal(suggest({ kind: 'ill' }).remind, 'medicine');
});

test('how much you want: the room, what’s over it, and what could wait', () => {
  const d = day({ plans: [plan('call', 30, { time: '11:00' }), plan('big', 200), plan('small', 20), plan('gone', 60, { done: true })] });
  const r = checkinDay({ size: 'little' }, d); assert.equal(r.room, 210); assert.equal(r.minutes, 250); assert.equal(r.over, 40);
  assert.deepEqual(r.waits.map((w) => w.id), ['small', 'big']); // never the one with an hour, never what's done
  const moved = checkinDay({ size: 'little', later: ['big'] }, d); assert.equal(moved.minutes, 50); assert.equal(moved.over, 0); assert.deepEqual(moved.waits, []); assert.match(moved.says[0], /One thing moves/);
  assert.equal(checkinDay({ energy: 1 }, d).waits[0].id, 'big'); assert.equal(checkinDay({}, d).waits.length, 0); assert.equal(checkinDay({}, d).room, null);
});

test('a good day adds one thing each, once; habits get smaller or rest; ill is a day off', () => {
  const habits = [{ id: 'a', name: 'A', small: 'one page', run: 2 }, { id: 'b', name: 'B', small: '', run: 9 }, { id: 'c', name: 'C', small: 'x', run: 0, done: true }];
  const r = checkinDay({ good: ['move', 'tidy', 'move'], habits: 'small' }, day({ habits, plans: [plan('tidy up', 15)] })); assert.deepEqual(r.adds.map((x) => x.good), ['move']); assert.deepEqual(r.habits, [{ id: 'a', how: 'small' }]);
  assert.deepEqual(checkinDay({ habits: 'one' }, day({ habits })).habits, [{ id: 'a', how: 'rest' }]); // the longest run stays
  const ill = checkinDay({ kind: 'ill', habits: 'one' }, day({ habits, plans: [plan('x', 10)] })); assert.equal(ill.off, true); assert.deepEqual(ill.habits, []); assert.equal(ill.waits.length, 1);
  assert.deepEqual(checkinDay({ good: ['move'], skip: ['move'] }, day()).adds, []); assert.equal(Object.keys(GOOD).length, 7);
});

test('answers are kept with their time, the last one counts, and nonsense is refused', (t) => {
  const s = space(t, T(9, 8)); s.morning.answer(D(9), 'word', ['Calm']); s.clock.t = T(9, 14); s.morning.answer(D(9), 'word', ['Busy', 'Alert']); s.morning.answer(D(9), 'kind', 'work');
  assert.deepEqual(s.today().answers, { word: ['Busy', 'Alert'], kind: 'work' }); assert.equal(s.db.db.prepare("SELECT count(*) n FROM day_answers WHERE q = 'word'").get().n, 2);
  for (const [q, v] of [['kind', 'moon'], ['word', 'x'.repeat(500)], ['nope', 1], ['size', 7]]) assert.throws(() => s.morning.answer(D(9), q, v));
});

test('Done does what was shown, and Undo takes all of it back; the answers stay', (t) => {
  const s = space(t, T(9, 8)); const keep = s.addPlan({ title: 'Stays', date: D(9), durationMin: 20 }); const away = s.addPlan({ title: 'Can wait', date: D(9), durationMin: 90 }); const old = s.addPlan({ title: 'From before', date: D(8) }); const gone = s.addPlan({ title: 'Drop me', date: D(8) });
  const id = (x) => x?.id ?? x; const a = s.addHabit({ name: 'Read', rule: { freq: 'daily' } }); const b = s.addHabit({ name: 'Stretch', rule: { freq: 'daily' } }); s.metric?.(D(9), 'mood', 2);
  const titles = (d) => s.plans.between(d, d).map((p) => p.title).sort(); const before = [titles(D(8)), titles(D(9)), titles(D(10))]; s.morning.answer(D(9), 'habits', 'one');
  const r = s.morning.start({ picks: [{ id: 'walk', name: 'Walk', min: 30, part: 'any' }], top: ['Stays', '', ''], left: { [id(old)]: 'today', [id(gone)]: 'drop' }, later: [id(away)], rests: [id(b)] });
  assert.equal(r.made, 2); assert.equal(r.moved, 1); assert.deepEqual(titles(D(9)), ['From before', 'Stays', 'Walk']); assert.deepEqual(titles(D(10)), ['Can wait']); assert.equal(s.day.topThree(D(9))[0].text, 'Stays');
  const h = s.day.habits(D(9)); assert.equal(h.find((x) => x.id === id(b)).rests, true); assert.ok(!h.find((x) => x.id === id(a)).rests);
  s.morning.undoStart(); assert.deepEqual([titles(D(8)), titles(D(9)), titles(D(10))], before); assert.equal(s.day.topThree(D(9))[0].text, ''); assert.ok(!s.day.habits(D(9)).find((x) => x.id === id(b)).rests); assert.equal(s.today().answers.habits, 'one');
  assert.throws(() => s.morning.undoStart(), /already/); assert.ok(keep);
});

test('a habit that rests for a day keeps its run', (t) => {
  const s = space(t, T(9, 8)); const x = s.addHabit({ name: 'Read', rule: { freq: 'daily' } }); const id = x?.id ?? x; for (const d of [6, 7, 8]) s.day.setHabit(id, D(d), true);
  s.db.db.prepare("UPDATE habits SET created_at = ?").run(T(5, 8)); s.morning.answer(D(9), 'rests', [id]); s.clock.t = T(10, 9); s.day.setHabit(id, D(10), true);
  assert.equal(s.day.habits(D(10)).find((h) => h.id === id).run.n, 4);
});

test('closing it means later: three hours of peace, and it’s still open', (t) => {
  const s = space(t, T(9, 8)); assert.equal(s.morning.opens(), true); s.morning.later(); assert.equal(s.morning.opens(), false); assert.equal(s.morning.due(), true); s.clock.t = T(9, 11, 5); assert.equal(s.morning.opens(), true); s.morning.skip(); assert.equal(s.morning.opens(), false);
});

test('the hours of sleep from before stay: in the database, and in the export', (t) => {
  const s = space(t, T(9, 8)); s.day.setMetric(D(8), 'sleep_min', 430); s.morning.answer(D(9), 'head', 'calm'); const out = JSON.stringify(s.db.exportAll ? s.db.exportAll() : s.db.db.prepare('SELECT * FROM metrics').all()); assert.match(out, /sleep_min/); assert.match(out, /430/);
});

test('the daily welcome: on by default, and it remembers its day', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-hello-')); const a = new storeModule.Store(dir); assert.equal(a.get().dailyHello, true); assert.equal(a.get().helloOn, '');
  a.set({ helloOn: '2026-06-09' }); assert.equal(a.get().helloOn, '2026-06-09'); a.set({ helloOn: 'nonsense' }); assert.equal(a.get().helloOn, '2026-06-09');
});
