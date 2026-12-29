// How regular a bedtime is. Times go round midnight: 23:50 and 00:10 are twenty minutes apart.
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const clock = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

/** times: ['23:10', …] → { usual, spread } (spread: how many minutes a night is off, on average), or null under five nights. */
export function bedtime(times) {
  if (times.length < 5) return null;
  const xs = times.map((t) => (minutes(t) + 720) % 1440).sort((a, b) => a - b); // counted from noon, so midnight is in the middle
  const m = xs.length >> 1; const mid = xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
  return { usual: clock(mid - 720), spread: Math.round(xs.reduce((a, x) => a + Math.abs(x - mid), 0) / xs.length) };
}
export { minutes, clock };
