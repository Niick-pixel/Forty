// npm run rest:check: breaks and standing in the real app. The round button and its panel, a break over the screen, holding Esc,
// standing with its moves, the little window in the corner, the guide, and a medicine in the middle of a strict break.
// PART=panel|breaks|stand|handover runs one part. PICTURES=folder keeps a picture of each step. THEME=day|night|… picks the theme.
const { app, BrowserWindow, screen } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const demo = process.argv.includes('--alarm-demo'); const pics = process.env.PICTURES;
if (!demo) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgr-')); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p)); set('userData', dir); require('electron').globalShortcut.register = () => false;
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, dailyHello: false, bar: 5, knowsName: true, morningCheckin: false, offlineMode: true, theme: process.env.THEME || 'day', lastSeenVersion: require('../package.json').version })); }
const LOCK = process.platform === 'win32' ? 'lockfile' : 'SingletonLock'; const old = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mgo-')), 'Focus Point'); app.setPath('appData', path.dirname(old));
if (process.env.PART === 'handover') { // a made-up Focus Point: settings, two days, a song, and it's open
  fs.mkdirSync(old); const wav = Buffer.alloc(44 + 16000); wav.write('RIFF', 0); wav.writeUInt32LE(36 + 16000, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(16000, 40); for (let i = 0; i < 16000; i++) wav[44 + i] = 128 + Math.round(60 * Math.sin(i / 6)); fs.writeFileSync(path.join(old, 'A song.wav'), wav);
  fs.writeFileSync(path.join(old, 'settings.json'), JSON.stringify({ workMinutes: 35, breakMinutes: 4, strictMode: true, standEnabled: false, customFiles: [path.join(old, 'A song.wav')], zones: [{ label: 'Class', days: [2], start: '18:00', end: '20:00', enabled: true }] }));
  const day = (n) => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; fs.writeFileSync(path.join(old, 'stats.json'), JSON.stringify({ days: { [day(0)]: { workMs: 7200000, restMs: 600000, completed: 5, skipped: 1, snoozed: 0, stands: 2, standMs: 1800000 }, [day(400)]: { workMs: 3600000, restMs: 300000, completed: 3, skipped: 0, snoozed: 0 } } })); fs.writeFileSync(path.join(old, LOCK), '');
}
const said = console.error; console.error = (...a) => { said(...a); if (/unavailable|Could not block/.test(String(a[0]))) problems.push(a.map(String).join(' ')); }; // the calls into Windows
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const problems = []; const check = (what, ok) => { console.log(`${ok ? 'ok ' : 'BAD'} ${what}`); if (!ok) problems.push(what); };
app.whenReady().then(() => { require('electron').powerMonitor.getSystemIdleTime = () => Number(process.env.IDLE || 0); }); // somebody is at this PC: a build machine's mouse never moves, and then breaks rightly rest
setTimeout(() => { console.log('TIMEOUT', problems.join('\n')); app.exit(2); }, 112000);
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch { /* not there yet */ } await wait(100); } return false; };
const at = (page) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes(`/rest/${page}.html`)); const js = (w, c) => w.webContents.executeJavaScript(c, true);
const shot = async (w, name) => { if (!pics) return; const p = await w.webContents.capturePage(); fs.writeFileSync(path.join(pics, `${name}.png`), p.toPNG()); };
let started = false;
app.on('browser-window-created', (_e, w) => {
  w.webContents.on('console-message', (m) => { if (m.level === 'error' && !require('./not-ours.cjs')(m)) problems.push(`${w.webContents.getURL()}: ${m.message}`); });
  w.webContents.once('did-finish-load', () => { if (started || !w.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) return; started = true; setTimeout(() => (demo ? medicine(w) : all(w)).catch((e) => problems.push(e.stack)).then(() => { console.log(problems.length ? `rest check: ${problems.length} problems\n${problems.join('\n')}` : 'rest check: all good'); require('./leave.cjs')(problems.length ? 1 : 0); }), demo ? 0 : 1500); });
});
const press = (w, type, keyCode) => w.webContents.sendInputEvent({ type, keyCode });
const fits = (w) => js(w, `(() => { const cut = []; for (const e of document.querySelectorAll('button, h1, h2, p, span')) { const r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).visibility !== 'hidden' && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < -1 || r.left < -1)) cut.push(e.textContent.trim().slice(0, 40)); } return cut; })()`);

