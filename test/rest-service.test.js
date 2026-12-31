// Breaks inside Forty: the medicine alarm first, never two apps at once, and nothing lost in the move from Focus Point.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Rest } = require('../src/main/rest/service');
const { clean, DEFAULTS } = require('../src/main/rest/settings');
const { FocusPoint } = require('../src/main/rest/bring');
const { History } = require('../src/main/rest/history');

const MIN = 60000;
function setup({ settings = {}, old = null, saved = null } = {}) {
  let now = new Date(2026, 8, 21, 9, 0, 0).getTime(); const w = { log: [], up: new Set() }; const x = { medicine: false, focus: null, idle: 0, full: false, saved };
  const windows = {
    openBreak: (pageOf) => { w.log.push('break'); w.up.add('break'); w.page = pageOf(true); }, breakWaits: () => w.log.push('waits'), closeBreak: () => { w.up.delete('break'); },
    openStand: (pageOf) => { w.page = pageOf(true); w.log.push(`stand:${w.page.mode}`); w.up.add('stand'); }, closeStand: () => { w.up.delete('stand'); }, openDock: (pageOf) => { w.dockPage = pageOf(true); w.up.add('dock'); }, closeDock: () => { w.up.delete('dock'); }, openNote: (d) => { w.log.push(`note:${d.kind}`); w.note = d; }, closeNote: () => { w.note = null; },
    standState: () => {}, clear: () => { w.log.push('clear'); w.up.delete('break'); w.up.delete('stand'); },
  };
  const keys = { on: false, start() { keys.on = true; }, stop() { keys.on = false; } };
  const rest = new Rest({ load: () => x.saved ?? { settings: { enabled: true, idleResetMinutes: 0, warningSeconds: 0, smartOrder: false, ...settings } }, save: (v) => { x.saved = JSON.parse(JSON.stringify(v)); }, windows, keys, now: () => now, medicine: () => x.medicine, focus: () => x.focus, isFullscreen: () => x.full, idleSeconds: () => x.idle, old, pauseMedia: () => { x.hushed = (x.hushed || 0) + 1; } });
  const clock = () => now; const go = (min) => { const end = now + min * MIN; while (now < end) { now += 1000; rest.tick(); } };
  return { rest, w, x, keys, go, clock };
}

test('off until you start it, then a break comes and goes', () => {
  const { rest, w, go } = setup({ settings: { enabled: false } }); go(120); assert.deepEqual(w.log, []); assert.equal(rest.view().timer.phase, 'off');
  rest.set({ enabled: true, workMinutes: 30 }); go(30); assert.deepEqual([...w.up], ['break']); go(2); assert.equal(w.up.size, 0); assert.equal(rest.view().timer.phase, 'working');
  rest.set({ enabled: false }); assert.equal(rest.view().timer.phase, 'off'); go(120); assert.equal(w.log.length, 1);
});

test('switching off in the middle of a break takes it off the screen and gives the keyboard back', () => {
  const { rest, w, keys, go } = setup({ settings: { strictMode: true } }); go(45); assert.ok(keys.on && w.up.has('break')); rest.set({ enabled: false }); assert.ok(!keys.on && !w.up.size);
});

test('a medicine that waits: a due break waits too, however long it takes', () => {
  const { rest, w, x, go } = setup({ settings: { standEnabled: true, standEveryMinutes: 30 } }); x.medicine = true; go(300); assert.deepEqual(w.log, []); assert.equal(rest.view().timer.deferReason, 'medicine'); assert.equal(rest.view().stand.held, 'medicine');
  x.medicine = false; go(2); assert.ok(w.up.size === 1);
});

test('a medicine during a break: the break leaves at once, in strict mode too, comes back later and counts for nothing', () => {
  const { rest, w, x, keys, go } = setup({ settings: { strictMode: true, breakMinutes: 10 } }); go(46); assert.ok(keys.on && w.up.has('break'));
  x.medicine = true; go(1 / 60); assert.ok(!keys.on && !w.up.size); assert.equal(w.log.at(-1), 'clear'); go(30); assert.equal(w.up.size, 0);
  const [d] = Object.values(rest.days()); assert.deepEqual([d.completed, d.skipped, d.snoozed], [0, 0, 0]);
  x.medicine = false; go(1); assert.ok(w.up.has('break'));
});

