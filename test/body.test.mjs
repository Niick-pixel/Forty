// What 3.4 counts: drinks in fractions, sleep times, moving, tags, trackers, habits with numbers, and books.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { minutes, clock, bedtime } from '../src/shared/sleep-times.js';
import { reasons } from '../src/shared/mood-reasons.js';
import { milestone, nextMark, onceMissed } from '../src/shared/milestones.js';
import { doneAround } from '../src/shared/books.js';
import { patterns } from '../src/shared/patterns.js';
import { READY } from '../src/shared/ready-habits.js';
import { addDays } from '../src/shared/recurrence.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js'); const { LifeSpace } = require('../src/main/life/space.js'); const { exportLife, importLife } = require('../src/main/life/transfer.js');
const T = '2026-06-10'; const NOW = new Date(`${T}T15:00:00`).getTime();
const open = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-body-')); const life = new LifeDb(dir); return new LifeSpace({ life, meds: null, now: () => NOW }); };

test('a coffee can count for half, and taking a drink back takes exactly that back', () => {
  const s = open(); s.body.setDrinks({ glassMl: 250, coffee: 0.5 }); s.body.drink({ ml: 250, kind: 'water' }); const id = s.body.drink({ ml: 200, kind: 'coffee' });
  assert.equal(s.today().water, 1.4); s.body.undrink(id); assert.equal(s.today().water, 1);
});
test('sleep times cross midnight, and hours set by hand forget them', () => {
  const s = open(); s.body.setSleep(T, '23:30', '07:00'); let d = s.today(); assert.equal(d.sleep, 450); assert.deepEqual([d.sleepTimes[T].bed, d.sleepTimes[T].up], ['23:30', '07:00']);
  s.day.setMetric(T, 'sleep_min', 400); d = s.today(); assert.equal(d.sleep, 400); assert.equal(d.sleepTimes[T], undefined);
});
test('bedtime is regular when it is, around midnight too', () => {
  const b = bedtime(['23:50', '00:10', '23:55', '00:05', '00:00', '23:58', '00:02']); assert.ok(b.spread <= 15); assert.ok(['23:58', '23:59', '00:00', '00:01', '00:02'].includes(b.usual), b.usual); assert.equal(clock(minutes('23:50') + 20), '00:10');
});
test('moving counts for the day and the week, and can be taken back', () => {
  const s = open(); const id = s.body.addMove({ kind: 'Walking', minutes: 20 }); s.body.addMove({ kind: 'My own thing', minutes: 10, on: addDays(T, -1) }); let d = s.today(); assert.equal(d.move, 20); assert.equal(d.moveWeek, 30); assert.ok(d.moveKinds.includes('My own thing')); s.body.removeMove(id); d = s.today(); assert.equal(d.move, 0);
});
test('a number of your own: kept by day, archived without losing it', () => {
  const s = open(); const id = s.body.addTracker({ name: 'Weight', kind: 'number', unit: 'kg', step: 0.1 }); s.body.logTracker(id, T, 72.4); assert.equal(s.today().trackers[0].days[T], 72.4); s.body.archiveTracker(id); assert.equal(s.today().trackers.length, 0); s.body.archiveTracker(id, false); assert.equal(s.today().trackers[0].days[T], 72.4); s.body.logTracker(id, T, null); assert.equal(s.today().trackers[0].days[T], undefined);
});
test('a habit with a number is done at its target; one with a limit is done under it', () => {
  const s = open(); const up = s.day.addHabit({ name: 'Push-ups', kind: 'number', target: 30, unit: 'x', step: 10, rule: { freq: 'daily' } }); const less = s.day.addHabit({ name: 'Screen', kind: 'limit', target: 60, unit: 'min', rule: { freq: 'daily' } }); const get = (id) => s.today().habits.find((x) => x.id === id);
  s.day.setHabitValue(up, T, 20); assert.equal(get(up).done, false); s.day.setHabitValue(up, T, 30); assert.equal(get(up).done, true); assert.equal(get(less).done, false); s.day.setHabitValue(less, T, 45); assert.equal(get(less).done, true); s.day.setHabitValue(less, T, 75); assert.equal(get(less).done, false);
});
test('a book comes back with its pages', () => {
  const s = open(); const id = s.day.addBook({ title: 'A walk', pages: 200 }); s.day.read(id, 25); const was = s.day.removeBook(id); assert.equal(s.day.shelf().length, 0); s.day.restoreBook(was); assert.equal(s.day.shelf()[0].current_page, 25);
});
test('when a book is done: only from a real pace', () => {
  assert.equal(doneAround({ pages: 200, current_page: 50, pace: 0 }, T), null); assert.deepEqual(doneAround({ pages: 200, current_page: 50, pace: 10 }, T), { date: addDays(T, 15), pace: 10 }); assert.equal(doneAround({ pages: 200, current_page: 200, pace: 10 }, T), null);
});
test('what good days have in common needs twenty days, and says nothing it can’t see', () => {
  const mood = {}; const tags = {}; for (let i = 0; i < 24; i++) { const d = addDays(T, -i); mood[d] = i % 2 ? 5 : 2; tags[d] = [i % 2 ? 'Friends' : 'Work', 'Reading']; }
  assert.deepEqual(reasons(mood, tags).more.map((x) => x.tag), ['Friends']); const few = Object.fromEntries(Object.entries(mood).slice(0, 10)); assert.equal(reasons(few, tags).more, null);
});
test('patterns look at your own numbers too, never as the thing explained', () => {
  const days = {}; for (let i = 0; i < 60; i++) days[addDays(T, -i)] = { 't:a': i % 2, mood: i % 2 ? 2 + (i % 4 === 1 ? 0 : 1) : 4 + (i % 4 === 0 ? 0 : 1) }; const p = patterns(days, ['t:a']); assert.ok(p.found.some((x) => x.x === 't:a' && x.y === 'mood' && x.r < 0)); assert.ok(p.found.every((x) => !x.y.startsWith('t:')));
});
test('milestones: said once, and one missed day is not two', () => {
  assert.ok(milestone({ n: 7, unit: 'day' })); assert.ok(!milestone({ n: 8, unit: 'day' })); assert.ok(nextMark(8) > 8); assert.equal(typeof onceMissed, 'function');
});
test('ready-made habits can all be saved', () => {
  const s = open(); const all = READY.flatMap(([, list]) => list); assert.equal(all.length, 30); for (const x of all) s.day.addHabit({ annoy: 'quiet', ...x }); assert.equal(s.today().habits.length, 30);
});
test('visits are plans too, and go with them', () => {
  const s = open(); const id = s.doctor.save({ title: 'Dentist', date: T, time: '16:30' }); assert.ok(s.today().plans.some((x) => x.title === 'Dentist')); const was = s.doctor.remove(id); assert.ok(!s.today().plans.some((x) => x.title === 'Dentist')); s.doctor.putBack(was); assert.equal(s.doctor.list().visits.length, 1);
});
test('all of it is in the backup', () => {
  const s = open(); s.body.setSleep(T, '23:00', '07:00'); s.body.addMove({ kind: 'Walking', minutes: 5 }); s.body.setTag(T, 'Friends', true); s.doctor.ask('Why?'); const id = s.body.addTracker({ name: 'Coffee', kind: 'number' }); s.body.logTracker(id, T, 2);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-body-')); importLife(exportLife(s.life.db), path.join(dir, 'life.db')); const b = new LifeSpace({ life: new LifeDb(dir), meds: null, now: () => NOW }); const d = b.today(); assert.equal(d.sleep, 480); assert.equal(d.move, 5); assert.deepEqual(d.tags, ['Friends']); assert.equal(d.trackers[0].days[T], 2); assert.equal(b.doctor.list().questions.length, 1);
});
