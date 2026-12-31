// Local training history.
//   stats.json     per-day totals, personal bests, explored keywords
//   history.jsonl  one line per finished game (the raw record; everything else can be rebuilt from it)
const path = require('path');
const { readJson, writeJson, appendJsonl, readJsonl, writeAtomic } = require('../core/json-file');

const SESSION_GAP_MS = 30 * 60 * 1000; // plays closer together than this are one session

const EMPTY = { days: {}, bests: {}, keywords: {}, lastPlayAt: 0 };

function emptyDay() {
  return { ms: 0, games: 0, sessions: 0, noAiMs: 0, bySkill: {}, byGame: {} };
}

class Stats {
  constructor(dir, { now = Date.now, dateKey } = {}) {
    this.dir = dir;
    this.file = dir ? path.join(dir, 'stats.json') : null;
    this.historyFile = dir ? path.join(dir, 'history.jsonl') : null;
    this.memoryHistory = []; // used when there's no dir (tests)
    this.now = now;
    this.dateKey = dateKey;
    this.data = { ...structuredClone(EMPTY), ...readJson(this.file, {}) };
  }

  #day(key) {
    if (!this.data.days[key]) this.data.days[key] = emptyDay();
    return this.data.days[key];
  }

  /**
   * Records a normalized game result.
   * @returns {{ newBest: boolean }}
   */
  record(result) {
    const at = this.now();
    const day = this.#day(this.dateKey(at));
    if (at - (this.data.lastPlayAt || 0) > SESSION_GAP_MS) day.sessions += 1;
    this.data.lastPlayAt = at;

    day.ms += result.timeMs;
    day.noAiMs += result.timeMs; // every local game is thinking without AI
    day.games += 1;
    for (const s of result.skills) day.bySkill[s] = (day.bySkill[s] || 0) + 1;
    day.byGame[result.gameId] = (day.byGame[result.gameId] || 0) + 1;

    const best = this.data.bests[result.gameId];
    const newBest = result.score > (best?.score || 0); // a round without a point is never a best
    if (newBest) {
      this.data.bests[result.gameId] = {
        score: result.score, accuracy: result.accuracy, difficulty: result.difficulty, timeMs: result.timeMs, at,
      };
    }

    const line = { at, ...result };
    if (this.historyFile) appendJsonl(this.historyFile, line);
    else this.memoryHistory.push(line);
    writeJson(this.file, this.data);
    return { newBest, beat: newBest && Boolean(best), at };
  }

  /** What a game's own page needs: the last rounds, the best before them and the usual time of a good one. */
  ofGame(id, n = 12) {
    const all = this.history().filter((r) => r.gameId === id); const good = all.filter((r) => r.performance >= 0.6).map((r) => r.timeMs).sort((a, b) => a - b);
    const last = all.slice(-n).map((r) => ({ at: r.at, score: r.score, performance: r.performance, accuracy: r.accuracy, timeMs: r.timeMs, difficulty: r.difficulty }));
    return { rounds: all.length, wins: good.length, last, best: this.data.bests[id] || null, usualMs: good.length >= 3 ? good[Math.floor(good.length / 2)] : null };
  }

  /** A spaced-repetition review counts as training time too (it's recall without help). */
  recordReview(elapsedMs) {
    const at = this.now();
    const day = this.#day(this.dateKey(at));
    const ms = Math.min(Math.max(0, elapsedMs || 0), 5 * 60 * 1000);
    day.reviews = (day.reviews || 0) + 1;
    day.ms += ms;
    day.noAiMs += ms;
    writeJson(this.file, this.data);
  }

  /** One chess puzzle solved: what it was about, and whether it went right the first time. Kept with its day, like the games. */
  recordThemes(themes, clean) {
    const day = this.#day(this.dateKey(this.now())); day.themes ||= {}; day.themesClean ||= {};
    for (const t of new Set(themes)) { day.themes[t] = (day.themes[t] || 0) + 1; if (clean) day.themesClean[t] = (day.themesClean[t] || 0) + 1; }
    writeJson(this.file, this.data);
  }

  /** { theme: { n, clean } }, all time. */
  themes() {
    const out = {}; for (const d of Object.values(this.data.days)) for (const [t, n] of Object.entries(d.themes || {})) { out[t] ||= { n: 0, clean: 0 }; out[t].n += n; out[t].clean += d.themesClean?.[t] || 0; }
    return out;
  }

  /** Practice outside the game catalogue (Chess Academy lessons): counts as training time. */
  recordPractice(elapsedMs) {
    const day = this.#day(this.dateKey(this.now()));
    const ms = Math.min(Math.max(0, elapsedMs || 0), 30 * 60 * 1000);
    day.practice = (day.practice || 0) + 1;
    day.ms += ms;
    day.noAiMs += ms;
    writeJson(this.file, this.data);
  }

  /** Current and best streak (see streak() below). */
  streak(restPerWeek = 1) {
    return streak(this.data.days, this.dateKey(this.now()), restPerWeek);
  }

  /**
   * Marks a keyword as explored (feeds "outside my comfort zone" and the curiosity map).
   * @param {{ quiz: number, explain: number }} [mastery] best scores from a finished session
   */
  exploreKeyword(id, domain, mastery) {
    const k = this.data.keywords[id] || { first: this.now(), count: 0, domain };
    k.count += 1;
    k.last = this.now();
    if (mastery) {
      k.sessions = (k.sessions || 0) + 1;
      k.bestQuiz = Math.max(k.bestQuiz || 0, mastery.quiz || 0);
      k.bestExplain = Math.max(k.bestExplain || 0, mastery.explain || 0);
    }
    this.data.keywords[id] = k;
    writeJson(this.file, this.data);
  }

  /** How many keywords of each domain you've explored. */
  domainCounts() {
    const out = {};
    for (const k of Object.values(this.data.keywords)) out[k.domain] = (out[k.domain] || 0) + 1;
    return out;
  }

  history() {
    return this.historyFile ? readJsonl(this.historyFile) : this.memoryHistory.slice();
  }

  /** Last N days (oldest first), with zeros for days you didn't train. */
  recentDays(n = 14) {
    const out = [];
    const t = new Date(this.now());
    for (let i = n - 1; i >= 0; i--) {
      // calendar arithmetic, so DST changes never skip or repeat a day
      const key = this.dateKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i, 12).getTime());
      out.push({ date: key, ...(this.data.days[key] || emptyDay()) });
    }
    return out;
  }

  summary() {
    const today = this.data.days[this.dateKey(this.now())] || emptyDay();
    let totalMs = 0, totalGames = 0, activeDays = 0;
    for (const d of Object.values(this.data.days)) {
      totalMs += d.ms;
      totalGames += d.games;
      if (d.games) activeDays += 1;
    }
    return {
      today,
      recent: this.recentDays(14),
      totals: { ms: totalMs, games: totalGames, activeDays, keywords: Object.keys(this.data.keywords).length },
      bests: structuredClone(this.data.bests),
    };
  }

  /** Rounds played per game, all time. */
  gameCounts() {
    const out = {};
    for (const d of Object.values(this.data.days)) for (const [g, n] of Object.entries(d.byGame || {})) out[g] = (out[g] || 0) + n;
    return out;
  }

  /** Puts what was kept aside together with what came since: days add up, the better best counts. */
  bringBack(old, history = []) {
    const now = this.data; const days = structuredClone(old.days || {});
    const add = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' ? add(a[k] || {}, v) : typeof v === 'number' ? (Number(a[k]) || 0) + v : v; return a; };
    for (const [d, x] of Object.entries(now.days)) days[d] = add(days[d] || emptyDay(), x);
    const bests = { ...old.bests }; for (const [g, b] of Object.entries(now.bests)) if (!(bests[g]?.score >= b.score)) bests[g] = b;
    const keywords = { ...old.keywords }; for (const [k, x] of Object.entries(now.keywords)) { const o = keywords[k]; keywords[k] = o ? { ...o, ...x, first: Math.min(o.first, x.first), count: o.count + x.count, ...((o.sessions || x.sessions) && { sessions: (o.sessions || 0) + (x.sessions || 0), bestQuiz: Math.max(o.bestQuiz || 0, x.bestQuiz || 0), bestExplain: Math.max(o.bestExplain || 0, x.bestExplain || 0) }) } : x; }
    const lines = [...history, ...this.history()].sort((a, b) => a.at - b.at);
    this.data = { ...now, days, bests, keywords, lastPlayAt: Math.max(old.lastPlayAt || 0, now.lastPlayAt || 0) }; writeJson(this.file, this.data);
    if (this.historyFile) writeAtomic(this.historyFile, lines.map((l) => `${JSON.stringify(l)}\n`).join('')); else this.memoryHistory = lines;
  }

  /** Everything, for export. */
  exportJson(ratings) {
    return {
      exportedAt: new Date(this.now()).toISOString(),
      stats: structuredClone(this.data),
      ratings,
      history: this.history(),
    };
  }

  exportCsv() {
    const cols = ['at', 'date', 'gameId', 'difficulty', 'score', 'accuracy', 'performance', 'timeMs', 'seed', 'skills'];
    const esc = (v) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = this.history().map((h) => cols.map((c) => {
      if (c === 'date') return esc(new Date(h.at).toISOString());
      if (c === 'skills') return esc((h.skills || []).join(' '));
      return esc(h[c]);
    }).join(','));
    return [cols.join(','), ...rows].join('\n') + '\n';
  }

  reset() {
    this.data = structuredClone(EMPTY);
    this.memoryHistory = [];
    writeJson(this.file, this.data);
    if (this.historyFile) {
      try { require('fs').rmSync(this.historyFile, { force: true }); } catch { /* ignore */ }
    }
  }
}

