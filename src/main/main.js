const fs = require('fs');
const path = require('path');
const {
  app, BrowserWindow, Tray, Menu, screen, ipcMain, protocol, shell, dialog, session, net, Notification, nativeImage, safeStorage, powerMonitor, powerSaveBlocker, globalShortcut,
} = require('electron');
const { Store } = require('./core/store');
const { Stats } = require('./gym/stats');
const { Daily } = require('./gym/daily');
const { OwnChess } = require('./gym/own-chess');
const { Ratings } = require('./gym/rating');
const { KeywordBank } = require('./gym/keywords');
const { createUpdater } = require('./core/updater');
const { guardWindow } = require('./core/window-guard');
const { registerSchemes, handleProtocol, handleCacheProtocol, addMount, addFiles, appUrl, SCHEME, CACHE_SCHEME, ROOT } = require('./core/protocol');
const { DiskCache } = require('./core/cache');
const { createProviders } = require('./gym/providers/registry');
const { Learning } = require('./gym/learning');
const { KeywordSessions } = require('./gym/session');
const { isAllowedLink } = require('./core/links');
const { registerGymIpc } = require('./gym/ipc');
const { registerCoreIpc } = require('./core/ipc');
const { pinIdentity, PREVIEW_DEFAULTS } = require('./core/identity');
const { Engines } = require('./gym/engines');
const { Knowledge } = require('./gym/knowledge');
const { Secrets } = require('./core/secrets');
const { Media } = require('./gym/media');
const { Srs } = require('./gym/srs');
const { Ai } = require('./gym/ai');
const { Reminders } = require('./gym/reminders');
const { Backups, DB: LIFE_DB } = require('./core/backup');
const { dosesBetween } = require('./core/alarms/schedule');
const { configureRecovery, report, storageIssues, readJson, writeJson } = require('./core/json-file');
const { LifeDb, MIGRATIONS } = require('./life/db');
const { lifePart } = require('./life/shared');
const { mindPart } = require('./gym/shared');
const { Sync } = require('./core/sync/sync');
const { Meds } = require('./life/meds');
const { registerLifeIpc, registerSpaceIpc } = require('./life/ipc');
const { Calendars } = require('./life/calendars');
const { Work } = require('./work/work');
const { registerWorkIpc } = require('./work/ipc');
const { LifeSpace } = require('./life/space');
const { createCapture } = require('./life/capture-window');
const { createSmall } = require('./life/small-window');
const { Toasts } = require('./life/toasts');
const { AlarmService } = require('./core/alarms/service');
const { createAlarmWindows } = require('./core/alarms/window');
const { PhoneBackup, phoneDoses } = require('./core/alarms/phone');
const { readEvents } = require('./core/alarms/engine');
const { runner, Volume, Wake } = require('./core/alarms/windows-helpers');
const { startRest } = require('./rest/index');
const { exportLife, importLife } = require('./life/transfer');
const { localDateKey } = require('../shared/rng.js');

const ASSETS = path.join(__dirname, '..', '..', 'assets');
// Started by Windows at login: come up minimized on the taskbar (or hidden in the tray), not in your face.
const FROM_TOAST = process.argv.includes('-Embedding'); // Windows started us because you pressed a button on a notification
let START_HIDDEN = process.argv.includes('--hidden') || FROM_TOAST;
const IDLE_INSTALL_SEC = 10 * 60; // install a downloaded update after 10 idle minutes
let installingUpdate = false;

// Title-bar colors for each theme (must match src/renderer/theme.css).
const THEMES = {
  night:  { bg: '#12131f', fg: '#c9c6e8' },
  dusk:   { bg: '#1c1426', fg: '#e4c9e0' },
  forest: { bg: '#0f1a17', fg: '#bfdccd' },
  sand:   { bg: '#f3eee6', fg: '#5a4f45' },
  day:    { bg: '#e6e9ee', fg: '#3a4354' },
};
const TITLEBAR_HEIGHT = 40;
// The bar behind the window buttons is see-through, so the aurora runs under them.
const overlay = (theme) => ({ color: process.platform === 'win32' ? '#00000000' : theme.bg, symbolColor: theme.fg, height: TITLEBAR_HEIGHT });

const ME = pinIdentity(app, require('../../package.json')); // before the lock and before any file
const DEV = ME.preview || !app.isPackaged;
// npm run alarm:demo: the real alarm at five times the speed, in a throwaway folder.
const DEMO = DEV && process.argv.includes('--alarm-demo');
if (DEMO) app.setPath('userData', fs.mkdtempSync(path.join(require('os').tmpdir(), 'mind-gym-demo-')));

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

registerSchemes(protocol);

