// What tends to come together in your own numbers. Careful on purpose: at least 21 days where both
// were noted, a clear enough link, and never a word about causes.
export const MIN_DAYS = 21;
export const PAIRS = [['sleep_min', 'mood'], ['sleep_min', 'energy'], ['move_min', 'mood'], ['move_min', 'energy'], ['water', 'energy'], ['habits', 'mood']];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Ranks, ties share the middle one. */
function ranks(xs) {
  const order = xs.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const out = [];
  for (let i = 0; i < order.length;) { let j = i; while (j < order.length && order[j][0] === order[i][0]) j++; for (let k = i; k < j; k++) out[order[k][1]] = (i + j - 1) / 2; i = j; }
  return out;
}
export function rankCorrelation(xs, ys) {
  const a = ranks(xs); const b = ranks(ys); const ma = mean(a); const mb = mean(b);
  let ab = 0; let aa = 0; let bb = 0;
  a.forEach((v, i) => { ab += (v - ma) * (b[i] - mb); aa += (v - ma) ** 2; bb += (b[i] - mb) ** 2; });
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/** How clear a link has to be. The more pairs are looked at together, the stricter, so luck doesn't pass for a pattern. */
export const bar = (pairs) => 2.65 + 0.32 * Math.log(Math.max(1, pairs / PAIRS.length));

/**
 * days: { 'YYYY-MM-DD': { sleep_min?, mood?, 't:ID'?, … } }, own: the ids of what you count yourself →
 * { found: [{ x, y, r, n, at, high, low, highs, lows }], waiting: [{ x, y, n }], pairs }
 */
export function patterns(days, own = []) {
  const found = []; const waiting = []; const all = [...PAIRS, ...own.flatMap((id) => [[id, 'mood'], [id, 'energy']])]; const line = bar(all.length);
  for (const [x, y] of all) {
    const both = Object.values(days).filter((d) => d[x] != null && d[y] != null);
    if (both.length < MIN_DAYS) { waiting.push({ x, y, n: both.length }); continue; }
    const r = rankCorrelation(both.map((d) => d[x]), both.map((d) => d[y]));
    if (Math.abs(r) < line / Math.sqrt(both.length - 1)) continue;
    const xs = both.map((d) => d[x]); let at = median(xs); if (!xs.some((v) => v < at)) at = Math.min(...xs.filter((v) => v > at)); // mostly the same value: split above it
    const high = both.filter((d) => d[x] >= at); const low = both.filter((d) => d[x] < at);
    if (high.length < 5 || low.length < 5) continue;
    if (Math.sign(mean(high.map((d) => d[y])) - mean(low.map((d) => d[y]))) !== Math.sign(r)) continue;
    found.push({ x, y, r, n: both.length, at, high: mean(high.map((d) => d[y])), low: mean(low.map((d) => d[y])), highs: high.map((d) => d[y]), lows: low.map((d) => d[y]) });
  }
  return { found: found.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)), waiting, pairs: all.length };
}
