import { meta, make, tick, key, launch, over, barW, W, H, BW, BH, R } from './logic.js';
import { arcadeGame, round, disc, text, sparks, moveSparks, drawSparks, nightSky } from '../_engine/arcade.js';

export { meta };
const TONE = (C, b) => C.p[[4, 1, 6, 2, 0, 5, 3, 7][b.c % 8]];
/** The rules move on; what broke, bounced or fell is heard and seen. */
function play(s, dt, held) {
  const { bricks, hits, lives, level } = s; const strong = bricks.reduce((n, b) => n + b.hp, 0); const gifts = s.gifts.length; const n = s.balls.length; tick(s, dt, held); moveSparks(s, dt); const v = s.v; v.pad = Math.max(0, (v.pad || 0) - dt * 5); v.shake = Math.max(0, (v.shake || 0) - dt * 3);
  if (s.level === level) for (const b of bricks) if (!s.bricks.includes(b)) { sparks(s, b.x + BW / 2, b.y + BH / 2, v.C ? TONE(v.C, b) : '#fff', 9); s.say('bead', { note: (s.broken % 9) + 1, gain: 0.8 }); }
  if (s.bricks.length === bricks.length && strong > s.bricks.reduce((q, b) => q + b.hp, 0)) s.say('stone', { gain: 0.6 }); if (s.hits > hits) { v.pad = 1; s.say('wood', { gain: 0.7 }); } if (s.lives < lives) { v.shake = 1; s.say('no'); } if (s.balls.length > n || (gifts > s.gifts.length && (s.wide > 13.9 || s.slow > 8.9))) s.say('note', { note: 7 }); if (s.level > level) s.say('win', { gain: 0.6 });
  const b = s.balls[0]; v.trail = b && !b.stuck ? [[b.x, b.y], ...(v.trail || [])].slice(0, 14) : [];
}
export const game = arcadeGame({ meta, W, H, make, tick: play, key, over, giveUp: (s) => over({ ...s, lives: 0 }), buttons: [['←', 'left'], ['Go', 'fire'], ['→', 'right']],
  hud: (s) => [['Wall', `${s.level + 1} of 3`], ['Balls', s.lives], ['Bricks', `${s.broken} of ${s.total}`]], say: (s) => (s.balls[0]?.stuck ? 'Space or a click sends the ball off.' : ''),
  point(s, x, y, kind) { if (kind === 'move' || kind === 'down') { const half = barW(s) / 2; s.bar = Math.min(W - half, Math.max(half, x)); } if (kind === 'down') launch(s); return true; },
  draw(g, s, C) {
    s.v.C = C; nightSky(g, W, H); g.save(); if (s.v.shake) g.translate(Math.sin(s.v.shake * 30) * 5 * s.v.shake, 0);
    for (const b of s.bricks) { g.fillStyle = 'rgb(0 0 0 / .3)'; round(g, b.x + 2, b.y + 4, BW - 4, BH - 4, 4); g.fill(); g.fillStyle = TONE(C, b); round(g, b.x + 2, b.y + 2, BW - 4, BH - 4, 4); g.fill(); g.fillStyle = 'rgb(255 255 255 / .32)'; round(g, b.x + 5, b.y + 4, BW - 10, 3, 1.5); g.fill(); if (b.hp > 1) { g.strokeStyle = '#ffffffcc'; g.lineWidth = 2; round(g, b.x + 6, b.y + 6, BW - 12, BH - 12, 2); g.stroke(); } } drawSparks(g, s);
    for (const o of s.gifts) { g.fillStyle = '#ffd76a'; round(g, o.x - 13, o.y - 10, 26, 20, 7); g.fill(); text(g, o.k, o.x, o.y + 1, 13, '#2a1c00'); }
    const dip = (s.v.pad || 0) * 4; const w = barW(s); const m = g.createLinearGradient(0, H - 26, 0, H - 12); m.addColorStop(0, '#fff'); m.addColorStop(1, '#9fb4d8'); g.fillStyle = m; round(g, s.bar - w / 2, H - 26 + dip, w, 12, 6); g.fill(); g.fillStyle = C.p[4]; round(g, s.bar - w / 2, H - 26 + dip, 12, 12, 6); g.fill(); round(g, s.bar + w / 2 - 12, H - 26 + dip, 12, 12, 6); g.fill();
    (s.v.trail || []).forEach(([x, y], i) => { g.fillStyle = `rgb(255 226 150 / ${0.3 - i * 0.02})`; disc(g, x, y, R * (1 - i * 0.05)); g.fill(); }); for (const b of s.balls) { const c = g.createRadialGradient(b.x - 2, b.y - 3, 1, b.x, b.y, R); c.addColorStop(0, '#fff'); c.addColorStop(1, '#ffc95c'); g.fillStyle = c; disc(g, b.x, b.y, R); g.fill(); } g.restore();
  } });
export const start = game.start;
