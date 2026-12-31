import { meta, make, tick, key, over, cells, lands, turned, COLS, ROWS } from './logic.js';
import { arcadeGame, round, alpha, text, sparks, moveSparks, drawSparks, nightSky } from '../_engine/arcade.js';

export { meta };
const U = 26; const X = 130; const Y = 6; const W = X * 2 + COLS * U; const H = ROWS * U + 12;
const TONE = [7, 6, 5, 2, 4, 0, 1];
function block(g, C, x, y, k, a = 1, u = U) { const c = C.p[TONE[k]]; if (a < 1) { g.strokeStyle = alpha(c, 0.85); g.lineWidth = 2; round(g, x + 2, y + 2, u - 4, u - 4, 5); g.stroke(); g.fillStyle = alpha(c, 0.14); g.fill(); return; } g.fillStyle = `color-mix(in srgb, ${c} 68%, #000)`; round(g, x + 1, y + 1, u - 2, u - 2, 5); g.fill(); g.fillStyle = c; round(g, x + 1, y + 1, u - 2, u - 5, 5); g.fill(); g.fillStyle = 'rgb(255 255 255 / .34)'; round(g, x + 4, y + 3, u - 8, 4, 2); g.fill(); }
const small = (g, C, k, cx, cy) => { if (k < 0) return; const c = turned(k, 0); const xs = c.map((q) => q[0]); const ys = c.map((q) => q[1]); const w = (Math.min(...xs) + Math.max(...xs) + 1) / 2; const hh = (Math.min(...ys) + Math.max(...ys) + 1) / 2; for (const [x, y] of c) block(g, C, cx + (x - w) * 20, cy + (y - hh) * 20, k, 1, 20); };
const tone = (s, k) => s.v.C?.p[TONE[k]] || '#fff';
/** After a shape is down: a sound, a little dust, and pieces of every row that closed. */
function settle(s, was, before) {
  if (s.p === was.p && s.rows === was.rows) return; const down = was.pile !== s.grid; if (!down && s.rows === was.rows) return; s.say('stone', { gain: 0.8 }); for (const [x, y] of cells(was.land)) if (y >= 0) sparks(s, X + (x + 0.5) * U, Y + (y + 1) * U, '#cfd8ee', 2, 50);
  if (s.rows > was.rows) { const n = s.rows - was.rows; s.say(n > 3 ? 'boom' : 'bead', { note: 2 + n * 2 }); before.forEach((k, i) => { const y = Math.floor(i / COLS); if (k >= 0 && before.slice(y * COLS, y * COLS + COLS).every((v) => v >= 0)) sparks(s, X + ((i % COLS) + 0.5) * U, Y + (y + 0.5) * U, tone(s, k), 5, 190); }); s.v.jolt = 1; }
}
const see = (s, fn) => { const land = lands(s); const was = { p: s.p, rows: s.rows, pile: s.grid, land, at: [s.p.x, s.p.y, s.p.r, s.p.k] }; const old = s.grid.slice(); const r = fn(); const full = old.slice(); for (const [x, y] of cells(land)) if (y >= 0) full[y * COLS + x] = was.p.k; const put = s.rows > was.rows || old.some((v, i) => v !== s.grid[i]); if (put) settle(s, { ...was, pile: null }, full); return r; };
function play(s, dt, held) { moveSparks(s, dt); s.v.jolt = Math.max(0, (s.v.jolt || 0) - dt * 4); see(s, () => tick(s, dt, held)); const v = s.v; if (v.p !== s.p.k || !v.at) { v.p = s.p.k; v.at = [s.p.x, s.p.y]; } const q = 1 - Math.exp(-dt * 34); v.at = [v.at[0] + (s.p.x - v.at[0]) * q, v.at[1] + (s.p.y - v.at[1]) * q]; if (s.p.y < v.at[1] - 2) v.at = [s.p.x, s.p.y]; }
const press = (s, n) => see(s, () => { const ok = key(s, n); if (ok && n !== 'fire') s.say(n === 'c' ? 'slide' : 'tap', { gain: 0.45 }); return ok; });
export const game = arcadeGame({ meta, W, H, make, tick: play, key: press, over, giveUp: (s) => over({ ...s, lost: true }),
  buttons: [['←', 'left'], ['Turn', 'up'], ['→', 'right'], ['Drop', 'fire'], ['Put aside', 'c']],
  hud: (s) => [['Rows', `${s.rows} of ${s.goal}`], ['Points', s.points]], label: (s) => `${s.rows} of ${s.goal} rows cleared`,
  draw(g, s, C) {
    s.v.C = C; g.save(); g.translate(X - 5, 1 + (s.v.jolt || 0) * 3); nightSky(g, COLS * U + 10, H - 2, 12); g.translate(5 - X, -1); g.strokeStyle = 'rgb(255 255 255 / .055)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < COLS; i++) { g.moveTo(X + i * U, Y); g.lineTo(X + i * U, Y + ROWS * U); } g.stroke();
    s.grid.forEach((k, i) => { if (k >= 0) block(g, C, X + (i % COLS) * U, Y + Math.floor(i / COLS) * U, k); });
    if (!s.lost) { for (const [x, y] of cells(lands(s))) if (y >= 0) block(g, C, X + x * U, Y + y * U, s.p.k, 0.22); const [vx, vy] = s.v.at || [s.p.x, s.p.y]; g.save(); round(g, X - 3, 3, COLS * U + 6, H - 6, 10); g.clip(); for (const [x, y] of cells(s.p)) if (y >= 0) block(g, C, X + (x + vx - s.p.x) * U, Y + (y + vy - s.p.y) * U, s.p.k); g.restore(); } drawSparks(g, s);
    if (s.flash) { g.fillStyle = `rgb(255 255 255 / ${s.flash})`; round(g, X - 5, 1, COLS * U + 10, H - 2, 10); g.fill(); } g.restore();
    for (const [t, k, x] of [['Next', s.next, W - X / 2 + 4], ['Aside', s.aside, X / 2 - 4]]) { g.save(); g.translate(x - 52, 1); nightSky(g, 104, 110, 12); g.restore(); text(g, t, x, 20, 13, '#c6d0ea'); small(g, C, k, x, 66); }
  } });
export const start = game.start;
