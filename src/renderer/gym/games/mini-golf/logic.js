// Mini golf: pull back, let go, and use the walls. Nine holes out of eighteen, some of them mirrored.
export const meta = {
  id: 'mini-golf', name: 'Mini golf', blurb: 'Nine holes with walls, sand, water and a few things that move.',
  howTo: ['Press near the ball, pull back and let go: the further, the harder. Or turn with left and right, set the strength with up and down, and press Space.', 'The ball bounces off walls. Sand brakes it, water costs a stroke.', 'Go too fast and the ball jumps over the hole. After eight strokes the next hole comes.'],
  skills: ['spatial'], durationRange: [180, 480], difficultyRange: [1, 10], offline: true, lang: [],
};
export const W = 720; export const H = 400; export const R = 7; export const CUP = 14; export const MOST = 8; export const FULL = 760;
const hole = (level, par, from, cup, walls = [], more = {}) => ({ level, par, from, cup, walls, sand: [], water: [], movers: [], ...more });
export const HOLES = [
  hole(1, 2, [90, 200], [630, 200], [[340, 0, 20, 150], [340, 250, 20, 150]]),
  hole(1, 2, [90, 320], [620, 90], [[230, 150, 20, 250], [450, 0, 20, 220]]),
  hole(1, 2, [80, 200], [640, 200], [[330, 130, 40, 140]]),
  hole(1, 2, [90, 90], [630, 320], [[0, 190, 420, 20]]),
  hole(1, 2, [100, 200], [620, 200], [], { sand: [[260, 80, 160, 240]] }),
  hole(1, 3, [80, 340], [80, 60], [[0, 190, 540, 20]]),
  hole(2, 3, [80, 60], [640, 340], [[200, 0, 20, 290], [360, 110, 20, 290], [520, 0, 20, 290]]),
  hole(2, 2, [90, 200], [630, 200], [[280, 100, 20, 200], [430, 0, 20, 160], [430, 240, 20, 160]]),
  hole(2, 3, [80, 330], [600, 80], [[300, 120, 20, 280]], { water: [[360, 200, 200, 200]] }),
  hole(2, 2, [90, 200], [630, 200], [[340, 0, 20, 130], [340, 270, 20, 130]], { movers: [{ x: 342, y: 130, w: 16, h: 60, dy: 80, every: 3.4 }] }),
  hole(2, 3, [90, 60], [360, 200], [[250, 110, 220, 18], [250, 272, 220, 18], [250, 110, 18, 180]]),
  hole(2, 3, [80, 200], [640, 60], [[180, 90, 20, 220], [330, 0, 20, 160], [330, 240, 20, 160], [480, 90, 20, 220]], { sand: [[520, 0, 90, 130]] }),
  hole(3, 3, [80, 340], [640, 340], [[210, 120, 20, 280], [490, 120, 20, 280]], { water: [[300, 170, 120, 230]] }),
  hole(3, 3, [80, 200], [640, 200], [[200, 0, 20, 140], [200, 260, 20, 140], [480, 0, 20, 140], [480, 260, 20, 140]], { movers: [{ x: 202, y: 140, w: 16, h: 50, dy: 70, every: 2.8 }, { x: 482, y: 140, w: 16, h: 50, dy: 70, every: 2.1 }] }),
  hole(3, 4, [60, 60], [360, 210], [[120, 0, 18, 320], [120, 302, 480, 18], [582, 90, 18, 230], [230, 90, 370, 18], [230, 90, 18, 130]]),
  hole(3, 3, [80, 80], [640, 330], [[0, 160, 300, 18], [400, 230, 320, 18]], { water: [[300, 160, 46, 88]], sand: [[440, 260, 120, 140]] }),
  hole(3, 3, [80, 200], [640, 200], [[340, 60, 20, 280]], { movers: [{ x: 330, y: 10, w: 40, h: 14, dx: 150, every: 3 }, { x: 330, y: 376, w: 40, h: 14, dx: -150, every: 3.6 }], sand: [[560, 60, 60, 280]] }),
  hole(3, 3, [70, 340], [650, 60], [[160, 200, 20, 200], [300, 0, 20, 240], [440, 160, 20, 240], [580, 0, 20, 220]], { sand: [[180, 320, 120, 80]] }),
];
const flipped = (o) => { const y = (b) => ({ ...b, y: H - b.y - b.h, dy: b.dy ? -b.dy : undefined }); const f = ([a, b, c, d]) => [a, H - b - d, c, d]; return { ...o, from: [o.from[0], H - o.from[1]], cup: [o.cup[0], H - o.cup[1]], walls: o.walls.map(f), sand: o.sand.map(f), water: o.water.map(f), movers: o.movers.map(y) }; };
export function make(rng, d) {
  const want = d <= 3 ? [6, 3, 0] : d <= 6 ? [3, 4, 2] : d <= 8 ? [1, 4, 4] : [0, 3, 6]; const list = want.flatMap((n, i) => rng.shuffle(HOLES.filter((o) => o.level === i + 1)).slice(0, n)).map((o) => (rng.chance(0.5) ? flipped(o) : o));
  const s = { rng, d, holes: list, at: 0, cards: [], t: 0, turn: 0, power: 0.5, pull: null }; tee(s); return s;
}
export function tee(s) { const o = s.holes[s.at]; s.ball = { x: o.from[0], y: o.from[1], vx: 0, vy: 0 }; s.from = [...o.from]; s.strokes = 0; s.turn = Math.atan2(o.cup[1] - o.from[1], o.cup[0] - o.from[0]); s.done = 0; s.text = ''; }
export const boxes = (o, t) => [...o.walls, ...o.movers.map((m) => { const k = 0.5 - 0.5 * Math.cos((t / m.every) * Math.PI * 2); return [m.x + (m.dx || 0) * k, m.y + (m.dy || 0) * k, m.w, m.h]; })];
const within = (x, y, [a, b, c, d]) => x > a && x < a + c && y > b && y < b + d; export const still = (s) => !s.ball.vx && !s.ball.vy && !s.done;
export function hit(s, angle, power) { if (!still(s)) return false; const v = Math.max(0.04, Math.min(1, power)) * FULL; s.from = [s.ball.x, s.ball.y]; s.ball.vx = Math.cos(angle) * v; s.ball.vy = Math.sin(angle) * v; s.strokes++; s.text = ''; return true; }
export function step(s, dt) {
  const o = s.holes[s.at]; const b = s.ball; const walls = boxes(o, s.t); const v0 = Math.hypot(b.vx, b.vy); const n = Math.max(1, Math.ceil((v0 * dt) / 4));
  for (let i = 0; i < n; i++) {
    b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n; const K = 0.82;
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * K; } if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * K; } if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * K; } if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy) * K; }
    for (const [x, y, w, h] of walls) { const nx = Math.max(x, Math.min(b.x, x + w)); const ny = Math.max(y, Math.min(b.y, y + h)); let dx = b.x - nx; let dy = b.y - ny; let far = Math.hypot(dx, dy); if (far >= R) continue; if (!far) { const out = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((p, q) => p[0] - q[0])[0]; b.x += out[1] * (out[0] + R); b.y += out[2] * (out[0] + R); if (out[1] && b.vx * out[1] < 0) b.vx *= -K; if (out[2] && b.vy * out[2] < 0) b.vy *= -K; continue; } dx /= far; dy /= far; b.x = nx + dx * R; b.y = ny + dy * R; const along = b.vx * dx + b.vy * dy; if (along < 0) { b.vx -= (1 + K) * along * dx; b.vy -= (1 + K) * along * dy; } far = 0; }
    const v = Math.hypot(b.vx, b.vy); const cup = Math.hypot(b.x - o.cup[0], b.y - o.cup[1]); if (cup < CUP - 2 && v < 430) { b.x = o.cup[0]; b.y = o.cup[1]; b.vx = 0; b.vy = 0; return 'in'; }
    if (o.water.some((q) => within(b.x, b.y, q))) { [b.x, b.y] = s.from; b.vx = 0; b.vy = 0; return 'wet'; }
  }
  const v = Math.hypot(b.vx, b.vy); const slow = (o.sand.some((q) => within(b.x, b.y, q)) ? 900 : 165) * dt + v * 0.32 * dt; const left = Math.max(0, v - slow); if (left < 5) { b.vx = 0; b.vy = 0; } else { b.vx *= left / v; b.vy *= left / v; } return null;
}
export const NAMES = { '-3': 'Three under!', '-2': 'Two under par!', '-1': 'One under par.', 0: 'Par.', 1: 'One over par.' };
export function tick(s, dt, held) {
  if (s.at >= s.holes.length) return; s.t += dt; if (still(s)) { const way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); s.turn += way * dt * 1.4; const p = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0); s.power = Math.max(0.05, Math.min(1, s.power + p * dt * 0.6)); }
  if (s.done > 0) { s.done -= dt; if (s.done <= 0) { s.at++; if (s.at < s.holes.length) tee(s); } return; }
  if (still(s)) { const w = boxes(s.holes[s.at], s.t).slice(s.holes[s.at].walls.length); if (!w.some(([x, y, ww, h]) => s.ball.x > x - R && s.ball.x < x + ww + R && s.ball.y > y - R && s.ball.y < y + h + R)) return; }
  const got = step(s, dt); const par = s.holes[s.at].par; if (got === 'wet') { s.strokes++; s.text = 'Splash. One stroke more, and back to where you were.'; }
  if (got === 'in') { s.cards.push(s.strokes); s.text = s.strokes === 1 ? 'Hole in one!' : NAMES[s.strokes - par] || `${s.strokes} strokes.`; s.done = 1.3; } else if (still(s) && s.strokes >= MOST) { s.cards.push(MOST + 1); s.text = 'Eight strokes. On to the next hole.'; s.done = 1.3; }
}
export const key = (s, n) => (n === 'fire' ? hit(s, s.turn, s.power) : false);
export const total = (s) => s.cards.reduce((a, b) => a + b, 0); export const parOf = (s, n = s.cards.length) => s.holes.slice(0, n).reduce((a, o) => a + o.par, 0);
export function over(s, stop = false) { if (s.at < s.holes.length && !stop) return null; const n = s.holes.length; const par = parOf(s, n); const strokes = total(s) + (n - s.cards.length) * (MOST + 1); const made = s.cards.filter((x) => x <= MOST).length; const by = strokes - par; return { text: stop ? `${made} of ${n} holes played.` : `${strokes} strokes, ${by === 0 ? 'exactly par' : by < 0 ? `${-by} under par` : `${by} over par`}.`, ok: by <= n / 2, accuracy: made / n, performance: Math.max(0, Math.min(1, 0.9 - by / (n * 3.2))) }; }