test('a medicine while you stand: the full screen goes, the stand goes on in the corner, and sitting down puts nothing over the alarm', () => {
  const { rest, w, x, go } = setup({ settings: { standEnabled: true, standEveryMinutes: 30, workMinutes: 180 } }); go(30); assert.equal(w.log.at(-1), 'stand:raise'); rest.act('up', 'full'); assert.equal(w.log.at(-1), 'stand:exercise');
  x.medicine = true; go(1 / 60); assert.deepEqual([...w.up], ['dock']); go(60); assert.deepEqual([...w.up], ['dock']); rest.act('sitNow'); assert.equal(w.up.size, 0); assert.equal(Object.values(rest.days())[0].stands, 1);
  assert.throws(() => rest.act('breakNow'), /medicine/); assert.throws(() => rest.act('standNow'), /medicine/);
});

test('a medicine when it’s time to stand: asked again five minutes after', () => {
  const { w, x, go } = setup({ settings: { standEnabled: true, standEveryMinutes: 30, workMinutes: 180 } }); go(30); x.medicine = true; go(1); assert.equal(w.up.size, 0); x.medicine = false; go(5); assert.ok(w.up.has('stand'));
});

test('a focus session is never interrupted, and the break between two rounds is a break', () => {
  const { rest, w, x, go } = setup(); x.focus = { on: true, rest: false }; go(60); assert.deepEqual(w.log, []); assert.equal(rest.view().timer.deferReason, 'focus');
  x.focus = { on: true, rest: true }; go(5); x.focus = null; go(38); assert.deepEqual(w.log, []); go(3); assert.ok(w.up.has('break'));
  const b = setup({ settings: { holdForFocus: false } }); b.x.focus = { on: true, rest: false }; b.go(45); assert.ok(b.w.up.has('break'));
});

test('a game in Mind holds a break for fifteen minutes at most', () => {
  const { rest, w, go } = setup(); rest.playing = true; go(59); assert.deepEqual(w.log, []); go(2); assert.ok(w.up.has('break'));
});

test('a stand counts as a break, and a break never lies over a stand', () => {
  const { rest, w, go } = setup({ settings: { standEnabled: true, standEveryMinutes: 30, standMinutes: 20, smartOrder: true } }); go(45); assert.ok(w.up.has('stand') && !w.up.has('break')); rest.act('up', 'mini'); go(20); assert.equal(w.log.at(-1), 'stand:lower'); rest.act('down');
  assert.ok(rest.view().timer.remainingMs > 44 * MIN); assert.ok(!w.log.includes('break'));
});

test('strict mode: no skip or snooze on the screen', () => {
  const { w, go } = setup({ settings: { strictMode: true } }); go(45); assert.ok(w.page.strict && !w.page.allowSkip && !w.page.allowSnooze);
});

test('what’s saved comes back', () => {
  const a = setup(); a.rest.set({ workMinutes: 25, mix: { rain: 0.2 }, zones: [{ label: ' Class ', days: [1, 1, 9], start: '09:00', end: '10:00' }] }); a.go(24); a.rest.stop();
  const b = setup({ saved: a.x.saved }); const s = b.rest.view().settings; assert.equal(s.workMinutes, 25); assert.equal(s.mix.rain, 0.2); assert.equal(s.mix.dream, 0.5); assert.deepEqual(s.zones.map(({ label, days }) => [label, days]), [['Class', [1]]]); assert.deepEqual(b.rest.days(), a.rest.days());
});

test('settings: nonsense stays out, and a page can’t name files', () => {
  assert.deepEqual(clean({ workMinutes: 'x', breakMinutes: 99, strictMode: 'yes', breakActivity: 'dance', zones: [{ start: '25:00', end: '1' }], foo: 1, __proto__: { a: 1 } }), { breakMinutes: 30, zones: [] });
  const { rest } = setup(); rest.set({ customFiles: ['/etc/passwd.mp3'] }); assert.deepEqual(rest.view().music, []); rest.addMusic(['/m/a.mp3', '/m/b.exe', '/m/a.mp3']); assert.deepEqual(rest.view().music, ['a.mp3']); assert.equal(rest.music('0'), '/m/a.mp3'); assert.equal(rest.music('../0'), null); assert.equal(rest.music('1'), null);
  assert.ok(!JSON.stringify(rest.view()).includes('/m/'), 'a page sees names, not where they are'); assert.throws(() => rest.act('constructor'));
});

