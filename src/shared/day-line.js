// The day as a line: what's running, how long you're free, and what lies on top of each other.
// Pure, so it can be tested. Rows: { key, time: 'HH:MM' or '', min, title, done, event, med }.
export const minutesOf = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
export const hmOf = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const long = (m) => (m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);
const byTime = (a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0);

/** One short sentence for the red line, or ''. */
export function sayNow(rows, hm) {
  const now = minutesOf(hm); const timed = rows.filter((r) => r.time && !r.done && !r.med).sort(byTime);
  const on = timed.filter((r) => r.min && minutesOf(r.time) <= now && now < minutesOf(r.time) + r.min).at(-1);
  if (on) { const end = minutesOf(on.time) + on.min; return `${on.title}${end < 1440 ? `, until ${hmOf(end)}` : ''}`; }
  const next = timed.find((r) => minutesOf(r.time) > now); if (!next) return '';
  const free = minutesOf(next.time) - now; return free < 5 ? `${next.title} is next` : free <= 240 ? `${long(free)} free` : '';
}

/** { key: { with: title, to: 'HH:MM' or null } } for everything that starts before the thing before it is over. */
export function clashes(rows, from = '00:00') {
  const timed = rows.filter((r) => r.time && r.min && !r.done && !r.med).sort(byTime); const out = {}; let last = null;
  for (const r of timed) {
    const start = minutesOf(r.time); const end = start + r.min;
    if (last && start < last.end && hmOf(Math.min(end, 1439)) > from) {
      // what comes from a calendar can't be moved, so the other one is told
      const [who, other] = r.event && !last.row.event ? [last.row, r] : [r, last.row]; const after = other === r ? end : last.end;
      if (!who.event) out[who.key] ||= { with: other.title, to: free(timed.filter((x) => x !== who), after, who.min) };
    }
    if (!last || end > last.end) last = { row: r, end };
  }
  return out;
}

/** The first moment from `at` on with room for `min` minutes, in steps of five; null when the day is full. */
function free(others, at, min) {
  let t = Math.ceil(at / 5) * 5; for (let i = 0; i < others.length + 1; i++) { const hit = others.find((x) => minutesOf(x.time) < t + min && minutesOf(x.time) + x.min > t); if (!hit) break; t = Math.ceil((minutesOf(hit.time) + hit.min) / 5) * 5; }
  return t + min <= 1440 ? hmOf(t) : null;
}
