// IPC shared by both spaces: settings, keys, cache, updates, the window. Arguments are validated here.
const fs = require('fs');
const path = require('path');
const { clipboard, nativeImage, ClipboardItem } = require('electron');
const { isAllowedLink } = require('./links');
const { buildExport, readExport, stageImport } = require('./transfer');

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

const { NAMES } = require('./secrets');

function registerCoreIpc({ ipcMain, app, shell, store, secrets, cache, updater, guard, onSettingsChanged, appInfo = () => ({}), dir, backups, storageIssues, life, sync = () => null, relaunch, dialog, getWindow }) {
  const handle = (channel, fn) => ipcMain.handle(channel, (_e, ...args) => fn(...args));

  // --- settings
  handle('settings:get', () => store.get());
  handle('settings:set', (partial) => {
    const next = store.set(partial && typeof partial === 'object' ? partial : {});
    onSettingsChanged(next);
    return next;
  });
  handle('settings:reset', () => {
    const next = store.reset();
    onSettingsChanged(next);
    return next;
  });

  // --- your own wallpaper: a copy, made smaller, next to the settings. The picture you picked isn't touched.
  const wallFile = path.join(dir, 'wallpaper.jpg');
  handle('wall:picture', () => { try { return fs.readFileSync(wallFile); } catch { return null; } });
  handle('wall:pick', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(getWindow(), { title: 'A picture for the background', properties: ['openFile'], filters: [{ name: 'Pictures', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (canceled || !filePaths[0]) return false;
    let img = nativeImage.createFromPath(filePaths[0]); if (img.isEmpty()) throw new Error('This picture can’t be read. A JPG or PNG works.');
    const { width, height } = img.getSize(); if (Math.max(width, height) > 2880) img = img.resize(width >= height ? { width: 2880, quality: 'best' } : { height: 2880, quality: 'best' });
    fs.writeFileSync(`${wallFile}.tmp`, img.toJPEG(88)); fs.renameSync(`${wallFile}.tmp`, wallFile);
    const next = store.set({ wallpaper: 'own', wallPicture: Date.now() }); onSettingsChanged(next); return true;
  });

  // --- optional API keys (values never leave the main process)
  handle('secrets:status', () => secrets.status());
  handle('secrets:set', (name, value) => { if (NAMES[name]?.own) throw new Error('Unknown key'); return secrets.set(str(name, 20), str(value, 200)); });

  handle('cache:size', () => cache.sizeBytes());
  handle('cache:clear', () => {
    cache.clear();
    return true;
  });

  // --- your data: backups, restore, export, import
  handle('data:status', () => ({ issues: storageIssues(), lifeOpen: Boolean(life.get()), lifeError: life.error(), folder: dir, backups: backups.list() }));
  handle('data:backup', () => { if (!backups.create('manual')) throw new Error('There is nothing to back up yet.'); return backups.list(); });
  handle('data:openFolder', () => { shell.openPath(dir); return true; });
  handle('data:restore', (id) => { backups.stageBackup(str(id, 60)); relaunch(); return true; });
  handle('data:export', async () => {
    if (!life.get()) throw new Error('life.db isn’t open, so an export would be incomplete.');
    const d = new Date();
    const name = `Mind-Gym-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const { canceled, filePath } = await dialog.showSaveDialog(getWindow(), { title: 'Export everything', defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'Forty export', extensions: ['json'] }] });
    if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, JSON.stringify(buildExport(dir, { exportLife: life.exportLife, version: app.getVersion() })));
    return path.basename(filePath);
  });
  // --- the same data on your other computers
  const need = () => { const s = sync(); if (!s) throw new Error('The Life database isn’t open, so this can’t be changed right now.'); return s; };
  const cloud = () => { const at = [process.env.OneDriveConsumer, process.env.OneDrive, process.env.OneDriveCommercial].find((p) => p && fs.existsSync(p)); return at ? path.join(at, 'Forty') : null; };
  const syncStatus = () => { const s = sync(); return s ? { ...s.status(), oneDrive: cloud() } : null; };
  handle('sync:status', syncStatus);
  handle('sync:use', async (where) => {
    let at = where === 'onedrive' ? cloud() : null;
    if (where === 'onedrive' && !at) throw new Error('Forty can’t find OneDrive on this computer. Is it installed and signed in?');
    if (at) fs.mkdirSync(at, { recursive: true });
    else {
      const { canceled, filePaths } = await dialog.showOpenDialog(getWindow(), { title: 'A folder that all your computers can reach', properties: ['openDirectory', 'createDirectory'], defaultPath: cloud() ? path.dirname(cloud()) : app.getPath('documents') });
      if (canceled || !filePaths[0]) return null; at = filePaths[0];
    }
    need().start(at); await need().tick(); return syncStatus();
  });
  handle('sync:now', async () => { await need().tick(); return syncStatus(); });
  handle('sync:stop', () => { need().stop(); return syncStatus(); });
  handle('sync:answer', (what) => { need().answer(what === 'back' ? 'back' : 'gone'); return syncStatus(); });
  handle('sync:older', () => need().older());
  handle('sync:bring', (id) => { need().bring(str(id, 2000)); return true; });
  handle('sync:open', () => { const f = need().status().folder; if (f) shell.openPath(f); return true; });

  let picked = null; // the file you chose, waiting for your OK
  handle('data:pickImport', async () => {
    picked = null;
    const { canceled, filePaths } = await dialog.showOpenDialog(getWindow(), { title: 'Import a Forty export', properties: ['openFile'], filters: [{ name: 'Forty export', extensions: ['json'] }] });
    if (canceled || !filePaths[0]) return null;
    if (fs.statSync(filePaths[0]).size > 500 * 1024 * 1024) throw new Error('This file is too large to be a Forty export.');
    const { data, summary } = readExport(fs.readFileSync(filePaths[0], 'utf8'));
    picked = data;
    return { file: path.basename(filePaths[0]), ...summary };
  });
  handle('data:import', () => {
    if (!picked) throw new Error('Choose a file first.');
    stageImport(backups, picked, { importLife: life.importLife });
    relaunch();
    return true;
  });

  // --- app
  handle('app:info', () => ({ version: app.getVersion(), packaged: app.isPackaged, platform: process.platform, ...appInfo() }));
  handle('app:copyPicture', async (data) => {
    const m = typeof data === 'string' && data.length < 20e6 && /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(data); if (!m) throw new Error('That isn’t a picture.');
    const img = nativeImage.createFromBuffer(Buffer.from(m[1], 'base64')); if (img.isEmpty()) throw new Error('That isn’t a picture.'); await clipboard.write([new ClipboardItem({ 'image/png': new Blob([img.toPNG()], { type: 'image/png' }) })]); return true;
  });
  handle('app:openExternal', (url) => {
    if (!isAllowedLink(url)) return false;
    shell.openExternal(url);
    return true;
  });
  handle('updater:state', () => updater.state());
  handle('updater:check', () => updater.check());
  handle('updater:install', () => { if (!updater.install()) throw new Error('A medicine dose is close, so the update waits. It installs after that.'); return true; });
  handle('window:fullscreen', (on) => guard.setFullscreen(Boolean(on)));
  handle('window:toggleMaximize', () => guard.toggleMaximize());
  handle('app:changelog', () => {
    try { return fs.readFileSync(path.join(app.getAppPath(), 'CHANGELOG.md'), 'utf8').slice(0, 200000); } catch { return ''; }
  });
}

module.exports = { registerCoreIpc };
