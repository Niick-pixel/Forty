// Night Mail: draw lines between the towns, and the trains carry the letters. A letter wants any town of its own shape.
// Everything here is rules; the picture reads the state and never changes it. The state is plain, so a game can be kept.
export const meta = {
  id: 'night-mail', name: 'Night Mail', blurb: 'Draw railway lines across a sleeping country and get every letter home before dawn.',
  howTo: ['Drag from town to town to draw a line. A train starts on it at once.', 'A letter shows the shape of the town it wants. Any town with that shape will do; it changes trains by itself.', 'Drag the end of a line to make it longer, or a stretch of it to a town in between. Click a line’s button to take it away.', 'More than six letters in a town, and its ring starts to close. If it closes, the bag is lost. Five lost bags end the night’s work.', 'Every dawn brings one gift: choose it. After five nights the season is done.'],
  skills: ['strategy', 'logic'], durationRange: [600, 1200], difficultyRange: [1, 10], offline: true, lang: [],
};
export const W = 1000; export const H = 610; export const NIGHTS = 5; export const LENGTH = 120; export const FULL = 6; export const PATIENCE = 32; export const BAGS = 5; export const KINDS = ['circle', 'square', 'triangle', 'star', 'cross'];
export const GIFTS = { line: ['A new line', 'One more colour to draw with'], train: ['A second train', 'Goes to the line with the most letters waiting'], wagon: ['Longer trains', 'Every train takes two letters more'], steam: ['More steam', 'Every train is a fifth faster'], office: ['Bigger post office', 'The fullest town holds four letters more'], plough: ['Snow ploughs', 'Snow slows trains only half as much'] };
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function setup(d) { return { every: 4.3 - d * 0.19, lines: d < 8 ? 3 : 2, first: 4, grow: 24 - d * 0.6 }; }
/** Where the river runs: x at each height. Towns keep away from it. */
export const river = (s, y) => s.river[0] + Math.sin(y / 120 + s.river[1]) * 60 + Math.sin(y / 47 + s.river[2]) * 14;
function site(s, rng) { for (let i = 0; i < 500; i++) { const p = { x: rng.int(70, W - 70), y: rng.int(80, H - 60) }; if (Math.abs(p.x - river(s, p.y)) > 46 && s.towns.every((t) => far(t, p) > 105 - i * 0.12)) return p; } return null; }
function found(s, rng, kind) { const p = site(s, rng); if (p) s.towns.push({ ...p, kind, wait: [], hot: 0, room: FULL, born: s.t }); return Boolean(p); }
export function make(rng, d) { const p = setup(d); const s = { rng, d, ...p, max: p.lines, t: 0, night: 0, clock: 0, phase: 'night', river: [rng.int(380, 620), rng.next() * 6, rng.next() * 6], towns: [], lines: [], next: 3, grown: p.grow, right: 0, lost: 0, cap: 6, speed: 78, snow: 0.4, clouds: [], gifts: [], got: [], stops: 0, done: false }; for (const k of [0, 1, 2, 0]) found(s, rng, KINDS[k]); s.clouds.push({ x: -200, y: rng.int(120, 480), r: 120, v: 12 }); return s; }
/** What can be kept between days, and back. */
export const freeze = (s) => { const { rng, v, say, fx, drag, ...x } = s; return x; }; export const thaw = (x, rng) => ({ ...x, rng });

