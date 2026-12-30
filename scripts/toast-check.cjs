// The buttons on a reminder, in the real app with a throwaway folder: electron -r ./scripts/toast-check.cjs .
// On Windows the press goes through Windows itself (press-toast.ps1). Elsewhere it's sent to the notification.
const { app, Notification } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFile } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgn-')); app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
require('electron').globalShortcut.register = () => false;
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, dailyHello: false, bar: 5, morningCheckin: false, knowsName: true, persistNotice: false, offlineMode: true, quietStart: '', quietEnd: '', dailyReminder: false, launchAtLogin: false }));
const WIN = process.platform === 'win32'; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; const ok = (what, yes) => { console.log(`${yes ? 'ok  ' : 'BAD '} ${what}`); if (!yes) bad++; };
const shown = []; const events = new Set(); const show = Notification.prototype.show; Notification.prototype.show = function () { shown.push(this); this.on('show', () => events.add(`${this.title} show`)); if (String(this.id || '').length > 64) ok('Windows allows 64 characters for the id', false); this.on('failed', (_e, err) => ok(`Windows takes the notification (${err})`, false)); return show.call(this); };
if (!WIN) Notification.isSupported = () => true; // a build machine without a desktop
const { REAL } = require('../src/main/core/identity.js'); const { toId } = require('../src/main/life/toasts.js');
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, WIN ? 110000 : 40000);
const ps = (args) => new Promise((done, no) => execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...args], { timeout: 40000 }, (err, out, e) => (err ? no(new Error(e || err.message)) : done(out.trim()))));
/** A press on the button with this word. */
async function press(n, key, word) {
  const i = n.actions.findIndex((a) => a.text === word);
  if (WIN) await ps(['-File', path.join(__dirname, 'press-toast.ps1'), app.toastActivatorCLSID, REAL.id, `type=action&action=${i}&tag=${toId('nag', key)}`]); else n.emit('action', { actionIndex: i }, i, -1);
  await wait(700);
}
let on = false;
app.on('browser-window-created', (_e, win) => win.webContents.once('did-finish-load', () => { if (on || !win.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) return; on = true; go(win).catch((e) => { console.log('FAILED', e); app.exit(1); }); }));
async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); await wait(WIN ? 6000 : 2500); // the activator is registered in the background
  const d = new Date(Date.now() - 60000); const p2 = (n) => String(n).padStart(2, '0'); const day = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; const time = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const remind = async (title, annoy) => { const id = await js(`api.life.addPlan({ title: ${JSON.stringify(title)}, date: '${day}', time: '${time}', annoy: '${annoy}' })`); await js('api.setSettings({ gameSounds: true }).then(() => 1)'); await wait(1200); return { n: shown.find((x) => x.title === title), key: `plan:${id}|${day}|${time}`, id }; };
  const plan = (id) => js(`api.life.plans('${day}', '${d.getFullYear() + 1}-01-02').then((xs) => xs.find((p) => p.id === '${id}') || null)`);
  const a = await remind('Water the plants', 'nag'); ok('the reminder is there, with three buttons', a.n?.actions.map((x) => x.text).join() === 'Done,In 30 minutes,Not today');
  if (WIN) {
    ok(`Windows knows how to find Forty again (${app.toastActivatorCLSID})`, /[0-9A-F-]{36}/i.test(app.toastActivatorCLSID));
    ok('and which program to start', /electron/i.test(await ps(['-Command', `(Get-ItemProperty 'HKCU:\\Software\\Classes\\CLSID\\${app.toastActivatorCLSID}\\LocalServer32').'(default)'`])));
    // Windows says itself what it did with it. A plain one, as Forty always showed, is the comparison: a build machine may keep none at all.
    const plain = new Notification({ id: 'plain', title: 'Plain', body: 'Without buttons' }); plain.show(); await wait(2500);
    const kept = (await Notification.getHistory()).map((x) => x.id); const ours = kept.includes(toId('nag', a.key)); const wpn = await ps(['-Command', `$null=[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]; "setting: " + [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('${REAL.id}').Setting; Get-Service Wpn* | ForEach-Object { $_.Name + ' ' + $_.Status }; "session " + (Get-Process -Id $PID).SessionId + ", explorer: " + @(Get-Process explorer -ErrorAction SilentlyContinue).Count`]).catch((err) => err.message.slice(0, 300));
    console.log(`note: kept ${JSON.stringify(kept)}; shown: ${JSON.stringify([...events])}; ${wpn.replace(/\s*\r?\n/g, '; ')}`);
    ok('Windows took it', events.has('Water the plants show')); ok('and treats it like a plain one', ours === kept.includes('plain'));
  }
  await press(a.n, a.key, 'Done'); ok('Done ticks the plan', Boolean((await plan(a.id))?.doneAt));
  const b = await remind('Call the bank', 'nudge'); await press(b.n, b.key, 'Not today'); const moved = await plan(b.id); ok('Not today moves it to tomorrow', moved && moved.on > day);
  const said = shown.at(-1); ok('and says so, with Undo', said.title === 'Moved to tomorrow: Call the bank' && said.actions[0]?.text === 'Undo');
  const c = await remind('Post the letter', 'nag'); await press(c.n, c.key, 'In 30 minutes'); ok('In 30 minutes: it stops asking, and stays open', await js(`api.life.today().then((t) => !t.nags.some((n) => n.key === ${JSON.stringify(c.key)}))`) && !(await plan(c.id)).doneAt);
  if (WIN) { // the same with a press on the banner itself, where this machine shows one
    const e = await remind('Take the bins out', 'nag'); await wait(2500);
    const how = await ps(['-Command', `Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes; $r=[Windows.Automation.AutomationElement]::RootElement; $c=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty,'Not today'); $b=$r.FindFirst('Descendants',$c); if($b){$b.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke(); 'pressed'}else{'no banner'}`]).catch((err) => err.message.slice(0, 200)); await wait(1200);
    if (how === 'pressed') ok('the button on the banner itself works', (await plan(e.id)).on > day); else console.log(`note: the banner couldn't be pressed here (${how})`);
  }
  console.log(bad ? `${bad} BAD` : 'buttons on reminders: all good'); app.exit(bad ? 1 : 0);
}