const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
/** WCAG 2.2 AA on one screen. */
const read = async (w, name) => { const found = await js(w, `${axe}; axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] }).then((r) => r.violations.map((v) => v.id + ': ' + v.nodes.slice(0, 3).map((x) => x.target.join(' ') + ' ' + (x.any[0]?.data?.contrastRatio || '')).join(' | ')))`); check(`${name} is accessible${found.length ? ` (${found.join('; ')})` : ''}`, !found.length); };

async function medicine(w) {
  await until(() => js(w, 'Boolean(window.api?.rest)')); await js(w, 'window.api.rest.set({ enabled: true, strictMode: true }).then(() => window.api.rest.do("breakNow"))');
  check('a strict break is on the screen', await until(() => at('break')[0]?.isVisible(), 5000));
  check('the medicine closes it', await until(() => at('break').length === 0, 40000)); const v = await js(w, 'window.api.rest.get()'); check('and the break is off the clock until later', v.medicine && ['working', 'deferred'].includes(v.timer.phase));
  check('no break can start now', await js(w, 'window.api.rest.do("breakNow").then(() => false, () => true)')); check('the alarm comes up', await until(() => BrowserWindow.getAllWindows().some((x) => x.getTitle() === 'Medicine' && x.isVisible()), 40000)); await wait(1500); check('with no break in front of it', at('break').length === 0 && at('stand').length === 0);
}

const part = process.env.PART; const parts = { panel, breaks, stand, handover };
async function all(w) { w.setBounds(screen.getPrimaryDisplay().workArea); await wait(900); for (const [n, run] of Object.entries(parts)) if (part ? part === n : n !== 'handover') await run(w, (c) => js(w, c)); }

async function panel(w, show) {
  check('the button is above the themes', await show('(() => { const b = document.querySelector(".rs-btn"); const t = [...document.querySelectorAll(".corner .round")]; return innerWidth < 1660 ? Boolean(b) : t[0].contains(b) && t.length === 3; })()'));
  await show('document.querySelector(".rs-btn").click(); 0'); check('it opens its panel', await until(() => show('document.querySelector("dialog.rest-sheet")?.open'))); await wait(500);
  check('it says its name', await show('document.querySelector(".rest-sheet h1")?.textContent === "Breather"')); check('which starts turned off', await show('window.api.rest.get().then((v) => !v.on)')); await shot(w, 'panel-off'); await show('document.querySelector(".rs-acts .primary").click(); 0'); check('one press turns it on', await until(() => show('window.api.rest.get().then((v) => v.on && v.timer.phase === "working")')));
  await show(`window.api.rest.set({ zones: [{ label: 'Class', days: [1, 3], start: '03:00', end: '03:30', enabled: true }, { label: 'Team call', days: [1, 2, 3, 4, 5], start: '02:00', end: '02:15', enabled: true }], standEnabled: true })`); await show('document.querySelector("dialog.rest-sheet").close(); 0'); await wait(500); await show('document.querySelector(".rs-btn").click(); 0'); await until(() => show('document.querySelector("dialog.rest-sheet")?.open'));
  for (const [i, name] of ['rhythm', 'break', 'stand', 'sound', 'waits', 'week'].entries()) {
    await show(`document.querySelectorAll('.rs-tabs button')[${i}].click(); 0`); await wait(450); await shot(w, `panel-${name}`);
    const bad = await show(`(() => { const d = document.querySelector('dialog.rest-sheet'); const b = d.querySelector('.rs-body'); const r = d.getBoundingClientRect(); const out = []; if (b.scrollHeight > b.clientHeight + 1) out.push('scrolls ' + (b.scrollHeight - b.clientHeight)); if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) out.push('outside the window'); for (const e of d.querySelectorAll('.rs-head *, .rs-part:not([inert]) :is(button, p, span)')) if (!e.closest('.only-read, .rs-files') && e.scrollWidth > e.clientWidth + 2 && e.clientWidth) out.push('cut: ' + e.textContent.slice(0, 30)); return out; })()`);
    await read(w, name); check(`${name} fits${bad.length ? ` (${bad.join(', ')})` : ''}`, !bad.length);
  }
  const named = (t) => `[...document.querySelectorAll('dialog.rest-sheet button')].find((b) => b.textContent.trim() === '${t}' && b.getClientRects().length)`;
  await show('window.api.rest.set({ workMinutes: 25 })'); await wait(1200); const end = await show('window.api.rest.get().then((v) => v.timer.endsAt)'); await show(`${named('Start again')}.click(); 0`); check('the time can start again', await until(() => show(`window.api.rest.get().then((v) => v.timer.endsAt > ${end})`)));
  await show(`${named('15 min')}.click(); 0`); check('a pause of 15 minutes', await until(() => show('window.api.rest.get().then((v) => v.timer.phase === "paused" && Math.abs(v.timer.endsAt - Date.now() - 900000) < 5000)'))); await show(`${named('Go on')}.click(); 0`); await until(() => show('window.api.rest.get().then((v) => v.timer.phase === "working")'));
  await show('document.querySelectorAll(".rs-tabs button")[4].click(); 0'); await wait(200); await show('document.querySelector(".rs-zone .icon-btn").click(); 0'); check('a quiet time can be left out without deleting it', await until(() => show('window.api.rest.get().then((v) => v.settings.zones.length === 2 && !v.settings.zones[0].enabled && document.querySelectorAll(".rs-zone.off").length === 1)')));
  await show('document.querySelectorAll(".rs-tabs button")[0].click(); 0'); await wait(200); await show('window.api.rest.set({ workMinutes: 90 })'); await show(`${named('Standard settings')}.click(); 0`); await until(() => show(`Boolean(${named('Set them back').replace('dialog.rest-sheet', 'dialog')})`)); await show(`${named('Set them back').replace('dialog.rest-sheet', 'dialog')}.click(); 0`);
  check('back to the standard settings, and your quiet times stay', await until(() => show('window.api.rest.get().then((v) => v.on && v.settings.workMinutes !== 90 && v.settings.zones.length === 2)')));
  await show('document.querySelectorAll("dialog[open]").forEach((d) => d.close()); 0');
}

