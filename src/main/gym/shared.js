// What Mind and the settings share with your other computers, for core/sync. It works on the live objects, not on
// their files, so a merge is visible at once and never overwritten by the next save.
//
//   setting/<name>[/<part>]   only what differs from the default; the size of the text stays with each computer
//   day/<date>/<computer>     what was trained on that computer that day; a day is the sum of its computers
//   best, word, rating, daily, chess, own, card, watch, line/<file>/<hash>
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { readJsonl, writeJson, writeAtomic, writesOf } = require('../core/json-file');
const { DEFAULTS, OF_THIS_PC } = require('../core/store');

const LINES = ['history.jsonl', 'sessions.jsonl', 'reviews.jsonl'];
const SPLIT = ['boards', 'chessProgress', 'providers']; // each part changes on its own
const NAMES = { setting: 'Setting', card: 'Review card', own: 'Keyword', watch: 'Video', rating: 'Rating', word: 'Keyword', daily: 'Daily five', chess: 'Chess position', best: 'Best result' };
const json = JSON.stringify; const same = (a, b) => json(a) === json(b);

/** Adds or takes away every number, however deep. Nothing goes below zero, and zeros aren't written. */
function sum(a, b, sign = 1) {
  const o = {};
  for (const k of [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort()) {
    const x = a?.[k]; const y = b?.[k];
    if (typeof x === 'object' || typeof y === 'object') { const s = sum(x, y, sign); if (Object.keys(s).length) o[k] = s; } else { const n = Math.max(0, (Number(x) || 0) + sign * (Number(y) || 0)); if (n) o[k] = n; }
  }
  return o;
}
const whole = (d) => ({ ms: 0, games: 0, sessions: 0, noAiMs: 0, bySkill: {}, byGame: {}, ...d });

/** @param {{ dir, store, stats, ratings, daily, ownChess, learning, media }} deps */
function mindPart({ dir, store, stats, ratings, daily, ownChess, learning, media }) {
  const files = ['settings.json', 'stats.json', 'ratings.json', 'daily.json', 'chess-moments.json', 'user-keywords.json', 'cards.json', 'watch.json', ...LINES];
  const cache = {}; const others = new Map(); // date → what the other computers added to it, as it's in the numbers here now
  const at = (f) => { try { const file = path.join(dir, f); const s = fs.statSync(file); return `${s.mtimeMs}:${s.size}:${writesOf(file)}`; } catch { return ''; } };
  const lines = (f) => {
    const stamp = at(f); if (cache[f]?.stamp === stamp) return cache[f].map;
    const map = new Map(); for (const x of readJsonl(path.join(dir, f))) { const v = json(x); map.set(crypto.createHash('sha1').update(v).digest('hex').slice(0, 20), v); }
    cache[f] = { stamp, map }; return map;
  };
  const sums = (ctx) => { const m = new Map(); for (const [k, v] of ctx.under('day/')) { const [, date, pc] = k.split('/'); if (pc !== ctx.me) m.set(date, sum(m.get(date), JSON.parse(v))); } return m; };
  const list = (kind) => ({ chess: [ownChess.data.moments, 'id'], own: [learning.user, 'id'], card: [learning.cards, 'id'], watch: [media.items, 'key'] })[kind];

  return {
    name: 'mind',
    token: () => files.map(at).join('|'),
    read(ctx) {
      const out = new Map(); const set = store.get();
      for (const [k, v] of Object.entries(set)) {
        if (OF_THIS_PC.includes(k) || !(k in DEFAULTS)) continue;
        if (k === 'look') { const { size, ...look } = v; const { size: _, ...def } = DEFAULTS.look; if (!same(look, def)) out.set('setting/look', json(look)); continue; }
        if (SPLIT.includes(k)) { for (const [id, x] of Object.entries(v || {})) if (!same(x, DEFAULTS[k]?.[id])) out.set(`setting/${k}/${id}`, json(x)); continue; }
        if (!same(v, DEFAULTS[k])) out.set(`setting/${k}`, json(v));
      }
      others.clear(); for (const [d, v] of sums(ctx)) others.set(d, v);
      const { days, bests, keywords } = stats.data;
      for (const [k, v] of ctx.under('day/')) { const [, date, pc] = k.split('/'); if (pc !== ctx.me && days[date]) out.set(k, v); } // a day that's gone was cleared here, for every computer
      for (const [d, v] of Object.entries(days)) { const mine = sum(v, others.get(d), -1); if (Object.keys(mine).length) out.set(`day/${d}/${ctx.me}`, json(mine)); }
      for (const [k, v] of Object.entries(bests)) out.set(`best/${k}`, json(v));
      for (const [k, v] of Object.entries(keywords)) out.set(`word/${k}`, json(v));
      for (const [k, v] of Object.entries(ratings.data)) out.set(`rating/${k}`, json(v));
      for (const [k, v] of Object.entries(daily.data.days)) out.set(`daily/${k}`, json(v));
      for (const kind of ['chess', 'own', 'card', 'watch']) { const [items, id] = list(kind); for (const x of items) out.set(`${kind}/${x[id]}`, json(x)); }
      if (ownChess.data.games) out.set('chessgames', json(ownChess.data.games));
      for (const f of LINES) for (const [h, v] of lines(f)) out.set(`line/${f}/${h}`, v);
      return out;
    },

    /** This computer began from a copy of another one ("Move to another PC"): the days they have in common count once. */
    join(incoming, ctx) {
      const there = new Map(); for (const [k, v] of incoming) if (k.startsWith('day/')) { const d = k.split('/')[1]; there.set(d, sum(there.get(d), JSON.parse(v))); }
      for (const [d, v] of there) if (stats.data.days[d] && same(sum(stats.data.days[d], {}), v)) { ctx.forget(`day/${d}/${ctx.me}`); others.set(d, v); }
    },

    apply(changes, ctx) {
      const partial = {}; const dates = new Map(); const touched = new Set(); const add = {}; const drop = {}; const v0 = (v) => (v === null ? null : JSON.parse(v));
      for (const { k, v } of changes) {
        const [kind, a, b] = k.split('/'); const x = v0(v); const rest = k.slice(kind.length + 1);
        if (kind === 'setting') {
          if (OF_THIS_PC.includes(a) || !(a in DEFAULTS)) continue;
          if (a === 'look') partial.look = { ...DEFAULTS.look, ...x, size: store.get().look.size };
          else if (SPLIT.includes(a)) { const id = rest.slice(a.length + 1); partial[a] ??= structuredClone(store.get()[a]); const def = DEFAULTS[a]?.[id]; if (x !== null || def !== undefined) partial[a][id] = x ?? def; else delete partial[a][id]; } else partial[a] = x ?? structuredClone(DEFAULTS[a]);
        } else if (kind === 'day') { if (!dates.has(a)) dates.set(a, undefined); if (b === ctx.me) dates.set(a, x || {}); } else if (kind === 'best' || kind === 'word') { const o = kind === 'best' ? stats.data.bests : stats.data.keywords; if (x === null) delete o[rest]; else o[rest] = x; touched.add('stats'); } else if (kind === 'rating') { if (x === null) delete ratings.data[rest]; else ratings.data[rest] = x; touched.add('ratings'); } else if (kind === 'daily') { if (x === null) delete daily.data.days[rest]; else daily.data.days[rest] = x; touched.add('daily'); } else if (kind === 'chessgames') { ownChess.data.games = x || 0; touched.add('chess'); } else if (kind === 'line' && LINES.includes(a)) { if (x === null) (drop[a] ??= new Set()).add(b); else (add[a] ??= []).push([b, v]); } else if (list(kind)) {
          const [items, id] = list(kind); const i = items.findIndex((y) => y[id] === rest); touched.add(kind);
          if (x === null) { if (i >= 0) items.splice(i, 1); } else if (i >= 0) { const o = items[i]; for (const p of Object.keys(o)) delete o[p]; Object.assign(o, x); } else items.push(x); // the same object stays, a review may hold it
        }
      }
      if (dates.size) {
        const now = sums(ctx); const { days } = stats.data;
        for (const [d, own] of dates) { const mine = own ?? sum(days[d], others.get(d), -1); const v = sum(mine, now.get(d)); if (Object.keys(v).length) days[d] = whole(v); else delete days[d]; if (now.has(d)) others.set(d, now.get(d)); else others.delete(d); }
        touched.add('stats');
      }
      for (const [kind, items, key] of [['chess', ownChess.data.moments, 'at'], ['own', learning.user, 'addedAt'], ['card', learning.cards, 'createdAt'], ['watch', media.items, 'addedAt']]) if (touched.has(kind)) items.sort((x, y) => (x[key] || 0) - (y[key] || 0));
      if (Object.keys(partial).length) { if (partial.boards) store.data.boards = {}; store.set(partial); }
      const save = (o, f) => writeJson(path.join(dir, f), o);
      if (touched.has('stats')) save(stats.data, 'stats.json'); if (touched.has('ratings')) save(ratings.data, 'ratings.json'); if (touched.has('daily')) save(daily.data, 'daily.json'); if (touched.has('chess')) save(ownChess.data, 'chess-moments.json');
      if (touched.has('own')) save(learning.user, 'user-keywords.json'); if (touched.has('card')) learning.saveCards(); if (touched.has('watch')) save(media.items, 'watch.json');
      for (const f of LINES) {
        if (!add[f] && !drop[f]) continue; const had = lines(f); const all = [...had].filter(([h]) => !drop[f]?.has(h)); for (const [h, v] of add[f] || []) if (!had.has(h)) all.push([h, v]);
        const when = (v) => JSON.parse(v).at || 0; writeAtomic(path.join(dir, f), all.map(([, v]) => [when(v), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => `${v}\n`).join(''));
      }
      return [];
    },

    quiet: (k) => !/^(card|own|watch)\//.test(k),
    merge(k, mine, theirs) {
      const kind = k.split('/')[0]; if (!['best', 'word', 'rating', 'daily', 'chessgames', 'chess'].includes(kind) && !k.startsWith('setting/chessProgress/')) return null;
      const a = JSON.parse(mine); const b = JSON.parse(theirs); const pick = (x, y) => (x === y ? (mine > theirs ? mine : theirs) : x > y ? mine : theirs);
      if (kind === 'best') return pick(a.score, b.score);
      if (kind === 'rating') return pick(a.n, b.n); // the one with more games behind it
      if (kind === 'chessgames') return pick(a, b);
      if (kind === 'chess') return pick(Boolean(a.solvedAt), Boolean(b.solvedAt));
      if (kind === 'setting') return pick(Number(a.stars) || 0, Number(b.stars) || 0);
      if (kind === 'daily') { const o = new Map(); for (const x of [...a, ...b].sort((x, y) => x.at - y.at || (json(x) < json(y) ? -1 : 1))) if (!o.has(x.gameId)) o.set(x.gameId, x); return json([...o.values()].slice(0, 5)); }
      const o = { ...a, ...b, first: Math.min(a.first, b.first), last: Math.max(a.last || 0, b.last || 0), count: Math.max(a.count, b.count) }; // word
      for (const x of ['sessions', 'bestQuiz', 'bestExplain']) if (x in a || x in b) o[x] = Math.max(a[x] || 0, b[x] || 0);
      return json(Object.fromEntries(Object.keys(o).sort().map((x) => [x, o[x]])));
    },
    label(k, v) { const [kind] = k.split('/'); return { what: NAMES[kind] || 'Entry', name: String(v.front || v.term || v.title || k.slice(kind.length + 1)).slice(0, 120), detail: String(v.back || '').slice(0, 120) }; },
  };
}

module.exports = { mindPart, sum };
