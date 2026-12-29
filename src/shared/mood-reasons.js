// What good days had more often than the others. Says nothing before twenty days with a mood, and never why.
export const NEEDS = 20;

/** mood: { date: 1..5 }, tags: { date: ['Outside'] } → { n, more: [{ tag, good, rest }] } or { n, more: null } while it's too early. */
export function reasons(mood, tags) {
  const days = Object.keys(mood).filter((d) => mood[d] != null && tags[d]?.length); if (days.length < NEEDS) return { n: days.length, more: null };
  const good = days.filter((d) => mood[d] >= 4); const rest = days.filter((d) => mood[d] < 4); if (good.length < 5 || rest.length < 5) return { n: days.length, more: [] };
  const share = (list, t) => list.filter((d) => tags[d].includes(t)).length / list.length;
  const more = [...new Set(days.flatMap((d) => tags[d]))].map((tag) => ({ tag, good: share(good, tag), rest: share(rest, tag) })).filter((x) => x.good >= 0.3 && x.good - x.rest >= 0.2).sort((a, b) => b.good - b.rest - (a.good - a.rest)).slice(0, 3);
  return { n: days.length, more };
}