/** How smooth it is. Before 6.2 three huge blurred shapes moved behind a break: 3 frames a second on a PC without a graphics card, and slow on every other. */
const FRAMES = `new Promise((r) => { const t0 = performance.now(); let n = 0; const f = (t) => { n++; t - t0 < 2500 ? requestAnimationFrame(f) : r(n / ((t - t0) / 1000)); }; requestAnimationFrame(f); })`;
const HEAVY = `document.getAnimations().map((a) => a.effect?.target).filter((e) => e && innerWidth * innerHeight * .1 < e.offsetWidth * e.offsetHeight && /blur/.test(getComputedStyle(e).filter + getComputedStyle(e).backdropFilter)).length`;
async function smooth(w, name) { const fps = await js(w, FRAMES); console.log(`   ${name}: ${fps.toFixed(0)} frames a second`); check(`${name} is smooth (${fps.toFixed(1)})`, fps > 10); check(`${name} moves nothing large that is blurred`, await js(w, HEAVY) === 0); }

async function breaks(w, show) {
  await show('window.api.rest.set({ enabled: true, standEnabled: true, breakMinutes: 0.5, longBreakEnabled: false, confirmEnd: true }).then(() => window.api.rest.do("breakNow"))');
  check('a break covers every screen', await until(() => at('break').length === screen.getAllDisplays().length && at('break').every((b) => b.isVisible()))); const b = at('break')[0]; await wait(5000); await shot(b, 'break'); await read(b, 'the break'); await smooth(b, 'a break'); let cut = await fits(b); check(`it fits ${cut.join(', ')}`, !cut.length);
  check('the rain is playing', await until(() => js(b, 'true'), 100) && await until(async () => b.webContents.isCurrentlyAudible() || !process.env.AUDIO, 4000));
  press(b, 'keyDown', 'Escape'); await wait(2500); press(b, 'keyUp', 'Escape'); await wait(300); check('a short Esc does nothing', !b.isDestroyed() && at('break').length > 0); press(b, 'keyDown', 'Escape'); await wait(5400); check('holding Esc for 5 seconds ends it', await until(() => at('break').length === 0, 5000)); if (!b.isDestroyed()) press(b, 'keyUp', 'Escape');
  await wait(800); await show('window.api.rest.do("breakNow")'); await until(() => at('break')[0]?.isVisible()); check('at the end it waits for you', await until(() => js(at('break')[0], '!document.getElementById("backActions").hidden'), 36000)); await wait(1200); await shot(at('break')[0], 'break-back'); await read(at('break')[0], 'its end'); await js(at('break')[0], 'document.getElementById("back").click(); 0'); check('and closes when you’re back', await until(() => at('break').length === 0));
}

