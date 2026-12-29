// 3.5: to-dos that carry weight, lists used again, planning a week, number goals, a board, rounds, the month.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { planForMe, overlay, gaps } from '../src/shared/plan-for-me.js';
import { aisleOf, byAisle } from '../src/shared/aisles.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js');
const { LifeSpace } = require('../src/main/life/space.js');
const { exportLife, importLife } = require('../src/main/life/transfer.js');
const at = (s) => new Date(s).getTime();
function make(when = '2026-11-04T09:00') { const clock = { t: at(when) }; const db = new LifeDb(fs.mkdtempSync(path.join(os.tmpdir(), 'plan-'))); return { clock, db, s: new LifeSpace({ life: db, now: () => clock.t }) }; } // a Wednesday

test('a to-do keeps its list, steps, priority and length when it gets a day and when it loses it', () => {
  const { s } = make(); const home = s.todos.saveList({ name: 'Home', colour: 'green' }); const id = s.day.addToList('Fix the shelf');
  s.todos.setMore('item', id, { list: home, priority: 2, minutes: 40 }); s.todos.addStep('item', id, 'Buy screws');
  const a = s.todos.turn({ kind: 'item', id }, { title: 'Fix the shelf', date: '2026-11-06', time: '10:00' }); const m = s.todos.more('plan', a.ref.id);
  assert.equal(m.list, home); assert.equal(m.priority, 2); assert.equal(m.steps[0].text, 'Buy screws'); assert.equal(s.todo().week[0].id, a.ref.id);
  const b = s.todos.turn({ kind: 'plan', id: a.ref.id, date: '2026-11-06' }, { title: 'Fix the shelf', sendTo: null, minutes: 40 }); assert.equal(s.todos.more('item', b.ref.id).minutes, 40); assert.equal(s.todos.more('item', b.ref.id).steps.length, 1);
  s.todos.undo(b.undo); assert.equal(s.todo().week.length, 1); assert.equal(s.todo().someday.length, 0); assert.equal(s.todos.more('plan', a.ref.id).steps.length, 1);
  s.todos.undo(a.undo); assert.equal(s.todo().someday[0].text, 'Fix the shelf'); assert.equal(s.todos.more('item', id).steps.length, 1);
  assert.throws(() => s.todos.undo(a.undo), /already/);
});

test('several at once move together, and one Undo brings them all back', () => {
  const { s } = make(); const a = s.day.addToList('One'); const p = s.plans.create({ title: 'Two', date: '2026-11-04' }); const r = s.plans.create({ title: 'Every day', date: '2026-11-04', rule: { freq: 'daily', every: 1 } });
  const refs = [{ kind: 'item', id: a }, { kind: 'plan', id: p, date: '2026-11-04' }, { kind: 'plan', id: r, date: '2026-11-04' }];
  const x = s.todos.apply(refs, 'someday'); assert.equal(x.kept, 1); assert.deepEqual(s.todo().someday.map((i) => i.text).sort(), ['One', 'Two']);
  s.todos.undo(x.undo); assert.equal(s.todo().someday.length, 1); assert.equal(s.todo().today.length, 2);
  const d = s.todos.apply(refs, 'done', true); assert.ok(s.todo().today.every((q) => q.doneAt)); s.todos.undo(d.undo); assert.ok(s.todo().today.every((q) => !q.doneAt));
  const u = s.todos.apply([refs[0]], 'priority', 3); s.todos.setMore('item', a, { priority: 1 }); assert.throws(() => s.todos.undo(u.undo), /changed since/);
  assert.throws(() => s.todos.apply(refs, 'nonsense'), /can’t be done/); assert.equal(s.todo().someday.length, 1);
});

test('a list you archived lets go of its to-dos, and gets them back', () => {
  const { s } = make(); const l = s.todos.saveList({ name: 'Work', colour: 'nope' }); const id = s.day.addToList('Mail'); s.todos.setMore('item', id, { list: l });
  assert.equal(s.todos.lists()[0].colour, null); s.todos.archiveList(l); assert.equal(s.todos.more('item', id).list, null); s.todos.archiveList(l, false); assert.equal(s.todos.more('item', id).list, l);
});

