// Mind's IPC handlers. Arguments from the renderer are validated here.
const fs = require('fs');
const { normalizeResult, validateMeta } = require('../../shared/game-contract.js');

const { CHANNELS } = require('./channels');
const { curiosityMap } = require('./curiosity');
const { makeRng } = require('../../shared/rng.js');
const { applyMode } = require('../../shared/difficulty.js');
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const ID = /^[a-z0-9-]{1,80}$/;

/**
 * @param {object} deps
 * @param {Electron.IpcMain} deps.ipcMain
 */
const { Aside } = require('./aside');

function registerGymIpc({
  ipcMain, dialog, store, stats, ratings, bank, dateKey, getWindow, engines, knowledge, media, srs, ai, reminders,
  onActivity = () => {}, testReminder = () => {}, providers, learning, sessions, daily, ownChess,
}) {
  const handle = (channel, fn) => ipcMain.handle(channel, (_e, ...args) => fn(...args));

  // --- keywords
  handle('keywords:domains', () => bank.domains.map((d) => ({ ...d, count: bank.keywords.filter((k) => k.domain === d.id).length })));
  handle('keywords:search', (query, opts = {}) => bank.search(str(query), {
    domain: ID.test(opts.domain || '') ? opts.domain : null,
    tag: str(opts.tag, 80) || null,
    limit: Math.min(100, Math.max(1, Number(opts.limit) || 20)),
  }));
  handle('keywords:get', (id) => {
    const k = ID.test(id || '') ? bank.get(id) : null;
    if (!k) return null;
    return { ...k, neighbours: bank.neighbours(id).map(({ id: nid, term, domain }) => ({ id: nid, term, domain })) };
  });
  handle('keywords:today', () => bank.ofTheDay(dateKey()));
  handle('keywords:random', (opts = {}) => bank.random({
    mode: ['any', 'domain', 'comfort', 'rabbit'].includes(opts.mode) ? opts.mode : 'any',
    domain: ID.test(opts.domain || '') ? opts.domain : null,
    fromId: ID.test(opts.fromId || '') ? opts.fromId : null,
    exclude: Array.isArray(opts.exclude) ? opts.exclude.filter((x) => ID.test(x)).slice(0, 50) : [],
    domainCounts: stats.domainCounts(),
  }));
  handle('keywords:explore', (id) => {
    const k = ID.test(id || '') ? bank.get(id) : null;
    if (k) stats.exploreKeyword(k.id, k.domain);
    return Boolean(k);
  });
  /** Every topic in a compact form, for the sky on Learn and the list of topics: [id, name, domain's number, level, numbers of related topics, yours?] */
  handle('keywords:sky', () => {
    const at = new Map(bank.keywords.map((k, i) => [k.id, i])); const dom = new Map(bank.domains.map((d, i) => [d.id, i])); const mine = {};
    for (const [id, k] of Object.entries(stats.data.keywords)) if (at.has(id)) mine[id] = { first: k.first, last: k.last || k.first, sessions: k.sessions || 0, quiz: k.bestQuiz || 0 };
    return { domains: bank.domains.map(({ id, label }) => ({ id, label })), topics: bank.keywords.map((k) => [k.id, k.term, dom.get(k.domain), k.difficulty, k.related.map((r) => at.get(r)).filter((x) => x !== undefined), k.user ? 1 : 0]), mine, today: bank.ofTheDay(dateKey())?.id || null };
  });
  handle('keywords:count', () => bank.keywords.length);
  handle('keywords:user', () => learning.userKeywords());
  handle('keywords:add', async (title, domain) => {
    if (!bank.domains.some((d) => d.id === domain)) throw new Error('Pick a domain');
    const summary = await providers.wikipedia.summary(str(title, 300));
    if (summary.type === 'disambiguation') throw new Error('That title is a disambiguation page; pick a more specific article.');
    const known = bank.keywords.find((k) => k.wikipedia.toLowerCase() === summary.title.toLowerCase());
    if (known) return known;
    return bank.add(learning.addUserKeyword({ summary, domain, taken: (id) => Boolean(bank.get(id)) }));
  });
  handle('keywords:remove', (id) => {
    if (!ID.test(id || '')) return false;
    return bank.remove(id) && learning.removeUserKeyword(id);
  });
  handle('keywords:suggest', (id) => (ID.test(id || '') ? sessions.suggestions(id) : []));
  handle('wiki:search', (q) => providers.wikipedia.search(str(q, 100)));
  handle('wiki:random', () => providers.wikipedia.random());

  // --- keyword sessions (spec §2)
  const kid = (id) => {
    if (!ID.test(id || '')) throw new Error('Unknown keyword');
    return id;
  };
  handle('session:learn', (id) => sessions.learn(kid(id)));
  handle('session:quiz', (id, seed) => sessions.quiz(kid(id), str(seed, 40) || undefined));
  handle('session:puzzle', (id) => sessions.puzzleFor(kid(id)));
  handle('session:compare', (id, text) => sessions.compare(kid(id), str(text, 5000)));
  handle('session:finish', (id, r = {}) => onActivity(sessions.finish(kid(id), {
    quizCorrect: Math.max(0, Math.min(20, Number(r.quizCorrect) || 0)),
    quizTotal: Math.max(0, Math.min(20, Number(r.quizTotal) || 0)),
    explainScore: Math.max(0, Math.min(1, Number(r.explainScore) || 0)),
    activeMs: Math.max(0, Math.min(3 * 3600 * 1000, Number(r.activeMs) || 0)),
    predicted: Boolean(r.predicted),
    explained: Boolean(r.explained),
  })));
  handle('home:extras', () => sessions.homeExtras(dateKey()));
  handle('cards:count', () => learning.cardCount());
  handle('cards:recent', () => learning.recentCards(50));
  handle('cards:recall', () => learning.recallCards(6));

  // --- online sources and cache
  const num = (x, lo, hi, dflt) => (Number.isFinite(Number(x)) ? Math.min(hi, Math.max(lo, Math.round(Number(x)))) : dflt);
  handle('knowledge:trivia', (o = {}) => knowledge.trivia({ seed: str(o.seed, 40), amount: num(o.amount, 1, 12, 8), difficulty: num(o.difficulty, 1, 10, 5) }));
  handle('knowledge:guess', (o = {}) => knowledge.guess({ seed: str(o.seed, 40), count: num(o.count, 1, 8, 5), difficulty: num(o.difficulty, 1, 10, 5) }));
  handle('knowledge:onThisDay', (o = {}) => knowledge.onThisDay({ seed: str(o.seed, 40) }));
  handle('knowledge:art', (o = {}) => knowledge.art({ seed: str(o.seed, 40) }));
  handle('knowledge:apod', (o = {}) => knowledge.apod({ seed: str(o.seed, 40) }));
  handle('knowledge:species', (o = {}) => knowledge.species({ seed: str(o.seed, 40), difficulty: num(o.difficulty, 1, 10, 5) }));

  // --- watch and learn
  const videoKey = (k) => (typeof k === 'string' && /^(youtube|archive):[A-Za-z0-9_.-]{1,100}$/.test(k) ? k : '');
  handle('media:latest', (o = {}) => media.latest({ domain: bank.domains.some((d) => d.id === o.domain) ? o.domain : null }));
  handle('media:suggest', (id) => media.suggestions(kid(id)));
  handle('media:list', () => media.list());
  handle('media:add', (video, keywordId) => media.add(video && typeof video === 'object' ? video : null, typeof keywordId === 'string' && ID.test(keywordId) ? keywordId : null));
  handle('media:remove', (key) => media.remove(videoKey(key)));
  handle('media:recall', (key, seed) => media.recallQuestions(videoKey(key), makeRng(`recall:${str(seed, 40)}`)));
  handle('media:watched', (key, answers = {}) => media.markWatched(videoKey(key), answers && typeof answers === 'object' ? answers : {}));
  handle('media:learned', () => media.learned());
  // Remote images come through the main process (the page can't reach the network):
  // only https, only hosts a provider is allowed to contact.
  handle('media:image', async (url) => {
    let u;
    try { u = new URL(String(url)); } catch { return null; }
    if (u.protocol !== 'https:') return null;
    const p = Object.values(providers).find((x) => x && Array.isArray(x.hosts) && x.hosts.includes(u.hostname));
    const hash = p ? await p.cacheImage(u.href) : null;
    return hash ? `mg-cache://img/${hash}` : null;
  });
  handle('channels:list', () => ({ curated: CHANNELS, settings: store.get().channels }));

  // --- spaced repetition (FSRS)
  const cardId = (id) => (typeof id === 'string' && /^c[a-z0-9]{1,30}$/.test(id) ? id : '');
  // --- Claude (optional): the topic's summary comes from the session cache, never from the page
  const aiTopic = async (id) => {
    if (!ID.test(id || '')) throw new Error('Unknown keyword');
    const k = sessions.keyword(id);
    let summary = null;
    try { summary = (await sessions.learn(id)).summary?.extract || null; } catch { /* term only */ }
    return { term: k.term, domain: k.domainLabel || k.domain, summary };
  };
  handle('ai:status', () => ai.status());
  handle('ai:grade', async (id, text) => ai.grade({ ...(await aiTopic(id)), explanation: str(text, 4000) }));
  handle('ai:socratic', async (id, history) => ai.socratic({
    ...(await aiTopic(id)),
    history: (Array.isArray(history) ? history : []).slice(-20).map((t) => ({ who: t?.who === 'tutor' ? 'tutor' : 'you', text: str(t?.text, 1200) })),
  }));
  handle('ai:riddle', async (id) => ai.riddle(await aiTopic(id)));
  handle('ai:questions', async (id, count) => ai.questions({ ...(await aiTopic(id)), count: num(count, 1, 6, 4) }));

  // --- reminders and check-ins
  handle('reminders:status', () => reminders.status());
  handle('reminders:snooze', (time) => reminders.snooze(str(time, 5)));
  handle('reminders:test', () => testReminder());
  handle('checkin:context', () => {
    const now = Date.now();
    const s = store.get();
    const recent = stats.history().filter((x) => x.at >= now - 7 * 24 * 3600 * 1000).map((x) => ({ gameId: x.gameId, at: x.at }));
    return { now, recent, ratings: ratings.all(), reviewsDue: srs.stats().dueNow, hasCards: learning.cardCount() > 0, offline: s.offlineMode, minutes: s.checkinMinutes, status: reminders.status() };
  });

  handle('srs:queue', (limit) => srs.queue(num(limit, 1, 200, 50)));
  handle('srs:review', (id, grade, elapsedMs) => {
    const r = srs.review(cardId(id), num(grade, 1, 4, 3), num(elapsedMs, 0, 3600000, 0));
    stats.recordReview(Number(elapsedMs) || 0);
    onActivity();
    return r;
  });
  handle('srs:stats', () => srs.stats());
  handle('srs:cards', () => learning.allCards().map((c) => ({ id: c.id, front: c.front, back: c.back, createdAt: c.createdAt, due: c.fsrs?.due || null, keywordId: c.keywordId, source: c.source || null, lapses: c.fsrs?.lapses || 0, days: c.fsrs?.scheduled_days || 0, hard: Boolean(c.fsrs && (c.fsrs.lapses > 1 || c.fsrs.difficulty >= 7)) })).reverse());
  handle('srs:undelete', (id) => learning.undeleteCard(cardId(id)));
  handle('srs:edit', (id, front, back) => learning.editCard(cardId(id), str(front, 500), str(back, 1000)));
  handle('srs:delete', (id) => learning.deleteCard(cardId(id)));

  // --- adaptivity: what the Daily Mix planner needs, streaks, the curiosity map
  handle('mix:context', () => {
    const now = Date.now();
    const since = now - 7 * 24 * 3600 * 1000;
    const recent = stats.history().filter((h) => h.at >= since).map((h) => ({ gameId: h.gameId, at: h.at }));
    const explored = stats.data.keywords;
    const recentDomains = [...new Set(Object.values(explored).filter((k) => k.last >= now - 3 * 24 * 3600 * 1000).map((k) => k.domain))];
    const s = store.get();
    return { now, recent, ratings: ratings.all(), reviewsDue: srs.stats().dueNow, hasCards: learning.cardCount() > 0, recentDomains, offline: s.offlineMode, minutes: s.sessionMinutes };
  });
  handle('stats:game', (id) => stats.ofGame(str(id, 40)));
  handle('stats:days', (n) => stats.recentDays(num(n, 7, 365, 30)));
  handle('stats:extra', () => ({ gameCounts: stats.gameCounts(), watched: media.list().filter((v) => v.watchedAt).length, recalled: media.list().filter((v) => v.recall?.main).length, queued: media.list().filter((v) => !v.watchedAt).length }));
  handle('stats:home', () => ({ // the last rounds and a year of days, for Mind's Home, score and calendar
    days: stats.recentDays(365), rounds: stats.history().filter((r) => Date.now() - r.at < 28 * 86400000).map((r) => ({ at: r.at, gameId: r.gameId, accuracy: r.accuracy, skills: r.skills })),
  }));
  /** What the daily five, the skill paths and the milestones are worked out from. Nothing of it is stored twice. */
  const played = (r) => ({ gameId: r.gameId, skills: r.skills, difficulty: r.difficulty, performance: r.performance, accuracy: r.accuracy, timeMs: r.timeMs, at: r.at, ...(r.hints === undefined ? {} : { hints: r.hints }) });
  handle('gym:records', () => ({
    rounds: stats.history().filter((r) => ID.test(r.gameId || '') && Number.isFinite(r.at)).map(played), ratings: ratings.all(), daily: daily.all(),
    keywords: Object.values(stats.data.keywords).map((k) => k.first).filter(Number.isFinite), watched: media.list().filter((v) => v.watchedAt && v.recall?.main).map((v) => v.watchedAt),
    reviews: Object.entries(stats.data.days).filter(([, d]) => d.reviews).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, d]) => ({ date, n: d.reviews })), lessons: Object.values(store.get().chessProgress || {}).filter((x) => x?.done).length,
  }));
  handle('chess:puzzle', (themes, clean) => { stats.recordThemes((Array.isArray(themes) ? themes : []).filter((t) => /^[A-Za-z0-9]{2,30}$/.test(t)).slice(0, 20), clean === true); return true; });
  handle('chess:themes', () => stats.themes());
  handle('chess:moments', () => ownChess.all());
  handle('chess:reviewed', (list) => ownChess.add(list));
  handle('chess:solved', (id) => ownChess.solved(str(id, 40)));
  handle('daily:save', (date, r = {}) => { if (!ID.test(r.gameId || '')) throw new Error('Unknown game'); const unit = (v) => Math.max(0, Math.min(1, Number(v) || 0)); return daily.save(str(date, 10), { gameId: r.gameId, difficulty: num(r.difficulty, 1, 10, 5), performance: unit(r.performance), accuracy: unit(r.accuracy), timeMs: num(r.timeMs, 0, 86400000, 0), usual: r.usual === null || r.usual === undefined ? null : unit(r.usual) }); });
  handle('stats:streak', () => stats.streak(store.get().restDaysPerWeek));
  handle('stats:curiosity', () => curiosityMap({ bank, explored: stats.data.keywords, now: Date.now() }));

  handle('engine:status', () => engines.status());
  ipcMain.handle('engine:install', async (e) => {
    let last = 0;
    return engines.install((p) => {
      const now = Date.now();
      if (now - last < 100 && p.received < p.total) return;
      last = now;
      if (!e.sender.isDestroyed()) e.sender.send('engine:progress', p);
    });
  });
  handle('engine:remove', () => engines.remove());
  handle('providers:list', () => ({ offline: store.get().offlineMode, providers: providers.list() }));
  // --- games, stats, ratings
  handle('rating:suggest', (skills, range) => {
    const s = store.get();
    const r = Array.isArray(range) && range.length === 2 ? [num(range[0], 1, 10, 1), num(range[1], 1, 10, 10)] : [1, 10];
    return applyMode(ratings.suggest(Array.isArray(skills) ? skills : [], s.difficultyBias), s.difficultyMode, r);
  });
  handle('rating:all', () => ratings.all());
  handle('stats:record', (result, meta) => {
    if (validateMeta(meta).length) throw new Error('Invalid game meta');
    const r = normalizeResult(result || {}, meta);
    const { newBest, beat, at } = stats.record(r);
    const changes = ratings.record(r);
    onActivity();
    return { result: r, newBest, beat, changes, at };
  });
  handle('stats:practice', (ms) => { stats.recordPractice(num(ms, 0, 30 * 60 * 1000, 0)); onActivity(); return true; });
  handle('stats:summary', () => ({ ...stats.summary(), ratings: ratings.all() }));
  const aside = new Aside({ stats, ratings, daily, ownChess });
  handle('stats:reset', () => {
    aside.keep(); // nothing is deleted: it's kept next to the other files, and can come back
    stats.reset();
    ratings.reset();
    daily.reset(); ownChess.reset();
    return true;
  });
  handle('stats:aside', () => aside.since());
  handle('stats:bringBack', () => aside.bringBack());
  handle('stats:export', async (format) => {
    const csv = format === 'csv';
    const { canceled, filePath } = await dialog.showSaveDialog(getWindow(), {
      title: 'Export Forty stats',
      defaultPath: `mind-gym-${dateKey()}.${csv ? 'csv' : 'json'}`,
      filters: [csv ? { name: 'CSV', extensions: ['csv'] } : { name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePath) return null;
    const body = csv ? stats.exportCsv() : JSON.stringify({ ...stats.exportJson(ratings.all()), cards: learning.allCards(), reviews: srs.log(), watch: media.list(), learnedSessions: learning.sessions() }, null, 2);
    await fs.promises.writeFile(filePath, body);
    return filePath;
  });

}

module.exports = { registerGymIpc };
