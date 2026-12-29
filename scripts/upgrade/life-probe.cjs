// Preloaded into a released version (UPGRADE=write), which uses Life like a person would, then into this
// version (UPGRADE=read), which opens every page on the same data. Run by life.mjs.
const fs = require('fs'); const { app } = require('electron');
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const problems = []; let started = false;
require('electron').globalShortcut.register = () => false;
setTimeout(() => { console.error('took too long'); app.exit(2); }, 75 * 1000);

const USE = `(async () => {
  const l = api.life; const missed = []; const d = new Date(); d.setHours(12); const day = (n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }; const t = (await l.today()).date; const y = Number(t.slice(0, 4));
  const go = async (name, ...a) => { try { return await l[name](...a); } catch (e) { missed.push(name + ': ' + e.message.replace(/^.*?Error: /, '')); return null; } }; const id = (x) => x?.id || x;
  await api.meds.save({ active: true, name: 'Sample', strength: '10 mg', schedule: { kind: 'daily', times: ['23:58'], amount: '1', instructions: 'With water', valid_from: t } });
  await api.meds.save({ active: true, name: 'Example', strength: '', schedule: { kind: 'as_needed', times: [], amount: '1', instructions: '', valid_from: t } }).catch((e) => missed.push('as needed: ' + e.message));
  for (const m of (await api.meds.page()).medicines) if (m.name === 'Example') for (let i = 0; i < 3; i++) await api.meds.takeNow(m.id).catch((e) => missed.push('takeNow: ' + e.message));
  for (const [title, time] of [['Walk', '08:00'], ['Team call', '11:00'], ['Read two chapters', '20:00'], ['No time yet', null]]) await go('addPlan', { title, date: t, time, durationMin: 30 });
  await go('addPlan', { title: 'Every Monday', date: day(-20), time: '09:00', durationMin: 20, rule: { freq: 'weekly', days: [1] } }); const first = (await l.today()).plans[0]; await go('donePlan', first.id, t, true); await go('postpone', (await l.today()).plans[1].id, t, day(1));
  const h = id(await go('addHabit', { name: 'Stretch', rule: { freq: 'daily' } })); for (let i = 0; i < 40; i++) if (i % 5) await go('habit', h, day(-i), true); await go('addHabit', { name: 'Swim', rule: { freq: 'times', times: 3 } }); const old = id(await go('addHabit', { name: 'Old one', rule: { freq: 'daily' } })); await go('habit', old, day(-2), true); await go('archiveHabit', old);
  for (let i = 0; i < 60; i++) { await go('metric', day(-i), 'sleep_min', 380 + (i * 37) % 120); await go('metric', day(-i), 'water', 3 + (i % 5)); if (i % 2) await go('metric', day(-i), 'mood', 1 + (i % 5)); if (i % 3) await go('metric', day(-i), 'move_min', 10 + i); if (i % 4) await go('metric', day(-i), 'energy', 1 + (i % 5)); if (i % 6 === 0) await go('line', day(-i), 'A line for day ' + i); }
  for (const x of ['Buy hinges', 'Call the plumber', 'Return the parcel']) await go('addItem', x); const list = (await l.today()).list; if (list?.[0]) await go('editItem', list[0].id, { done: true }); for (const s of [1, 2, 3]) await go('top', t, s, { text: 'Thing ' + s }); await go('top', t, 1, { done: true });
  const b = id(await go('addBook', { title: 'Sea and Stone', author: 'A. Sample', pages: 300 })); await go('read', b, 42); const b2 = id(await go('addBook', { title: 'Short Stories', pages: 100 })); await go('finishBook', b2); const c = id(await go('addCounter', { name: 'Without sugar', startedAt: Date.now() - 9 * 864e5 })); await go('slip', c, Date.now() - 864e5, 'cake');
  await go('word', y, 'Steady'); const g = id(await go('saveGoal', y, { title: 'Read 24 books' })); await go('saveGoal', y, { title: 'Run 10 km' }); await go('mainGoal', y, g); await go('addStep', g, { period: t.slice(0, 7), title: 'Two books' }); await go('wheel', t.slice(0, 7), { body: 7, mind: 6, work: 5, money: 4, love: 8, family: 9, fun: 3, growth: 6 });
  const n = id(await go('addNote', { title: 'Ideas', body: '# Ideas\\nSome *text* with a #tag' })); await go('pinNote', n, true); await go('dailyNote', t); const m = await go('map', y); if (m) { const root = m.nodes?.[0]; await go('saveMap', m.id, [...m.nodes, { id: 'n1', parent: root?.id, text: 'A branch', folded: false }]); }
  await go('goals', { water: 9, pages: 15 }); await go('me', { name: 'Robin', wake: '06:30' }); const f = await go('startFocus', { title: 'Write', kind: null, plannedMin: 25 }); await new Promise((r) => setTimeout(r, 1200)); await go('finishFocus');
  if (l.addProject) { const p = id(await go('addProject', { title: 'Paint the kitchen', why: 'Brighter', due: day(9), goalId: g })); await go('addTask', p, 'Choose a colour'); await go('addTask', p, 'First coat'); await go('addDate', { title: 'Robin', kind: 'birthday', date: '1990' + day(4).slice(4), yearly: true, remindDays: 7 }); }
  if (l.weekThree) await go('weekThree', day(-((d.getDay() + 6) % 7)), 1, { text: 'Send the offer' });
  await api.setSettings({ theme: 'day', welcomed: true, knowsName: true, morningCheckin: false, offlineMode: true }); return missed;
})()`;
const PAGES = ['life/home', 'life/today', 'life/todo', 'life/todo?view=again', 'life/plan?view=week', 'life/plan?view=day', 'life/plan?view=month', 'life/habits', 'life/body', 'life/meds', 'life/year', 'life/story', 'life/projects', 'life/focus', 'life/notes', 'life/map', 'life/review', 'life/review/month', 'gym/home', 'gym/five', 'gym/train', 'gym/games', 'gym/chess', 'gym/stats', 'gym/stats/milestones', 'settings'];

app.on('browser-window-created', (_e, win) => { if (started || ['Medicine', 'Quick capture'].includes(win.getTitle())) return; started = true; win.webContents.once('did-finish-load', async () => {
  try {
    const js = (c) => win.webContents.executeJavaScript(c); await wait(1500); const out = { missed: [], problems };
    if (process.env.UPGRADE === 'write') out.missed = await js(USE);
    else {
      win.webContents.on('console-message', (m) => { if (m.level === 'error') problems.push(m.message.slice(0, 200)); });
      for (const p of PAGES) { await js(`location.hash = '#/${p}'; 0`); await wait(450); const bad = await js('document.querySelector("#view .g-msg.bad")?.innerText || (document.querySelector("#view").innerText.trim().length < 20 ? "empty" : "")'); if (bad) problems.push(`${p}: ${bad}`); }
    }
    fs.writeFileSync(process.env.UPGRADE_OUT, JSON.stringify({ ...out, folder: app.getPath('userData') })); await wait(300); require('../leave.cjs')(0);
  } catch (err) { console.error(err); app.exit(1); }
}); });
