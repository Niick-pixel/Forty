// Breaks inside the app: connects the service to Windows, the windows and the page.
const path = require('path');
const { Rest } = require('./service');
const { createRestWindows } = require('./windows');
const { createDetector } = require('./fullscreen');
const { createKeyBlocker } = require('./keyblock');
const { FocusPoint } = require('./bring');
const { MUSIC } = require('./settings');

/** @param {{ electron, dir, file, medicine, focus, theme, themeBg, isQuitting, notify, changed, bring, unitMs }} deps */
function startRest({ electron: { BrowserWindow, screen, ipcMain, powerMonitor, dialog, app, shell }, readJson, writeJson, file, appUrl, addFiles, icon, medicine, focus, theme, themeBg, isQuitting, notify, changed, bring, unitMs }) {
  const windows = createRestWindows({ BrowserWindow, screen, appUrl, icon, themeBg, isQuitting, medicine });
  const rest = new Rest({
    load: () => readJson(file, null), save: (v) => writeJson(file, v), windows, keys: createKeyBlocker(), isFullscreen: createDetector(), idleSeconds: () => powerMonitor.getSystemIdleTime(),
    medicine, focus, theme, unitMs, old: bring ? new FocusPoint(['Focus Point', 'focus-point'].map((n) => path.join(app.getPath('appData'), n))) : null,
    note: (title, body) => notify({ title, body, silent: true }), changed,
  });
  addFiles('/rest-music/', (name) => rest.music(name));
  const clock = setInterval(() => { try { rest.tick(); } catch (err) { console.error('rest:', err); } }, 1000);
  for (const e of ['lock-screen', 'suspend']) powerMonitor.on(e, () => rest.timer.goAway());
  for (const e of ['unlock-screen', 'resume']) powerMonitor.on(e, () => rest.timer.comeBack());

  const FROM_PAGE = new Set(['breakNow', 'standNow', 'pause', 'resume', 'restart', 'reset']);
  ipcMain.handle('rest:get', () => rest.view());
  ipcMain.handle('rest:set', (_e, patch) => rest.set(patch));
  ipcMain.handle('rest:do', (_e, what, arg) => { if (!FROM_PAGE.has(what)) throw new Error('Unknown.'); return rest.act(what, arg); });
  ipcMain.handle('rest:playing', (_e, on) => { rest.playing = Boolean(on); });
  ipcMain.handle('rest:days', () => rest.days());
  ipcMain.handle('rest:clearDays', () => rest.clearDays());
  ipcMain.handle('rest:guide', () => windows.openGuide(theme()));
  ipcMain.handle('rest:apps', () => (process.platform === 'win32' ? shell.openExternal('ms-settings:appsfeatures') : null)); // where Focus Point is uninstalled
  ipcMain.handle('rest:addMusic', async (e) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Add your own music', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Music', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'webm'] }] });
    return canceled ? rest.view() : rest.addMusic(filePaths.filter((f) => MUSIC.test(f)));
  });
  ipcMain.handle('rest:removeMusic', (_e, i) => rest.removeMusic(i));

  const mine = (fn) => (e, ...a) => { if (windows.owns(e.sender)) return fn(...a); return null; }; // a window that is fading out has nothing to say any more
  ipcMain.handle('restwin:act', mine((what, arg) => { rest.act(what, arg); }));
  ipcMain.handle('restwin:size', mine((w, h) => windows.sizeDock(w, h)));
  ipcMain.handle('restwin:guide', mine(() => windows.openGuide(theme())));
  ipcMain.handle('restwin:remember', mine((what, v) => { if (['standVoice', 'standMuted', 'standGuideSeen'].includes(what)) rest.set({ [what]: Boolean(v) }); }));

  return Object.assign(rest, { windows, end: () => { clearInterval(clock); rest.stop(); windows.destroy(); } });
}

module.exports = { startRest };
