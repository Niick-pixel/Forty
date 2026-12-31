// 5.1: the same data on several computers through a folder. Whole "computers" here: a data folder, life.db and Mind's
// objects each, one shared folder, and a clock that can be moved.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Sync } = require('../src/main/core/sync/sync.js'); const { settle, pack, unpack } = require('../src/main/core/sync/folder.js');
const { LifeDb, MIGRATIONS } = require('../src/main/life/db.js'); const { lifePart, describe, LOCAL } = require('../src/main/life/shared.js'); const { mindPart, sum } = require('../src/main/gym/shared.js');
const { LifeSpace } = require('../src/main/life/space.js'); const { Meds } = require('../src/main/life/meds.js'); const { Work } = require('../src/main/work/work.js'); const { AlarmService } = require('../src/main/core/alarms/service.js');
const { Store, DEFAULTS, OF_THIS_PC } = require('../src/main/core/store.js'); const { Stats } = require('../src/main/gym/stats.js'); const { Ratings } = require('../src/main/gym/rating.js'); const { Daily } = require('../src/main/gym/daily.js');
const { OwnChess } = require('../src/main/gym/own-chess.js'); const { Learning } = require('../src/main/gym/learning.js'); const { Media } = require('../src/main/gym/media.js'); const { Backups } = require('../src/main/core/backup.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mg-sync-'));
const clock = { t: new Date(2027, 2, 10, 9).getTime() }; const now = () => clock.t; const later = (min = 1) => { clock.t += min * 60000; };
const dateKey = (t = now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const open = [];

function pc(name, { dir = tmp(), schema = MIGRATIONS.length, slow } = {}) {
  const life = new LifeDb(dir); const meds = new Meds({ getLife: () => life, dir, now }); const space = new LifeSpace({ life, meds, now, changed() {} }); const work = new Work({ life, now, changed() {} });
  const store = new Store(dir); const stats = new Stats(dir, { now, dateKey }); const ratings = new Ratings(dir, { now, dateKey }); const daily = new Daily(dir, { now, dateKey }); const ownChess = new OwnChess(dir, { now }); const learning = new Learning(dir, { now }); const media = new Media(dir, { now, learning });
  const applied = []; const p = { name, dir, life, meds, space, work, store, stats, ratings, daily, ownChess, learning, media, applied, backups: 0 };
  p.sync = new Sync({ dir, app: '5.1.0', schema, host: name, now, slow, before: () => { p.backups++; }, applied: (n) => { applied.push([...n]); meds.reload(); space.touch(); }, parts: [lifePart({ life, version: MIGRATIONS.length }), mindPart({ dir, store, stats, ratings, daily, ownChess, learning, media })] });
  p.share = async (folder) => { p.sync.start(folder); await p.sync.tick(); return p; };
  p.close = () => { p.sync.close(); life.close(); }; open.push(p);
  p.play = (score, ms = 60000) => { const r = { gameId: 'simon', score, accuracy: 0.8, performance: 0.8, difficulty: 3, timeMs: ms, skills: ['memory'] }; stats.record(r); ratings.record(r); };
  return p;
}
const round = async (...pcs) => { for (let i = 0; i < 2; i++) for (const p of pcs) { later(0.2); await p.sync.tick(); } };
/** Everything that's shared, as one text: two computers in step have the same. */
const all = (p) => { const o = {}; for (const part of p.sync.parts) { const ctx = { me: '', same: 'x', knows: () => false, under: () => [], stamp: () => null }; for (const [k, v] of part.read(ctx)) o[`${part.name}/${k}`] = v; } return Object.fromEntries(Object.entries(o).sort()); };
const inStep = (a, b) => assert.deepEqual(all(a), all(b));
const files = (folder) => fs.readdirSync(folder).filter((d) => d.startsWith('pc-')).flatMap((d) => fs.readdirSync(path.join(folder, d)).map((f) => `${d}/${f}`));
const rows = (p, t) => p.life.db.prepare(`SELECT * FROM ${t}`).all().map((r) => ({ ...r }));
const quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };
test.beforeEach(() => { clock.t = new Date(2027, 2, 10, 9).getTime(); });
test.afterEach(() => { for (const p of open.splice(0)) { try { p.close(); } catch { /* closed by the test */ } } });

