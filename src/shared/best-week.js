// "Your best week for moving since October." Said only when it's true, and only with enough weeks behind it.
import { addDays } from './recurrence.js';

const NAMES = { sleep_q: 'feeling rested', move_min: 'moving', water: 'water', mood: 'your mood', habits: 'habits', done: 'getting things done' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ENOUGH = 5; const WEEKS = 5; // noted days in a week, and weeks before it means something

/** days: { date: { sleep_q?, … } } → { text, kind } or null. The last seven days against every week before them. */
export function bestWeek(days, today) {
  const week = (k, end) => { const v = Array.from({ length: 7 }, (_, i) => days[addDays(end, -i)]?.[k]).filter((x) => x != null); return v.length >= ENOUGH ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  let best = null;
  for (const k of Object.keys(NAMES)) {
    const now = week(k, today); if (!now) continue; let known = 0; let since = 0; let beaten = null;
    for (let w = 1; w <= 51; w++) { const old = week(k, addDays(today, -7 * w)); if (old === null) continue; known++; if (old >= now) { beaten = w; break; } since = w; }
    if (known - (beaten ? 1 : 0) < WEEKS) continue; const n = beaten || since + 1;
    if (!best || n > best.n) best = { n, k, on: beaten ? addDays(today, -7 * beaten) : null };
  }
  if (!best) return null; const m = best.on && MONTHS[Number(best.on.slice(5, 7)) - 1];
  return { kind: best.k, text: best.on ? `Your best week for ${NAMES[best.k]} since ${best.on.slice(0, 7) === today.slice(0, 7) ? 'the start of the month' : m}.` : `Your best week for ${NAMES[best.k]} so far.` };
}

/** What moved the score: the parts compared with a week ago, biggest first. null while either has no score. */
export function scoreMoved(now, was) {
  if (now.score === null || was.score === null) return null;
  const parts = now.parts.map((p) => { const b = was.parts.find((x) => x.id === p.id); return p.value === null || b?.value == null ? null : { name: p.name, by: p.value - b.value }; }).filter((x) => x?.by).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  return { by: now.score - was.score, top: parts[0] || null };
}