let store;
let life = null; // life.db; null if it couldn't be opened (the rest of the app still works)
let lifeError = null;
let backups;
let stats;
let ratings;
let bank;
let updater;
let cache;
let providers;
let learning;
let sessions;
let win = null;
/** The small PowerShell helpers in assets/windows. */
const windowsRun = runner({ scripts: path.join(ASSETS, 'windows').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`) });
let guard = null;
let tray = null;
let quitting = false;
let reminderTimer = null;
let reminders = null;
let meds = null;
let alarms = null;
let alarmWindows = null;
let helpers = null;
let phone = null;
let space = null; // everything in Life except medicine; null if life.db couldn't be opened
let work = null; // job applications; in life.db too
let capture = null;
let small = null; // the small window for the desktop
let syncAsked = false;
let sync = null; // the same data on your other computers; null when life.db isn't open
let rest = null; // breaks and standing
let toasts = null; // Life's reminders, with buttons

const dateKey = (ms = Date.now()) => localDateKey(ms);

/** What the window's X does. "tray" needs the tray icon; without it we minimize instead, so
 * Forty never becomes an invisible process you can't get back to. */
function closeAction(s = store.get()) {
  if (s.closeAction === 'quit') return 'quit';
  return s.closeAction === 'tray' && s.trayIcon ? 'tray' : 'minimize';
}

// Windows drops a notification's click handler (and can drop the toast) once the JS object is
// garbage-collected, so keep each one referenced until it's closed.
const liveNotes = new Set();
function notify(opts, onClick) {
  if (!Notification.isSupported()) return null;
  const n = new Notification(opts);
  liveNotes.add(n);
  const done = () => liveNotes.delete(n);
  n.on('click', () => { done(); onClick?.(); });
  n.on('close', done);
  n.on('failed', done);
  n.show();
  setTimeout(done, 10 * 60 * 1000); // Action Center keeps old toasts; don't hold them forever
  return n;
}

function broadcast(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// ---------------------------------------------------------------------------
// Window

function visibleOnSomeDisplay(b) {
  return screen.getAllDisplays().some(({ workArea: w }) =>
    b.x < w.x + w.width - 80 && b.x + b.width > w.x + 80 && b.y >= w.y - 10 && b.y < w.y + w.height - 80);
}

function createWindow() {
  const settings = store.get();
  const theme = THEMES[settings.theme] || THEMES.night;
  const saved = settings.windowBounds;
  const bounds = saved && visibleOnSomeDisplay(saved) ? saved : { width: 1280, height: 820 };

  win = new BrowserWindow({
    ...bounds,
    minWidth: 900,
    minHeight: 620,
    show: false,
    title: ME.name,
    icon: path.join(ASSETS, 'icon.png'),
    backgroundColor: theme.bg,
    titleBarStyle: 'hidden',
    titleBarOverlay: overlay(theme),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required', // reminder sounds play even when the window is hidden
      backgroundThrottling: false,
    },
  });
  win.removeMenu();
  guard = guardWindow(win, { screen, getSettings: () => store.get() });

  // No navigation away from the app, no new windows; allowed links open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedLink(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`${SCHEME}://`)) e.preventDefault();
  });

  win.loadURL(appUrl('/index.html'));
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(store.get().look.size / 100));
  win.once('ready-to-show', () => {
    if (!START_HIDDEN) win.show();
    else if (closeAction() !== 'tray') win.minimize(); // shows it minimized on the taskbar, without focus
  });

  let saveTimer = null;
  const saveBounds = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (win && !win.isDestroyed() && !win.isMaximized() && !win.isFullScreen() && !guard.isPseudoMaximized()) {
        store.set({ windowBounds: win.getBounds() });
      }
    }, 500);
  };
  win.on('resize', saveBounds);
  win.on('move', saveBounds);
  win.on('blur', () => broadcast('window:blur'));
  win.on('focus', () => broadcast('window:focus'));

  win.on('close', (e) => {
    // Closing keeps Forty running so reminders still work: minimized on the taskbar (default)
    // or hidden in the tray. Only "Quit" (or the "quit" setting) really ends it.
    if (quitting) return;
    const action = closeAction();
    if (action === 'quit' && !meds?.list().some((m) => m.status === 'active')) return;
    e.preventDefault();
    if (action === 'quit') { confirmQuit(); return; } // it names your next dose first
    if (action === 'minimize') {
      win.minimize();
    } else {
      win.hide();
      if (!store.get().trayNoticeShown) {
        store.set({ trayNoticeShown: true });
        notify({ title: 'Forty is still running', body: 'It’s in the tray (click ^ on the taskbar if you don’t see it), so your reminders keep working.', silent: true }, showWindow);
      }
    }
  });
  win.on('closed', () => { win = null; });
}

function showWindow() {
  if (!win) createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Forty in front of you, on one page. Right after a start the page has to load first. */
function openAt(hash) {
  showWindow();
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(() => broadcast('navigate', hash), 300)); else broadcast('navigate', hash);
}

function applyTheme(themeName) {
  const theme = THEMES[themeName] || THEMES.night;
  if (win && !win.isDestroyed()) {
    win.setBackgroundColor(theme.bg);
    try {
      win.setTitleBarOverlay(overlay(theme));
    } catch { /* not supported on this platform */ }
  }
}

// ---------------------------------------------------------------------------
// Optional extras

/** A glass from the tray: saved, and said, because you don't see the page. */
function drankOne() {
  const day = space.day.today(); space.day.addMetric(day, 'water', 1); space.touch(); alarms?.check();
  notify({ title: `${space.day.metric(day, 'water')} of ${space.day.goals().water} glasses today`, body: 'Noted.', silent: true }, () => { showWindow(); broadcast('navigate', '#/life/today'); });
}

/** Breaks in the tray: what's next, and the three things you'd want without opening Forty. */
function restMenu() {
  const v = rest?.view(); const open = { label: 'Breather…', click: () => { showWindow(); if (win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(() => broadcast('navigate', '#rest'), 300)); else broadcast('navigate', '#rest'); } };
  if (!v?.on || v.other) return [open, { type: 'separator' }]; const act = (what, arg) => () => { try { rest.act(what, arg); } catch (err) { notify({ title: 'Not now', body: err.message, silent: true }); } }; const t = v.timer; const at = (ms) => new Date(ms).toTimeString().slice(0, 5);
  return [
    { label: t.phase === 'working' ? `Next break at ${at(t.endsAt)}` : t.phase === 'paused' ? (t.endsAt ? `Breaks are paused until ${at(t.endsAt)}` : 'Breaks are paused') : t.phase === 'deferred' ? 'A break is waiting' : 'Breaks', enabled: false },
    { label: 'Take a break now', click: act('breakNow') }, ...(v.settings.standEnabled ? [{ label: 'Stand now', click: act('standNow') }] : []),
    t.phase === 'paused' ? { label: 'Go on with breaks', click: act('resume') } : { label: 'Pause breaks', submenu: [['For 15 minutes', 15], ['For 30 minutes', 30], ['For 1 hour', 60], ['For 2 hours', 120], ['Until I turn them on', null]].map(([label, m]) => ({ label, click: act('pause', m) })) },
    ...(t.phase === 'working' ? [{ label: 'Start the time again', click: act('restart') }] : []),
    open, { type: 'separator' },
  ];
}

