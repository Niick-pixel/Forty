// Brick wall: keep the ball in play and take down three walls. Some bricks drop something useful.
export const meta = {
  id: 'brick-wall', name: 'Brick wall', blurb: 'Keep the ball up and take down three walls, brick by brick.',
  howTo: ['Move the bar with the mouse or with left and right. Space or a click sends the ball off.', 'Where the ball meets the bar decides where it goes: the edge sends it sideways.', 'Catch what falls: W is a wider bar, 2 is a second ball, S slows it down. You have three balls.'],
  skills: ['attention', 'spatial'], durationRange: [150, 540], difficultyRange: [1, 10], offline: true, lang: [],
};
export const W = 640; export const H = 460; export const COLS = 11; export const BW = 56; export const BH = 20; export const TOP = 40; export const R = 7; const X0 = (W - COLS * BW) / 2; const WALLS = 3;
const PLANS = [(c, r, n) => r < n, (c, r, n) => r < n && (c + r) % 2 === 0, (c, r, n) => r < n && Math.abs(c - 5) <= n - r, (c, r, n) => r < n && c % 4 !== 3, (c, r, n) => r < n && (r % 2 === 0 || c === 0 || c === 10 || c === 5), (c, r, n) => r < n && Math.abs(c - 5) >= r - 1, (c, r, n) => r < n && ((c >> 1) + r) % 2 === 0];
export function wall(s) { const n = Math.min(8, 4 + Math.floor((s.d + s.level) / 3)); const plan = s.plans[s.level]; s.bricks = []; for (let r = 0; r < n; r++) for (let c = 0; c < COLS; c++) if (PLANS[plan](c, r, n)) { const hard = r < Math.floor((s.d + s.level) / 5); s.bricks.push({ x: X0 + c * BW, y: TOP + r * BH, c: r, hp: hard ? 2 : 1, gift: s.rng.chance(0.13) ? s.rng.pick(['W', '2', 'S']) : null }); } serve(s); }
export function serve(s) { s.balls = [{ x: s.bar, y: H - 40, vx: 0, vy: 0, stuck: true }]; s.gifts = []; s.wide = 0; s.slow = 0; }
export const speed = (s) => (230 + s.d * 17 + s.level * 14 + Math.min(90, s.hits * 0.9)) * (s.slow > 0 ? 0.65 : 1);
export const barW = (s) => (118 - s.d * 4.5) * (s.wide > 0 ? 1.55 : 1);
export function make(rng, d) { const s = { rng, d, level: 0, plans: rng.shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, WALLS), bar: W / 2, lives: 3, hits: 0, broken: 0, gone: 0, total: 0 }; for (let i = 0; i < WALLS; i++) { s.level = i; wall(s); s.total += s.bricks.length; } s.level = 0; wall(s); return s; }
export function launch(s) { const b = s.balls.find((x) => x.stuck); if (!b) return false; const a = -Math.PI / 2 + (s.rng.next() - 0.5) * 0.7; b.stuck = false; b.vx = Math.cos(a); b.vy = Math.sin(a); return true; }
export function tick(s, dt, held) {
  if (over(s)) return; const way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); const half = barW(s) / 2; s.bar = Math.min(W - half, Math.max(half, s.bar + way * 520 * dt)); s.wide = Math.max(0, s.wide - dt); s.slow = Math.max(0, s.slow - dt);
  for (const b of s.balls) { if (b.stuck) { b.x = s.bar; b.y = H - 34; continue; } const v = speed(s) * dt; const n = Math.ceil(v / 4); for (let i = 0; i < n; i++) step(s, b, v / n); }
  s.balls = s.balls.filter((b) => b.y < H + 20);
  for (const o of s.gifts) o.y += 120 * dt; s.gifts = s.gifts.filter((o) => { if (o.y > H - 30 && o.y < H - 8 && Math.abs(o.x - s.bar) < half + 12) { if (o.k === 'W') s.wide = 14; if (o.k === 'S') s.slow = 9; if (o.k === '2') { const b = s.balls.find((x) => !x.stuck); if (b) s.balls.push({ ...b, vx: -b.vx }); } return false; } return o.y < H + 10; });
  if (!s.balls.length) { s.lives--; s.gone++; if (s.lives > 0) serve(s); }
  if (!s.bricks.length && s.level < WALLS - 1) { s.level++; s.hits = 0; wall(s); }
}
function step(s, b, v) {
  b.x += b.vx * v; b.y += b.vy * v; if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); } if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); } if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
  const half = barW(s) / 2; if (b.vy > 0 && b.y > H - 26 - R && b.y < H - 12 && Math.abs(b.x - s.bar) < half + R) { const a = -Math.PI / 2 + Math.max(-1, Math.min(1, (b.x - s.bar) / half)) * 1.05; b.vx = Math.cos(a); b.vy = Math.sin(a); b.y = H - 26 - R; s.hits++; }
  for (const q of s.bricks) { const nx = Math.max(q.x + 1, Math.min(b.x, q.x + BW - 1)); const ny = Math.max(q.y + 1, Math.min(b.y, q.y + BH - 1)); const dx = b.x - nx; const dy = b.y - ny; if (dx * dx + dy * dy > R * R) continue;
    if (Math.abs(dx) > Math.abs(dy)) b.vx = dx > 0 ? Math.abs(b.vx) : -Math.abs(b.vx); else b.vy = dy > 0 || (dy === 0 && b.vy < 0) ? Math.abs(b.vy) : -Math.abs(b.vy);
    if (--q.hp <= 0) { s.bricks = s.bricks.filter((x) => x !== q); s.broken++; if (q.gift) s.gifts.push({ x: q.x + BW / 2, y: q.y + BH, k: q.gift }); } break; }
  if (Math.abs(b.vy) < 0.18) { b.vy = 0.18 * (b.vy < 0 ? -1 : 1); const k = Math.hypot(b.vx, b.vy); b.vx /= k; b.vy /= k; } // never sideways for ever
}
export const key = (s, n) => (n === 'fire' || n === 'up' ? launch(s) : false);
export function over(s) { const share = s.broken / s.total; if (s.level === WALLS - 1 && !s.bricks.length) return { text: `All three walls are down. ${s.lives} of 3 balls left.`, ok: true, accuracy: 1, performance: 0.7 + s.lives * 0.1 }; if (s.lives <= 0) return { text: `The last ball is gone. ${s.broken} of ${s.total} bricks.`, ok: false, accuracy: share, performance: share * 0.68 }; return null; }
