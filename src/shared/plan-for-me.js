// "Plan it for me": fits what's open into the free hours, by sums you can follow. Nothing here guesses what
// you'd like; you see it first and change what you want.
//
// The rules, in order: high priority first, then what has been put off most, then the longer ones, because
// they're harder to fit. Every thing goes into the first free gap that holds it, with ten minutes of air on
// both sides. A day takes at most half of its free time, so there's room for what nobody planned.
import { addDays } from './recurrence.js';

export const AIR = 10; export const UNKNOWN = 30; // a thing without a length counts as half an hour
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const up = (m, to = 15) => Math.ceil(m / to) * to;

/** Free stretches of a day in minutes, longest day first given: busy [[from, to]], between a and b. */
export function gaps(busy, a, b) {
  const out = []; let at = a; for (const [s, e] of busy.filter(([, x]) => x > a).toSorted((x, y) => x[0] - y[0])) { if (s > at) out.push([at, Math.min(s, b)]); at = Math.max(at, e); if (at >= b) break; }
  if (at < b) out.push([at, b]); return out.filter(([x, y]) => y - x >= 5);
}

/**
 * items: [{ key, title, minutes, priority, postponed, day? }] day: it's on that day already and only needs an hour.
 * days: [{ date, busy: [[from, to]], off }] from today on. Returns { plan: [{ key, title, date, time, minutes, guessed }], left: [{ key, title, why }] }.
 */
export function planForMe(items, days, { wake = '07:00', bed = '23:00', now = null, half = 0.5 } = {}) {
  const from = min(wake) + 60; let to = min(bed) - 90; if (to <= from) to = 22 * 60; const slots = days.filter((d) => !d.off).map((d) => { const a = now && now.date === d.date ? Math.max(from, up(min(now.time) + 10)) : from; const free = a < to ? gaps(d.busy, a, to) : []; return { date: d.date, busy: [...d.busy], a, room: free.reduce((s, [x, y]) => s + y - x, 0) * half }; });
  const order = items.toSorted((x, y) => (y.priority || 0) - (x.priority || 0) || (y.postponed || 0) - (x.postponed || 0) || (y.minutes || UNKNOWN) - (x.minutes || UNKNOWN)); const plan = []; const left = [];
  for (const it of order) {
    const long = Math.max(5, it.minutes || UNKNOWN); let put = null;
    for (const d of slots) {
      if (it.day && d.date !== it.day) continue; if (long > d.room) continue;
      for (const [x, y] of gaps(d.busy, d.a, to)) { const s = up(x + (x === d.a ? 0 : AIR), 15); if (s + long + (y === to ? 0 : AIR) <= y) { put = { d, s }; break; } } if (put) break;
    }
    if (!put) { left.push({ key: it.key, title: it.title, why: long > 240 ? 'too long for one go' : 'no room this week' }); continue; }
    put.d.busy.push([put.s, put.s + long]); put.d.room -= long; plan.push({ key: it.key, title: it.title, date: put.d.date, time: hm(put.s), minutes: long, guessed: !it.minutes });
  }
  return { plan: plan.toSorted((x, y) => x.date.localeCompare(y.date) || x.time.localeCompare(y.time)), left };
}

/** A normal week over this one: what isn't there yet and doesn't clash. normal: [{ weekday (1 is Monday), title, time, minutes }]. */
export function overlay(normal, start, plans, today) {
  const out = []; let clash = 0; let there = 0;
  for (const n of normal) { const date = addDays(start, n.weekday - 1); if (date < today) continue; const mine = plans.filter((p) => p.on === date && p.time); if (mine.some((p) => p.time === n.time && p.title === n.title)) { there++; continue; } const s = min(n.time); const e = s + (n.minutes || 30); if (mine.some((p) => min(p.time) < e && min(p.time) + (p.durationMin || 30) > s)) { clash++; continue; } out.push({ title: n.title, date, time: n.time, minutes: n.minutes }); }
  return { add: out, clash, there };
}