function trayMenu() {
  const st = reminders?.status(); const go = (to) => () => { showWindow(); broadcast('navigate', to); };
  return Menu.buildFromTemplate([
    { label: 'Open Forty', click: showWindow },
    ...(space ? [ // no doses here: an answer to a medicine needs its name and its time in front of you
      { label: 'Add something', click: () => capture?.toggle() },
      { label: 'Home', click: go('#/life/today') },
      ...(store.get().nav.life.some((n) => n.id === 'focus' && !n.off) ? [{ label: 'Start focus', click: go('#/life/focus') }] : []),
      { label: 'Drank a glass of water', click: drankOne },
      { type: 'separator' },
    ] : []),
    { label: st?.due ? `Start the ${st.due.time} check-in` : 'Quick check-in', click: () => { showWindow(); broadcast('navigate', '#/checkin'); } },
    { label: 'Daily Mix', click: () => { showWindow(); broadcast('navigate', '#/mix'); } },
    { label: 'Review cards', click: () => { showWindow(); broadcast('navigate', '#/review'); } },
    { type: 'separator' },
    ...restMenu(),
    { label: 'Quit', click: confirmQuit },
  ]);
}

const doseTime = (d) => { const t = new Date(d.at); const today = localDateKey(d.at) === dateKey(); return `${d.local.slice(11)}${today ? ' today' : ` on ${t.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}`}`; };

async function confirmQuit() {
  const s = store.get();
  const open = [...(alarms?.state?.bell || []), ...(alarms?.state?.ringing || []), ...(alarms?.state?.snoozed || [])];
  const next = alarms?.status().next;
  if (open.length || next) {
    const lines = [
      open.length ? `${[...new Set(open.map((d) => meds.describe(d).name))].join(', ')} still needs an answer. It rings again when you open Forty.` : null,
      next ? `${next.item ? 'Next alarm' : 'Next dose'}: ${next.name}, ${doseTime(next)}.` : null,
      'The medicine alarm can’t ring while Forty is closed.',
    ].filter(Boolean);
    const { response } = await dialog.showMessageBox({
      type: 'warning', buttons: ['Quit anyway', 'Keep running'], defaultId: 1, cancelId: 1, noLink: true,
      title: `Quit ${ME.name}?`, message: `Quit ${ME.name}?`, detail: lines.join('\n\n'),
    });
    if (response !== 0) return;
  } else if (s.dailyReminder) {
    const { response } = await dialog.showMessageBox({
      type: 'question', buttons: ['Quit', 'Keep running'], defaultId: 1, cancelId: 1, noLink: true,
      title: `Quit ${ME.name}?`, message: `Quit ${ME.name}?`,
      detail: s.launchAtLogin ? 'Reminders stop until you open it again or Windows restarts.' : 'Reminders stop until you open it again.',
    });
    if (response !== 0) return;
  }
  quitting = true;
  app.quit();
}

function applyTray(enabled) {
  if (enabled && !tray) {
    const icon = nativeImage.createFromPath(path.join(ASSETS, 'tray.png'));
    tray = new Tray(icon);
    tray.setToolTip(ME.name);
    tray.setContextMenu(trayMenu());
    tray.on('click', showWindow);
    refreshPresence();
  } else if (!enabled && tray) {
    tray.destroy();
    tray = null;
  }
}

// A small orange dot for the taskbar button when a check-in is due (BGRA pixels, no file needed).
let dueBadgeImage = null;
function dueBadge() {
  if (dueBadgeImage) return dueBadgeImage;
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      const a = Math.max(0, Math.min(1, 7.5 - d)); // anti-aliased edge
      const ring = d > 5.5; // white ring so it reads on any taskbar colour
      const i = (y * size + x) * 4;
      buf[i] = ring ? 255 : 0x1c; buf[i + 1] = ring ? 255 : 0x72; buf[i + 2] = ring ? 255 : 0xcb; buf[i + 3] = Math.round(a * 255);
    }
  }
  dueBadgeImage = nativeImage.createFromBitmap(buf, { width: size, height: size });
  return dueBadgeImage;
}

/** Taskbar progress toward today's goal, a badge when a check-in is due, and the tray tooltip. */
function refreshPresence() {
  if (!store || !reminders) return;
  const s = store.get();
  const todayMs = stats.summary().today.ms || 0;
  const goalMs = s.dailyGoalMinutes * 60 * 1000;
  const st = reminders.status();
  if (win && !win.isDestroyed()) {
    try {
      if (s.taskbarProgress && todayMs < goalMs) win.setProgressBar(Math.max(0.03, todayMs / goalMs), { mode: st.due ? 'paused' : 'normal' });
      else win.setProgressBar(-1);
      win.setOverlayIcon(st.due ? dueBadge() : null, st.due ? 'Check-in due' : '');
    } catch { /* not supported on this platform */ }
  }
  if (tray) {
    const mins = Math.floor(todayMs / 60000);
    const extra = st.due ? ` · ${st.due.time} check-in due` : st.next ? ` · next check-in ${st.next.time}` : '';
    tray.setToolTip(`Forty · ${mins} of ${s.dailyGoalMinutes} min today${extra}`);
    tray.setContextMenu(trayMenu());
  }
}

