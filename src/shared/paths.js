// Skill paths: ten levels for each skill, made from the games there are. A level asks for three good
// rounds out of its games, at that difficulty or above. Every round you ever played counts.
import { makeRng } from './rng.js';

export const LEVELS = 10; export const ASKS = 3; const SHOWN = 5;
export const GOOD = 0.6; // of a round's best

/** The games of each level: every game of the skill comes by, the easy starters first. */
export function levelsOf(skill, metas) {
  const own = metas.filter((m) => m.skills[0] === skill && m.offline !== false && !m.needsCards).sort((a, b) => (a.id < b.id ? -1 : 1));
  const order = makeRng(`path:${skill}`).shuffle(own).sort((a, b) => Number(a.durationRange[0] > 240) - Number(b.durationRange[0] > 240)); const n = Math.min(SHOWN, order.length);
  return Array.from({ length: LEVELS }, (_, i) => Array.from({ length: n }, (_x, k) => order[(i * n + k) % order.length].id));
}

/**
 * @param rounds [{ gameId, difficulty, performance, at }]
 * @param before the list of games before the last change: a level you finished with it stays finished
 * @returns {{ skill, level, levels: { n, done, have, games: { id, done, best }[] }[], next: string|null }} level: how many are finished in a row
 */
export function pathOf(skill, metas, rounds, before = null) {
  const was = before && pathOf(skill, before, rounds).levels;
  const best = new Map(); // game → its good rounds' highest level, and the best try at each level
  for (const r of rounds) { const b = best.get(r.gameId) || { good: 0, tries: [] }; if (r.performance >= GOOD) b.good = Math.max(b.good, r.difficulty); b.tries.push(r); best.set(r.gameId, b); }
  const levels = levelsOf(skill, metas).map((ids, i) => {
    const n = i + 1; const need = Math.min(ASKS, ids.length);
    const games = ids.map((id) => { const b = best.get(id); const at = (b?.tries || []).filter((r) => r.difficulty >= n); return { id, done: (b?.good || 0) >= n, best: at.length ? Math.max(...at.map((r) => r.performance)) : null }; });
    const have = Math.min(need, games.filter((g) => g.done).length);
    return was?.[i].done ? { n, need, have: need, done: true, games } : { n, need, have, done: have >= need, games };
  });
  const at = levels.findIndex((l) => !l.done); const level = at < 0 ? LEVELS : at;
  // what comes next: your weakest try first, then what you haven't met yet
  const open = at < 0 ? [] : levels[at].games.filter((g) => !g.done).sort((a, b) => (a.best ?? 2) - (b.best ?? 2));
  return { skill, level, levels, next: open[0]?.id || null };
}

/** The skill that needs it most: the lowest path, then the lowest rating. */
export const weakest = (paths, ratings) => [...paths].filter((p) => p.next).sort((a, b) => a.level - b.level || (ratings[a.skill]?.r ?? 1200) - (ratings[b.skill]?.r ?? 1200))[0] || null;
