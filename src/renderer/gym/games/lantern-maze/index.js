import { meta, make, key, over, lit, move, stone, MAZES } from './logic.js';
import { arcadeGame, round, disc } from '../_engine/arcade.js';

export { meta };
const W = 760; const H = 460; const size = (s) => { const u = Math.min((W - 24) / s.m.w, (H - 24) / s.m.h); return [u, (W - u * s.m.w) / 2, (H - u * s.m.h) / 2]; };
export const game = arcadeGame({ meta, W, H, make, key, over, giveUp: (s) => over(s, true), buttons: [['Leave a stone', 'fire']],
  hud: (s) => [['Maze', `${Math.min(MAZES, s.n + 1)} of ${MAZES}`], ['Keys to find', s.left.size], ['Steps', s.steps], ['Stones', s.m.stones - s.stones.length]], say: (s) => s.text,
  point(s, x, y, kind) { if (kind !== 'down') return false; const [u, X, Y] = size(s); const dx = (x - X) / u - (s.at % s.m.w) - 0.5; const dy = (y - Y) / u - Math.floor(s.at / s.m.w) - 0.5; if (Math.hypot(dx, dy) < 0.5) return stone(s); return move(s, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3); },
  draw(g, s) {
    const { m } = s; const [u, X, Y] = size(s); const seen = lit(s); const at = (i) => [X + ((i % m.w) + 0.5) * u, Y + (Math.floor(i / m.w) + 0.5) * u]; g.save(); round(g, 0, 0, W, H, 14); g.clip(); g.fillStyle = '#0c1020'; g.fillRect(0, 0, W, H);
    const [px, py] = at(s.at); const glow = g.createRadialGradient(px, py, u * 0.2, px, py, u * (m.sight + 1)); glow.addColorStop(0, 'rgb(255 200 110 / .5)'); glow.addColorStop(1, 'rgb(255 200 110 / .03)');
    for (const i of seen) { const [x, y] = at(i); g.fillStyle = '#23263a'; g.fillRect(x - u / 2, y - u / 2, u, u); g.fillStyle = glow; g.fillRect(x - u / 2, y - u / 2, u, u); } g.strokeStyle = '#e8c48a'; g.lineWidth = Math.max(4, u * 0.1);
    for (const i of seen) { const [x, y] = at(i); const q = u / 2; g.beginPath(); if (!(m.open[i] & 1)) { g.moveTo(x + q, y - q); g.lineTo(x + q, y + q); } if (!(m.open[i] & 2)) { g.moveTo(x - q, y + q); g.lineTo(x + q, y + q); } if (!(m.open[i] & 4)) { g.moveTo(x - q, y - q); g.lineTo(x - q, y + q); } if (!(m.open[i] & 8)) { g.moveTo(x - q, y - q); g.lineTo(x + q, y - q); } g.stroke(); }
    for (const i of s.stones) { const [x, y] = at(i); g.fillStyle = '#9fd0ff'; disc(g, x + u * 0.22, y + u * 0.24, u * 0.11); g.fill(); }
    if (seen.has(m.door)) { const [x, y] = at(m.door); g.fillStyle = s.left.size ? '#8a5a3a' : '#58d08a'; round(g, x - u * 0.24, y - u * 0.34, u * 0.48, u * 0.68, u * 0.2); g.fill(); g.fillStyle = '#ffe7a8'; disc(g, x + u * 0.12, y + u * 0.02, u * 0.05); g.fill(); }
    for (const i of s.left) if (seen.has(i)) { const [x, y] = at(i); g.strokeStyle = '#ffd34d'; g.lineWidth = u * 0.09; disc(g, x - u * 0.14, y, u * 0.12); g.stroke(); g.beginPath(); g.moveTo(x - u * 0.02, y); g.lineTo(x + u * 0.28, y); g.lineTo(x + u * 0.28, y + u * 0.12); g.moveTo(x + u * 0.16, y); g.lineTo(x + u * 0.16, y + u * 0.1); g.stroke(); }
    g.fillStyle = '#fff'; disc(g, px, py - u * 0.12, u * 0.13); g.fill(); g.fillStyle = '#e8623a'; round(g, px - u * 0.15, py + u * 0.01, u * 0.3, u * 0.24, u * 0.09); g.fill(); g.restore();
  } });
export const start = game.start;
