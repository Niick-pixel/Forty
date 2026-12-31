// Rail yard: trains keep coming, and every switch sends them one way or the other. Each train belongs to
// the station of its colour.
export const meta = {
  id: 'rail-yard', name: 'Rail yard', blurb: 'Set the switches so that every train reaches the station of its colour.',
  howTo: ['Click a switch to turn it, or press its number.', 'Every train carries the letter and colour of its station.', 'More and more trains are on the way at once, so look ahead: only the next switch matters for each of them.'],
  skills: ['attention', 'strategy'], durationRange: [120, 240], difficultyRange: [1, 10], offline: true, lang: [],
};
export const W = 760; export const H = 440; export const setup = (d) => ({ stations: [3, 4, 4, 5, 5, 6, 6, 7, 8, 8][d - 1], trains: 26 + d * 2, speed: 56 + d * 5, gap: 7 - d * 0.33 });
/** A tree of track: every inner point is a switch with two ways on, every end a station. */
export function yard(rng, n) {
  const nodes = []; const build = (list, x, from) => { const id = nodes.length; const y = 50 + ((list[0] + list.at(-1)) / 2) * (n > 1 ? 340 / (n - 1) : 0); nodes.push({ id, x, y, from }); const node = nodes[id]; if (list.length === 1) { node.x = W - 58; node.station = list[0]; return id; }
    const cut = list.length < 4 ? rng.int(1, list.length - 1) : rng.int(Math.floor(list.length / 2) - 1, Math.ceil(list.length / 2) + 1); const deep = x + (W - 190 - x) / Math.max(1.6, Math.ceil(Math.log2(list.length)) + 0.7); node.set = rng.int(0, 1); node.kids = [build(list.slice(0, cut), deep, id), build(list.slice(cut), deep, id)]; return id; };
  build(Array.from({ length: n }, (_, i) => i), 150, -1); let k = 0; for (const o of [...nodes].sort((a, b) => a.x - b.x || a.y - b.y)) if (o.kids) o.key = ++k; return nodes;
}
export function make(rng, d) { const p = setup(d); const nodes = yard(rng, p.stations); const list = []; for (let i = 0; i < p.trains; i++) { let c; do c = rng.int(0, p.stations - 1); while (i > 1 && list[i - 1] === c && list[i - 2] === c); list.push(c); } return { rng, d, ...p, nodes, list, sent: 0, wait: 0.6, on: [], right: 0, wrong: 0, marks: [], t: 0 }; }
export function flip(s, id) { const n = s.nodes[id]; if (!n?.kids) return false; n.set = 1 - n.set; return true; }
export const key = (s, k) => { const n = s.nodes.find((x) => x.key === Number(k)); return n ? flip(s, n.id) : false; };
/** The way between two points: straight out, a slope, straight in. */
export const track = (a, b) => { const m = Math.min(46, (b.x - a.x) / 3); return [[a.x, a.y], [a.x + 12, a.y], [a.x + 12 + m, b.y], [b.x, b.y]]; };
export function along(line, dist) { for (let i = 1; i < line.length; i++) { const [x, y] = line[i - 1]; const [u, v] = line[i]; const len = Math.hypot(u - x, v - y); if (dist <= len) return { x: x + ((u - x) * dist) / len, y: y + ((v - y) * dist) / len, a: Math.atan2(v - y, u - x) }; dist -= len; } return null; }
export const way = (s, t) => (t.at < 0 ? [[-30, s.nodes[0].y], [s.nodes[0].x, s.nodes[0].y]] : track(s.nodes[t.at], s.nodes[t.to]));
export const place = (s, t) => along(way(s, t), t.go);
export function tick(s, dt) {
  if (over(s)) return; s.t += dt; s.wait -= dt; if (s.wait <= 0 && s.sent < s.trains) { s.on.push({ c: s.list[s.sent], at: -1, to: 0, go: 0 }); s.sent++; s.wait = Math.max(1.5, s.gap * (1 - 0.45 * (s.sent / s.trains))); }
  for (const t of s.on) { t.go += s.speed * (1 + 0.35 * (s.sent / s.trains)) * dt; if (place(s, t)) continue; const n = s.nodes[t.to]; if (n.kids) { t.at = t.to; t.to = n.kids[n.set]; t.go = 0; } else { t.end = true; const ok = n.station === t.c; if (ok) s.right++; else s.wrong++; s.marks.push({ id: n.id, ok, left: 1 }); } }
  s.on = s.on.filter((t) => !t.end); for (const m of s.marks) m.left -= dt; s.marks = s.marks.filter((m) => m.left > 0);
}
export function over(s, stop = false) { const n = s.right + s.wrong; if (n < s.trains && !stop) return null; const share = s.right / s.trains; return { text: `${s.right} of ${s.trains} trains reached their station.`, ok: share >= 0.8, accuracy: share, performance: share }; }
