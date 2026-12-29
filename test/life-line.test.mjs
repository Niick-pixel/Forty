// 3.3: the day as a line, routines, arrangements for different days, drinks with their time, pictures, and what Home says.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { sayNow, clashes } from '../src/shared/day-line.js';
import { bestWeek, scoreMoved } from '../src/shared/best-week.js';
import { lifeScore } from '../src/shared/score.js';
import { addDays } from '../src/shared/recurrence.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js');
const { LifeSpace } = require('../src/main/life/space.js');
const { exportLife, importLife } = require('../src/main/life/transfer.js');
const T = '2026-12-22'; // a Tuesday
function make(t, start = `${T}T10:00`) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-')); const c = { t: new Date(start).getTime(), to(x) { this.t = new Date(x).getTime(); }, min(n) { this.t += n * 60000; } }; const life = new LifeDb(dir);
  const s = new LifeSpace({ life, meds: null, now: () => c.t }); s.clock = c; t.after(() => { s.focus.stop(); life.close(); fs.rmSync(dir, { recursive: true, force: true }); }); return s;
}
const r = (key, time, min, x = {}) => ({ key, time, min, title: key, ...x });

test('the red line says what runs, what’s next, or how long you’re free', () => {
  const rows = [r('Walk', '08:00', 30), r('Call', '11:00', 45), r('Pill', '10:20', 0, { med: true })];
  assert.equal(sayNow(rows, '10:40'), '20 minutes free'); assert.equal(sayNow(rows, '10:57'), 'Call is next'); assert.equal(sayNow(rows, '11:10'), 'Call, until 11:45'); assert.equal(sayNow(rows, '12:00'), '');
  assert.equal(sayNow([r('Late', '23:30', 90)], '23:40'), 'Late', 'nothing ends after midnight'); assert.equal(sayNow([r('Call', '11:00', 45, { done: true })], '10:40'), ''); assert.equal(sayNow([r('Far', '20:00', 5)], '09:00'), '', 'too far to matter');
});

test('overlaps: the later one is told, a calendar event never is, and the new time is really free', () => {
  const a = clashes([r('A', '10:00', 60), r('B', '10:30', 30), r('C', '11:00', 30)]); assert.deepEqual(a, { B: { with: 'A', to: '11:30' } });
  assert.deepEqual(clashes([r('A', '10:00', 30), r('B', '10:30', 30)]), {}, 'one after the other is fine'); assert.deepEqual(clashes([r('Mine', '10:00', 60), r('Work', '10:30', 60, { event: true })]), { Mine: { with: 'Work', to: '11:30' } });
  assert.deepEqual(clashes([r('A', '10:00', 60), r('B', '10:30', 0)]), {}, 'no length, no overlap'); assert.deepEqual(clashes([r('A', '10:00', 60, { done: true }), r('B', '10:30', 30)]), {}); assert.equal(clashes([r('A', '22:00', 119), r('B', '23:00', 90)]).B.to, null, 'no room left today'); assert.deepEqual(clashes([r('A', '08:00', 60), r('B', '08:30', 30)], '12:00'), {}, 'over already');
});

test('a routine: steps in a row, on disk, one tick on the day, and honest minutes', (t) => {
  const s = make(t); const q = s.routines; const id = q.save({ name: 'Morning', icon: 'sun', steps: [{ title: 'Water', min: 1 }, { title: 'Shower', min: 10 }, { title: '', min: 3 }], days: [1, 2, 3, 4, 5], at: '10:30', remind: true });
  assert.throws(() => q.save({ name: 'X', steps: [] }), /step/); assert.throws(() => q.save({ name: 'X', steps: [{ title: 'a' }], remind: true }), /time/); let d = s.today(); assert.equal(d.things, 1); assert.equal(d.share, 0); assert.equal(q.list()[0].min, 11);
  q.start(id); s.clock.min(2); assert.equal(q.current().step, 0); q.next('done'); assert.equal(q.current().step, 1); q.more(2); assert.equal(q.current().extra, 2);
  s.clock.min(14); const out = q.next('skip'); assert.deepEqual([out.steps, out.of, Math.round(out.ms / 60000)], [1, 2, 16]); assert.equal(q.current(), null); s.touch(); d = s.today(); assert.equal(d.share, 1); assert.deepEqual(d.did, ['Morning']); assert.equal(s.history(T, T).days[T].done, 1);
  q.removeRun(out.done); assert.equal(q.list()[0].done, null); q.start(id); q.next('skip'); assert.equal(q.next('skip').done, null, 'nothing done isn’t a run');
  for (const m of [30, 32, 34]) { q.start(id); s.clock.min(m - 1); q.next('done'); s.clock.min(1); q.next('done'); } assert.equal(q.list()[0].usual, 32); assert.deepEqual(q.list()[0].last, [30, 32, 34]);
  q.tick(id, addDays(T, -1), true); assert.equal(q.list()[0].usual, 32, 'a tick has no length'); q.start(id); q.remove(id); assert.equal(q.current(), null); assert.equal(q.list().length, 0); q.remove(id, false); assert.equal(q.list()[0].runs, 4);
});

