// "Count from today": Mind's numbers start at zero, and what was there is kept in counted-before.json until it's brought back.
const path = require('path');
const { readJson, writeJson } = require('../core/json-file');

class Aside {
  constructor({ stats, ratings, daily, ownChess, now = Date.now }) { Object.assign(this, { stats, ratings, daily, ownChess, now }); this.file = stats.dir ? path.join(stats.dir, 'counted-before.json') : null; this.list = readJson(this.file, []); if (!Array.isArray(this.list)) this.list = []; }

  /** When the last ones were put aside, or null. */
  since() { return this.list.at(-1)?.at || null; }

  keep() {
    const s = this.stats.data; const history = this.stats.history();
    if (!history.length && !Object.keys(s.days).length && !Object.keys(s.keywords).length && !Object.keys(this.ratings.data).length && !this.ownChess.data.moments.length) return;
    this.list.push(structuredClone({ at: this.now(), stats: s, history, ratings: this.ratings.data, daily: this.daily.data, chess: this.ownChess.data })); writeJson(this.file, this.list);
  }

  /** Puts everything that was kept together with what came since. Returns how many times it had been put aside. */
  bringBack() {
    const n = this.list.length;
    for (const x of [...this.list].reverse()) {
      this.stats.bringBack(x.stats, x.history);
      const r = this.ratings.data; for (const [k, o] of Object.entries(x.ratings)) { const c = r[k]; r[k] = c ? { ...(c.n > o.n ? c : o), n: c.n + o.n, history: [...o.history.filter(([d]) => !c.history.some(([e]) => e === d)), ...c.history] } : o; } writeJson(this.ratings.file, r);
      this.daily.data.days = { ...x.daily.days, ...this.daily.data.days }; writeJson(this.daily.file, this.daily.data);
      const c = this.ownChess.data; const had = new Set(c.moments.map((m) => m.fen)); this.ownChess.data = { games: c.games + x.chess.games, moments: [...x.chess.moments.filter((m) => !had.has(m.fen)), ...c.moments].slice(-60) }; writeJson(this.ownChess.file, this.ownChess.data);
    }
    this.list = []; writeJson(this.file, this.list); return n;
  }
}

module.exports = { Aside };