test('a list used again starts fresh, keeps what was, and knows what is bought often', () => {
  const { s, clock } = make(); const id = s.again.save({ name: 'Weekly shop', shop: true, items: ['Milk', 'Bread', ' '] });
  for (let i = 0; i < 2; i++) { const r = s.again.start(id); assert.equal(s.again.start(id), r); assert.ok(s.again.page()[0].open.items.every((x) => !x.done)); s.again.tick(r, 0, true); s.again.add(r, 'Lemons'); s.again.add(r, 'lemons'); s.again.tick(r, 2, true); clock.t += 86400000; s.again.finish(r); }
  const [l] = s.again.page(); assert.equal(l.items.length, 2); assert.equal(l.past.length, 2); assert.deepEqual(l.past[0].done, 2); assert.deepEqual(l.often.map((x) => x.text), ['Lemons']);
  const r = s.again.start(id); s.again.add(r, 'Tea', { keep: true }); const gone = s.again.drop(r); s.again.restore(gone); assert.equal(s.again.page()[0].open.items.length, 3); assert.equal(s.again.page()[0].items.length, 3);
});

test('aisles', () => {
  assert.equal(aisleOf('2 oat milks'), 'Dairy and eggs'); assert.equal(aisleOf('Peanut butter'), 'Pantry'); assert.equal(aisleOf('tomatoes'), 'Fruit and vegetables'); assert.equal(aisleOf('A gift for Ana'), 'Everything else'); assert.equal(aisleOf('ice cream'), 'Frozen');
  assert.deepEqual(byAisle([{ text: 'Soap' }, { text: 'Bread' }, { text: 'Apples' }]).map(([n]) => n), ['Fruit and vegetables', 'Bakery', 'Household']);
});

test('Plan it for me: priority first, no clash, half of the free time stays free', () => {
  assert.deepEqual(gaps([[600, 660], [640, 700]], 480, 900), [[480, 600], [700, 900]]);
  const days = [{ date: '2026-11-04', busy: [[600, 720]] }, { date: '2026-11-05', busy: [] }, { date: '2026-11-06', busy: [], off: true }];
  const items = [{ key: 'a', title: 'Small', minutes: 15 }, { key: 'b', title: 'Big', minutes: 120 }, { key: 'c', title: 'First', minutes: 60, priority: 3 }, { key: 'd', title: 'No length' }, { key: 'e', title: 'Endless', minutes: 600 }];
  const r = planForMe(items, days, { now: { date: '2026-11-04', time: '09:00' } }); const of = (k) => r.plan.find((x) => x.key === k);
  assert.equal(of('c').date, '2026-11-04'); assert.equal(of('d').guessed, true); assert.deepEqual(r.left.map((x) => x.key), ['e']); assert.ok(r.plan.every((x) => x.date !== '2026-11-06'));
  const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); for (const x of r.plan) for (const y of r.plan) if (x !== y && x.date === y.date) assert.ok(m(x.time) + x.minutes <= m(y.time) || m(y.time) + y.minutes <= m(x.time));
  for (const x of r.plan.filter((q) => q.date === '2026-11-04')) assert.ok(m(x.time) >= 550 && (m(x.time) + x.minutes <= 600 || m(x.time) >= 720));
  const same = JSON.stringify(planForMe(items, days, { now: { date: '2026-11-04', time: '09:00' } })); assert.equal(JSON.stringify(r), same); // no luck in it
});

test('planning a week for real, and one Undo', () => {
  const { s } = make(); const a = s.day.addToList('Write the report'); s.todos.setMore('item', a, { minutes: 90, priority: 2 }); s.plans.create({ title: 'Clean', date: '2026-11-05' }); s.plans.create({ title: 'Dentist', date: '2026-11-04', time: '10:00', durationMin: 60 });
  const r = s.planForMe('2026-11-04'); assert.equal(r.plan.length, 2); assert.equal(r.plan.find((x) => x.title === 'Clean').date, '2026-11-05'); assert.equal(s.week('2026-11-02').plans.filter((p) => p.time).length, 1);
  const n = s.todos.place(r.plan.map((x) => { const [kind, id, date] = x.key.split(':'); return { ref: { kind, id, date }, date: x.date, time: x.time, minutes: x.minutes }; }));
  const w = s.week('2026-11-02').plans; assert.equal(w.filter((p) => p.time).length, 3); assert.equal(s.todo().someday.length, 0); s.todos.undo(n); assert.equal(s.week('2026-11-02').plans.filter((p) => p.time).length, 1); assert.equal(s.todo().someday.length, 1);
});

