// Lists you use again: packing, the weekly shop, cleaning. A list is what you write once; each time you start
// it, it's a fresh copy with empty ticks, and finished copies stay with their date.
const crypto = require('crypto');
const text = (v, max, ask) => { const s = String(v ?? '').trim().slice(0, max); if (!s) throw new Error(ask); return s; };
const clean = (xs) => (Array.isArray(xs) ? xs : []).map((x) => String(x ?? '').trim().slice(0, 160)).filter(Boolean).slice(0, 200);

class Again {
  constructor(life, { now = Date.now } = {}) { Object.assign(this, { life, db: life.db, now }); }

  #q(sql) { return this.db.prepare(sql); }

  #run(id) { const r = this.#q('SELECT * FROM again_runs WHERE id = ?').get(id); if (!r) throw new Error('That list isn’t here any more.'); return { ...r, items: JSON.parse(r.items_json) }; }

  /** Every list with the copy you're on, how it went before, and for shopping what you buy often that isn't on it. */
  page() {
    return this.#q('SELECT * FROM again_lists WHERE archived_at IS NULL ORDER BY position').all().map((l) => {
      const runs = this.#q('SELECT * FROM again_runs WHERE list_id = ? ORDER BY started_at DESC LIMIT 30').all(l.id).map((r) => ({ id: r.id, startedAt: r.started_at, finishedAt: r.finished_at, items: JSON.parse(r.items_json) }));
      const items = JSON.parse(l.items_json); const open = runs.find((r) => !r.finishedAt) || null; const past = runs.filter((r) => r.finishedAt); let often = [];
      if (l.shop) { const n = new Map(); for (const r of past) for (const x of r.items) if (x.done) { const k = x.text.toLowerCase(); n.set(k, { text: x.text, n: (n.get(k)?.n || 0) + 1 }); } const has = new Set((open?.items || items.map((t) => ({ text: t }))).map((x) => x.text.toLowerCase())); often = [...n].filter(([k, x]) => x.n >= 2 && !has.has(k)).map(([, x]) => x).sort((a, b) => b.n - a.n).slice(0, 8); }
      return { id: l.id, name: l.name, icon: l.icon, shop: Boolean(l.shop), items, open, past: past.map((r) => ({ id: r.id, at: r.finishedAt, done: r.items.filter((x) => x.done).length, total: r.items.length })), often };
    });
  }

  save({ id = null, name, icon = null, shop = false, items }) {
    const v = [text(name, 60, 'What’s the list for?'), icon ? String(icon).slice(0, 30) : null, shop ? 1 : 0, JSON.stringify(clean(items))];
    if (id) { this.#q('UPDATE again_lists SET name = ?, icon = ?, shop = ?, items_json = ? WHERE id = ?').run(...v, id); return id; }
    if (this.#q('SELECT count(*) n FROM again_lists WHERE archived_at IS NULL').get().n >= 30) throw new Error('Thirty lists is the limit.');
    const nid = crypto.randomUUID(); this.#q('INSERT INTO again_lists VALUES (?, ?, ?, ?, ?, ?, ?, NULL)').run(nid, ...v, (this.#q('SELECT max(position) m FROM again_lists').get().m ?? 0) + 1, this.now()); return nid;
  }

  archive(id, on = true) { this.#q('UPDATE again_lists SET archived_at = ? WHERE id = ?').run(on ? this.now() : null, id); }

  /** A fresh copy. The one you're on, if there is one, is returned instead. */
  start(id) {
    const l = this.#q('SELECT * FROM again_lists WHERE id = ?').get(id); if (!l) throw new Error('That list isn’t here any more.'); const open = this.#q('SELECT id FROM again_runs WHERE list_id = ? AND finished_at IS NULL').get(id); if (open) return open.id;
    const rid = crypto.randomUUID(); this.#q('INSERT INTO again_runs VALUES (?, ?, ?, NULL, ?)').run(rid, id, this.now(), JSON.stringify(JSON.parse(l.items_json).map((t) => ({ text: t, done: false })))); return rid;
  }

  #save(r) { this.#q('UPDATE again_runs SET items_json = ? WHERE id = ?').run(JSON.stringify(r.items), r.id); }

  tick(id, i, on) { const r = this.#run(id); if (!r.items[i]) throw new Error('That isn’t on the list any more.'); r.items[i].done = Boolean(on); this.#save(r); }

  /** Only on this copy. keep: on the list for every time, too. */
  add(id, t, { keep = false } = {}) { const r = this.#run(id); const s = text(t, 160, 'What’s missing?'); if (r.items.length >= 200) throw new Error('Two hundred lines is the limit.'); if (!r.items.some((x) => x.text.toLowerCase() === s.toLowerCase())) r.items.push({ text: s, done: false }); this.#save(r); if (keep) { const l = this.#q('SELECT items_json FROM again_lists WHERE id = ?').get(r.list_id); const have = JSON.parse(l.items_json); if (!have.some((x) => x.toLowerCase() === s.toLowerCase())) this.#q('UPDATE again_lists SET items_json = ? WHERE id = ?').run(JSON.stringify([...have, s]), r.list_id); } }

  finish(id, on = true) { this.#q('UPDATE again_runs SET finished_at = ? WHERE id = ?').run(on ? this.now() : null, id); }

  /** Throws the copy away. Returns it, so it can come back. */
  drop(id) { const r = this.#q('SELECT * FROM again_runs WHERE id = ?').get(id); this.#q('DELETE FROM again_runs WHERE id = ?').run(id); return r ? { ...r } : null; }

  restore(r) { this.#q('INSERT OR IGNORE INTO again_runs VALUES (?, ?, ?, ?, ?)').run(String(r?.id).slice(0, 60), String(r.list_id).slice(0, 60), Number(r.started_at) || this.now(), r.finished_at ?? null, JSON.stringify((JSON.parse(r.items_json) || []).slice(0, 200).map((x) => ({ text: text(x.text, 160, 'Empty.'), done: Boolean(x.done) })))); }
}
module.exports = { Again };