/** Calendar day keys from `from` to `to` inclusive (local dates, DST-safe). */
function dayKeys(from, to) {
  const [fy, fm, fd] = from.split('-').map(Number);
  const out = [];
  for (let i = 0; ; i++) {
    const d = new Date(fy, fm - 1, fd + i, 12);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push(k);
    if (k >= to || i > 4000) return out;
  }
}

const trained = (d) => Boolean(d && (d.games || d.reviews || d.practice));

/**
 * Streaks that don't punish rest: a day off doesn't break the streak as long as you've taken no
 * more than `restPerWeek` days off in the last 7 days. Today only counts once you've trained;
 * an untrained today never breaks anything. Pure; exported for tests.
 * @returns {{ current, best, trainedToday, restLeft, restDays }}
 */
function streak(days, todayKey, restPerWeek = 1) {
  const keys = Object.keys(days).filter((k) => trained(days[k])).sort();
  if (!keys.length) return { current: 0, best: 0, trainedToday: false, restLeft: restPerWeek, restDays: [] };
  const all = dayKeys(keys[0], todayKey);
  let run = 0, best = 0, rests = []; // rests = indexes of rest days inside the current run
  all.forEach((k, i) => {
    if (trained(days[k])) {
      run += 1;
    } else if (k === todayKey) {
      // today isn't over yet
    } else {
      rests = rests.filter((j) => j > i - 7);
      if (run > 0 && rests.length < restPerWeek) rests.push(i);
      else { run = 0; rests = []; }
    }
    best = Math.max(best, run);
  });
  const lastIndex = all.length - 1;
  const recentRests = rests.filter((j) => j > lastIndex - 7);
  return {
    current: run,
    best,
    trainedToday: trained(days[todayKey]),
    restLeft: Math.max(0, restPerWeek - recentRests.length),
    restDays: recentRests.map((j) => all[j]),
  };
}

module.exports = { Stats, SESSION_GAP_MS, streak };
