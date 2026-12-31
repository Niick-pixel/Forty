// One canvas over the board for what isn't a piece: sparks, rings, a wave of light. It exists only while something is moving.
import { still } from './pieces.js';

const MAX = 300;
export function effects(room) {
  let cv = null; let g = null; let id = 0; let last = 0; let list = []; let held = false;
  const open = () => { if (cv) return; cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); room.append(cv); g = cv.getContext('2d'); const k = Math.min(2, devicePixelRatio || 1); cv.width = room.clientWidth * k; cv.height = room.clientHeight * k; g.scale(k, k); last = performance.now(); id = requestAnimationFrame(loop); };
  const close = () => { cancelAnimationFrame(id); cv?.remove(); cv = null; list = []; };
  function loop(t) {
    if (!cv || held) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; g.clearRect(0, 0, room.clientWidth, room.clientHeight);
    for (const p of list) {
      p.t += dt; if (p.t < 0) continue; const k = p.t / p.life; if (k >= 1) continue;
      if (p.ring) { g.globalAlpha = (1 - k) * 0.8; g.strokeStyle = p.color; g.lineWidth = p.wide * (1 - k) + 1; g.beginPath(); g.arc(p.x, p.y, p.r0 + (p.r - p.r0) * (1 - (1 - k) ** 3), 0, 7); g.stroke(); continue; }
      p.vy += (p.pull ?? 900) * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.fillStyle = p.color;
      if (p.round) { g.beginPath(); g.arc(p.x, p.y, p.size * (1 - k * 0.4), 0, 7); g.fill(); } else { g.save(); g.translate(p.x, p.y); g.rotate(p.turn * p.t); g.fillRect(-p.size, -p.size * 0.45 * Math.abs(Math.cos(p.t * p.turn)), p.size * 2, p.size * 0.9 * Math.abs(Math.cos(p.t * p.turn)) + 0.5); g.restore(); }
    }
    g.globalAlpha = 1; list = list.filter((p) => p.t < p.life); if (list.length) id = requestAnimationFrame(loop); else close();
  }
  const add = (x) => { if (still() || held) return; if (list.length < MAX) list.push(x); open(); };
  const mid = (el) => { const a = room.getBoundingClientRect(); const b = el.getBoundingClientRect(); return [b.x - a.x + b.width / 2, b.y - a.y + b.height / 2, b.width]; };
  return {
    /** Where an element is, for the calls below. */ mid,
    /** A small burst at x, y (or at an element). */
    burst(x, y, colors, n = 16, { speed = 260, size = 5, round = true, life = 0.6, up = 0, delay = 0, pull } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; const v = speed * (0.35 + Math.random() * 0.8); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, size: size * (0.6 + Math.random() * 0.7), color: colors[i % colors.length], life: life * (0.7 + Math.random() * 0.6), t: -delay, turn: (Math.random() - 0.5) * 18, round, pull }); } },
    ring(x, y, color, { from = 10, to = 80, life = 0.5, wide = 5, delay = 0 } = {}) { add({ ring: true, x, y, r0: from, r: to, color, life, wide, t: -delay }); },
    /** The end of a won round: from the whole width of the board, in its own colours. */
    confetti(colors, n = 100) { const w = room.clientWidth; const hh = room.clientHeight; for (let i = 0; i < n; i++) add({ x: w * (0.2 + 0.6 * Math.random()), y: hh * 0.62, vx: (Math.random() - 0.5) * 700, vy: -(500 + Math.random() * 650), size: 4 + Math.random() * 5, color: colors[i % colors.length], life: 1.1 + Math.random() * 0.7, t: -Math.random() * 0.18, turn: (Math.random() - 0.5) * 22, round: i % 3 === 0 }); },
    pause() { held = true; cancelAnimationFrame(id); }, resume() { held = false; if (cv) { last = performance.now(); id = requestAnimationFrame(loop); } }, stop: close,
  };
}
