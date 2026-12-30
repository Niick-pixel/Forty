// 3.0: answering a reminder from Windows, coming back after days away, and the shorter bar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lifeDb from '../src/main/life/db.js';
import spaceModule from '../src/main/life/space.js';
import medsModule from '../src/main/life/meds.js';
import toastsModule from '../src/main/life/toasts.js';
import storeModule from '../src/main/core/store.js';
import { nagButtons } from '../src/shared/nag-words.js';
import { NAV, OPTIONAL, TODAY, FINE, fine, bestPages } from '../src/shared/look.js';
import { resumePath } from '../src/shared/routes.js';

const D = (d) => `2026-06-${String(d).padStart(2, '0')}`; const T = (d, h, m = 0) => new Date(2026, 5, d, h, m).getTime();
function space(t, start) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-back-')); const life = new lifeDb.LifeDb(dir); t.after(() => life.close());
  const clock = { t: start }; const now = () => clock.t; const meds = new medsModule.Meds({ getLife: () => life, dir, now });
  return Object.assign(new spaceModule.LifeSpace({ life, meds, now }), { clock });
}
/** Stands in for Electron's Notification. */
function desk(s, over = {}) {
  const all = []; const opened = []; const clock = { t: 0 };
  const make = (opts) => { if (opts.id?.length > 64) throw new Error('Windows allows 64 characters'); if (over.broken && opts.actions) throw new Error('no buttons here'); const n = { opts, on: (e, f) => { n[e] = f; }, show() { n.shown = true; }, close() { n.closed = true; } }; all.push(n); return n; };
  const toasts = new toastsModule.Toasts({ make, open: (h) => opened.push(h), direct: true, now: () => clock.t, keys: () => s.nagKeys(), answer: (k, w) => s.answerNag(k, w), takeBack: (n) => { try { return Boolean(s.plans.undo(n)); } catch { return false; } }, ...over });
  const press = (n, word) => { clock.t += 5000; return toasts.press(`type=action&action=${n.opts.actions.findIndex((a) => a.text === word)}&tag=${n.opts.id}`); };
  return { all, opened, toasts, press, last: () => all.at(-1), clock };
}

test('Done, In 30 minutes and Not today, on a plan', (t) => {
  const s = space(t, T(10, 9)); s.setMe({ checkIn: null, midday: null }); const k = desk(s); const mk = (title) => s.addPlan({ title, date: D(10), time: '09:00', annoy: 'nag' });
  const a = mk('Call Sam'); s.tick({}).forEach((n) => k.toasts.remind(n));
  assert.deepEqual(k.last().opts.actions.map((x) => x.text), ['Done', 'In 30 minutes', 'Not today']);
  assert.equal(k.last().opts.timeoutType, 'never', 'a nagging one waits for you');
  assert.match(k.last().opts.id, /^nag\.plan\.[0-9a-f]{32}$/, 'no title in what Windows keeps, and short enough for it');
  k.press(k.last(), 'Done'); assert.ok(s.plans.between(D(10), D(10)).find((p) => p.id === a).doneAt);
  const b = mk('Post office'); const [n] = s.tick({}); k.toasts.remind(n); const old = k.last();
  k.press(old, 'In 30 minutes'); s.clock.t = T(10, 9, 29); assert.equal(s.tick({}).length, 0); s.clock.t = T(10, 9, 31); assert.equal(s.tick({}).length, 1);
  k.press(old, 'Not today'); assert.equal(s.plans.between(D(11), D(11))[0].id, b); assert.equal(k.last().opts.title, 'Moved to tomorrow: Post office');
  k.press(k.last(), 'Undo'); assert.equal(s.plans.between(D(10), D(10)).filter((p) => p.id === b).length, 1); assert.match(k.last().opts.title, /back where it was/);
  s.removePlan(b, D(10), 'all'); k.press(old, 'Done'); assert.match(k.last().opts.title, /already over/);
});

