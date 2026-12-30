// 3.1: a simpler Forty. To-do, the evening check, the three looks at the day, and how well you slept.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js'); const { LifeSpace } = require('../src/main/life/space.js');
const { nagButtons } = await import('../src/shared/nag-words.js');
const T = (d, h, m = 0) => new Date(2026, 5, d, h, m).getTime(); const D = (d) => `2026-06-${String(d).padStart(2, '0')}`; // June 8th 2026 is a Monday
function open(t, at = T(10, 7, 30), opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'simple-')); const life = new LifeDb(dir, opts); t.after(() => { try { life.close(); } catch { /* closed in the test */ } }); const clock = { t: at };
  return Object.assign(new LifeSpace({ life, meds: null, now: () => clock.t }), { clock, dir });
}
const titles = (s) => s.tick({}).map((x) => x.title);

test('To-do sorts by when, and shows a repeating plan once', (t) => {
  const s = open(t); const add = (title, date, more) => s.addPlan({ title, date, ...more });
  add('Bank', D(10)); add('Dentist', D(12), { time: '09:00' }); add('Trip', D(20)); add('Bins', D(9), { rule: { freq: 'weekly', every: 1 } }); add('Old one', D(9));
  s.day.addToList('Lamp', { sendTo: s.weekEnd() }); s.day.addToList('Photos'); s.addHabit({ name: 'Stretch' });
  const d = s.todo(); const n = (xs) => xs.map((x) => x.title || x.text || x.name);
  assert.deepEqual([d.weekEnd, d.nextWeek], [D(14), false]);
  assert.deepEqual([n(d.today), n(d.week), n(d.sentWeek), n(d.later), n(d.someday), n(d.left), n(d.habits)], [['Bank'], ['Dentist'], ['Lamp'], ['Bins', 'Trip'], ['Photos'], ['Old one'], ['Stretch']]);
});

test('“this week” shows on Today by Sunday, and goes back to Someday after that', (t) => {
  const s = open(t); s.day.addToList('Lamp', { sendTo: s.weekEnd() });
  assert.equal(s.today().sent.length, 0); s.clock.t = T(14, 9); assert.deepEqual(s.today().sent.map((x) => x.text), ['Lamp']); assert.deepEqual([s.weekEnd(), s.todo().nextWeek], [D(21), true]);
  s.clock.t = T(15, 9); assert.deepEqual(s.todo().someday.map((x) => x.text), ['Lamp']);
});

test('the evening check: done, tomorrow, another day, drop, and dropping can be taken back', (t) => {
  const s = open(t, T(10, 21)); const id = Object.fromEntries(['A', 'B', 'C', 'E'].map((x) => [x, s.addPlan({ title: x, date: D(10) })])); const item = s.day.addToList('F', { sendTo: D(10) }); const moved = s.day.addToList('G', { sendTo: D(10) }); const h = s.addHabit({ name: 'Read' });
  const p = s.closePage(); assert.deepEqual([p.plans.length, p.sent.length, p.habits.map((x) => x.name)], [4, 2, ['Read']]);
  const what = { A: { what: 'done' }, B: { what: 'tomorrow' }, C: { what: 'day', to: D(15) }, E: { what: 'drop' } };
  const r = s.evening({ date: D(10), plans: p.plans.map((x) => ({ id: x.id, date: x.date, ...what[x.title] })), sent: [{ id: item, what: 'drop' }, { id: moved, what: 'tomorrow' }], habits: [h] });
  const on = (d) => s.plans.between(D(d), D(d)).map((x) => x.title); assert.deepEqual([on(10), on(11), on(15)], [['A'], ['B'], ['C']]);
  assert.ok(s.plans.between(D(10), D(10))[0].doneAt); assert.equal(s.day.habits(D(10))[0].done, true); assert.equal(s.today().closed, true); assert.deepEqual(s.day.list().map((x) => [x.text, x.sent_to]), [['G', D(11)]]);
  for (const n of r.undo) s.plans.undo(n); for (const x of r.items) s.day.restoreItem(x);
  assert.ok(s.plans.between(D(10), D(10)).some((x) => x.id === id.E)); assert.ok(s.day.list().some((x) => x.text === 'F'));
});

test('another day in the past, or none at all, means tomorrow', (t) => {
  const s = open(t, T(10, 21)); const a = s.addPlan({ title: 'A', date: D(10) }); const b = s.addPlan({ title: 'B', date: D(10) });
  s.evening({ plans: [{ id: a, date: D(10), what: 'day', to: D(1) }, { id: b, date: D(10), what: 'day', to: 'x' }] }); assert.equal(s.plans.between(D(11), D(11)).length, 2);
});

test('morning, midday and evening: each speaks once, only when there is something to say, and can be turned off', (t) => {
  const s = open(t, T(10, 7, 59)); assert.deepEqual(titles(s), []);
  s.clock.t = T(10, 8, 1); assert.deepEqual(titles(s), ['Good morning']); assert.deepEqual(titles(s), []);
  s.morning.start({}); s.clock.t = T(10, 13, 1); assert.deepEqual(titles(s), [], 'an empty day has nothing left');
  s.addPlan({ title: 'Bank', date: D(10) }); s.addHabit({ name: 'Stretch' }); const [n] = s.tick({}); assert.deepEqual([n.title, n.body], ['2 things left today', 'Bank, Stretch.']);
  assert.deepEqual(s.answerNag(n.key, 'done'), { go: '#/life/today' }); assert.equal(s.waiting().length, 0);
  s.clock.t = T(10, 21, 1); assert.deepEqual(titles(s), ['Evening check']);
  s.setMe({ checkIn: '', midday: '', closeOut: '' }); s.clock.t = T(11, 14); s.addPlan({ title: 'Bank', date: D(11) }); assert.deepEqual(titles(s), []);
});

test('the morning reminder: Start opens it, Not today is a no, and a PC that starts late still asks', (t) => {
  assert.deepEqual(nagButtons('checkin').map(([, w]) => w), ['Start', 'In 30 minutes', 'Not today']);
  const s = open(t, T(10, 14)); const [n] = s.tick({}); assert.equal(n.title, 'Plan the rest of the day'); assert.deepEqual(s.answerNag(n.key, 'done'), { go: '#/life/today?ask=checkin' });
  s.answerNag(n.key, 'no'); assert.equal(s.waiting().length, 0); assert.equal(s.today().checkedIn, true);
});

test('how well you slept is kept next to the hours, and nothing noted before is lost', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'simple-up-')); const steps = [1, 2, 3, 4, 5].map((n) => require(`../src/main/life/migrations/00${n}.js`));
  const old = new LifeDb(dir, { migrations: steps }); for (const [kind, v] of [['water', 5], ['sleep_min', 430], ['move_min', 20], ['mood', 4], ['energy', 2]]) old.db.prepare('INSERT INTO metrics VALUES (?, ?, ?, 1)').run(D(9), kind, v); old.close();
  const life = new LifeDb(dir); t.after(() => life.close()); const s = new LifeSpace({ life, meds: null, now: () => T(10, 9) });
  assert.deepEqual(['water', 'sleep_min', 'move_min', 'mood', 'energy'].map((k) => s.day.metric(D(9), k)), [5, 430, 20, 4, 2]);
  s.day.setMetric(D(10), 'sleep_q', 3); assert.equal(s.today().sleepWell, 3); assert.equal(s.trends(30).days[D(10)].sleep_q, 3); s.day.setMetric(D(10), 'sleep_q', 9); assert.equal(s.day.metric(D(10), 'sleep_q'), 3, 'never more than Well');
});