test('a new computer needs only the folder; after that both have everything, each way', async () => {
  const folder = tmp(); const a = pc('Desk');
  const plan = a.space.addPlan({ title: 'Water the plants', date: '2027-03-11', time: '18:00' }); a.space.addHabit({ name: 'Walk', rule: { every: 'day' } }); a.space.day.addMetric('2027-03-10', 'water', 2);
  const job = a.work.add({ company: 'Northwind', title: 'Analyst', url: 'https://example.com/a' }).id ?? rows(a, 'work_jobs')[0].id; a.life.setSetting('ownCards', { words: 'Hello' });
  a.store.set({ theme: 'day', favourites: ['simon'], windowBounds: { x: 1, y: 2, width: 900, height: 700 } }); a.play(10); a.learning.addCards([{ keywordId: 'k', front: 'What?', back: 'That.' }]);
  a.life.db.prepare('INSERT INTO pictures VALUES (?, ?, ?, ?, ?, ?)').run('pic', 'image/png', 'AAEC/w==', 1, 1, now());
  await a.share(folder); assert.equal(a.backups, 1);
  const b = await pc('Laptop').share(folder); inStep(a, b);
  assert.equal(rows(b, 'plans')[0].id, plan); assert.equal(rows(b, 'work_jobs')[0].id, job); assert.equal(rows(b, 'pictures')[0].data, 'AAEC/w==');
  assert.equal(b.store.get().theme, 'day'); assert.equal(b.store.get().windowBounds, null, 'the place of the window stays with its computer'); assert.equal(b.stats.data.days['2027-03-10'].games, 1); assert.equal(b.learning.cards.length, 1); assert.equal(b.stats.history().length, 1);
  assert.equal(b.sync.status().older, 0);
  later(); b.space.addPlan({ title: 'From the laptop', date: '2027-03-12' }); b.store.set({ theme: 'sand' }); await round(b, a);
  inStep(a, b); assert.equal(rows(a, 'plans').length, 2); assert.equal(a.store.get().theme, 'sand'); assert.deepEqual(a.applied.at(-1).sort(), ['life', 'mind']);
  assert.deepEqual(a.sync.status().pcs.map((x) => x.name), ['Laptop']);
  later(); a.life.db.prepare('DELETE FROM plans WHERE id = ?').run(plan); await round(a, b); assert.equal(rows(b, 'plans').length, 1); inStep(a, b);
});

test('changed on both: the newest wins everywhere, the older one is kept and can come back', async () => {
  const folder = tmp(); const a = pc('Desk'); const id = a.space.addPlan({ title: 'Call the bank', date: '2027-03-11' }); await a.share(folder); const b = await pc('Laptop').share(folder);
  const set = (p, t) => p.life.db.prepare('UPDATE plans SET title = ? WHERE id = ?').run(t, id);
  later(); set(a, 'Call the bank at nine'); a.sync.scan(); later(); set(b, 'Call the bank on Friday'); await b.sync.tick(); await round(a, b);
  inStep(a, b); assert.equal(rows(a, 'plans')[0].title, 'Call the bank on Friday');
  for (const p of [a, b]) { const [o] = p.sync.older(); assert.deepEqual([o.what, o.name], ['Plan', 'Call the bank at nine']); } assert.equal(b.sync.older()[0].pc, 'Desk'); assert.equal(a.sync.older()[0].pc, null);
  later(); b.sync.bring(b.sync.older()[0].id); await round(b, a); inStep(a, b); assert.equal(rows(a, 'plans')[0].title, 'Call the bank at nine'); assert.equal(b.sync.older()[0].name, 'Call the bank on Friday');
  // one after the other isn't a conflict
  const n = a.sync.status().older; for (const [p, t] of [[a, 'one'], [b, 'two'], [a, 'three']]) { later(); set(p, t); await round(p, p === a ? b : a); } assert.equal(rows(b, 'plans')[0].title, 'three'); assert.equal(a.sync.status().older, n);
  // deleted here, changed there: the change was later, so it lives; the other way round the change is kept
  later(); a.life.db.prepare('DELETE FROM plans WHERE id = ?').run(id); a.sync.scan(); later(); set(b, 'still wanted'); await round(a, b); inStep(a, b); assert.equal(rows(a, 'plans')[0].title, 'still wanted');
  later(); set(a, 'edited, then lost'); a.sync.scan(); later(); b.life.db.prepare('DELETE FROM plans WHERE id = ?').run(id); await round(a, b); inStep(a, b); assert.equal(rows(a, 'plans').length, 0); assert.equal(b.sync.older()[0].name, 'edited, then lost');
});