test('a routine reminds once, on its days, and Start opens it', (t) => {
  const s = make(t); s.setMe({ checkIn: '', midday: '', closeOut: '' }); const id = s.routines.save({ name: 'Out of the door', steps: [{ title: 'Keys', min: 1 }], days: [2], at: '10:30', remind: true }); s.touch(); const kinds = () => { s.tick({ quietStart: '23:00', quietEnd: '07:00' }); return s.waiting().filter((n) => n.done[0] === 'routine'); };
  assert.equal(kinds().length, 0, 'too early'); s.clock.to(`${T}T10:31`); s.touch(); const [n] = kinds(); assert.match(n.body, /1 step, about 1 minute/); assert.deepEqual(s.answerNag(n.key, 'done'), { go: `#/life/routine/${id}?play=1` });
  s.clock.to('2026-12-23T10:31'); s.touch(); assert.equal(kinds().length, 0, 'not its day');
});

test('arrangements: weekdays choose, a pick is for one day, and yours stays as it is', (t) => {
  const s = make(t); const mine = s.setLayout([{ id: 'plan', w: 10, h: 10 }, { id: 'meds', w: 10, h: 4 }]); const b = s.boards.add({ name: 'Weekend', days: [0, 6], kind: 'calm' }, mine); assert.equal(s.boards.info(T, null).on, ''); assert.deepEqual(s.layout(), mine);
  s.clock.to('2026-12-26T09:00'); assert.equal(s.boards.info('2026-12-26', null).on, b); assert.ok(!s.layout().some((c) => c.id === 'plan')); s.setLayout([{ id: 'water', w: 8, h: 8 }]); assert.ok(s.layout().some((c) => c.id === 'meds'), 'medicine is on every one'); s.clock.to(`${T}T10:00`); assert.deepEqual(s.layout(), mine);
  s.boards.pick(b, T, null); assert.equal(s.boards.info(T, null).on, b); s.clock.to('2026-12-23T10:00'); assert.equal(s.boards.info('2026-12-23', null).on, ''); const c = s.boards.add({ name: 'Rest', days: [6], off: true, kind: 'calm' }, mine); assert.deepEqual(s.boards.info(T, null).list.find((x) => x.id === b).days, [0], 'a day belongs to one'); assert.equal(s.boards.info(T, { why: '' }).on, b, 'the pick wins on its day'); assert.equal(s.boards.info('2026-12-23', { why: '' }).on, c);
  const was = s.boards.remove(c); assert.equal(s.boards.info('2026-12-23', { why: '' }).on, ''); s.boards.restore(was); assert.equal(s.boards.info('2026-12-23', { why: '' }).on, c); assert.throws(() => s.boards.restore({ id: 'x' })); assert.throws(() => s.boards.pick('b99', T, null));
});

test('every glass keeps its time, and an export brings routines, drinks and pictures along', (t) => {
  const s = make(t); s.day.addMetric(T, 'water', 1); s.clock.min(60); s.day.addMetric(T, 'water', 1); s.day.setMetric(T, 'water', 4); const at = s.day.drinks(T); assert.equal(at.length, 4); assert.equal(at[1].at - at[0].at, 3600000); s.day.addMetric(T, 'water', -3); assert.equal(s.day.drinks(T).length, 1); s.day.setMetric(addDays(T, -1), 'water', 2); assert.equal(s.day.drinks(addDays(T, -1))[0].at, null, 'yesterday’s have no time');
  const pic = s.pictures.add({ mime: 'image/png', data: 'aGVsbG8=', w: 4, h: 3 }); assert.throws(() => s.pictures.add({ mime: 'image/svg+xml', data: 'aGVsbG8=' })); assert.throws(() => s.pictures.add({ mime: 'image/png', data: '"><script>' })); s.setOwn({ photo: pic, words: ' Small steps ' }); assert.equal(s.own().words, 'Small steps');
  s.routines.save({ name: 'Evening', steps: [{ title: 'Read', min: 15 }], days: [] }); const out = JSON.parse(JSON.stringify(exportLife(s.life.db))); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-')); importLife(out, path.join(dir, 'life.db')); const life = new LifeDb(dir); const u = new LifeSpace({ life, meds: null, now: () => s.clock.t }); t.after(() => { u.focus.stop(); life.close(); fs.rmSync(dir, { recursive: true, force: true }); }); assert.equal(u.routines.list()[0].name, 'Evening'); assert.equal(u.pictures.get(pic).data, 'aGVsbG8='); assert.equal(u.day.drinks(T).length, 1);
  s.setOwn({ photo: null }); assert.equal(s.pictures.get(pic), null, 'a photo you take away is gone');
});

test('best week: only with enough weeks behind it, and it names the month', () => {
  const days = {}; const put = (w, v) => { for (let i = 0; i < 7; i++) days[addDays(T, -7 * w - i)] = { sleep_min: v }; }; for (let w = 1; w <= 3; w++) put(w, 400); put(0, 450); assert.equal(bestWeek(days, T), null, 'three weeks are too few');
  for (let w = 4; w <= 9; w++) put(w, 400); assert.equal(bestWeek(days, T).text, 'Your best week for sleep so far.'); put(10, 480); assert.equal(bestWeek(days, T).text, 'Your best week for sleep since October.'); put(1, 460); assert.equal(bestWeek(days, T), null, 'last week was better');
});

test('what moved the score', () => {
  const goals = { sleepMin: 480, water: 8, moveMin: 30, pages: 20 }; const day = (sleep) => ({ sleep_min: sleep, water: 8, habits: 1, done: 1 }); const a = lifeScore(Array(28).fill(day(480)), goals); const b = lifeScore(Array(28).fill(day(400)), goals); const m = scoreMoved(a, b); assert.ok(m.by > 0); assert.equal(m.top.name, 'Sleep'); assert.equal(scoreMoved(a, lifeScore([], goals)), null);
});