test('Not today skips one day of a repeating plan, and a habit isn’t ticked', (t) => {
  const s = space(t, T(10, 9)); const p = s.addPlan({ title: 'Stretch', date: D(8), time: '09:00', annoy: 'nudge', rule: { freq: 'daily' } });
  const h = s.addHabit({ name: 'Read', annoy: 'nag', remindAt: '09:00' });
  const [x, y] = ['plan', 'habit'].map((kind) => s.tick.call(s, {}).concat(s.waiting()).find((n) => n.done[0] === kind));
  assert.match(s.answerNag(x.key, 'no').say, /^Skipped today/);
  assert.deepEqual([9, 10, 11].map((d) => s.plans.between(D(d), D(d)).some((q) => q.id === p)), [true, false, true]);
  s.answerNag(y.key, 'no'); s.clock.t = T(10, 20); assert.equal(s.tick({}).filter((n) => n.done[0] === 'habit').length, 0);
  assert.equal(s.day.habits(D(10)).find((q) => q.id === h).done, false);
  s.clock.t = T(11, 9, 1); assert.equal(s.tick({}).filter((n) => n.done[0] === 'habit').length, 1, 'tomorrow it asks again');
});

test('one press counts once, an old one changes nothing, and what’s done leaves the screen', (t) => {
  const s = space(t, T(10, 15)); const k = desk(s); s.setMe({ waterLevel: 'nag' });
  k.toasts.remind(s.tick({})[0]); const n = k.last(); const args = `type=action&action=0&tag=${n.opts.id}`;
  k.toasts.press(args); k.toasts.press(args); assert.equal(s.day.metric(D(10), 'water'), 1);
  s.clock.t = T(11, 15); k.clock.t += 9e6; k.toasts.press(args); assert.equal(s.day.metric(D(11), 'water'), null, 'yesterday’s button isn’t today’s glass');
  const w = s.tick({})[0]; k.toasts.remind(w); const m = k.last(); k.toasts.keep(s.waiting().map((x) => x.key)); assert.ok(!m.closed);
  s.day.setMetric(D(11), 'water', 8); k.toasts.keep(s.waiting().map((x) => x.key)); assert.ok(m.closed);
  for (const odd of ['', 'type=click&tag=x', 'type=action&action=9&tag=' + m.opts.id, 'type=action&action=0&tag=%%%', null]) assert.equal(k.toasts.press(odd), false);
});

test('every kind of reminder has an id Windows takes, and none is lost when buttons aren’t possible', (t) => {
  const s = space(t, T(10, 21, 5)); const k = desk(s); s.addPlan({ title: 'Walk', date: D(10), time: '21:00', annoy: 'nag' }); s.addHabit({ name: 'Read', annoy: 'nag', remindAt: '09:00' });
  for (const key of [...s.nagKeys(), 'review|2026-06-08', `date:${'x'.repeat(36)}|${D(10)}`]) assert.ok(toastsModule.toId('nag', key).length <= 64, key);
  const said = s.tick({}); said.forEach((n) => k.toasts.remind(n)); assert.ok(said.length >= 3); assert.equal(k.all.filter((n) => n.shown && n.opts.actions.length).length, said.length);
  const poor = desk(s, { broken: true }); poor.toasts.remind(said[0]); assert.deepEqual([poor.last().shown, poor.last().opts.title], [true, said[0].title]);
});

test('Plan it and Start open their page; medicine has no buttons', (t) => {
  const s = space(t, T(10, 21, 5)); s.addPlan({ title: 'Walk', date: D(10) }); const c = s.tick({}).find((n) => n.done[0] === 'close');
  assert.equal(s.answerNag(c.key, 'done').go, '#/life/today?ask=tomorrow'); assert.equal(resumePath('/life/today?ask=tomorrow'), '/life/today');
  assert.deepEqual(nagButtons('medicine'), []); assert.deepEqual(nagButtons('dose'), []);
});

function away(t) { // used daily until the 3rd, back on the 10th at 15:00
  const s = space(t, T(1, 9)); const h = s.day.addHabit({ name: 'Stretch' }); const ids = {};
  for (let d = 1; d <= 3; d++) { s.clock.t = T(d, 9); s.day.setHabit(h, D(d), true); }
  for (const [title, d, time] of [['Old one', 2, null], ['Call Sam', 4, '09:00'], ['Post office', 5, '18:00'], ['Tidy up', 6, null], ['Bank', 8, null]]) ids[title] = s.addPlan({ title, date: D(d), time, ...(time === '09:00' && { annoy: 'never' }) });
  s.addPlan({ title: 'Gym', date: D(1), rule: { freq: 'daily' } }); s.clock.t = T(10, 15); return { s, h, ids };
}