// ---- the move from Focus Point
const folder = (files) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fp-')); for (const [n, v] of Object.entries(files)) fs.writeFileSync(path.join(d, n), typeof v === 'string' ? v : JSON.stringify(v)); return d; };
const LOCK = process.platform === 'win32' ? 'lockfile' : 'SingletonLock';
const day = (x) => ({ restMs: 0, workMs: 0, completed: 0, skipped: 0, snoozed: 0, standMs: 0, stands: 0, ...x });

test('Focus Point’s settings, days and what it learned come along, breaks are on, and its files stay as they were', () => {
  const d = folder({ 'settings.json': { workMinutes: 52, strictMode: true, theme: 'dusk', launchAtLogin: true, coordination: { gapMin: 22, scores: {}, counts: {} }, customFiles: ['C:\\Music\\sea.mp3'] }, 'stats.json': { version: 1, days: { '2026-09-20': day({ restMs: 5000, stands: 3 }), 'not a day': {} } } });
  const before = fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')); const { rest, go, x } = setup({ saved: {}, old: new FocusPoint(['/nowhere', d]) }); const v = rest.view();
  assert.ok(v.on && v.brought && !v.other); assert.deepEqual([v.settings.workMinutes, v.settings.strictMode, v.settings.standEnabled, v.learned.gapMin], [52, true, true, 22]); assert.ok(!('theme' in v.settings)); assert.equal(rest.days()['2026-09-20'].stands, 3); assert.equal(Object.keys(rest.days()).length, 1);
  go(6); assert.deepEqual(fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')), before);
  // only once: what you change in Forty stays changed
  rest.set({ workMinutes: 30 }); const again = setup({ saved: x.saved, old: new FocusPoint([d]) }); assert.equal(again.rest.view().settings.workMinutes, 30); assert.equal(again.rest.days()['2026-09-20'].restMs, 5000, 'not counted twice');
});

test('while Focus Point is open, Forty’s breaks stand still; when it closes they begin', () => {
  const d = folder({ 'settings.json': { workMinutes: 45, standEnabled: false }, [LOCK]: '' }); const { rest, w, go } = setup({ saved: {}, old: new FocusPoint([d]) });
  assert.ok(rest.view().other); go(100); assert.deepEqual(w.log, []); fs.rmSync(path.join(d, LOCK)); go(1); assert.equal(rest.view().timer.phase, 'working'); go(45); assert.ok(w.up.has('break'));
  fs.writeFileSync(path.join(d, LOCK), ''); go(1); assert.equal(w.up.size, 0); assert.equal(rest.view().timer.phase, 'off');
});

test('days Focus Point added later come too', () => {
  const d = folder({ 'settings.json': {}, 'stats.json': { days: { '2026-09-20': day({ completed: 2 }) } } }); const { rest, go } = setup({ saved: {}, old: new FocusPoint([d]) });
  fs.writeFileSync(path.join(d, 'stats.json'), JSON.stringify({ days: { '2026-09-20': day({ completed: 5 }) } })); fs.utimesSync(path.join(d, 'stats.json'), new Date(), new Date(Date.now() + 5000)); go(1); assert.equal(rest.days()['2026-09-20'].completed, 5);
});

test('no Focus Point, or a broken one: off, with the usual settings', () => {
  for (const old of [new FocusPoint(['/nowhere']), new FocusPoint([folder({ 'settings.json': '{oops' })])]) { const v = setup({ saved: {}, old }).rest.view(); assert.deepEqual([v.on, v.brought, v.settings.workMinutes], [false, false, DEFAULTS.workMinutes]); }
});

test('no day is ever thrown away', () => { const h = new History({ now: () => new Date(2026, 8, 21).getTime(), days: { '2025-10-01': day({ completed: 1 }), '2021-01-01': day({ completed: 1 }) } }); assert.equal(Object.keys(h.get()).length, 2); });

test('back to the standard settings: what you wrote or added yourself stays', () => {
  const { rest } = setup({ settings: { workMinutes: 90, strictMode: true } }); const zone = { label: 'Class', days: [1], start: '09:00', end: '10:00', enabled: false }; rest.set({ zones: [zone], tips: ['Look far away'] });
  rest.act('reset'); const { settings, on } = rest.view(); assert.ok(on); assert.equal(settings.workMinutes, DEFAULTS.workMinutes); assert.equal(settings.strictMode, DEFAULTS.strictMode); assert.equal(settings.zones[0].label, 'Class'); assert.equal(settings.zones[0].enabled, false); assert.deepEqual(settings.tips, ['Look far away']);
});

test('a card says it a minute before, also for standing, and leaves when the break is here', () => {
  const { rest, w, go, clock } = setup({ settings: { warningSeconds: 60 } }); go(43); assert.ok(!w.note); go(1); assert.equal(w.note.kind, 'break'); assert.equal(w.note.at, clock() + MIN); assert.equal(w.note.later, 5); go(1); assert.ok(w.up.has('break') && !w.note);
  const s = setup({ settings: { warningSeconds: 60, standEnabled: true, standEveryMinutes: 30 } }); s.go(29); assert.equal(s.w.note.kind, 'stand'); assert.equal(s.w.note.later, 0); s.go(1); assert.ok(s.w.up.has('stand') && !s.w.note); assert.ok(rest);
});

test('the card: later moves the break and says it again, and hiding it changes nothing', () => {
  const { rest, w, go } = setup({ settings: { warningSeconds: 60, snoozeMinutes: 5 } }); go(44.5); rest.act('later'); assert.ok(!w.note); go(3.5); assert.ok(!w.note); go(0.5); assert.ok(w.note); rest.act('hideNote'); assert.ok(!w.note); assert.equal(w.up.size, 0); go(1); assert.ok(w.up.has('break'));
  rest.act('skip'); go(1); const at = rest.view().timer.endsAt; rest.act('later'); assert.equal(rest.view().timer.endsAt, at, 'only from the card');
  const s = setup({ settings: { warningSeconds: 60, strictMode: true } }); s.go(44.5); assert.equal(s.w.note.later, 0); s.rest.act('later'); s.go(0.5); assert.ok(s.w.up.has('break'), 'strict means no moving it here either');
});

test('the card leaves when the break doesn’t come: a medicine, a pause, breaks off', () => {
  for (const stop of [(s) => { s.x.medicine = true; s.go(1 / 60); }, (s) => s.rest.act('pause', 15), (s) => s.rest.set({ enabled: false }), (s) => s.rest.act('restart'), (s) => s.rest.stop()]) { const s = setup({ settings: { warningSeconds: 60 } }); s.go(44.5); assert.ok(s.w.note); stop(s); assert.ok(!s.w.note); }
});

test('videos and music pause once, when a break or a stand covers the screen, and only if you want it', async () => {
  const tick = () => new Promise((r) => setImmediate(r)); const a = setup(); a.go(44); await tick(); assert.equal(a.x.hushed, undefined); a.go(5); await tick(); assert.equal(a.x.hushed, 1);
  const b = setup({ settings: { standEnabled: true, standEveryMinutes: 30 } }); b.go(30); b.rest.act('up', 'mini'); b.go(5); await tick(); assert.equal(b.x.hushed, 1);
  const c = setup({ settings: { pauseMedia: false } }); c.go(46); await tick(); assert.equal(c.x.hushed, undefined);
});

test('half a minute was the old standard: it becomes a minute once, and what you choose after that stays', () => {
  const old = setup({ saved: { version: 1, settings: { enabled: true, warningSeconds: 30 } } }); assert.equal(old.rest.view().settings.warningSeconds, 60); old.rest.set({ warningSeconds: 30 }); assert.equal(setup({ saved: old.x.saved }).rest.view().settings.warningSeconds, 30);
  for (const n of [0, 120]) assert.equal(setup({ saved: { version: 1, settings: { warningSeconds: n } } }).rest.view().settings.warningSeconds, n);
});
