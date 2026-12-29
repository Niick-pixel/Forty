// Moves from your own games against the engine that gave the most away, kept as exercises. Written when a game is reviewed.
const path = require('path');
const { readJson, writeJson } = require('../core/json-file');

const FEN = /^[pnbrqkPNBRQK1-8/]{15,90} [wb] [KQkq-]{1,4} [a-h1-8-]{1,2} \d{1,3} \d{1,4}$/; const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/; const SAN = /^[A-Za-z0-9+#=x-]{2,8}$/;
const KEEP = 60; // positions; the oldest solved ones go first

class OwnChess {
  constructor(dir, { now = Date.now } = {}) { this.file = dir ? path.join(dir, 'chess-moments.json') : null; this.now = now; this.data = { games: 0, moments: [], ...readJson(this.file, {}) }; }

  all() { return structuredClone(this.data); }

  /** One reviewed game: at most four positions from it, the most costly first. The same position is kept once. */
  add(list) {
    const good = (Array.isArray(list) ? list : []).filter((m) => FEN.test(m?.fen || '') && UCI.test(m?.best || '') && SAN.test(m?.played || '')).sort((a, b) => (Number(b.lost) || 0) - (Number(a.lost) || 0)).slice(0, 4);
    const had = new Set(this.data.moments.map((m) => m.fen)); const fresh = good.filter((m) => !had.has(m.fen)); this.data.games += 1;
    for (const m of fresh) this.data.moments.push({ id: `${this.now()}-${this.data.moments.length}`, at: this.now(), fen: m.fen, best: m.best, played: m.played, lost: Math.round(Number(m.lost) || 0), solvedAt: null });
    while (this.data.moments.length > KEEP) { const i = this.data.moments.findIndex((m) => m.solvedAt); this.data.moments.splice(i < 0 ? 0 : i, 1); }
    writeJson(this.file, this.data); return fresh.length;
  }

  solved(id) { const m = this.data.moments.find((x) => x.id === id); if (m) { m.solvedAt = this.now(); writeJson(this.file, this.data); } }

  reset() { this.data = { games: 0, moments: [] }; writeJson(this.file, this.data); }
}

module.exports = { OwnChess };