// ---- lines. A line is a list of towns; when it comes back to its first one it is a ring.
export const ring = (l) => l.stops.length > 2 && l.stops[0] === l.stops.at(-1);
const swap = (s, l, stops) => { l.stops = stops; for (const t of l.trains) { const at = Math.min(t.seg, stops.length - 2); if (at !== t.seg) { t.seg = Math.max(0, at); t.go = 0; } t.go = Math.min(t.go, 0.98); } route(s); return true; };
const train = () => ({ seg: 0, go: 0, dir: 1, load: [], rest: 0.6 });
export function draw(s, a, b) { if (a === b || s.lines.length >= s.max) return null; const c = Array.from({ length: s.max }, (_, i) => i).find((i) => !s.lines.some((l) => l.c === i)); const l = { c, stops: [a, b], trains: [train()] }; s.lines.push(l); route(s); return l; }
/** Longer at one end (first: at the start). Back onto the town before takes the last stretch away again. */
export function extend(s, l, id, first = false) { const st = first ? [...l.stops].reverse() : l.stops.slice(); if (ring(l) || st.at(-1) === id) return false; if (st.length > 2 && st.at(-2) === id) st.pop(); else if (st.includes(id) && !(st[0] === id && st.length > 2)) return false; else st.push(id); return swap(s, l, first ? st.reverse() : st); }
export function insert(s, l, seg, id) { if (l.stops.includes(id)) return false; const st = l.stops.slice(); st.splice(seg + 1, 0, id); return swap(s, l, st); }
/** The letters on its trains go back to the nearest town. */
export function remove(s, l) { for (const t of l.trains) { const p = where(s, l, t); const near = [...s.towns].sort((a, b) => far(a, p) - far(b, p))[0]; near.wait.push(...t.load); } s.lines = s.lines.filter((x) => x !== l); route(s); return true; }
export function where(s, l, t) { const a = s.towns[l.stops[t.seg]]; const b = s.towns[l.stops[t.seg + 1]]; return { x: a.x + (b.x - a.x) * t.go, y: a.y + (b.y - a.y) * t.go, a: Math.atan2((b.y - a.y) * t.dir, (b.x - a.x) * t.dir) }; }
/** s.dist[kind][town]: how many stops a letter of that kind still has from there, over all lines. */
export function route(s) { const near = s.towns.map(() => new Set()); for (const l of s.lines) for (let i = 1; i < l.stops.length; i++) { near[l.stops[i]].add(l.stops[i - 1]); near[l.stops[i - 1]].add(l.stops[i]); } s.dist = {}; for (const k of KINDS) { const far_ = s.towns.map((t) => (t.kind === k ? 0 : Infinity)); const queue = s.towns.flatMap((t, i) => (t.kind === k ? [i] : [])); for (let q = 0; q < queue.length; q++) for (const n of near[queue[q]]) if (far_[n] === Infinity) { far_[n] = far_[queue[q]] + 1; queue.push(n); } s.dist[k] = far_; } }

