// One sentence about the round that just ended, from what really happened. Pure.
const time = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** r: this round · before: the game's rounds before it ({ rounds, best, usualMs, last }) · best: it beat an earlier best */
export function roundLine({ r, before = {}, best = false }) {
  const won = r.performance >= 0.6; const last = (before.last || []).slice(-10); const usual = before.usualMs;
  if (best) return `Your best yet: ${r.score - before.best.score} more than before.`;
  if (won && usual && r.timeMs < usual * 0.93) return `Done in ${time(r.timeMs)}, ${time(usual - r.timeMs)} faster than usual.`;
  if (r.accuracy >= 0.999 && r.performance >= 0.9) return `Everything right, in ${time(r.timeMs)}.`;
  if (!before.rounds) return won ? `Your first round, and it went well.` : 'Your first round. Now you know how it goes.';
  if (last.length >= 3 && last.every((x) => x.performance < r.performance)) return `Your best of the last ${last.length + 1}.`;
  if (won) return `Done in ${time(r.timeMs)}.`;
  if (r.performance >= 0.35) return 'Close. The next one is yours.';
  return 'Not this time.';
}
