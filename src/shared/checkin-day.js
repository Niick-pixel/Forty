// What the answers of the daily check-in do to the day. One pure function, so the picture next to the questions can
// show it while you tap, and what happens on Done is exactly what you saw. Medicine isn't in here at all.
export const WORDS = {
  low: { low: ['Tired', 'Flat', 'Sad', 'Lonely', 'Worried', 'Heavy'], high: ['Stressed', 'Angry', 'Restless', 'Nervous', 'Fed up', 'Rushed'] },
  mid: { low: ['Slow', 'Quiet', 'Bored', 'Fine', 'Foggy', 'Settled'], high: ['Busy', 'Curious', 'Impatient', 'Focused', 'Alert', 'Unsure'] },
  high: { low: ['Calm', 'Content', 'Relieved', 'Thankful', 'Soft', 'Peaceful'], high: ['Happy', 'Motivated', 'Excited', 'Proud', 'Hopeful', 'Playful'] },
};
export const wordsFor = (mood, energy) => (mood ? WORDS[mood <= 2 ? 'low' : mood === 3 ? 'mid' : 'high'][(energy || 3) <= 2 ? 'low' : 'high'] : []);

export const SIZES = { little: 0.35, normal: 0.6, lot: 0.8 };
export const HEAVY = 45; // minutes from which a thing counts as heavy
export const GOOD = { move: ['Walk outside', 20], people: ['Call or see someone', 30], rest: ['An hour for nothing', 60], learn: ['Read or learn', 30], me: ['Time for me', 45], tidy: ['Tidy up', 15], out: ['Go outside', 20] };
const ILL = ['headache', 'cold', 'stomach'];
const has = (xs, ...ys) => Array.isArray(xs) && ys.some((y) => xs.includes(y));
const r5 = (m) => Math.round(m / 5) * 5;

/** What fits this day, as a suggestion. It's never chosen for you. */
export function suggest(a) {
  const ill = a.kind === 'ill' || has(a.body, 'cold'); const low = (a.energy && a.energy <= 2) || a.rest === 1; const down = a.mood && a.mood <= 2;
  return {
    size: ill || low ? 'little' : a.energy === 5 && a.mood >= 4 ? 'lot' : a.mood || a.energy ? 'normal' : null,
    habits: a.kind === 'ill' ? null : a.rest === 1 && a.energy <= 2 && a.energy ? 'one' : low || down || has(a.body, ...ILL) || a.kind === 'away' ? 'small' : null,
    remind: a.kind === 'ill' ? 'medicine' : a.head === 'full' ? 'less' : null,
  };
}

/**
 * a: the answers: { mood, energy, rest, body: [], head, kind, size, good: [], habits, remind, later: [ids sent to tomorrow], left: { id: what }, picks: [{ name, min }], skip: [good things taken out] }
 * day: { free: minutes left today, plans: [{ id, title, min, time, repeats, done }], habits: [{ id, name, small, run, done }], left: [{ id, title, min }] }
 * → { room, minutes, over, adds, waits, later, habits, off, says }
 */
export function checkinDay(a, day) {
  const s = suggest(a); const free = Math.max(0, day.free ?? 0); const later = new Set(a.later || []); const says = [];
  const room = a.size ? r5(free * SIZES[a.size]) : null; const open = day.plans.filter((p) => !p.done);
  const adds = [...new Set(a.good || [])].filter((g) => GOOD[g] && !has(a.skip, g)).map((g) => ({ good: g, title: GOOD[g][0], min: GOOD[g][1] })).filter((x) => !open.some((p) => p.title.toLowerCase() === x.title.toLowerCase()));
  const picks = a.picks || []; const back = day.left.filter((x) => a.left?.[x.id] === 'today');
  const stay = open.filter((p) => !later.has(p.id)); const minutes = [...stay, ...picks, ...adds, ...back].reduce((n, x) => n + (x.min || 0), 0);

  // what could wait: only things without an hour of their own. Each says why, and none goes unless you tap it.
  const hurt = has(a.body, ...ILL, 'back', 'sore'); const waits = [];
  for (const p of open) {
    if (p.repeats || later.has(p.id)) continue;
    const why = a.kind === 'ill' ? 'You’re ill' : a.kind === 'away' && !p.time ? 'You’re on the way' : p.time ? null : hurt && /\b(exercise|gym|run|workout|sport|training|swim|bike)\b/i.test(p.title) ? 'Your body asks for rest' : ((a.energy && a.energy <= 2) || a.rest === 1) && (p.min || 0) >= HEAVY ? 'Heavy for today' : null;
    if (why) waits.push({ id: p.id, title: p.title, why });
  }
  if (room !== null && minutes > room) { let over = minutes - room; for (const p of [...open].reverse()) { if (over <= 0) break; if (p.repeats || p.time || later.has(p.id) || !p.min || waits.some((w) => w.id === p.id)) continue; waits.push({ id: p.id, title: p.title, why: 'More than you wanted' }); over -= p.min; } }

  const due = day.habits.filter((h) => !h.done); const off = a.kind === 'ill';
  const keep = [...due].sort((x, y) => (y.run || 0) - (x.run || 0))[0];
  const habits = off ? [] : a.habits === 'small' ? due.filter((h) => h.small).map((h) => ({ id: h.id, how: 'small' })) : a.habits === 'one' ? due.filter((h) => h !== keep).map((h) => ({ id: h.id, how: 'rest' })) : [];

  if (off) says.push('Today is a day off. Your habit runs are safe.');
  if (later.size) says.push(`${later.size === 1 ? 'One thing moves' : `${later.size} things move`} to tomorrow.`);
  const small = habits.filter((h) => h.how === 'small').length; if (small) says.push(small === 1 ? 'One habit is the small version.' : `${small} habits are the small version.`);
  if (a.habits === 'small' && !small && due.length && !off) says.push('None of your habits has a small version yet.');
  if (a.habits === 'one' && keep && !off) says.push(due.length > 1 ? `Only “${keep.name}” today. The others rest, and their runs stay.` : `Only “${keep.name}” today.`);
  if (a.remind === 'less') says.push('Reminders come together at 13:00 and 18:00. What has an hour still tells you.');
  if (a.remind === 'medicine') says.push('Only medicine rings until tomorrow, and interviews.');
  if (a.head === 'full') says.push('Your head is full: the three that matter are enough.');
  return { room, minutes, over: room === null ? 0 : Math.max(0, minutes - room), adds, waits, later: [...later], habits, off, says: says.slice(0, 3), suggest: s };
}
