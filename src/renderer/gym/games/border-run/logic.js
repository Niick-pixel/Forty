// Border run: from one country to another over land, one border at a time.
import { BORDERS } from '../_data/borders.js';
export const meta = {
  id: 'border-run', name: 'Border run', blurb: 'Travel across the map, one border at a time, in as few steps as you can.',
  howTo: ['You start in one country and have to reach another. Click a neighbour to cross into it.', 'Only land borders count. The fewest steps win, and a name appears when you point at a country you’ve been to.', 'Five trips, each longer than the last. “Back” undoes a step, but the step still counts.'],
  skills: ['knowledge', 'spatial'], durationRange: [150, 420], difficultyRange: [1, 10], offline: true, lang: [],
};
export const TRIPS = 5; const SMALL = new Set('VA SM MC LI AD'.split(' '));
export function steps(from) { const far = { [from]: 0 }; const todo = [from]; for (const c of todo) for (const n of BORDERS[c] || []) if (!(n in far)) { far[n] = far[c] + 1; todo.push(n); } return far; }
export const lengths = (d) => Array.from({ length: TRIPS }, (_, i) => Math.min(9, 2 + Math.floor((i + d) / 2.2)));
export function make(rng, d) { const all = Object.keys(BORDERS).filter((c) => !SMALL.has(c)).sort(); const used = new Set(); const trips = lengths(d).map((n) => { for (;;) { const from = rng.pick(all); if (used.has(from)) continue; const far = steps(from); const to = all.filter((c) => far[c] === n && !used.has(c)); if (!to.length) continue; const end = rng.pick(to); used.add(from).add(end); return { from, to: end, best: n }; } }); const s = { d, trips, at: 0, marks: [], text: '' }; begin(s); return s; }
function begin(s) { s.way = [s.trips[s.at].from]; s.steps = 0; s.wrong = 0; s.done = false; }
export const here = (s) => s.way.at(-1); export const limit = (s) => s.trips[s.at].best * 2 + 4;
/** 'moved' | 'there' | 'no' (not a neighbour) | 'lost' (too many steps) */
export function cross(s, to) { if (s.done || to === here(s)) return null; if (!BORDERS[here(s)].includes(to)) { s.wrong++; return 'no'; } s.way.push(to); s.steps++; if (to === s.trips[s.at].to) { s.done = true; s.marks.push(Math.max(0, s.trips[s.at].best / s.steps - s.wrong * 0.05)); return 'there'; } if (s.steps >= limit(s)) { s.done = true; s.marks.push(0); return 'lost'; } return 'moved'; }
export function back(s) { if (s.done || s.way.length < 2) return false; s.way.pop(); return true; }
export function next(s) { if (!s.done) return false; s.at++; if (s.at < TRIPS) begin(s); return true; }
export function shortest(from, to) { const far = steps(to); const way = [from]; while (way.at(-1) !== to) way.push(BORDERS[way.at(-1)].find((n) => far[n] === far[way.at(-1)] - 1)); return way; }
export function over(s, stop = false) { if (s.at < TRIPS && !stop) return null; const made = s.marks.filter((m) => m > 0).length; return { text: `${made} of ${TRIPS} trips finished.`, ok: made >= 4, accuracy: made / TRIPS, performance: s.marks.reduce((a, b) => a + b, 0) / TRIPS }; }
