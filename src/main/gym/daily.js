// The daily five you've played: one try for each game, kept in daily.json with the other Mind files.
const path = require('path');
const { readJson, writeJson } = require('../core/json-file');

const DATE = /^\d{4}-\d{2}-\d{2}$/; const DAY = 86400000;

class Daily {
  constructor(dir, { now = Date.now, dateKey } = {}) {
    this.file = dir ? path.join(dir, 'daily.json') : null; this.now = now; this.dateKey = dateKey;
    this.data = { days: {}, ...readJson(this.file, {}) };
  }

  all() { return structuredClone(this.data.days); }

  /** Today, or yesterday when you began before midnight. A game that's already in stays as it is. */
  save(date, r) {
    if (!DATE.test(date) || ![this.dateKey(this.now()), this.dateKey(this.now() - DAY)].includes(date)) throw new Error('That day is over.');
    const list = this.data.days[date] || []; if (list.length >= 5 || list.some((x) => x.gameId === r.gameId)) return list;
    this.data.days[date] = [...list, { gameId: r.gameId, difficulty: r.difficulty, performance: r.performance, accuracy: r.accuracy, timeMs: r.timeMs, usual: r.usual, at: this.now() }];
    writeJson(this.file, this.data); return this.data.days[date];
  }

  reset() { this.data = { days: {} }; writeJson(this.file, this.data); }
}

module.exports = { Daily };
