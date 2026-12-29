// Pictures you add. They live inside life.db, so every backup and export has them; the page makes them small first.
const crypto = require('crypto');

const MAX = 4 * 1024 * 1024; // base64 characters, about 3 MB
const side = (v) => Math.min(8000, Math.max(1, Math.round(Number(v)) || 1));

class Pictures {
  constructor(life, { now = Date.now } = {}) { Object.assign(this, { db: life.db, now }); }

  add({ mime, data, w, h }) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime) || typeof data !== 'string' || !data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Error('That picture can’t be read.');
    if (data.length > MAX) throw new Error('That picture is too large.');
    const id = crypto.randomUUID(); this.db.prepare('INSERT INTO pictures (id, mime, data, w, h, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, mime, data, side(w), side(h), this.now()); return id;
  }

  get(id) { const r = this.db.prepare('SELECT mime, data, w, h FROM pictures WHERE id = ?').get(id); return r ? { ...r } : null; }

  remove(id) { this.db.prepare('DELETE FROM pictures WHERE id = ?').run(id); }
}

module.exports = { Pictures };