test('a normal week is laid over an empty one once', () => {
  const { s } = make('2026-11-02T06:00'); s.plans.create({ title: 'Gym', date: '2026-11-03', time: '18:00', durationMin: 60 }); s.plans.create({ title: 'Course', date: '2026-11-05', time: '19:00' }); assert.equal(s.keepNormal('2026-11-02').n, 2);
  s.plans.create({ title: 'Dinner', date: '2026-11-10', time: '18:30' }); const r = s.layNormal('2026-11-09'); assert.deepEqual([r.n, r.clash], [1, 1]); assert.equal(s.layNormal('2026-11-09').n, 0); s.todos.undo(r.undo); assert.equal(s.layNormal('2026-11-09').n, 1);
  assert.deepEqual(overlay([{ weekday: 1, title: 'x', time: '08:00' }], '2026-11-02', [], '2026-11-04').add, []);
});

test('a number goal fills from what you do', () => {
  const { s } = make(); const g = s.day.saveGoal(2026, { title: 'Read more' }) || s.day.year(2026).goals[0].id; const id = s.day.year(2026).goals[0].id; assert.ok(g);
  s.goals.setNumber(id, { target: 500, unit: 'km', source: 'hand' }); s.goals.addNumber(id, 12.5); const n = s.goals.addNumber(id, 7.5, '2026-11-01'); let x = s.goals.path(id).number; assert.equal(x.now, 20); assert.equal(x.points.length, 2); const r = s.goals.removeNumber(n); assert.equal(s.goals.number(id).now, 12.5); assert.ok(r);
  s.goals.setNumber(id, { target: 300, unit: 'min', source: 'move' }); s.day.setMetric('2026-11-03', 'move_min', 45); assert.equal(s.goals.number(id).now, 45);
  s.goals.setNumber(id, { target: 24, unit: 'books', source: 'books', start: 3 }); assert.equal(s.goals.number(id).now, 3); for (const [k] of s.goals.sources()) { s.goals.setNumber(id, { target: 9, source: k }); s.goals.number(id); }
  assert.throws(() => s.goals.setNumber(id, { target: 'x' }), /Which number/); s.goals.setNumber(id, null); assert.equal(s.goals.number(id), null);
});

test('the board of a project', () => {
  const { s } = make(); const p = s.projects.fromTemplate({ title: 'Move', tasks: ['A', 'B', 'C', ''] }); const ids = s.projects.tasks(p).map((t) => t.id); assert.equal(ids.length, 3);
  s.projects.moveTask(ids[2], 'doing', ids[0]); let t = s.projects.tasks(p); assert.deepEqual(t.map((x) => x.title), ['C', 'A', 'B']); assert.equal(t[0].doing, true); s.projects.moveTask(ids[2], 'done'); t = s.projects.tasks(p); assert.equal(t[2].done, true); assert.equal(t[2].doing, false); s.projects.moveTask(ids[2], 'todo'); assert.equal(s.projects.tasks(p)[2].done, false);
});

test('rounds: work is saved, breaks are not, and the last round ends it', () => {
  const { s, clock } = make(); s.focus.setRounds({ work: 25, rest: 5, n: 2 }); s.focus.start({ title: 'Essay', plannedMin: 25, rounds: 2 }); clock.t += 25 * 60000; let c = s.focus.next(); assert.equal(c.rest, true); assert.equal(c.plannedMin, 5); assert.equal(s.focus.page().sessions.length, 1);
  s.focus.switchTo({ title: 'Mail' }); clock.t += 5 * 60000; c = s.focus.next(); assert.equal(c.round, 2); assert.equal(c.title, 'Mail'); assert.equal(c.plannedMin, 25); clock.t += 25 * 60000; assert.equal(s.focus.next(), null); const page = s.focus.page(); assert.equal(page.sessions.length, 2); assert.equal(page.current, null); assert.equal(page.hours.reduce((a, b) => a + b, 0), 50); assert.equal(page.what[0].min, 25);
  s.focus.start({ title: 'x', plannedMin: 25, rounds: 2 }); clock.t += 25 * 60000; s.focus.next(); assert.equal(s.focus.finish({ done: false }), null); assert.equal(s.focus.page().sessions.length, 3);
});