async function stand(w, show) {
  await show('window.api.rest.set({ enabled: true, standEnabled: true, standRoutine: "short", standGuideSeen: true }).then(() => window.api.rest.do("standNow"))'); check('raise your desk', await until(() => at('stand')[0]?.isVisible())); const s = at('stand')[0]; const click = (x, id) => js(x, `document.getElementById('${id}').click(); 0`);
  await wait(2500); await shot(s, 'stand-raise'); await read(s, 'raise'); let cut = await fits(s); check(`it fits ${cut.join(', ')}`, !cut.length); await click(s, 'deskPrimary'); check('the moves start', await until(() => js(s, '!document.getElementById("exerciseView").hidden && document.getElementById("exTitle").textContent.length > 2')));
  await wait(7000); await shot(s, 'stand-move'); await read(s, 'the move'); await smooth(s, 'a move'); cut = await fits(s); check(`the moves fit ${cut.join(', ')}`, !cut.length); check('and the figure and the words don’t touch', await js(s, '(() => { const a = document.querySelector(".ex-figure svg").getBoundingClientRect(); const b = document.querySelector(".ex-text").getBoundingClientRect(); return a.right <= b.left + 1 || a.bottom <= b.top + 1; })()'));
  await click(s, 'exMini'); check('or a little window in the corner', await until(() => at('dock')[0]?.isVisible() && at('stand').length === 0)); const d = at('dock')[0]; await wait(1200); await shot(d, 'dock'); await read(d, 'the corner'); const left = await js(d, 'document.body.innerText'); await wait(1600); check('that counts the time', /\d+:\d\d/.test(left) && left !== await js(d, 'document.body.innerText'));
  await show('window.api.rest.guide()'); check('the guide opens', await until(() => at('guide')[0]?.isVisible())); await wait(900); await shot(at('guide')[0], 'guide'); await read(at('guide')[0], 'the guide'); check('with something in it', await js(at('guide')[0], 'document.getElementById("guide").children.length > 0 && document.body.innerText.length > 900')); at('guide')[0].close();
  await js(d, 'window.rest.act("sitNow"); 0'); check('time to sit', await until(() => at('stand')[0]?.isVisible())); await wait(1500); await shot(at('stand')[0], 'stand-lower'); await click(at('stand')[0], 'deskPrimary'); check('sitting down closes it all', await until(() => at('stand').length === 0 && at('dock').length === 0));
}

async function handover(w, show) {
  const get = () => show('window.api.rest.get()'); let v = await get(); check('an open app is recognised by its lock file', fs.readdirSync(app.getPath('userData')).includes(LOCK));
  check('the settings came along', v.on && v.settings.workMinutes === 35 && v.settings.breakMinutes === 4 && v.settings.strictMode && !v.settings.standEnabled && v.settings.zones[0]?.label === 'Class');
  check('Forty waits while Focus Point is open', v.other && v.timer.phase === 'off'); await show('document.querySelector(".rs-btn").click(); 0'); await until(() => show('document.querySelector("dialog.rest-sheet")?.open')); await wait(500); check('and says so', await show('!document.querySelector(".rs-note").hidden && /still open/.test(document.querySelector(".rs-note").textContent)')); await shot(w, 'panel-other');
  fs.rmSync(path.join(old, LOCK)); const over = await until(async () => { v = await get(); return !v.other && v.timer.phase === 'working'; }, 14000); check(`once it’s closed, Forty takes over (${v.other ? 'still waiting for it' : v.timer.phase})`, over); await wait(400); await show('document.querySelectorAll(".rs-tabs button")[5].click(); 0'); await wait(400); await shot(w, 'panel-brought');
  const days = await show('window.api.rest.days()'); check('the days came along, the old ones too', Object.keys(days).length === 2 && Object.values(days).reduce((n, d) => n + d.completed, 0) === 8); check('your music has a name and no path', v.music[0] === 'A song.wav' && !JSON.stringify(v).includes(path.dirname(old)));
  const got = await show(`(async () => { const u = '/rest-music/0?x'; const all = await fetch(u); const some = await fetch(u, { headers: { Range: 'bytes=100-199' } }); const a = new Audio(u); await new Promise((ok, no) => { a.onloadedmetadata = ok; a.onerror = no; }); return [all.status, (await all.arrayBuffer()).byteLength, some.status, (await some.arrayBuffer()).byteLength, a.duration]; })()`); check(`your music plays (${got.join(', ')})`, got[0] === 200 && got[1] === 16044 && got[2] === 206 && got[3] === 100 && got[4] === 2);
  check('nothing of Focus Point was changed', JSON.parse(fs.readFileSync(path.join(old, 'settings.json'))).workMinutes === 35 && fs.readdirSync(old).length === 3);
}
