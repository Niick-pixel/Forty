// Stairs of Glass: buildings that cannot be. What touches on the screen touches in the world, so turning a part makes a way.
// A place (x, y, z) lies on the screen at a = x − y, b = x + y − 2z: one step along all three at once looks like no step at all.
import { LEVELS } from './levels.js';
import { makeRng } from '../../../../shared/rng.js';
export const meta = {
  id: 'stairs-of-glass', name: 'Stairs of Glass', blurb: 'Buildings that cannot exist. Turn their glass parts until the lamplighter finds a way.',
  howTo: ['Click a stone and the lamplighter walks there, if there is a way.', 'If two stones touch on the screen, they touch. It does not matter how far apart they really are.', 'The parts made of glass can move. Click their gold wheel, or press 1, 2 or 3; a right click turns them back.', 'You can stand on a glass part while it moves.', 'Light every lamp of a building to reach the next one. Three buildings to a round.'],
  skills: ['spatial', 'logic'], durationRange: [300, 1200], difficultyRange: [1, 10], offline: true, lang: [],
};
export const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; const plus = (p, [x, y, z = 0], n = 1) => ({ x: p.x + x * n, y: p.y + y * n, z: p.z + z * n }); const name = (p) => `${p.x},${p.y},${p.z}`;
export const seen = (p) => [p.x - p.y, p.x + p.y - 2 * p.z]; export const depth = (p) => p.x + p.y + p.z;
/** Where a stone is when its part stands at `at`. */
export function where(b, c, at) { if (c.p < 0) return c; const q = b.parts[c.p]; const n = at[c.p]; if (q.kind === 'turn') { let dx = c.x - q.x; let dy = c.y - q.y; for (let i = 0; i < n; i++) [dx, dy] = [-dy, dx]; return { x: q.x + dx, y: q.y + dy, z: c.z }; } return plus(c, q.along, q.stops[n]); }
export const stops = (q) => (q.kind === 'turn' ? 4 : q.stops.length);
/** The six triangles of the screen that a stone covers; the first two are its top. */
const covers = ([a, b]) => [`${a},${b}L`, `${a},${b}R`, `${a - 1},${b + 1}R`, `${a},${b + 2}L`, `${a + 1},${b + 1}L`, `${a},${b + 2}R`];
/** The ways between stones for one position of the parts: a list of neighbours for each stone, and which stones are in sight. */
export function ways(b, at) {
  const put = b.cells.map((c) => where(b, c, at)); const top = new Map(); const solid = [...put.map((p, i) => ({ i, p: b.cells[i].stair ? plus(p, [0, 0, 1]) : p })), ...b.posts.map((p) => ({ i: -1, p }))]; for (const { i, p } of solid) { const d = depth(p); for (const t of covers(seen(p))) { const o = top.get(t); if (!o || d > o[0]) top.set(t, [d, i]); } }
  const clear = put.map((p, i) => covers(seen(b.cells[i].stair ? plus(p, [0, 0, 1]) : p)).slice(0, b.cells[i].stair ? 6 : 2).every((t) => top.get(t)[1] === i)); const doors = new Map(); put.forEach((p, i) => { if (!clear[i]) return; const [a, c] = seen(p); const s = b.cells[i].stair; const list = !s ? [[1, 1], [-1, 1], [-1, -1], [1, -1]] : s === 'x' ? [[1, 1], [-1, -5]] : [[-1, 1], [1, -5]]; for (const [u, v] of list) { const k = `${a * 2 + u},${c * 2 + v}`; if (!doors.has(k)) doors.set(k, []); doors.get(k).push(i); } });
  const next = put.map(() => []); for (const l of doors.values()) for (const i of l) for (const j of l) if (i !== j) next[i].push(j); return { next, put, clear };
}
const graphs = new WeakMap(); export const graph = (b, at) => { let m = graphs.get(b); if (!m) graphs.set(b, m = new Map()); const k = at.join(''); if (!m.has(k)) m.set(k, ways(b, at)); return m.get(k); };
export function route(b, at, from, to) { const { next } = graph(b, at); const back = new Map([[from, -1]]); const queue = [from]; while (queue.length) { const i = queue.shift(); if (i === to) { const r = []; for (let c = i; c !== from; c = back.get(c)) r.unshift(c); return r; } for (const j of next[i]) if (!back.has(j)) { back.set(j, i); queue.push(j); } } return null; }
/** The fewest turns that light every lamp still dark: [{ to } | { part, by }], or null. */
export function solve(b, at, on, lit = []) {
  const id = (a, i, m) => `${a.join('')}|${i}|${m}`; const all = (1 << b.lamps.length) - 1; const mask = (i, m) => { const k = b.lamps.indexOf(i); return k < 0 ? m : m | (1 << k); }; const first = { at, i: on, m: mask(on, lit.reduce((a, l) => a | (1 << b.lamps.indexOf(l)), 0)), way: null }; const done = new Set([id(at, on, first.m)]); let ring = [first];
  while (ring.length) { const later = []; for (let q = 0; q < ring.length; q++) { const o = ring[q]; if (o.m === all) { const out = []; for (let c = o; c.way; c = c.from) out.unshift(c.way); const short = []; for (const w of out) { if (w.to !== undefined && short.at(-1)?.to !== undefined && !b.lamps.includes(short.at(-1).to)) short.pop(); short.push(w); } return short; } for (const j of graph(b, o.at).next[o.i]) { const m = mask(j, o.m); const k = id(o.at, j, m); if (!done.has(k)) { done.add(k); ring.push({ at: o.at, i: j, m, way: { to: j }, from: o }); } } b.parts.forEach((p, n) => { for (const by of [1, -1]) { const a = [...o.at]; const to = a[n] + by; if (p.kind !== 'turn' && (to < 0 || to >= p.stops.length)) continue; a[n] = (to + stops(p)) % stops(p); const k = id(a, o.i, o.m); if (!done.has(k)) { done.add(k); later.push({ at: a, i: o.i, m: o.m, way: { part: n, by }, from: o }); } } }); } ring = later; } return null;
}
export const turnsOf = (way) => way.filter((w) => w.part !== undefined).length;
/** One building drawn at random: walls that stand, parts that turn, slide or rise between them. May be of no use; see `good`. */
export function draft(rng, p) {
  const b = { cells: [], parts: [], posts: [], lamps: [], start: 0, at: [] }; const add = (c, part = -1, stair) => { b.cells.push({ x: c.x, y: c.y, z: c.z, p: part, ...(stair ? { stair } : {}) }); return b.cells.length - 1; };
  const jump = (e, d) => { const k = rng.next() < 0.68 ? rng.pick([-3, -2, 2, 3, 4, -4]) : 0; return plus(plus(e, d), [1, 1, 1], k); }; const other = (d) => rng.pick(STEPS.filter((s) => s[0] !== -d[0] || s[1] !== -d[1]));
  const run = (c, d, n, part = -1) => { let q = c; const ids = []; for (let i = 0; i < n; i++) { if (part < 0 && i && i < n - 1 && rng.next() < 0.34 && (d[0] < 0 || d[1] < 0)) { add(q, -1, d[0] ? 'x' : 'y'); q = plus(q, [d[0], d[1], 1]); ids.push(add(q)); if (i < n - 1) q = plus(q, d); i++; continue; } ids.push(add(q, part)); if (i < n - 1) { if (part < 0 && i && rng.next() < 0.25) d = other(d); q = plus(q, d); } } return { end: { x: b.cells.at(-1).x, y: b.cells.at(-1).y, z: b.cells.at(-1).z }, d, ids }; };
  let d = rng.pick(STEPS); let { end, ids } = run({ x: 0, y: 0, z: 0 }, d, rng.int(3, 5)); b.start = ids[0]; let last = ids.at(-1); const wall = [ids];
  for (let i = 0; i < p.parts; i++) {
    d = other(d); const f = jump(end, d); const how = rng.pick(['turn', 'turn', 'slide', 'lift']); const ferry = rng.next() < p.ferry; if (how === 'turn') { const n = rng.int(2, 4); if (ferry) { const u = rng.pick(STEPS); const c = plus(f, u, n - 1); run(f, u, n, i); b.parts.push({ kind: 'turn', x: c.x, y: c.y, z: c.z }); const r = rng.int(1, 3); const t = where(b, { ...f, p: i }, Array(i + 1).fill(r)); end = { x: t.x, y: t.y, z: t.z }; } else { const o = run(f, d, n, i); const c = b.cells[rng.pick(o.ids)]; b.parts.push({ kind: 'turn', x: c.x, y: c.y, z: c.z }); end = o.end; } b.at.push(rng.int(1, 3)); }
    else { const along = how === 'lift' ? [0, 0, 1] : [...rng.pick([[1, 0], [0, 1]]), 0]; const o = run(f, d, ferry ? rng.int(1, 2) : rng.int(2, 3), i); const far = rng.int(2, 4) * rng.pick([-1, 1]); const list = ferry ? [0, far / 2, far].map(Math.trunc) : [0, far, rng.pick([-1, 1]) * rng.int(1, 3)]; const st = [...new Set(list)].sort((a, c) => a - c); b.parts.push({ kind: how, along, stops: st, ...f }); const from = st.indexOf(0); end = ferry ? plus(o.end, along, far) : o.end; b.at.push(rng.pick(st.map((_, k) => k).filter((k) => ferry || k !== from))); }
    d = other(d); const g = jump(end, d); const o = run(g, d, rng.int(2, 4)); end = o.end; d = o.d; last = o.ids.at(-1); wall.push(o.ids);
  }
  b.lamps = [last]; if (p.lamps > 1) { const c = b.cells[rng.pick(rng.pick(wall))]; const u = rng.pick(STEPS); const o = run(jump(c, u), u, rng.int(2, 3)); b.lamps.push(o.ids.at(-1)); wall.push(o.ids); } b.wall = wall; return b;
}
const combos = (b) => b.parts.reduce((l, q) => l.flatMap((a) => Array.from({ length: stops(q) }, (_, i) => [...a, i])), [[]]);
/** Is a draft worth playing? Nothing may bump, nearly everything stays in sight, and every part is needed. → { turns, way, tricks } or null */
export function good(b, p) {
  if (new Set(b.lamps).size !== b.lamps.length || b.lamps.includes(b.start)) return null; const all = combos(b); let [l, r, u, d] = [99, -99, 99, -99];
  for (const at of all) { const spot = new Set(); for (const c of b.cells) { const q = where(b, c, at); for (const k of c.stair ? [name(q), name(plus(q, [0, 0, 1]))] : [name(q)]) { if (spot.has(k)) return null; spot.add(k); } const [a, e] = seen(q); l = Math.min(l, a); r = Math.max(r, a); u = Math.min(u, e); d = Math.max(d, e); } }
  if (r - l > 17 || d - u > 17 || r - l < 6) return null; for (const at of all) if (graph(b, at).clear.filter((x) => !x).length > 1) return null; const way = solve(b, b.at, b.start); if (!way) return null; const turns = turnsOf(way); if (turns < p.min || turns > p.max || new Set(way.filter((w) => w.part !== undefined).map((w) => w.part)).size < b.parts.length) return null;
  let tricks = 0; let at = b.at; let on = b.start; for (const w of way) { if (w.part !== undefined) { at = [...at]; at[w.part] = (at[w.part] + w.by + 4 * stops(b.parts[w.part])) % stops(b.parts[w.part]); continue; } const { put } = graph(b, at); for (const j of route(b, at, on, w.to)) { if (Math.abs(put[on].x - put[j].x) + Math.abs(put[on].y - put[j].y) > 1) tricks++; on = j; } } return tricks < 1 + (b.parts.length > 1) ? null : { turns, way, tricks, box: [l, r, u, d] };
}
/** Pillars under the walls, wherever they never hide a stone or stand in the way of a part. */
export function pillars(b, rng) {
  const low = Math.min(...b.cells.map((c) => c.z)) - 4; const all = combos(b); const taken = new Set(all.flatMap((at) => b.cells.map((c) => name(where(b, c, at))))); const tops = all.map((at) => { const m = new Map(); b.cells.forEach((c) => { const q = where(b, c, at); const h = c.stair ? plus(q, [0, 0, 1]) : q; for (const t of covers(seen(h)).slice(0, c.stair ? 6 : 2)) m.set(t, Math.max(m.get(t) ?? -99, depth(h))); }); return m; }); const posts = [];
  for (const ids of b.wall) for (const i of rng.shuffle(ids)) { const c = b.cells[i]; const list = []; for (let z = c.z - 1; z >= low; z--) { const q = { x: c.x, y: c.y, z }; if (taken.has(name(q)) || tops.some((m) => covers(seen(q)).some((t) => (m.get(t) ?? 99) < depth(q)))) break; list.push(q); } if (list.length > 1) { posts.push(...list); break; } } return { posts, low };
}
export const setup = (d) => ({ parts: d < 3 ? 1 : d < 7 ? 2 : 3, lamps: d < 5 ? 1 : 2, ferry: 0.2 + d * 0.05, min: [1, 1, 3, 3, 4, 4, 5, 6, 7, 8][d - 1], max: [2, 3, 5, 6, 7, 8, 9, 11, 14, 18][d - 1] });
export function building(makeRng, d, seed) { const rng = makeRng(`glass.${d}.${seed}`); const b = draft(rng, setup(d)); const g = good(b, setup(d)); if (!g) return null; const { posts, low } = pillars(b, rng); b.posts = posts; b.low = low; graphs.delete(b); const again = solve(b, b.at, b.start); return again && turnsOf(again) === g.turns ? { ...b, best: g.turns, tricks: g.tricks, box: g.box, seed } : null; }
export function make(rng, d) { const list = rng.shuffle(LEVELS[d]).slice(0, 3); return enter({ d, list, no: 0, turns: 0, best: 0, looked: 0, done: 0 }); }
function enter(s) { s.b = building(makeRng, s.d, s.list[s.no]); s.at = [...s.b.at]; s.on = s.b.start; s.lit = []; s.way = []; s.t = 0; s.best += s.b.best; s.ready = false; return s; }
export const freeze = (s) => { const { b, v, say, fx, rng, way, ...x } = s; return x; }; export const thaw = (x) => ({ ...x, way: [], t: 0, b: building(makeRng, x.d, x.list[x.no]) });
export function turn(s, n, by = 1) { const q = s.b.parts[n]; if (!q || s.way.length || s.ready) return false; const c = stops(q); let to = s.at[n] + by; if (q.kind !== 'turn') { if (to < 0 || to >= c) { by = -by; to = s.at[n] + by; } } s.at = [...s.at]; s.at[n] = (to + c) % c; s.turns++; return by; }
export function walk(s, to) { if (s.ready) return false; const r = route(s.b, s.at, s.on, to); if (!r) return false; s.way = r; s.t = 0; return true; }
/** One stone further along the way. */
export function step(s) { if (!s.way.length) return null; s.on = s.way.shift(); if (s.b.lamps.includes(s.on) && !s.lit.includes(s.on)) { s.lit.push(s.on); if (s.lit.length === s.b.lamps.length) { s.way = []; s.ready = true; s.done = s.no + 1; } return 'lamp'; } return 'step'; }
export function next(s) { if (!s.ready) return false; if (s.no === s.list.length - 1) { s.end = true; return true; } s.no++; enter(s); return true; }
export function hint(s) { const w = !s.ready && !s.way.length && solve(s.b, s.at, s.on, s.lit); if (!w || !w.length) return null; s.looked++; return w[0]; }
export function over(s, stop = false) { if (!s.end && !stop) return null; const share = s.done / s.list.length; const neat = Math.max(0.5, 1 - Math.max(0, s.turns - s.best * 2) * 0.015 - s.looked * 0.05); return { text: s.end ? `All three buildings are lit, with ${s.turns} turns.` : `${s.done} of ${s.list.length} buildings lit.`, ok: Boolean(s.end), accuracy: share * neat, performance: share * neat * (s.end ? 1 : 0.6) }; }
