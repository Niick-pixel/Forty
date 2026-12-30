// Bubble cannon: shoot bubbles up into the pack. Three or more of a colour burst, and whatever hung on them falls.
export const meta = {
  id: 'bubble-cannon', name: 'Bubble cannon', blurb: 'Aim, bounce off the walls, and burst the whole pack three at a time.',
  howTo: ['Aim with the mouse and click, or turn with left and right and press Space.', 'Three or more bubbles of one colour burst. Bubbles that no longer hang on anything fall, and count more.', 'Every few shots without a burst the pack comes down a row. It mustn’t reach the line.'],
  skills: ['spatial', 'strategy'], durationRange: [120, 480], difficultyRange: [1, 10], offline: true, lang: [],
};
export const COLS = 13; export const R = 19; export const W = COLS * R * 2 + R; export const ROWH = R * 1.732; export const LINE = 12; export const H = LINE * ROWH + 100; export const GUN = [W / 2, H - 34];
export const setup = (d) => ({ colours: [4, 4, 5, 5, 5, 6, 6, 6, 7, 7][d - 1], rows: [5, 5, 6, 6, 7, 7, 7, 8, 8, 9][d - 1], misses: [7, 7, 6, 6, 5, 5, 5, 4, 4, 4][d - 1] });
const id = (r, c) => r * COLS + c; export const spot = (s, r, c) => [R + c * 2 * R + ((r + s.odd) % 2 ? R : 0), R + r * ROWH];
export function around(s, r, c) { const k = (r + s.odd) % 2 ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + k], [r - 1, c + k + 1], [r + 1, c + k], [r + 1, c + k + 1]].filter(([y, x]) => y >= 0 && x >= 0 && x < COLS); }
const load = (s) => { const left = [...new Set(s.at.values())]; return left.length ? s.rng.pick(left) : s.rng.int(0, s.colours - 1); };
const fresh = (s) => { let c = s.rng.int(0, s.colours - 1); return Array.from({ length: COLS }, () => { if (s.rng.chance(0.55)) c = s.rng.int(0, s.colours - 1); return c; }); };
export function make(rng, d) { const s = { rng, d, ...setup(d), odd: 0, at: new Map(), angle: -Math.PI / 2, ball: null, missed: 0, burst: 0, shots: 0, falling: [], points: 0 }; for (let r = 0; r < s.rows; r++) fresh(s).forEach((v, c) => s.at.set(id(r, c), v)); s.now = load(s); s.next = load(s); s.total = s.at.size; return s; }
export const aim = (s, a) => { s.angle = Math.max(-Math.PI + 0.16, Math.min(-0.16, a)); };
export function fire(s) { if (s.ball || over(s)) return false; s.ball = { x: GUN[0], y: GUN[1], vx: Math.cos(s.angle), vy: Math.sin(s.angle), c: s.now }; s.now = s.next; s.next = load(s); s.shots++; return true; }
export const swap = (s) => { [s.now, s.next] = [s.next, s.now]; return true; };
export const cell = (i) => [Math.floor(i / COLS), i % COLS];
function touches(s, x, y) { if (y <= R) return true; for (const i of s.at.keys()) { const [u, v] = spot(s, ...cell(i)); if ((u - x) ** 2 + (v - y) ** 2 < (R * 1.76) ** 2) return true; } return false; }
/** Moves the ball by `far`; true when it has stopped. */
export function fly(s, b, far) { for (let left = far; left > 0; left -= 5) { const v = Math.min(5, left); b.x += b.vx * v; b.y += b.vy * v; if (b.x < R) { b.x = 2 * R - b.x; b.vx = Math.abs(b.vx); } if (b.x > W - R) { b.x = 2 * (W - R) - b.x; b.vx = -Math.abs(b.vx); } if (touches(s, b.x, b.y)) return true; } return false; }
/** Where the shot would go, for the dotted line. */
export function path(s) { const b = { x: GUN[0], y: GUN[1], vx: Math.cos(s.angle), vy: Math.sin(s.angle) }; const pts = []; for (let i = 0; i < 60; i++) { if (fly(s, b, 14)) break; pts.push([b.x, b.y]); } return pts; }
export function land(s) {
  const b = s.ball; s.ball = null; let best = null; for (let r = 0; r <= LINE + 1; r++) for (let c = 0; c < COLS; c++) { if (s.at.has(id(r, c))) continue; if (r > 0 && !around(s, r, c).some(([y, x]) => s.at.has(id(y, x)))) continue; const [x, y] = spot(s, r, c); const q = (x - b.x) ** 2 + (y - b.y) ** 2; if (!best || q < best[0]) best = [q, r, c]; } const [, r, c] = best; s.at.set(id(r, c), b.c);
  const same = new Set([id(r, c)]); const todo = [[r, c]]; while (todo.length) for (const [y, x] of around(s, ...todo.pop())) if (s.at.get(id(y, x)) === b.c && !same.has(id(y, x))) { same.add(id(y, x)); todo.push([y, x]); }
  if (same.size >= 3) { for (const i of same) gone(s, i); const held = new Set(); const up = []; for (let k = 0; k < COLS; k++) if (s.at.has(k)) { held.add(k); up.push([0, k]); } while (up.length) for (const [y, x] of around(s, ...up.pop())) if (s.at.has(id(y, x)) && !held.has(id(y, x))) { held.add(id(y, x)); up.push([y, x]); } const loose = [...s.at.keys()].filter((i) => !held.has(i)); for (const i of loose) gone(s, i); s.points += same.size * 10 + loose.length * 20; const left = new Set(s.at.values()); if (left.size && !left.has(s.now)) s.now = load(s); if (left.size && !left.has(s.next)) s.next = load(s); }
  else if (++s.missed >= s.misses) { s.missed = 0; lower(s); }
}
function gone(s, i) { const [x, y] = spot(s, ...cell(i)); s.falling.push({ x, y, v: -60 - s.rng.next() * 80, c: s.at.get(i) }); s.at.delete(i); s.burst++; }
export function lower(s) { const was = [...s.at]; s.odd = 1 - s.odd; s.at = new Map(was.map(([i, c]) => [i + COLS, c])); fresh(s).forEach((v, c) => s.at.set(id(0, c), v)); }
export function tick(s, dt, held) { const way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); if (way) aim(s, s.angle + way * dt * 1.5); if (s.ball && fly(s, s.ball, 760 * dt)) land(s); for (const f of s.falling) { f.v += 900 * dt; f.y += f.v * dt; } s.falling = s.falling.filter((f) => f.y < H + 30); }
export const key = (s, n) => (n === 'fire' || n === 'up' ? fire(s) : n === 'down' || n === 'x' ? swap(s) : false);
export function over(s, stop = false) { const share = Math.min(1, s.burst / s.total); if (!s.at.size) return { text: `The whole pack is gone, in ${s.shots} shots.`, ok: true, accuracy: 1, performance: Math.min(1, 0.7 + 0.3 * Math.min(1, (s.total / s.shots) / 2.6)) }; if (stop || [...s.at.keys()].some((i) => cell(i)[0] >= LINE)) return { text: `The pack reached the line. You burst ${s.burst}.`, ok: false, accuracy: share, performance: share * 0.65 }; return null; }