/** Fires a reminder: a notification, Forty's own sound, and in mandatory mode the check-in. */
function fireReminder(f, { test = false } = {}) {
  const s = store.get();
  const body = f.mandatory
    ? `Time for your ${f.time} check-in: ${s.checkinMinutes} minutes.${f.repeat ? ' It’s still waiting.' : ''}`
    : `Ten minutes for your brain? Your ${f.time} check-in is ready (${s.checkinMinutes} min).`;
  notify({ title: test ? 'Forty (test)' : f.mandatory ? 'Check-in time' : 'Forty', body, silent: true },
    () => { showWindow(); broadcast('navigate', '#/checkin'); });
  broadcast('reminder:fire', { ...f, sound: s.reminderSound, volume: s.reminderVolume, minutes: s.checkinMinutes, open: false });
  if (f.mandatory && !test) {
    showWindow();
    win?.flashFrame(true);
  }
}

/** Forty rarely quits now, so a downloaded update installs while you're away from the computer
 * (and Forty isn't in front), then comes back minimized. Otherwise it would wait forever. */
function maybeInstallUpdate() {
  if (updater?.state().status !== 'ready') return;
  const inUse = win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() && win.isFocused();
  if (inUse || powerMonitor.getSystemIdleTime() < IDLE_INSTALL_SEC) return;
  if (alarms?.busy() || rest?.busy()) return; // never near a dose, and not while you rest or stand
  if (installingUpdate) return;
  installingUpdate = true;
  store.set({ relaunchHidden: true });
  updater.install();
  // if the installer didn't take over, start normally next time and try again later
  setTimeout(() => { installingUpdate = false; store.set({ relaunchHidden: false }); }, 60 * 1000);
}

/** Levels 1 to 3 of the annoyance dial. Shown by Windows, never inside Mind. */
function tickLife() {
  if (!space || alarms?.view().doses.length) return; // the medicine alarm comes first
  const s = store.get();
  try {
    for (const n of space.tick({ quietStart: s.quietStart, quietEnd: s.quietEnd })) {
      toasts.remind(n);
      broadcast('life:nag', { sound: s.reminderSound === 'none' ? 'chime' : s.reminderSound, volume: n.volume });
    }
    toasts.keep(space.waiting({ all: true }).map((n) => n.key));
  } catch (err) { console.error('life reminders:', err.message); }
}

function tickReminders() {
  tickLife();
  maybeInstallUpdate();
  if (!reminders) return;
  const { fire } = reminders.tick();
  if (fire) fireReminder(fire);
  refreshPresence();
}

function applyLoginItem(enabled) {
  if (!app.isPackaged || ME.preview) return; // only the real app starts with Windows
  app.setLoginItemSettings({ openAtLogin: enabled, args: ['--hidden'] });
}

function onSettingsChanged(next) {
  applyTheme(next.theme);
  win?.webContents.setZoomFactor(next.look.size / 100);
  applyTray(next.trayIcon);
  applyLoginItem(next.launchAtLogin);
  if (!next.allowFullscreen && win && win.isFullScreen()) win.setFullScreen(false);
  tickReminders(); small?.apply(); rest?.windows.theme(next.theme);
  broadcast('settings:changed', next);
}

// ---------------------------------------------------------------------------
// The same data on your other computers, through a folder of your choice. core/sync does the work; here it meets the app.

function startSync(dir, { learning: lessons, daily, ownChess, media, restored }) {
  if (!life) return; // the page says why the database isn't open
  let look = JSON.stringify(store.get()); const words = () => new Set(lessons.userKeywords().map((k) => k.id)); let known = words();
  sync = new Sync({
    dir, app: app.getVersion(), schema: MIGRATIONS.length, before: () => { backups.create('before'); },
    parts: [lifePart({ life, version: MIGRATIONS.length }), mindPart({ dir, store, stats, ratings, daily, ownChess, learning: lessons, media })],
    ready: () => (storageIssues().some((i) => i.kind === 'unreadable') ? 'A file of Forty can’t be opened on this computer. Restart Forty first.' : null),
    changed: () => {
      broadcast('sync:changed'); const asks = Boolean(sync?.question); // a stop nobody notices would be worse than a question
      if (asks && !syncAsked) notify({ title: 'A lot disappeared at once', body: 'Forty isn’t passing that on to your other computers until you say what happened.', silent: true }, () => { showWindow(); broadcast('navigate', '#/settings/data'); });
      syncAsked = asks;
    },
    applied: (names) => {
      if (names.has('life')) { meds?.reload(); space?.touch(); broadcast('work:changed'); alarms?.check(); phone?.soon(); }
      if (names.has('mind')) {
        const now = words(); for (const k of lessons.userKeywords()) if (!bank.get(k.id)) bank.add(k); for (const id of known) if (!now.has(id)) bank.remove(id); known = now;
        const next = store.get(); if (JSON.stringify(next) !== look) { look = JSON.stringify(next); onSettingsChanged(next); }
      }
    },
  });
  const bad = storageIssues().filter((i) => i.kind === 'corrupt').map((i) => i.file);
  sync.begin({ restored: Boolean(restored), damaged: [bad.includes(LIFE_DB) && 'life', bad.some((f) => f !== LIFE_DB) && 'mind'].filter(Boolean) });
}

