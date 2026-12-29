// The small window for the desktop: the glass, the next thing and the next dose. Off until you choose it.
// It can tick the next thing, take that back, note a glass and open Forty; nothing else. A dose is only
// shown: answering one needs its name and its time in front of you, so a click opens the medicine page.
const path = require('path');

const W = 268; const H = 336;

/** What comes next, and what kind it is. The time that's nearest first, then your three, then the rest. */
function nextThing(d, now) {
  const open = d.plans.filter((p) => !p.doneAt); const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const timed = open.filter((p) => p.time).sort((a, b) => a.time.localeCompare(b.time)); const plan = (p) => p && { kind: 'plan', id: p.id, title: p.title, time: p.time || null, late: Boolean(p.time && p.time < hm) };
  const soon = timed.find((p) => p.time >= hm); const top = d.top.find((t) => t.text && !t.doneAt); const item = d.sent.find((x) => !x.done_at); const habit = d.habits.find((h) => h.due && !h.done && h.kind === 'tick' && h.rule.freq !== 'times');
  return plan(soon) || (top && { kind: 'top', id: String(top.slot), title: top.text, time: null }) || plan(timed[0]) || (item && { kind: 'list', id: item.id, title: item.text, time: null }) || plan(open[0]) || (habit && { kind: 'habit', id: habit.id, title: habit.name, time: null }) || null;
}

function createSmall({ BrowserWindow, screen, ipcMain, appUrl, icon, store, themeBg, isQuitting, space, nextDose, checked, capture, open, now = () => new Date() }) {
  let win = null; let last = null; let timer = null;
  const send = () => { if (win && !win.isDestroyed()) win.webContents.send('small:changed'); };

  /** Where it was, if that place still exists; otherwise the lower right corner. */
  function place() {
    const b = store.get().smallAt; const on = b && screen.getAllDisplays().some(({ workArea: a }) => b.x + W > a.x + 40 && b.x < a.x + a.width - 40 && b.y >= a.y - 10 && b.y < a.y + a.height - 40);
    if (on) return { x: b.x, y: b.y }; const { workArea: a } = screen.getPrimaryDisplay(); return { x: a.x + a.width - W - 16, y: a.y + a.height - H - 16 };
  }

  function make() {
    win = new BrowserWindow({
      ...place(), width: W, height: H, show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: store.get().smallTop, hasShadow: false, title: 'Forty, small', icon,
      webPreferences: { preload: path.join(__dirname, '..', '..', 'small-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
    });
    win.removeMenu();
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('close', (e) => { if (!isQuitting()) { e.preventDefault(); off(); } });
    win.on('moved', () => { const { x, y } = win.getBounds(); store.set({ smallAt: { x, y } }); });
    win.on('closed', () => { win = null; });
    win.webContents.on('render-process-gone', () => { win?.destroy(); });
    win.once('ready-to-show', () => win?.showInactive()); // it never takes the keyboard away from what you're doing
    win.loadURL(appUrl('/small/index.html'));
    timer = setInterval(send, 60 * 1000); // "next" moves along with the clock
  }
  function drop() { clearInterval(timer); timer = null; const w = win; win = null; w?.destroy(); }
  const off = () => { store.set({ small: false }); drop(); };

  const mine = (fn) => (e, ...a) => { if (!win || e.sender !== win.webContents) throw new Error('Not allowed.'); if (!space) throw new Error('Your Life data couldn’t be opened.'); return fn(...a); };
  const saved = (r) => { space.touch(); checked(); return r; };
  const mark = ({ kind, id, date }, done) => {
    if (kind === 'plan') space.plans.setDone(id, date, done); else if (kind === 'top') space.day.setTop(date, Number(id), { done }); else if (kind === 'list') space.day.editItem(id, { done }); else if (kind === 'habit') space.day.setHabit(id, date, done);
  };
  ipcMain.handle('small:get', mine(() => {
    const d = space.today(); const s = store.get(); const dose = nextDose();
    return { theme: s.theme, bg: themeBg(), sounds: s.uiSounds, water: d.water, goal: d.goals.water, next: nextThing(d, now()), left: d.things ? Math.round(d.things * (1 - d.share)) : 0, things: d.things, undo: Boolean(last && last.date === d.date),
      dose: dose ? { at: dose.at, name: s.smallNames ? dose.name : null } : null, top: s.smallTop };
  }));
  ipcMain.handle('small:tick', mine(() => { const d = space.today(); const n = nextThing(d, now()); if (!n) return null; mark({ ...n, date: d.date }, true); last = { ...n, date: d.date }; return saved(n.title); }));
  ipcMain.handle('small:undo', mine(() => { if (!last) return; const x = last; last = null; mark(x, false); saved(); }));
  ipcMain.handle('small:drink', mine((n) => { const day = space.day.today(); space.day.addMetric(day, 'water', n === -1 ? -1 : 1); return saved(space.day.metric(day, 'water') || 0); }));
  ipcMain.handle('small:add', mine(() => capture()));
  ipcMain.handle('small:open', mine((where) => open(where === 'meds' ? '#/life/meds' : '#/life/today')));
  ipcMain.handle('small:close', mine(() => { off(); }));

  return {
    get window() { return win; },
    changed: send,
    /** Follows the settings: there or not, on top or not. */
    apply() { const s = store.get(); if (!s.small || !space) { if (win) drop(); return; } if (!win) make(); else { win.setAlwaysOnTop(s.smallTop); send(); } },
    destroy: drop,
  };
}

module.exports = { createSmall, nextThing };
