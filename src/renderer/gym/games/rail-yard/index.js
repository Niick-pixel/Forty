import { meta, make, tick, key, over, flip, track, place, W, H } from './logic.js';
import { arcadeGame, round, alpha, disc, text } from '../_engine/arcade.js';

export { meta };
const line = (g, pts) => { g.beginPath(); g.moveTo(...pts[0]); g.lineTo(...pts[1]); if (pts.length > 3) { const [, b, c, d] = pts; const m = (b[0] + c[0]) / 2; g.bezierCurveTo(m, b[1], m, c[1], ...c); g.lineTo(...d); } g.stroke(); };
const rails = (g, C, pts, on) => { g.strokeStyle = alpha(C.text, on ? 0.34 : 0.13); g.lineWidth = 13; line(g, pts); g.setLineDash([2, 9]); g.lineCap = 'butt'; g.strokeStyle = alpha(C.solid, 0.9); g.lineWidth = 9; line(g, pts); g.setLineDash([]); g.lineCap = 'round'; };
const near = (s, x, y) => s.nodes.filter((n) => n.kids).map((n) => [Math.hypot(n.x - x, n.y - y), n]).sort((a, b) => a[0] - b[0])[0];
export const game = arcadeGame({ meta, W, H, make, tick, key, over, giveUp: (s) => over(s, true),
  hud: (s) => [['Trains', `${s.right + s.wrong} of ${s.trains}`], ['Right', s.right], ['Wrong', s.wrong]],
  point(s, x, y, kind) { if (kind !== 'down') return false; const [far, n] = near(s, x, y); return far < 44 ? flip(s, n.id) : false; },
  draw(g, s, C) {
    g.fillStyle = alpha(C.p[2], 0.1); round(g, 0, 0, W, H, 12); g.fill(); rails(g, C, [[-10, s.nodes[0].y], [s.nodes[0].x, s.nodes[0].y]], true);
    for (const pass of [0, 1]) for (const n of s.nodes) n.kids?.forEach((k, i) => { if ((n.set === i) === Boolean(pass)) rails(g, C, track(n, s.nodes[k]), n.set === i); });
    for (const n of s.nodes) { if (n.kids) { const to = s.nodes[n.kids[n.set]]; g.fillStyle = C.solid; disc(g, n.x, n.y, 17); g.fill(); g.strokeStyle = C.accent; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(n.x - 5, n.y); const a = Math.atan2((to.y - n.y) * 0.6, 40); g.lineTo(n.x + 10 * Math.cos(a), n.y + 10 * Math.sin(a)); g.lineWidth = 4; g.stroke(); text(g, String(n.key), n.x, n.y - 27, 13, C.muted); } else { const m = s.marks.find((q) => q.id === n.id); g.fillStyle = C.p[n.station]; round(g, n.x - 4, n.y - 19, 50, 38, 8); g.fill(); text(g, 'ABCDEFGH'[n.station], n.x + 21, n.y + 1, 20, '#10141c'); if (m) { g.strokeStyle = m.ok ? C.ok : C.bad; g.lineWidth = 5; round(g, n.x - 9, n.y - 24, 60, 48, 11); g.stroke(); } } }
    for (const t of s.on) { const p = place(s, t); if (!p) continue; g.save(); g.translate(p.x, p.y); g.rotate(p.a * 0.8); g.fillStyle = C.p[t.c]; g.strokeStyle = C.text; g.lineWidth = 2; round(g, -20, -11, 40, 22, 7); g.fill(); g.stroke(); text(g, 'ABCDEFGH'[t.c], 0, 1, 15, '#10141c'); g.restore(); }
  } });
export const start = game.start;