test('back after days away: up to three come along, the rest stays where it was', (t) => {
  const { s, h, ids } = away(t); const b = s.today().back;
  assert.deepEqual([b.days, b.open.map((p) => p.title), b.runs], [6, ['Bank', 'Tidy up', 'Post office', 'Call Sam', 'Old one'], ['Stretch']]);
  assert.equal(s.today().forgotten, null, 'one card at a time');
  assert.deepEqual(s.back.answer({ keep: [ids.Bank, ids['Call Sam'], ids['Post office'], ids['Tidy up']], off: true }), { kept: 3, rest: 2 });
  const now = s.plans.between(D(10), D(10)); const of = (x) => now.find((p) => p.title === x);
  assert.deepEqual([of('Post office').time, of('Post office').postponed, of('Bank').time], ['18:00', 0, null]);
  assert.equal(s.today().back, null); assert.deepEqual(s.today().left, []); assert.deepEqual(s.morning.page().left, []);
  assert.equal(s.plans.between(D(4), D(4)).filter((p) => p.title === 'Call Sam').length, 1, 'let go isn’t deleted');
  s.day.setHabit(h, D(10), true); assert.equal(s.day.habits(D(10))[0].run.n, 4); s.day.setHabit(h, D(10), false);
  s.back.undo(); assert.equal(s.today().back.open.length, 5); assert.equal(s.day.daysOff().length, 0);
});

test('an alarm whose hour has passed comes along without it, so nothing rings', (t) => {
  const { s, ids } = away(t); s.back.answer({ keep: [ids['Call Sam']] }); const p = s.plans.between(D(10), D(10)).find((x) => x.id === ids['Call Sam']);
  assert.deepEqual([p.time, p.annoy], [null, 'quiet']);
});

test('it stays quiet when you were only away for two days, are new, or already answered', (t) => {
  const { s } = away(t); s.clock.t = T(6, 9); assert.equal(s.today().back, null); s.clock.t = T(10, 15); s.back.answer({}); s.clock.t = T(12, 9); assert.equal(s.today().back, null);
  assert.equal(space(t, T(10, 9)).today().back, null);
});

test('six pages after the update, whatever version you come from; Goals and Focus stay on once you switch them on', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-bar-')); const file = path.join(dir, 'settings.json'); const on = (st) => st.get().nav.life.filter((n) => !n.off).map((n) => n.id);
  const open = (x) => { fs.writeFileSync(file, JSON.stringify(x)); return new storeModule.Store(dir); }; const six = NAV.life.filter((id) => !OPTIONAL.includes(id)); assert.equal(six.length, 6);
  const page = (ids, off = []) => ids.map((id) => ({ id })).concat(off.map((id) => ({ id, off: true }))); const all = ['home', 'today', 'todo', 'plan', 'habits', 'body', 'year', 'focus', 'notes', 'meds'];
  const cases = {
    2.6: { nav: { life: page(['calendar', 'home', 'today', 'week', 'focus', 'year', 'maps', 'notes', 'meds', 'me']) } },
    '3.0': { bar: 3, nav: { life: page(['today', 'plan', 'year', 'notes'], ['home', 'todo', 'focus', 'projects', 'cards', 'meds', 'me']) } },
    3.1: { bar: 4, nav: { life: page(['today', 'todo', 'plan', 'me', 'meds'], ['home', 'focus', 'projects', 'year', 'notes', 'cards']) } },
    '4.0': { bar: 5, nav: { life: page(all) } },
  };
  for (const [v, had] of Object.entries(cases)) {
    let st = open({ welcomed: true, theme: 'day', openOn: 'home', ...had });
    assert.deepEqual(on(st).sort(), [...six].sort(), v); assert.deepEqual([st.get().openOn, st.get().theme], ['today', 'day'], v);
    st.set({ nav: { ...st.get().nav, life: st.get().nav.life.map((n) => (n.id === 'year' ? { id: 'year' } : n)) } }); st = new storeModule.Store(dir); assert.ok(on(st).includes('year'), `${v}: your choice stays`);
  }
  const own = open({ welcomed: true, bar: 5, nav: { life: page(['meds', 'today', 'todo', 'habits'], ['home', 'plan', 'body', 'year', 'focus', 'notes']) } }); assert.deepEqual(on(own), ['meds', 'today', 'habits', 'plan'], 'your order and what you hid; To-do lives in Plan, so Plan is there');
  assert.deepEqual(on(new storeModule.Store(null)), six);
});