test('glasses and training minutes of the same day add up; logs come together in order', async () => {
  const folder = tmp(); const a = pc('Desk'); const day = dateKey(); a.space.day.addMetric(day, 'water', 2); a.play(5); await a.share(folder); const b = await pc('Laptop').share(folder);
  later(); a.space.day.addMetric(day, 'water', 1); a.play(7, 30000); later(); b.space.day.addMetric(day, 'water', 1); b.play(9, 45000); b.stats.recordPractice(10000); await round(a, b);
  inStep(a, b); for (const p of [a, b]) { assert.equal(p.space.day.metric(day, 'water'), 4); assert.equal(rows(p, 'drinks').length, 4); const d = p.stats.data.days[day]; assert.deepEqual([d.games, d.ms, d.practice, d.byGame.simon], [3, 145000, 1, 3]); assert.equal(p.stats.data.bests.simon.score, 9); assert.deepEqual(p.stats.history().map((x) => x.score), [5, 7, 9]); }
  later(); b.space.day.addMetric(day, 'water', -1); await round(b, a); assert.equal(a.space.day.metric(day, 'water'), 3); inStep(a, b);
  later(); a.stats.reset(); a.ratings.reset(); await round(a, b); assert.deepEqual(b.stats.data.days, {}); assert.deepEqual(b.ratings.data, {}); later(); b.play(3); await round(b, a); assert.equal(a.stats.data.days[day].games, 1); inStep(a, b);
});

test('a computer that began as a copy of the other doesn’t count its days twice', async () => {
  const folder = tmp(); const a = pc('Desk'); a.play(5); a.space.addPlan({ title: 'Once', date: '2027-03-11' }); a.space.day.addMetric(dateKey(), 'water', 1); a.life.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  const dir = tmp(); for (const f of fs.readdirSync(a.dir)) if (!f.startsWith('sync.db')) fs.copyFileSync(path.join(a.dir, f), path.join(dir, f));
  await a.share(folder); const b = await pc('Laptop', { dir }).share(folder); await round(a, b); inStep(a, b); assert.equal(b.stats.data.days[dateKey()].games, 1); assert.equal(rows(b, 'plans').length, 1); assert.equal(b.space.day.metric(dateKey(), 'water'), 1); assert.equal(a.sync.status().older + b.sync.status().older, 0);
  later(); b.play(6); await round(b, a); assert.equal(a.stats.data.days[dateKey()].games, 2);
});

