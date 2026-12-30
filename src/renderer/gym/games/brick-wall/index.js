import { meta, make, tick, key, launch, over, barW, W, H, BW, BH, R } from './logic.js';
import { arcadeGame, round, alpha, disc, text } from '../_engine/arcade.js';

export { meta };
export const game = arcadeGame({ meta, W, H, make, tick, key, over, giveUp: (s) => over({ ...s, lives: 0 }), buttons: [['←', 'left'], ['Go', 'fire'], ['→', 'right']],
  hud: (s) => [['Wall', `${s.level + 1} of 3`], ['Balls', s.lives], ['Bricks', `${s.broken} of ${s.total}`]], say: (s) => (s.balls[0]?.stuck ? 'Space or a click sends the ball off.' : ''),
  point(s, x, y, kind) { if (kind === 'move' || kind === 'down') { const half = barW(s) / 2; s.bar = Math.min(W - half, Math.max(half, x)); } if (kind === 'down') launch(s); return true; },
  draw(g, s, C) {
    g.fillStyle = alpha(C.text, 0.05); round(g, 0, 0, W, H, 12); g.fill();
    for (const b of s.bricks) { g.fillStyle = C.p[[4, 1, 6, 2, 0, 5, 3, 7][b.c % 8]]; round(g, b.x + 2, b.y + 2, BW - 4, BH - 4, 4); g.fill(); if (b.hp > 1) { g.strokeStyle = C.text; g.lineWidth = 2; round(g, b.x + 5, b.y + 5, BW - 10, BH - 10, 2); g.stroke(); } }
    for (const o of s.gifts) { g.fillStyle = C.text; round(g, o.x - 12, o.y - 9, 24, 18, 6); g.fill(); text(g, o.k, o.x, o.y + 1, 13, C.solid); }
    g.fillStyle = C.accent; round(g, s.bar - barW(s) / 2, H - 26, barW(s), 12, 6); g.fill(); g.fillStyle = C.text; for (const b of s.balls) { disc(g, b.x, b.y, R); g.fill(); }
  } });
export const start = game.start;