test('pages without bare corners: every page of cards is full, in every window', () => {
  for (const room of [430, 520, 600, 700, 800, 900, 1200]) for (const cards of [TODAY, TODAY.slice(0, 9), TODAY.slice(3, 5), [{ id: 'a', w: 5, h: 4 }]]) {
    const pages = bestPages(cards.map((c) => ({ ...c, w: fine(c.w) })), room, { cols: FINE }); assert.equal(pages.flatMap((p) => p.cards).length, cards.length);
    for (const p of pages) { const cell = new Set(); for (const c of p.cards) for (let x = c.x; x < c.x + c.w; x++) for (let y = c.y; y < c.y + c.h; y++) { const k = `${x},${y}`; assert.ok(!cell.has(k), 'cards never overlap'); assert.ok(x >= 0 && x < FINE && y >= 0 && y < p.rows); cell.add(k); } assert.ok(cell.size / (FINE * p.rows) > 0.9, `${room}: ${cell.size / (FINE * p.rows)}`); }
  }
});

test('what you removed comes back for 30 days, habits show their days, and the evening picks tomorrow’s three', (t) => {
  const s = space(t, T(10, 21)); const h = s.day.addHabit({ name: 'Stretch', rule: { freq: 'daily' } }); s.day.setHabit(h, D(9), true); s.day.setHabit(h, D(10), true);
  assert.deepEqual(s.day.habitDays(42)[h].days, [D(9), D(10)]); s.day.archiveHabit(h, true); assert.deepEqual(s.removed().habits.map((x) => x.name), ['Stretch']);
  s.day.archiveHabit(h, false); assert.equal(s.removed().habits.length, 0); assert.deepEqual(s.day.habitDays(42)[h].days, [D(9), D(10)], 'with its days');
  assert.deepEqual(s.closePage().top, ['', '', '']); s.evening({ top: ['Call the bank', null, null] }); assert.deepEqual(s.day.topThree(D(11)).map((x) => x.text), ['Call the bank', '', '']);
  assert.equal(s.closePage().top[0], 'Call the bank'); s.evening({ top: [null, 'Run', null] }); assert.deepEqual(s.day.topThree(D(11)).map((x) => x.text), ['Call the bank', 'Run', '']);
});

test('the calm start of a dose: one button, one answer, an undo, and it leaves when the alarm takes over', (t) => {
  const s = space(t, T(10, 8)); let waiting = ['sched|2026-06-10 08:00', 'other|2026-06-10 08:00']; const taken = [];
  const k = desk(s, { doses: () => waiting, take: (key) => { taken.push(key); waiting = waiting.filter((x) => x !== key); return { say: 'Taken at 08:01', event: 'e1' }; }, untake: (e) => e === 'e1' });
  const dose = (key, name) => ({ key, name, strength: '10 mg', amount: '1 tablet', instructions: 'with food', local: '2026-06-10 08:00' });
  k.toasts.dose([dose(waiting[0], 'Samplex'), dose(waiting[1], 'Otherex')], 5); const [a, b] = k.all;
  assert.deepEqual([a.opts.title, a.opts.body, a.opts.timeoutType], ['Samplex 10 mg', '1 tablet, with food. Due 08:00. The alarm starts in 5 min.', 'never']); assert.deepEqual(a.opts.actions.map((x) => x.text), ['I took it']); assert.match(a.opts.id, /^dose\.[0-9a-f]{32}$/, 'no medicine in what Windows keeps');
  k.press(a, 'I took it'); k.press(a, 'I took it'); assert.deepEqual(taken, ['sched|2026-06-10 08:00'], 'counted once'); assert.match(k.last().opts.title, /already answered/);
  const undo = k.all.find((n) => n.opts.title === 'Taken at 08:01'); k.press(undo, 'Undo'); assert.match(k.last().opts.title, /Taken back/);
  k.toasts.keepDoses([]); assert.equal(b.closed, true); k.press(b, 'I took it'); assert.equal(taken.length, 2, 'still open in the engine, so it counts'); waiting = []; k.press(b, 'I took it'); assert.equal(taken.length, 2);
});