export const snowy = (s, p) => s.clouds.some((c) => far(c, p) < c.r * 0.8);
function stop(s, l, t) {
  const id = l.stops[t.dir > 0 ? t.seg + (t.go >= 1 ? 1 : 0) : t.seg + (t.go > 0 ? 1 : 0)]; const town = s.towns[id]; const n = l.stops.length; let at = l.stops.indexOf(id); if (ring(l) && at === 0 && t.dir > 0) at = 0;
  if (ring(l)) { if (t.dir > 0) { t.seg = at === n - 1 ? 0 : at; t.go = 0; } } else if (at === n - 1) { t.dir = -1; t.seg = n - 2; t.go = 1; } else if (at === 0) { t.dir = 1; t.seg = 0; t.go = 0; } else if (t.dir > 0) { t.seg = at; t.go = 0; } else { t.seg = at - 1; t.go = 1; }
  const nextId = l.stops[t.dir > 0 ? t.seg + 1 : t.seg]; const good = (k) => s.dist[k][nextId] < s.dist[k][id]; let moved = 0;
  t.load = t.load.filter((k) => { if (town.kind === k) { s.right++; moved++; s.news.push({ id, k, c: l.c }); return false; } if (good(k) || s.dist[k][id] === Infinity) return true; town.wait.push(k); moved++; return false; });
  for (let i = 0; i < town.wait.length && t.load.length < s.cap;) if (good(town.wait[i])) { t.load.push(town.wait[i]); town.wait.splice(i, 1); moved++; } else i++;
  t.rest = 0.22 + moved * 0.1; s.stops++; s.last = id;
}
export function tick(s, dt) {
  s.news = []; if (s.phase !== 'night' || s.done) return; if (!s.dist) route(s); s.t += dt; s.clock += dt;
  s.next -= dt; if (s.next <= 0) { const own = s.rng.int(0, s.towns.length - 1); const kinds = [...new Set(s.towns.map((t) => t.kind))].filter((k) => k !== s.towns[own].kind); s.towns[own].wait.push(s.rng.pick(kinds)); s.next = (s.every * (0.7 + s.rng.next() * 0.6)) / (1 + s.night * 0.34 + (s.towns.length - 4) * 0.075); }
  s.grown -= dt; if (s.grown <= 0 && s.towns.length < 15) { const rare = s.night > 0 && !s.towns.some((t) => t.kind === 'star') ? 'star' : s.night > 2 && !s.towns.some((t) => t.kind === 'cross') ? 'cross' : null; found(s, s.rng, rare || s.rng.pick(['circle', 'circle', 'circle', 'square', 'square', 'triangle', 'triangle'])); s.grown = s.grow; route(s); }
  for (const c of s.clouds) { c.x += c.v * dt; if (c.x > W + 220) { c.x = -220; c.y = s.rng.int(110, H - 90); } }
  for (const l of s.lines) for (const t of l.trains) { if (t.rest > 0) { t.rest -= dt; if (!t.off) { t.off = true; } continue; } if (!t.started) { t.started = true; stop(s, l, t); continue; } const a = s.towns[l.stops[t.seg]]; const b = s.towns[l.stops[t.seg + 1]]; const v = s.speed * (snowy(s, where(s, l, t)) ? s.snow : 1); t.go += (t.dir * v * dt) / far(a, b); if (t.go >= 1 || t.go <= 0) { t.go = Math.max(0, Math.min(1, t.go)); stop(s, l, t); } }
  for (const [i, q] of s.towns.entries()) { if (q.wait.length > q.room) q.hot += dt; else q.hot = Math.max(0, q.hot - dt * 2); if (q.hot >= PATIENCE) { q.hot = 0; q.wait.splice(0, q.room); s.lost++; s.news.push({ lost: i }); } }
  if (s.clock >= LENGTH) { s.night++; s.clock = 0; if (s.night >= NIGHTS) s.done = true; else { s.phase = 'dawn'; s.gifts = s.rng.shuffle(Object.keys(GIFTS).filter((k) => (k !== 'line' || s.max < 6) && (k !== 'plough' || s.snow < 0.6))).slice(0, 3); if (s.max < 6 && s.night % 2 && !s.gifts.includes('line')) s.gifts[0] = 'line'; } }
}
const crowd = (s, l) => l.stops.reduce((a, i) => a + s.towns[i].wait.length, 0) / l.trains.length;
export function choose(s, i) { const g = s.gifts[i]; if (s.phase !== 'dawn' || !g) return false; if (g === 'line') s.max++; if (g === 'wagon') s.cap += 2; if (g === 'steam') s.speed *= 1.2; if (g === 'plough') s.snow = 0.7; if (g === 'office') [...s.towns].sort((a, b) => b.wait.length - a.wait.length)[0].room += 4; if (g === 'train' && s.lines.length) { const l = [...s.lines].sort((a, b) => crowd(s, b) - crowd(s, a))[0]; const t = train(); t.seg = Math.floor((l.stops.length - 1) / 2); l.trains.push(t); } s.got.push(g); s.gifts = []; s.phase = 'night'; if (s.clouds.length < 2 && s.night > 1) s.clouds.push({ x: W + 100, y: s.rng.int(120, 480), r: 100, v: 17 }); return true; }
export function over(s, stop_ = false) { if (!s.done && s.lost < BAGS && !stop_) return null; const nights = (s.night + s.clock / LENGTH) / NIGHTS; const ok = s.done && s.lost < BAGS; return { text: ok ? `Five nights done: ${s.right} letters home${s.lost ? `, ${s.lost} ${s.lost === 1 ? 'bag' : 'bags'} lost` : ', not a bag lost'}.` : `${s.right} letters came home, in ${s.night + 1} ${s.night ? 'nights' : 'night'}.`, ok, accuracy: Math.max(0, 1 - s.lost / BAGS), performance: ok ? 0.75 + 0.05 * (BAGS - s.lost) : nights * 0.65, score: s.right * 4 + s.night * 40 }; }
