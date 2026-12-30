import { meta, make, tick, key, over, cells, lands, turned, COLS, ROWS } from './logic.js';
import { arcadeGame, round, alpha, text } from '../_engine/arcade.js';

export { meta };
const U = 26; const X = 130; const Y = 6; const W = X * 2 + COLS * U; const H = ROWS * U + 12;
const TONE = [7, 6, 5, 2, 4, 0, 1];
function block(g, C, x, y, k, a = 1, u = U) { const c = C.p[TONE[k]]; g.fillStyle = alpha(c, a); round(g, x + 1, y + 1, u - 2, u - 2, 5); g.fill(); if (a === 1) { g.fillStyle = 'rgb(255 255 255 / .28)'; round(g, x + 4, y + 4, u - 8, 4, 2); g.fill(); } }
const small = (g, C, k, cx, cy) => { if (k < 0) return; const c = turned(k, 0); const xs = c.map((q) => q[0]); const ys = c.map((q) => q[1]); const w = (Math.min(...xs) + Math.max(...xs) + 1) / 2; const hh = (Math.min(...ys) + Math.max(...ys) + 1) / 2; for (const [x, y] of c) block(g, C, cx + (x - w) * 20, cy + (y - hh) * 20, k, 1, 20); };
export const game = arcadeGame({ meta, W, H, make, tick, key, over, giveUp: (s) => over({ ...s, lost: true }),
  buttons: [['←', 'left'], ['Turn', 'up'], ['→', 'right'], ['Drop', 'fire'], ['Put aside', 'c']],
  hud: (s) => [['Rows', `${s.rows} of ${s.goal}`], ['Points', s.points]], label: (s) => `${s.rows} of ${s.goal} rows cleared`,
  draw(g, s, C) {
    g.fillStyle = alpha(C.text, 0.05); round(g, X - 5, 1, COLS * U + 10, H - 2, 10); g.fill(); g.strokeStyle = alpha(C.text, 0.06); g.lineWidth = 1; g.beginPath(); for (let i = 1; i < COLS; i++) { g.moveTo(X + i * U, Y); g.lineTo(X + i * U, Y + ROWS * U); } g.stroke();
    s.grid.forEach((k, i) => { if (k >= 0) block(g, C, X + (i % COLS) * U, Y + Math.floor(i / COLS) * U, k); });
    if (!s.lost) { for (const [x, y] of cells(lands(s))) if (y >= 0) block(g, C, X + x * U, Y + y * U, s.p.k, 0.22); for (const [x, y] of cells(s.p)) if (y >= 0) block(g, C, X + x * U, Y + y * U, s.p.k); }
    if (s.flash) { g.fillStyle = alpha(C.text, s.flash); round(g, X - 5, 1, COLS * U + 10, H - 2, 10); g.fill(); }
    for (const [t, k, x] of [['Next', s.next, W - X / 2 + 4], ['Aside', s.aside, X / 2 - 4]]) { g.fillStyle = alpha(C.text, 0.05); round(g, x - 52, 1, 104, 110, 10); g.fill(); text(g, t, x, 20, 13, C.muted); small(g, C, k, x, 66); }
  } });
export const start = game.start;
