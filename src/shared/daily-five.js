// The daily five: five games a day, the same for everyone who plays that date, one try each.
// Pure: the date alone decides the games, their level and their puzzles.
import { makeRng } from './rng.js';
import { estimateSec } from './mix-plan.js';

export const FIVE = 5;
const LONGEST = 300; // seconds, for a usual round

/** @returns {{ gameId, difficulty, seed }[]} */
export function fiveFor(date, metas, longest = LONGEST) {
  const rng = makeRng(`daily-five:${date}`); const seed = `d${date.replaceAll('-', '')}`;
  // sorted, so a new game added in the middle of the list doesn't change what the date means more than it has to
  const pool = metas.filter((m) => m.offline !== false && !m.needsCards && m.skills[0] !== 'deep-thinking' && estimateSec(m) <= longest).sort((a, b) => (a.id < b.id ? -1 : 1));
  const skills = rng.shuffle([...new Set(pool.map((m) => m.skills[0]))]).slice(0, FIVE);
  return skills.map((s) => { const m = rng.pick(pool.filter((x) => x.skills[0] === s)); return { gameId: m.id, difficulty: Math.min(m.difficultyRange[1], Math.max(m.difficultyRange[0], rng.int(3, 6))), seed }; });
}

/** What you usually manage: your last rounds of this game, or of this skill until there are three. Null at the start. */
export function usual(rounds, gameId, skill) {
  const mean = (xs) => xs.reduce((a, r) => a + r.performance, 0) / xs.length; const own = rounds.filter((r) => r.gameId === gameId).slice(-20);
  if (own.length >= 3) return mean(own);
  const like = rounds.filter((r) => r.skills?.[0] === skill).slice(-20);
  return like.length >= 3 ? mean(like) : null;
}

/** One game against your own average: above it, about the same, or below. Without an average, 60 % counts as good. */
export const against = (r) => { const base = r.usual ?? 0.6; return r.performance >= base + 0.05 ? 2 : r.performance >= base - 0.1 ? 1 : 0; };

/** 'gold' | 'silver' | 'bronze' for a finished day, null until all five are played. */
export function medal(results) {
  if (!results || results.length < FIVE) return null;
  const n = results.reduce((a, r) => a + against(r), 0);
  return n >= 7 ? 'gold' : n >= 4 ? 'silver' : 'bronze';
}

const SQUARE = ['🟫', '🟨', '🟩'];
/** What you can paste somewhere: no names of puzzles' answers, only how it went. */
export const shareText = (date, results) => `Forty, the daily five, ${date}\n${results.map((r) => SQUARE[against(r)]).join('')}`;
