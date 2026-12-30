import { meta, make, tick, key, over, aim, fire, path, spot, cell, W, H, R, GUN, LINE, ROWH } from './logic.js';
import { arcadeGame, round, alpha, disc, text } from '../_engine/arcade.js';

export { meta };
const MARK = ['●', '▲', '■', '✚', '◆', '★', '▼'];
function ball(g, C, x, y, c, r = R - 1) { g.fillStyle = C.p[c]; disc(g, x, y, r); g.fill(); g.fillStyle = 'rgb(255 255 255 / .35)'; disc(g, x - r * 0.35, y - r * 0.4, r * 0.24); g.fill(); text(g, MARK[c], x, y + 1, r * 0.8, 'rgb(0 0 0 / .42)'); }
export const game = arcadeGame({ meta, W, H, make, tick, key, over, giveUp: (s) => over(s, true), buttons: [['←', 'left'], ['Shoot', 'fire'], ['→', 'right'], ['Swap', 'x']],
  hud: (s) => [['Points', s.points], ['Left', s.at.size], ['Comes down in', `${s.misses - s.missed}`]], say: () => 'Down or X swaps the two bubbles.',
  point(s, x, y, kind) { if (kind === 'move' || kind === 'down') if (y < GUN[1]) aim(s, Math.atan2(y - GUN[1], x - GUN[0])); if (kind === 'down') return fire(s); return true; },
  draw(g, s, C) {
    g.fillStyle = alpha(C.text, 0.05); round(g, 0, 0, W, H, 12); g.fill(); g.strokeStyle = alpha(C.bad, 0.7); g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(6, LINE * ROWH + 4); g.lineTo(W - 6, LINE * ROWH + 4); g.stroke(); g.setLineDash([]);
    for (const [i, c] of s.at) ball(g, C, ...spot(s, ...cell(i)), c); g.globalAlpha = 0.6; for (const f of s.falling) ball(g, C, f.x, f.y, f.c); g.globalAlpha = 1;
    if (!s.ball) path(s).forEach(([x, y], i) => { if (i % 2) return; g.fillStyle = alpha(C.text, 0.5); disc(g, x, y, 2.6); g.fill(); });
    g.save(); g.translate(...GUN); g.rotate(s.angle + Math.PI / 2); g.fillStyle = alpha(C.text, 0.28); round(g, -14, -44, 28, 44, 9); g.fill(); g.restore(); ball(g, C, ...GUN, s.now); ball(g, C, GUN[0] - 62, H - 24, s.next, 13); if (s.ball) ball(g, C, s.ball.x, s.ball.y, s.ball.c);
  } });
export const start = game.start;
