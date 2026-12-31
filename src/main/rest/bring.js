// Focus Point's settings and history, read from its own folder. Nothing there is ever changed.
const fs = require('fs');
const path = require('path');
const { clean } = require('./settings');

const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const time = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };

class FocusPoint {
  /** dirs: where it may have kept its data (its folder was named after the app). */
  constructor(dirs) { this.dirs = dirs; }

  get dir() { return this.dirs.find((d) => fs.existsSync(path.join(d, 'settings.json'))) || null; }

  /** Is it open right now? Chromium holds this file while an app runs and Windows removes it when the app ends, also after a crash. */
  running() { const d = this.dir; if (!d) return false; try { return fs.readdirSync(d).includes(process.platform === 'win32' ? 'lockfile' : 'SingletonLock'); } catch { return false; } }

  /** What you had set. An older version had no `breakActivity`. */
  settings() {
    const s = this.dir && json(path.join(this.dir, 'settings.json')); if (!s) return null;
    if (!('breakActivity' in s)) s.breakActivity = s.showBreathing === false ? 'none' : 'breathe';
    const known = { standEnabled: true, ...s }; // it stood you up by default
    return { settings: clean(known), learned: s.coordination && typeof s.coordination === 'object' ? s.coordination : null };
  }

  historyAt() { return this.dir ? time(path.join(this.dir, 'stats.json')) : 0; }

  days() { return (this.dir && json(path.join(this.dir, 'stats.json'))?.days) || {}; }
}

module.exports = { FocusPoint };