// ---------------------------------------------------------------------------
// The medicine alarm. The logic is in core/alarms; this connects it to Windows.

function startAlarms(dir, { ipcMain: ipc, secrets }) {
  meds = new Meds({ getLife: () => life, dir });
  const isWindows = process.platform === 'win32';
  space = life ? new LifeSpace({ life, meds, changed: () => { broadcast('life:changed'); small?.changed(); sync?.soon(); }, onFocusTime: (s) => {
    const [title, body] = s.rest ? ['The break is over', `Round ${s.round + 1} of ${s.rounds} is ready when you are.`] : s.then === 'break' ? [`Round ${s.round} of ${s.rounds} done`, `${s.title}. Take ${s.restMin} minutes off.`] : s.then === 'over' ? ['All rounds done', `${s.title}: that was round ${s.rounds} of ${s.rounds}.`] : ['Time’s up', `${s.title}: ${s.plannedMin} minutes done. Finish it, or take a few more.`];
    notify({ title, body, silent: true }, () => { showWindow(); broadcast('navigate', '#/life/focus'); });
    const set = store.get(); broadcast('life:nag', { sound: set.reminderSound === 'none' ? 'chime' : set.reminderSound, volume: set.reminderVolume });
  } }) : null;
  if (space) {
    work = new Work({ life, changed: () => { broadcast('work:changed'); broadcast('life:changed'); sync?.soon(); } });
    space.extra = work; // interviews in the calendar, and Work's reminders
    toasts = new Toasts({
      direct: isWindows, open: openAt,
      make: (opts) => (Notification.isSupported() ? new Notification(opts) : null),
      keys: () => space.nagKeys(),
      doses: () => (alarms?.state?.bell || []).map((d) => d.key),
      take: (key) => { const r = alarms.taken(key); if (r.ask) { openAt('#/life/meds'); return { say: 'You logged this one a short time ago. Answer it in Forty.' }; } return r.already ? { gone: true } : { say: `Taken at ${new Date().toTimeString().slice(0, 5)}`, event: r.event }; },
      untake: (event) => { try { return alarms.undo(event); } catch { return false; } },
      answer: (key, what) => { const r = space.answerNag(key, what); alarms?.check(); return r; },
      takeBack: (n) => { try { const done = space.plans.undo(n); space.touch(); alarms?.check(); return Boolean(done); } catch { return false; } },
    });
    const file = path.join(dir, 'calendar.json');
    space.calendars = new Calendars({ secrets, load: () => readJson(file, null), save: (d) => writeJson(file, d), fetch: (url, opts) => session.fromPartition('mind-gym-net').fetch(url, opts), changed: () => broadcast('life:changed'),
      allowed: () => (DEMO ? 'Not in the demo.' : store.get().offlineMode ? 'Offline mode is on in Settings.' : !net.isOnline() ? 'There’s no internet right now.' : null) });
    setTimeout(() => space.calendars.tick(), 15 * 1000); setInterval(() => space.calendars.tick(), 5 * 60 * 1000);
  }
  const run = windowsRun;
  const volumeFile = path.join(dir, 'volume-before.json');
  helpers = {
    volume: new Volume({ run, load: () => readJson(volumeFile, null), save: (v) => writeJson(volumeFile, v) }),
    wake: new Wake({ run, name: `${ME.folder} wake`, exe: process.execPath }),
    /** Keeps the Windows task in step with the next doses. */
    planWake: async (changed = false) => {
      if (!isWindows || helpers.testingWake) return;
      const on = meds.settings().wake;
      if (!on) { if (changed) await helpers.wake.clear(); return; }
      const now = Date.now();
      const doses = [...meds.scheds, ...alarms.deps.source.schedules().filter((s) => s.kind === 'list')].flatMap((s) => dosesBetween(s, now + 3 * 60000, now + 7 * 86400000)).sort((a, b) => a.at - b.at);
      await helpers.wake.set(doses.map((d) => d.at - 2 * 60000));
    },
  };
  // Optional and off at first: a push on your phone, scheduled ahead on an ntfy server.
  const phoneFile = path.join(dir, 'phone.json'); // which messages are waiting there; the topic itself is encrypted
  const phoneNet = session.fromPartition('mind-gym-phone');
  phoneNet.setUserAgent('reminders'); // nothing about the app or you
  phone = new PhoneBackup({
    fetch: (url, opts) => phoneNet.fetch(url, opts),
    load: () => readJson(phoneFile, {}), save: (v) => writeJson(phoneFile, v),
    topic: { get: () => secrets.get('phone'), set: (v) => secrets.set('phone', v) },
    doses: (from, to) => phoneDoses({ schedules: meds.scheds, events: meds.log, pause: meds.settings().pause, dosesBetween, readEvents, now: Date.now() }, from, to),
    blocked: () => (DEMO ? 'Not in the demo.' : store.get().offlineMode ? 'Offline mode is on in Settings, so nothing new is sent or cancelled.' : null),
    changed: () => broadcast('meds:changed'),
  });
  alarmWindows = createAlarmWindows({ BrowserWindow, screen, appUrl, iconPath: path.join(ASSETS, 'icon.png'), isQuitting: () => quitting, theme: () => THEMES[store.get().theme] || THEMES.night });
  const themed = (v) => ({ ...v, theme: store.get().theme });
  let blocker = null;
  let lastPlan = 0;
  alarms = new AlarmService({
    pace: DEMO ? 5 : 1,
    source: space ? space.joinAlarm(meds.source()) : meds.source(),
    window: { ...alarmWindows, show: (v) => alarmWindows.show(themed(v)), update: (v) => alarmWindows.update(themed(v)), restart: (v) => alarmWindows.restart(themed(v)) },
    note: (d) => {
      notify({ title: d.item ? 'In 5 minutes' : 'Medicine in 5 minutes', body: [d.name, d.strength, d.amount].filter(Boolean).join(', '), silent: true }, () => { showWindow(); broadcast('navigate', d.item ? '#/life/today' : '#/life/meds'); });
      if (isWindows && !meds.settings().volumeAssist) {
        helpers.volume.get().then((v) => {
          if (v && (v.muted || v.level < 0.1)) notify({ title: v.muted ? 'Your PC is muted' : 'Your PC’s volume is very low', body: 'You may not hear the alarm in 5 minutes.', silent: true });
        }).catch(() => {}); // no speaker, or PowerShell is blocked: the alarm still shows
      }
    },
    bell: (doses) => {
      rest?.medicine(); // a break leaves the screen first
      alarmWindows.bell();
      if (toasts) toasts.dose(doses, meds.settings().bellMin);
      else notify({ title: `Time for your ${doses[0].local.slice(11)}`, body: doses.map((d) => d.name).join(', '), silent: true }, () => openAt('#/life/meds'));
    },
    bellOver: (keys) => toasts?.keepDoses(keys),
    beep: () => shell.beep(),
    keepAwake: (on) => {
      if (on && blocker === null) blocker = powerSaveBlocker.start('prevent-display-sleep');
      else if (!on && blocker !== null) { powerSaveBlocker.stop(blocker); blocker = null; }
    },
    flash: (on) => alarmWindows.flash(on),
    volume: (on) => {
      if (!isWindows) return null;
      return on ? (meds.settings().volumeAssist ? helpers.volume.raise(meds.settings().volumeCap) : null) : helpers.volume.restore();
    },
    active: (on) => {
      if (on) rest?.medicine(); // a break leaves the screen first
      broadcast('alarm:active', on); // a running game pauses, and isn't penalised
      const d = alarms.view().doses[0];
      if (on && d && !alarms.view().test) notify({ title: `Time for your ${d.local.slice(11)}`, body: 'The alarm rings until you answer it.', silent: true });
    },
    changed: () => {
      broadcast('meds:changed'); sync?.soon();
      phone.soon();
      if (Date.now() - lastPlan > 10 * 60000) { lastPlan = Date.now(); helpers.planWake().catch((err) => console.error('wake task:', err.message)); }
    },
  });
  /** The page as it prints (only the sheet for the doctor, see body.css), saved where you say. */
  const savePdf = async (sender, name) => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), `${name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'Forty'}.pdf`), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, await sender.printToPDF({ pageSize: 'A4', margins: { top: 0.6, bottom: 0.6, left: 0.6, right: 0.6 } }));
    return path.basename(filePath);
  };
  registerLifeIpc({
    savePdf,
    ipcMain: ipc, meds, alarms, alarmWindows, helpers, isWindows, phone,
    health: () => {
      const s = meds.settings();
      return { ...alarms.status(), phone: phone.status(), packaged: app.isPackaged && !ME.preview, startsWithWindows: isWindows ? app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin : null, soundTestedAt: s.soundTestedAt, wakeTest: s.wakeTest, wake: s.wake, volumeAssist: s.volumeAssist };
    },
  });

  capture = createCapture({ BrowserWindow, screen, globalShortcut, ipcMain: ipc, appUrl, icon: path.join(ASSETS, 'icon.png'), theme: () => store.get().theme, themeBg: () => (THEMES[store.get().theme] || THEMES.night).bg, isQuitting: () => quitting, space, saved: () => alarms.check() });
  small = createSmall({ BrowserWindow, screen, ipcMain: ipc, appUrl, icon: path.join(ASSETS, 'icon.png'), store, themeBg: () => (THEMES[store.get().theme] || THEMES.night).bg, isQuitting: () => quitting, space, nextDose: () => alarms.status().next, checked: () => alarms.check(), capture: () => capture.toggle(), open: (to) => { showWindow(); broadcast('navigate', to); } });
  /** A map or a note, saved where you say. */
  const saveFile = async (name, kind, data) => {
    const [ext, label] = { png: ['png', 'Picture'], md: ['md', 'Markdown'] }[kind] || [];
    if (!ext || typeof data !== 'string' || data.length > 80e6) throw new Error('That can’t be saved.');
    const bytes = ext === 'png' ? Buffer.from(data.replace(/^data:image\/png;base64,/, ''), 'base64') : Buffer.from(data, 'utf8');
    if (ext === 'png' && bytes.readUInt32BE(0) !== 0x89504e47) throw new Error('That can’t be saved.');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), `${name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'Forty'}.${ext}`), filters: [{ name: label, extensions: [ext] }] });
    if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, bytes);
    return path.basename(filePath);
  };
  const safety = () => { try { backups.create('before'); } catch (err) { report({ kind: 'backup-failed', file: 'before', detail: err.message }); } };
  registerSpaceIpc({ ipcMain: ipc, space, alarms, capture, saveFile, safety });
  // A job's page is read with a session of its own: no cookies, nothing kept, and nothing in the request that says who's asking.
  const jobNet = session.fromPartition('work-read'); jobNet.setUserAgent(jobNet.getUserAgent().split(' ').filter((x) => !x.includes('/') || /^(Mozilla|AppleWebKit|Chrome|Safari)\//.test(x)).join(' '));
  registerWorkIpc({ ipcMain: ipc, work, safety,
    net: { fetch: (url, opts) => jobNet.fetch(url, opts), allowed: () => (DEMO ? 'Not in the demo.' : store.get().offlineMode ? 'Offline mode is on in Settings.' : !net.isOnline() ? 'There’s no internet right now.' : null) },
    open: (url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); },
    saveCsv: async (text) => { const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), 'Job applications.csv'), filters: [{ name: 'CSV', extensions: ['csv'] }] }); if (canceled || !filePath) return null; fs.writeFileSync(filePath, text); return path.basename(filePath); },
    openCsv: async () => {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Bring in a list of applications', properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv', 'tsv', 'txt'] }] }); if (canceled || !filePaths[0]) return null;
      if (fs.statSync(filePaths[0]).size > 20e6) throw new Error('This file is too big for a list of jobs.');
      const b = fs.readFileSync(filePaths[0]); let text = b.toString('utf8'); if (b[0] === 0xff && b[1] === 0xfe) text = b.toString('utf16le'); else if (text.includes('\ufffd')) text = b.toString('latin1'); // Excel saves both
      return { name: path.basename(filePaths[0]), text };
    },
  });
  small.apply();
  if (space && !DEMO) capture.setKey(space.me().captureKey);

  // Windows can change its time zone while we run; Node keeps the old one until told to look again.
  if (!process.env.TZ) setInterval(() => { delete process.env.TZ; }, 15 * 1000);
  setInterval(() => phone.sync(), 10 * 60 * 1000); // the next 48 hours move along
  powerMonitor.on('suspend', () => space?.focus.pause());
  powerMonitor.on('resume', () => { alarms.check(); phone.soon(5000); helpers.onResume?.(); });
  powerMonitor.on('unlock-screen', () => alarms.check());

  alarmWindows.prepare();
  if (DEMO) require('./life/demo').startDemo({ meds, life });
  // What you answered on another computer comes in first, so this one doesn't ring for it. It never waits long.
  const begin = () => { if (!alarms.timer) alarms.start(); };
  if (sync?.on) { setTimeout(begin, 4000); sync.run().then(begin, begin); } else { begin(); sync?.run(); }
  phone.soon(3000);
  helpers.volume.restore().catch(() => {}); // if we were closed while it was raised
}