test('medicine: an answer on one computer stops the alarm on the other; dose history only grows', async () => {
  const folder = tmp(); const a = pc('Desk'); a.meds.save({ name: 'Sample tablet', active: true, schedule: { kind: 'daily', times: ['09:30'], amount: '1' } }); await a.share(folder); const b = await pc('Laptop').share(folder); assert.equal(b.meds.scheds.length, 1);
  const alarm = (p) => { const s = new AlarmService({ now, source: p.meds.source(), window: { show() {}, update() {}, hide() {}, restart() {}, isUp: () => true }, keepAwake() {}, volume() {} }); open.push({ close: () => s.stop() }); return s; };
  const x = alarm(a); const y = alarm(b); const at = (d, m) => { clock.t = new Date(2027, 2, d, 9, m).getTime(); x.check(); y.check(); }; at(10, 30); at(10, 40); assert.equal(x.state.ringing.length, 1); assert.equal(y.state.ringing.length, 1, 'it rings on both');
  x.taken(x.state.ringing[0].key); await round(a, b); y.check(); assert.equal(y.state.ringing.length, 0); inStep(a, b);
  assert.equal(fs.readFileSync(path.join(b.dir, 'doses.jsonl'), 'utf8').trim().split('\n').length, rows(b, 'dose_events').length, 'also in the journal');
  // both answered before they heard of each other: one dose, both entries stay
  at(11, 30); at(11, 40); x.taken(x.state.ringing[0].key); later(); y.taken(y.state.ringing[0].key); await round(a, b); inStep(a, b);
  // the volume belongs to a computer, the number of snoozes to you
  b.meds.setSettings({ volumeCap: 90, maxSnoozes: 5 }); await round(b, a); a.meds.reload(); assert.equal(a.meds.settings().maxSnoozes, 5); assert.equal(a.meds.settings().volumeCap, 60);
});

