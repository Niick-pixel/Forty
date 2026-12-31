// The screens of a break and a stand: one over every monitor, the little one in the corner while you stand, and the guide.
// From Focus Point 1.8.1. They have a preload of their own and reach nothing else in Forty.
const path = require('path');

const PILL = { width: 252, height: 64 }; const NOTE = { width: 408, height: 144 }; const MARGIN = 14; const FADE = 1600;

function createRestWindows({ BrowserWindow, screen, appUrl, icon, themeBg, isQuitting, medicine = () => false }) {
  let breaks = []; let stands = []; let dock = null; let guide = null; let note = null;
  const alive = (w) => Boolean(w && !w.isDestroyed());
  const send = (w, channel, v) => { if (alive(w)) w.webContents.send(channel, v); };
  const kill = (list) => { for (const w of list) if (alive(w)) w.destroy(); };

  const web = () => ({ preload: path.join(__dirname, '..', '..', 'rest-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' });
  function make(options, page) {
    const w = new BrowserWindow({ show: false, icon, webPreferences: web(), ...options }); w.removeMenu();
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault());
    w.loadURL(appUrl(`/rest/${page}.html`)); return w;
  }

  /** A window comes and goes softly. It's a solid one: a see-through one over a whole monitor is work for the graphics card on every frame,
      and keeps everything behind it drawing too. */
  function dim(w, from, to, ms) {
    clearInterval(w.dimming); const t0 = Date.now();
    w.dimming = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / ms); if (alive(w)) w.setOpacity(from + (to - from) * p); if (p === 1 || !alive(w)) clearInterval(w.dimming); }, 30);
  }

  /** One window over each monitor. pageOf(primary) says what's on it. */
  function cover(page, title, channel, pageOf) {
    const main = screen.getPrimaryDisplay().id; const list = [];
    for (const display of screen.getAllDisplays()) {
      const primary = display.id === main;
      const w = make({ ...display.bounds, title, frame: false, backgroundColor: themeBg(), resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: true, skipTaskbar: true, alwaysOnTop: true, hasShadow: false }, page);
      w.primary = primary; w.setAlwaysOnTop(true, 'screen-saver'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      w.on('close', (e) => { if (!isQuitting()) e.preventDefault(); });
      w.webContents.once('did-finish-load', () => { if (!alive(w) || !list.includes(w)) return; send(w, channel, w.pageOf(primary)); w.setOpacity(0); w.setFullScreen(true); w.show(); dim(w, 0, 1, 900); if (primary) w.focus(); });
      w.webContents.on('render-process-gone', () => { if (alive(w)) w.destroy(); }); // a broken page never keeps your screen
      w.pageOf = pageOf; list.push(w);
    }
    return list;
  }
  function fade(list) { for (const w of list) { send(w, 'rest:closing'); dim(w, 1, 0, FADE - 200); } setTimeout(() => kill(list), FADE); }

  const api = {
    openBreak(pageOf) {
      kill(breaks); const list = cover('break', 'Break', 'rest:break', pageOf); breaks = list;
      for (const w of list) w.on('blur', () => setTimeout(() => { // it stays in front, but never in front of a medicine
        if (!alive(w) || breaks !== list || medicine()) return; const f = BrowserWindow.getFocusedWindow(); if (f && list.includes(f)) return;
        w.setAlwaysOnTop(true, 'screen-saver'); w.moveTop(); if (w.primary) w.focus();
      }, 150));
    },
    breakWaits() { for (const w of breaks) send(w, 'rest:waiting'); },
    closeBreak() { const list = breaks; breaks = []; if (list.length) fade(list); },

    openStand(pageOf) {
      if (stands.some(alive)) { for (const w of stands) if (alive(w)) { w.pageOf = pageOf; send(w, 'rest:stand', pageOf(w.primary)); } return; }
      stands = cover('stand', 'Stand', 'rest:stand', pageOf);
    },
    closeStand() { const list = stands; stands = []; if (list.length) fade(list); },

    openDock(pageOf) {
      if (alive(dock)) { send(dock, 'rest:stand', pageOf(true)); return; }
      const a = screen.getPrimaryDisplay().workArea;
      const w = make({ ...PILL, x: a.x + a.width - PILL.width - MARGIN, y: a.y + a.height - PILL.height - MARGIN, title: 'Standing', frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
        focusable: false }, 'dock'); // a click works, but the keyboard stays with what you're working on
      w.setAlwaysOnTop(true, 'pop-up-menu'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); dock = w;
      w.webContents.once('did-finish-load', () => { if (alive(w)) { send(w, 'rest:stand', pageOf(true)); w.showInactive(); } });
      const above = setInterval(() => { if (alive(w) && w.isVisible() && !medicine()) w.moveTop(); }, 5000);
      w.on('closed', () => { clearInterval(above); if (dock === w) dock = null; });
    },
    /** It grows and shrinks from its lower right corner. */
    sizeDock(width, height) {
      if (!alive(dock)) return; const w = Math.round(Math.min(460, Math.max(180, Number(width) || 0))); const h = Math.round(Math.min(320, Math.max(56, Number(height) || 0)));
      const b = dock.getBounds(); const a = screen.getDisplayMatching(b).workArea; const within = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      dock.setBounds({ x: within(b.x + b.width - w, a.x, a.x + a.width - w), y: within(b.y + b.height - h, a.y, a.y + a.height - h), width: w, height: h });
    },
    closeDock() { const w = dock; dock = null; if (alive(w)) { send(w, 'rest:closing'); setTimeout(() => kill([w]), 600); } },
    standState(st) { send(dock, 'rest:state', st); },

    /** The card before a break, on the screen you're working on. A window of ours, not a notification: Windows swallows those with Do not disturb on, or during a full-screen video. */
    openNote(data) {
      api.closeNote(); const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
      const w = make({ ...NOTE, x: a.x + a.width - NOTE.width - 4, y: a.y + a.height - NOTE.height - 4, title: 'Break soon', frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, focusable: false }, 'note');
      w.setAlwaysOnTop(true, 'pop-up-menu'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); note = w;
      w.webContents.once('did-finish-load', () => { if (alive(w) && note === w) { send(w, 'rest:note', data); w.showInactive(); } }); w.on('closed', () => { if (note === w) note = null; });
    },
    closeNote() { const w = note; note = null; if (alive(w)) { send(w, 'rest:closing'); setTimeout(() => kill([w]), 350); } },

    openGuide(theme) {
      if (alive(guide)) { guide.show(); guide.focus(); return; } const a = screen.getPrimaryDisplay().workArea;
      guide = make({ width: Math.min(1500, a.width - 80), height: Math.min(1000, a.height - 60), minWidth: 520, minHeight: 480, title: 'Pelvic floor guide', backgroundColor: themeBg() }, 'guide');
      guide.webContents.once('did-finish-load', () => { send(guide, 'rest:theme', theme); guide?.show(); }); guide.on('closed', () => { guide = null; });
    },
    theme(name) { for (const w of [...breaks, ...stands, dock, guide, note]) send(w, 'rest:theme', name); },

    /** Everything that covers something goes, at once. The one in the corner stays: it's in nobody's way. */
    clear() { const list = [...breaks, ...stands]; breaks = []; stands = []; if (note) list.push(note); note = null; kill(list); },
    destroy() { api.clear(); kill([dock, guide]); },
    owns: (wc) => BrowserWindow.getAllWindows().some((w) => alive(w) && w.webContents === wc && [...breaks, ...stands, dock, guide, note].includes(w)),
    get all() { return { breaks, stands, dock, guide, note }; },
  };
  return api;
}

module.exports = { createRestWindows };