test('a note with a colour, a folder and a picture', () => {
  const { s } = make(); const id = s.notes.create({ title: 'Soup', body: 'Leek ![pot](pic:abc-1) and more' }); s.notes.look(id, { colour: 'green', folder: 'Recipes' }); const [n] = s.notes.list(); assert.deepEqual([n.colour, n.folder, n.picture, n.preview], ['green', 'Recipes', 'abc-1', 'Leek and more']); assert.deepEqual(s.notes.folders(), [{ folder: 'Recipes', n: 1 }]);
  const gone = s.notes.remove(id); assert.equal(s.notes.folders().length, 0); s.notes.restore(gone); assert.equal(s.notes.list()[0].folder, 'Recipes'); s.notes.renameFolder('Recipes', 'Food'); assert.equal(s.notes.folders()[0].folder, 'Food'); s.notes.look(id, { colour: 'red;x', folder: '' }); assert.equal(s.notes.list()[0].colour, null);
});

test('the month in review, and when it is offered', () => {
  const { s, clock } = make('2026-11-20T09:00'); for (const d of ['10', '11', '12', '14']) { const p = s.plans.create({ title: `P${d}`, date: `2026-11-${d}` }); s.plans.setDone(p, `2026-11-${d}`); } s.focus.start({ title: 'Essay' }); clock.t += 30 * 60000; s.focus.finish();
  clock.t = at('2026-12-01T08:00'); assert.equal(s.monthDue(), '2026-11'); const m = s.monthReview(); assert.equal(m.month, '2026-11'); assert.equal(m.longest.n, 3); assert.equal(m.focus.hour, 9); assert.equal(m.focus.min, 30); s.saveMonth('2026-11', 'Earlier to bed'); assert.equal(s.monthDue(), null); assert.equal(s.monthReview('2026-12').lastChange.change, 'Earlier to bed'); clock.t = at('2026-12-09T08:00'); assert.equal(s.monthDue(), null);
  assert.doesNotMatch(JSON.stringify(m), /medicine|dose/i);
});

test('the new pages read, and the new tables travel with an export', () => {
  const { s, db } = make(); const l = s.todos.saveList({ name: 'Work', colour: 'blue' }); const i = s.day.addToList('Mail'); s.todos.setMore('item', i, { list: l }); s.todos.addStep('item', i, 'Open it'); s.again.save({ name: 'Trip', items: ['Socks'] });
  const d = s.dayPage('2026-11-04'); assert.equal(d.date, '2026-11-04'); assert.equal(d.loose.length, 1); assert.ok(s.calendar('2026-11').some); assert.equal(s.today().lists.length, 1);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-')); importLife(JSON.parse(JSON.stringify(exportLife(db.db))), path.join(dir, 'life.db')); const b = { s: new LifeSpace({ life: new LifeDb(dir), now: () => at('2026-11-04T09:00') }) }; assert.equal(b.s.todos.more('item', i).list, l); assert.equal(b.s.again.page()[0].name, 'Trip');
});

test('notes read pictures and tables, and sounds are made without a click at the seam', async () => {
  const { blocks } = await import('../src/shared/markdown.js'); const b = blocks('Soup\n![pot](pic:abc-1)\n| For | Time |\n| --- | --- |\n| 2 | 30 min |\nafter\n| no table |');
  assert.deepEqual(b.map((x) => x.t), ['p', 'pic', 'table', 'p']); assert.equal(b[1].id, 'abc-1'); assert.deepEqual(b[2].head, ['For', 'Time']); assert.deepEqual(b[2].rows, [['2', '30 min']]); assert.equal(blocks('![x](https://a.example/b.png)')[0].t, 'p');
  const { loop } = await import('../src/renderer/ui/ambient.js'); for (const kind of ['rain', 'waves', 'brown', 'fire']) { const x = loop(kind, 1, 8000); let top = 0; let sum = 0; for (const v of x) { top = Math.max(top, Math.abs(v)); sum += v * v; } assert.ok(top > 0.6 && top <= 0.71, kind); assert.ok(sum > 0); if (kind === 'brown') assert.ok(Math.abs(x[0] - x.at(-1)) < 0.2, 'the end meets the start'); }
});