test('what belongs to something that hasn’t arrived waits for it', async () => {
  const folder = tmp(); const a = pc('Desk'); await a.share(folder); const b = await pc('Laptop').share(folder);
  later(); const n = a.space.notes.create?.({ title: 'Parent' }); if (!n) a.life.db.prepare('INSERT INTO notes (id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('n1', 'Parent', '', now(), now()); const id = rows(a, 'notes')[0].id; a.life.db.prepare('INSERT INTO note_tags VALUES (?, ?)').run(id, 'home'); a.sync.scan();
  const part = b.sync.parts[0]; const [k, v] = [...part.read({ knows: () => false })].find(() => true) || []; assert.ok(k === undefined || v !== undefined);
  assert.deepEqual(part.apply([{ k: `note_tags/${JSON.stringify([id, 'home'])}`, v: '{}' }]), [`note_tags/${JSON.stringify([id, 'home'])}`]); assert.equal(rows(b, 'note_tags').length, 0);
  await round(a, b); assert.equal(rows(b, 'note_tags').length, 1); inStep(a, b);
});

test('both began the note of the same day: both stay', async () => {
  const folder = tmp(); const a = pc('Desk'); await a.share(folder); const b = await pc('Laptop').share(folder);
  const note = (p, id, body) => p.life.db.prepare('INSERT INTO notes (id, title, body, daily_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, '', body, '2027-03-12', now(), now());
  later(); note(a, 'bbb', 'from the desk'); a.sync.scan(); later(); note(b, 'aaa', 'from the laptop'); await quiet(() => round(a, b, a, b)); inStep(a, b);
  assert.deepEqual(rows(a, 'notes').map((n) => [n.id, n.body, n.daily_date]).sort(), [['aaa', 'from the laptop', '2027-03-12'], ['bbb', 'from the desk', null]]);
});

test('a lot gone at once isn’t shared until you answer', async () => {
  const folder = tmp(); const a = pc('Desk'); for (let i = 0; i < 80; i++) a.space.day.setMetric(`2026-${String(1 + (i % 8)).padStart(2, '0')}-${String(1 + Math.floor(i / 8)).padStart(2, '0')}`, 'mood', 1 + (i % 5)); await a.share(folder); const b = await pc('Laptop').share(folder); const n = rows(b, 'metrics').length;
  later(); a.life.db.exec('DELETE FROM metrics'); await round(a, b); assert.equal(rows(b, 'metrics').length, n); assert.equal(a.sync.status().question.gone, n);
  a.sync.answer('back'); assert.equal(rows(a, 'metrics').length, n); await round(a, b); inStep(a, b); assert.equal(a.sync.status().question, null);
  later(); a.life.db.exec('DELETE FROM metrics'); await a.sync.tick(); a.sync.answer('gone'); await round(a, b); assert.equal(rows(b, 'metrics').length, 0); inStep(a, b);
});

test('a damaged or older life.db heals from what’s known; a restored backup counts everywhere', async () => {
  const folder = tmp(); const a = pc('Desk'); const id = a.space.addPlan({ title: 'Old', date: '2027-03-12' }); await a.share(folder); const b = await pc('Laptop').share(folder);
  const back = new Backups(a.dir); const old = back.create('manual'); later(); a.life.db.prepare('UPDATE plans SET title = ? WHERE id = ?').run('New', id); await round(a, b);
  a.life.db.prepare('UPDATE plans SET title = ? WHERE id = ?').run('Old', id); a.sync.begin({ damaged: ['life'] }); assert.equal(rows(a, 'plans')[0].title, 'New', 'an old copy after damage doesn’t win');
  a.close(); back.stageBackup(typeof old === 'string' ? old : back.list().find((x) => x.kind === 'manual').id); assert.equal(back.applyPending(), true); later(); const a2 = pc('Desk', { dir: a.dir }); a2.sync.begin({ restored: true }); await round(a2, b); inStep(a2, b); assert.equal(rows(b, 'plans')[0].title, 'Old');
});

test('no folder, half a file, an emptied folder, a newer Forty: it waits, and nothing is lost', async () => quiet(async () => {
  const folder = path.join(tmp(), 'Forty'); const a = pc('Desk'); a.space.addPlan({ title: 'One', date: '2027-03-12' }); await a.share(folder); const b = await pc('Laptop').share(folder);
  fs.renameSync(folder, `${folder}-away`); later(); b.space.addPlan({ title: 'Offline', date: '2027-03-12' }); await b.sync.tick(); assert.equal(b.sync.status().problem.kind, 'away'); assert.ok(!fs.existsSync(folder), 'it doesn’t make a new one behind your back');
  later(); b.space.addPlan({ title: 'Offline too', date: '2027-03-12' }); await b.sync.tick(); fs.renameSync(`${folder}-away`, folder); await round(b, a); assert.equal(rows(a, 'plans').length, 3); assert.equal(b.sync.status().problem, null); inStep(a, b);
  later(); b.space.addPlan({ title: 'Half', date: '2027-03-12' }); await b.sync.tick(); const f = path.join(folder, files(folder).filter((x) => x.includes(b.sync.me) && x.includes('new-')).at(-1)); const good = fs.readFileSync(f); fs.writeFileSync(f, good.subarray(0, good.length / 2)); await a.sync.tick(); assert.equal(rows(a, 'plans').length, 3); assert.equal(a.sync.status().waiting, 1);
  fs.writeFileSync(f, good); await a.sync.tick(); assert.equal(rows(a, 'plans').length, 4);
  const c = pc('New'); fs.writeFileSync(f, ''); await c.share(folder); assert.equal(c.sync.status().joined, false, 'it doesn’t start before everything has arrived'); assert.equal(rows(c, 'plans').length, 0); fs.writeFileSync(f, good); await c.sync.tick(); assert.equal(rows(c, 'plans').length, 4); inStep(a, c);
  for (const x of fs.readdirSync(folder)) fs.rmSync(path.join(folder, x), { recursive: true }); await round(a); const d = await pc('Later').share(folder); inStep(a, d); assert.ok(fs.existsSync(path.join(folder, 'READ ME.txt')));
  const e = await pc('Newer', { schema: MIGRATIONS.length + 1 }).share(folder); later(); e.space.addPlan({ title: 'From the future', date: '2027-03-12' }); await e.sync.tick(); await d.sync.tick(); assert.equal(d.sync.status().newerApp, 'Newer'); assert.equal(rows(d, 'plans').length, 4); later(); d.space.addPlan({ title: 'Still goes out', date: '2027-03-12' }); await round(d, e); assert.equal(rows(e, 'plans').length, 6);
}));

test('stopping and starting again: what changed in between counts', async () => {
  const folder = tmp(); const a = pc('Desk'); const id = a.space.addPlan({ title: 'Before', date: '2027-03-12' }); await a.share(folder); const b = await pc('Laptop').share(folder); a.sync.stop(); assert.equal(a.sync.status().on, false);
  later(); a.life.db.prepare('UPDATE plans SET title = ? WHERE id = ?').run('While stopped', id); await a.sync.tick(); await round(b); assert.equal(rows(b, 'plans')[0].title, 'Before'); later(); await a.share(folder); await round(a, b); assert.equal(rows(b, 'plans')[0].title, 'While stopped'); inStep(a, b);
});

test('the folder: only its own files, few of them, one computer’s part is enough, and quitting writes what’s left', async () => {
  const folder = tmp(); const a = pc('Desk'); await a.share(folder); const b = await pc('Laptop').share(folder);
  for (let i = 0; i < 12; i++) { later(); a.space.addPlan({ title: `Plan ${i}`, date: '2027-03-12' }); await round(a, b); } assert.ok(files(folder).length <= 4, files(folder).join()); assert.ok(files(folder).every((f) => /\/(all|new)-\d{8}\.gz$/.test(f)));
  const mine = fs.statSync(path.join(folder, files(folder)[0])).mtimeMs; const before = files(folder).join(); await round(a, b, a, b); assert.equal(files(folder).join(), before, 'nothing changed, nothing written'); assert.ok(mine);
  later(); a.space.addPlan({ title: 'Just before quitting', date: '2027-03-12' }); a.close(); await b.sync.tick(); assert.equal(rows(b, 'plans').length, 13);
  b.sync.state.set('base', null); await b.sync.tick(); for (const d of fs.readdirSync(folder)) if (d.startsWith('pc-') && !d.includes(b.sync.me)) fs.rmSync(path.join(folder, d), { recursive: true }); const c = await pc('Third').share(folder); inStep(b, c);
  assert.throws(() => c.sync.start(c.dir), /Choose another folder/); assert.throws(() => c.sync.start(path.join(c.dir, 'x')), /Choose another/);
  const busy = tmp(); fs.writeFileSync(path.join(busy, 'photo.jpg'), ''); assert.equal(settle(busy), path.join(busy, 'Forty')); assert.equal(settle(folder), folder); const empty = tmp(); assert.equal(settle(empty), empty);
  assert.throws(() => unpack(Buffer.from(pack({}, [{ k: 'a', v: '1', t: 5, d: 'a'.repeat(16) }]).toString().split('\n').slice(0, 2).join('\n')))); assert.throws(() => unpack(pack({}, [{ k: 'a', v: '1', t: -5, d: 'x' }])));
});

test('secrets, this computer’s own things and new tables', async () => {
  const folder = tmp(); const a = pc('Desk'); fs.writeFileSync(path.join(a.dir, 'secrets.bin'), 'SECRET-KEY'); fs.writeFileSync(path.join(a.dir, 'calendar.json'), '{"calendars":[{"id":"PRIVATE-LINK"}]}'); fs.writeFileSync(path.join(a.dir, 'phone.json'), '{"x":"PHONE-TOPIC"}'); a.life.setSetting('routine', { x: 'RUNNING-HERE' }); a.store.set({ aiEnabled: true }); await a.share(folder);
  const zlib = require('zlib'); const out = files(folder).map((f) => zlib.gunzipSync(fs.readFileSync(path.join(folder, f))).toString()).join(''); for (const s of ['SECRET-KEY', 'PRIVATE-LINK', 'PHONE-TOPIC', 'RUNNING-HERE', 'aiEnabled']) assert.ok(!out.includes(s), s);
  for (const k of OF_THIS_PC) assert.ok(k in DEFAULTS || k === 'habitDefaults', k);
  // a new table is shared by itself; this list only says so on purpose
  const { tables } = describe(a.life.db); assert.equal(tables.size, 65, `shared: ${[...tables.keys()].join(' ')}`); assert.deepEqual([...LOCAL], ['app_log']);
  for (const t of tables.values()) assert.ok(t.key.length, `${t.name} has a key`);
});

test('three computers, hundreds of changes in any order, some offline: all the same in the end, and then silence', async () => {
  const folder = tmp(); let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }; const day = () => `2027-03-${String(10 + rnd(5)).padStart(2, '0')}`; const pcs = []; for (const n of ['One', 'Two', 'Three']) pcs.push(await pc(n).share(folder));
  const some = (p, t) => { const l = rows(p, t); return l.length ? l[rnd(l.length)] : null; };
  const act = [
    (p) => p.space.addPlan({ title: `P${rnd(1000)}`, date: day() }), (p) => { const x = some(p, 'plans'); if (x) p.life.db.prepare('UPDATE plans SET title = ? WHERE id = ?').run(`T${rnd(1000)}`, x.id); }, (p) => { const x = some(p, 'plans'); if (x) p.life.db.prepare('DELETE FROM plans WHERE id = ?').run(x.id); },
    (p) => { const x = some(p, 'plans'); if (x) p.life.db.prepare('INSERT OR REPLACE INTO plan_done VALUES (?, ?, ?)').run(x.id, day(), now()); }, (p) => p.space.day.addMetric(dateKey(), 'water', rnd(4) ? 1 : -1), (p) => p.space.day.setMetric(day(), 'mood', 1 + rnd(5)), (p) => p.play(rnd(100)),
    (p) => p.store.set({ boards: { 'gym-home': [] }, favourites: [`g${rnd(9)}`] }), (p) => p.learning.addCards([{ keywordId: `k${rnd(5)}`, front: `F${rnd(30)}`, back: 'B' }]), (p) => { const c = p.learning.cards[rnd(p.learning.cards.length || 1)]; if (c) { if (rnd(2)) p.learning.deleteCard(c.id); else { c.back = `B${rnd(99)}`; p.learning.saveCards(); } } },
    (p) => p.stats.exploreKeyword(`w${rnd(6)}`, 'history', rnd(2) ? { quiz: rnd(100) / 100, explain: 0.5 } : undefined), (p) => { try { p.daily.save(dateKey(), { gameId: `g${rnd(8)}`, difficulty: 3, performance: 0.5, accuracy: 0.5, timeMs: 5, usual: null }); } catch { /* full */ } }, (p) => p.space.addHabit({ name: `H${rnd(99)}`, rule: { every: 'day' } }),
    (p) => p.life.db.prepare('INSERT INTO notes (id, title, body, daily_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').run(`n${rnd(1e9)}`, '', `text ${rnd(99)}`, rnd(2) ? day() : null, now(), now()),
  ];
  await quiet(async () => { for (let i = 0; i < 420; i++) { clock.t += 1000 + rnd(60000); const p = pcs[rnd(3)]; act[rnd(act.length)](p); if (!rnd(6)) await pcs[rnd(3)].sync.tick(); } for (let i = 0; i < 6; i++) await round(...pcs); });
  for (const p of pcs) assert.equal(p.sync.status().question, null); inStep(pcs[0], pcs[1]); inStep(pcs[1], pcs[2]); const before = files(folder).join(); await round(...pcs); assert.equal(files(folder).join(), before, 'no computer keeps answering another');
  assert.deepEqual(sum({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 2 } }, -1), {});
});