app.on('second-instance', (_e, argv) => { if (argv.includes('--hidden') || argv.includes('-Embedding')) alarms?.check(); else showWindow(); }); // --hidden: the wake task

app.whenReady().then(() => {
  const dir = app.getPath('userData'); // %APPDATA%/Mind Gym
  // Order matters: finish a restore, save a copy of what's there, and only then open anything.
  backups = new Backups(dir);
  configureRecovery({ findBackup: (name, ok) => backups.find(name, ok), onIssue: () => broadcast('storage:issues', storageIssues()) });
  const attempt = (what, fn) => { try { return fn(); } catch (err) { console.error(`${what}:`, err); report({ kind: 'backup-failed', file: what, detail: err.message }); return null; } };
  const restored = attempt('restore', () => backups.applyPending());
  attempt('first backup', () => { if (!fs.existsSync(path.join(dir, LIFE_DB)) && !backups.list().length) backups.create('first'); });
  attempt('daily backup', () => backups.daily());
  try {
    life = new LifeDb(dir, { findDb: () => backups.findDb(), backupFirst: () => backups.create('before'), report });
  } catch (err) {
    console.error('life.db:', err);
    lifeError = err.message;
    report({ kind: 'life-closed', file: LIFE_DB, detail: err.message });
  }
  setInterval(() => attempt('daily backup', () => backups.daily()), 30 * 60 * 1000); // a PC that never restarts

  store = new Store(dir, { firstRun: ME.preview ? PREVIEW_DEFAULTS : {} });
  if (store.get().relaunchHidden) { // restarted by an idle-time update
    START_HIDDEN = true;
    store.set({ relaunchHidden: false });
  }
  stats = new Stats(dir, { dateKey });
  ratings = new Ratings(dir, { dateKey });
  const daily = new Daily(dir, { dateKey }); const ownChess = new OwnChess(dir);
  bank = KeywordBank.load();
  learning = new Learning(dir);
  for (const k of learning.userKeywords()) bank.add(k);

  // Online content is fetched only here in the main process, through the providers, on a
  // separate network session. The pages themselves can't reach the network at all.
  cache = new DiskCache(path.join(dir, 'cache'));
  const userAgent = `MindGym/${app.getVersion()} (+https://github.com/Niick-pixel/Level-up-IQ)`;
  const netSession = session.fromPartition('mind-gym-net');
  netSession.setUserAgent(userAgent); // Wikimedia asks every client to identify itself
  const secrets = new Secrets(dir, safeStorage);
  providers = createProviders({
    fetch: (url, opts) => netSession.fetch(url, opts),
    cache,
    userAgent,
    isOnline: () => net.isOnline(),
    getSettings: () => store.get(),
    getSecret: (name) => secrets.get(name),
  });
  sessions = new KeywordSessions({ bank, providers, learning, stats, ratings, dateKey });
  // Downloaded engines (Stockfish, GPL-3.0) live outside the app folder and are served read-only.
  const engines = new Engines(path.join(dir, 'engines'), {
    fetch: (url, opts) => netSession.fetch(url, opts),
    isOnline: () => net.isOnline(),
    getSettings: () => store.get(),
    bundledLicense: path.join(ROOT, 'assets', 'licenses', 'GPL-3.0.txt'),
  });
  addMount('/engines/', path.join(dir, 'engines'));
  const knowledge = new Knowledge({ bank, providers, cache, dir, getSettings: () => store.get() });
  const media = new Media(dir, { providers, bank, learning, getSettings: () => store.get() });
  const srs = new Srs(dir, { learning, getSettings: () => store.get(), dateKey });
  // Optional Claude features: off unless turned on in Settings with your own key.
  const ai = new Ai({
    fetch: (url, opts) => netSession.fetch(url, opts),
    getSecret: (name) => secrets.get(name),
    getSettings: () => store.get(),
    isOnline: () => net.isOnline(),
    dateKey,
  });

  attempt('shared folder', () => startSync(dir, { learning, daily, ownChess, media, restored }));

  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    const ok = [`${SCHEME}://`, `${CACHE_SCHEME}://`, 'devtools://', 'data:'].some((p) => details.url.startsWith(p));
    cb({ cancel: !ok });
  });
  handleProtocol(protocol);
  handleCacheProtocol(protocol, cache);

  reminders = new Reminders(dir, { dateKey, getSettings: () => store.get(), todayMs: () => stats.summary().today.ms || 0 });
  let updateNotified = null;
  updater = createUpdater({
    app,
    enabled: !ME.preview,
    hold: () => Boolean(alarms?.busy() || rest?.busy()),
    getSettings: () => store.get(),
    onChange: (s) => {
      broadcast('updater:state', s);
      // one quiet notification per downloaded version; it installs when you quit
      if (s.status === 'ready' && updateNotified !== s.version) {
        updateNotified = s.version;
        notify({ title: `Forty ${s.version} is ready`, body: 'It installs when you quit, or click to restart now.', silent: true }, () => { if (!updater.install()) notify({ title: 'The update waits', body: 'A medicine dose is close. It installs after that.', silent: true }); });
      }
    },
  });

  const deps = {
    ipcMain, app, shell, dialog, store, stats, ratings, bank, updater, dateKey, cache, providers, learning, sessions, engines, knowledge, secrets, media, srs, ai, reminders, daily, ownChess, guard: {
      setFullscreen: (on) => guard?.setFullscreen(on),
      toggleMaximize: () => guard?.toggleMaximize(),
    },
    getWindow: () => win,
    onSettingsChanged,
    onActivity: (x) => { Promise.resolve(x).finally(() => setTimeout(() => { space?.trained((stats.summary().today.ms || 0) / 60000); tickReminders(); }, 50)); return x; },
    testReminder: () => fireReminder({ time: new Date().toTimeString().slice(0, 5), mandatory: false, repeat: false }, { test: true }),
    appInfo: () => ({ name: ME.name, preview: ME.preview, dev: DEV, onBattery: powerMonitor.isOnBatteryPower(), softwareRendering: !/^enabled/.test(app.getGPUFeatureStatus().gpu_compositing || '') }),
  };
  registerCoreIpc({
    ...deps, dir, backups, storageIssues, sync: () => sync,
    life: { get: () => life, error: () => lifeError, exportLife: () => exportLife(life.db), importLife },
    relaunch: () => { quitting = true; app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--hidden' && a !== '-Embedding') }); app.quit(); },
  });
  registerGymIpc(deps);
  startAlarms(dir, deps);
  attempt('breaks', () => {
    let menuAt = '';
    rest = startRest({
      electron: { BrowserWindow, screen, ipcMain, powerMonitor, dialog, app, shell }, readJson, writeJson, file: path.join(dir, 'rest.json'), appUrl, addFiles, icon: path.join(ASSETS, 'icon.png'),
      medicine: () => { const s = alarms?.state; return Boolean(s && (s.bell?.length || s.ringing?.length || s.snoozed?.length)); }, focus: () => { const f = space?.focus.current(); return f ? { on: Boolean(f.runningSince), rest: Boolean(f.rest) } : null; },
      theme: () => store.get().theme, themeBg: () => (THEMES[store.get().theme] || THEMES.night).bg, isQuitting: () => quitting, pauseMedia: () => (process.platform === 'win32' && !DEMO ? windowsRun('media.ps1', ['pause', '-Not', ME.id], 15000) : null), bring: !DEMO && !ME.preview,
      changed: (v) => { broadcast('rest:changed', v); const key = JSON.stringify([v.on, v.other, v.timer.phase, Math.round((v.timer.endsAt || 0) / 60000), v.settings.standEnabled]); if (key !== menuAt) { menuAt = key; tray?.setContextMenu(trayMenu()); } },
    });
  });
  powerMonitor.on('on-battery', () => broadcast('power:battery', true));
  powerMonitor.on('on-ac', () => broadcast('power:battery', false));

  createWindow();
  const s = store.get();
  applyTray(s.trayIcon);
  applyLoginItem(s.launchAtLogin);
  reminderTimer = setInterval(tickReminders, 30 * 1000);
  win.webContents.once('did-finish-load', () => setTimeout(tickReminders, 1500));
  // Every press on a button, also on a notification from before a restart, and the one that started us.
  if (process.platform === 'win32' && toasts) Notification.handleActivation(({ type, arguments: args }) => { if (type === 'action') toasts.press(args); else if (type === 'click') showWindow(); });
  Notification.isSupported(); // Electron only answers Windows once this was asked; without it, a press that starts Forty is lost
  updater.start();
});

app.on('before-quit', () => {
  rest?.end();
  space?.focus.stop();
  quitting = true;
  updater?.beforeQuit();
  clearInterval(reminderTimer);
});

app.on('window-all-closed', () => {
  // the window only really closes when quitting or with "Close quits Forty"
  if (!store || quitting || closeAction() === 'quit') app.quit();
});

app.on('will-quit', () => { small?.destroy(); capture?.destroy(); alarms?.stop(); phone?.stop(); alarmWindows?.destroy(); sync?.close(); life?.close(); });
