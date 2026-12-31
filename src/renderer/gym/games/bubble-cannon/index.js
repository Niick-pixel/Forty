import { meta, make, tick, key, over, aim, fire, path, spot, cell, W, H, R, GUN, LINE, ROWH } from './logic.js';
import { arcadeGame, round, disc, text } from '../_engine/arcade.js';

export { meta };
const MARK = ['●', '▲', '■', '✚', '◆', '★', '▼'];
const sprites = new Map();
/** A glass bubble with its mark, painted once per colour and size. */
function sprite(c, css) {
  const k = `${c}${css}`; if (sprites.has(k)) return sprites.get(k); const cv = document.createElement('canvas'); cv.width = cv.height = 160; const g = cv.getContext('2d'); g.translate(80, 80); const r = 74;
  const body = g.createRadialGradient(-22, -30, 8, 0, 0, r); body.addColorStop(0, `color-mix(in oklab, ${css} 55%, #fff)`); body.addColorStop(0.45, css); body.addColorStop(1, `color-mix(in oklab, ${css} 62%, #0a1030)`); g.fillStyle = body; disc(g, 0, 0, r); g.fill();
  const low = g.createRadialGradient(0, 40, 4, 0, 26, 56); low.addColorStop(0, 'rgb(255 255 255 / .42)'); low.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = low; disc(g, 0, 0, r); g.fill(); text(g, MARK[c], 0, 6, 62, 'rgb(0 0 0 / .4)');
  g.save(); g.translate(-24, -38); g.rotate(-0.6); g.scale(1, 0.55); const shine = g.createLinearGradient(0, -24, 0, 24); shine.addColorStop(0, 'rgb(255 255 255 / .92)'); shine.addColorStop(1, 'rgb(255 255 255 / .06)'); g.fillStyle = shine; disc(g, 0, 0, 27); g.fill(); g.restore(); sprites.set(k, cv); return cv;
}
const ball = (g, C, x, y, c, r = R - 0.6) => g.drawImage(sprite(c, C.p[c]), x - r * 1.08, y - r * 1.08, r * 2.16, r * 2.16);
/** What only the eye needs: rings where bubbles burst, neighbours that shake, a trail. It never changes the game. */
function watch(s) {
  const v = (s.look ||= { was: new Map(s.at), rings: [], shake: new Map(), trail: [], shots: 0, missed: 0, odd: s.odd, t: 0, ball: null }); v.t += 1 / 60;
  if (s.ball) { v.trail.push([s.ball.x, s.ball.y]); if (v.trail.length > 9) v.trail.shift(); v.ball = [s.ball.x, s.ball.y]; } else v.trail.length = 0;
  if (v.odd === s.odd) { let n = 0; for (const [i, c] of v.was) if (!s.at.has(i)) { const [x, y] = spot(s, ...cell(i)); v.rings.push({ x, y, c, t: -n * 0.03 }); s.say('bead', { note: Math.min(12, n), after: n * 0.045, pan: x / W * 2 - 1 }); n++; } if (n >= 3) s.say('note', { note: Math.min(9, n) }); for (const [i] of s.at) if (!v.was.has(i)) { s.say('stone'); const [x, y] = spot(s, ...cell(i)); for (const [j] of s.at) { const [a, b] = spot(s, ...cell(j)); const far = Math.hypot(a - x, b - y); if (far > 1 && far < R * 4.4) v.shake.set(j, { t: 0, x: (a - x) / far, y: (b - y) / far, k: 1 - far / (R * 5) }); } } } else s.say('slide');
  if (s.shots !== v.shots) s.say('drop', { note: 8 }); v.shots = s.shots; v.odd = s.odd; v.was = new Map(s.at); for (const r of v.rings) r.t += 1 / 60; v.rings = v.rings.filter((r) => r.t < 0.36); for (const [k, x] of v.shake) { x.t += 1 / 60; if (x.t > 0.3) v.shake.delete(k); } return v;
}
export const game = arcadeGame({ meta, W, H, make, tick, key, over, colors: ['#4aa8e8', '#f0a020', '#2fb58a', '#d977b0', '#e8623a'], giveUp: (s) => over(s, true), buttons: [['←', 'left'], ['Shoot', 'fire'], ['→', 'right'], ['Swap', 'x']],
  hud: (s) => [['Points', s.points], ['Left', s.at.size], ['Comes down in', `${s.misses - s.missed}`]], say: () => 'Aim with the mouse, click to shoot. X swaps the two bubbles.',
  point(s, x, y, kind) { if (kind === 'move' || kind === 'down') if (y < GUN[1]) aim(s, Math.atan2(y - GUN[1], x - GUN[0])); if (kind === 'down') return fire(s); return true; },
  draw(g, s, C) {
    const v = watch(s); const back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#16264d'); back.addColorStop(0.7, '#25407a'); back.addColorStop(1, '#345a92'); g.fillStyle = back; round(g, 0, 0, W, H, 16); g.fill(); g.save(); round(g, 0, 0, W, H, 16); g.clip();
    g.fillStyle = 'rgb(255 255 255 / .035)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(60 + i * 150, 0); g.lineTo(120 + i * 150, 0); g.lineTo(-30 + i * 150, H); g.lineTo(-110 + i * 150, H); g.fill(); }
    const near = Math.max(0, ...[...s.at.keys()].map((i) => cell(i)[0])) >= LINE - 3; g.strokeStyle = `rgb(255 128 118 / ${near ? 0.6 + 0.35 * Math.sin(v.t * 6) : 0.5})`; g.lineWidth = 2; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(8, LINE * ROWH + 4); g.lineTo(W - 8, LINE * ROWH + 4); g.stroke(); g.setLineDash([]);
    for (const [i, c] of s.at) { const [x, y] = spot(s, ...cell(i)); const q = v.shake.get(i); const k = q ? Math.sin(q.t * 34) * (1 - q.t / 0.3) * 4 * q.k : 0; ball(g, C, x + (q ? q.x * k : 0), y + (q ? q.y * k : 0), c); }
    for (const f of s.falling) ball(g, C, f.x, f.y, f.c); for (const r of v.rings) { if (r.t < 0) { ball(g, C, r.x, r.y, r.c); continue; } const k = r.t / 0.36; g.globalAlpha = 1 - k; g.strokeStyle = C.p[r.c]; g.lineWidth = 5 * (1 - k) + 0.5; disc(g, r.x, r.y, R * (0.8 + k * 0.9)); g.stroke(); for (let j = 0; j < 6; j++) { const a = j * 1.05 + r.c; g.fillStyle = C.p[r.c]; disc(g, r.x + Math.cos(a) * R * (0.6 + k * 1.5), r.y + Math.sin(a) * R * (0.6 + k * 1.5) + k * k * 16, 3 * (1 - k)); g.fill(); } g.globalAlpha = 1; }
    if (!s.ball) path(s).forEach(([x, y], i, all) => { if (i % 2) return; g.globalAlpha = 0.85 * (1 - i / (all.length + 6)); g.fillStyle = C.p[s.now]; disc(g, x, y, 3.2 - i / all.length); g.fill(); g.globalAlpha = 1; });
    v.trail.forEach(([x, y], i) => { g.globalAlpha = 0.05 + i * 0.03; g.fillStyle = C.p[s.ball?.c ?? 0]; disc(g, x, y, R * (0.4 + i * 0.06)); g.fill(); }); g.globalAlpha = 1;
    g.fillStyle = 'rgb(8 16 40 / .5)'; g.beginPath(); g.ellipse(GUN[0], H + 6, 92, 44, 0, 0, 7); g.fill(); g.save(); g.translate(...GUN); g.rotate(s.angle + Math.PI / 2); const m = g.createLinearGradient(-17, 0, 17, 0); m.addColorStop(0, '#6d7a96'); m.addColorStop(0.35, '#e8eefb'); m.addColorStop(1, '#56617c'); g.fillStyle = m; round(g, -16, -50, 32, 54, 11); g.fill(); g.fillStyle = '#3c4662'; round(g, -19, -52, 38, 9, 4.5); g.fill(); g.restore();
    ball(g, C, ...GUN, s.now, R + 1); g.fillStyle = 'rgb(8 16 40 / .42)'; round(g, GUN[0] - 96, H - 46, 46, 40, 20); g.fill(); ball(g, C, GUN[0] - 73, H - 26, s.next, 14); if (s.ball) ball(g, C, s.ball.x, s.ball.y, s.ball.c); g.restore();
  } });
export const start = game.start;
