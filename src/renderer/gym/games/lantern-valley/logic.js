// Lantern Valley: six-sided tiles of wood, field, roofs, water and rail grow into a landscape. Sides that match score.
export const meta = {
  id: 'lantern-valley', name: 'Lantern Valley', blurb: 'Lay six-sided tiles until a whole valley lies in front of you, and light its lanterns.',
  howTo: ['Point at a free place and click to lay the tile. The mouse wheel, right click or R turns it.', 'Two sides that are the same count ten. Water only meets water and rail only meets rail.', 'A tile whose six sides all match lights a lantern: sixty more, and one more tile to lay.', 'A sign over a tile asks for a big wood, field or village. Make it that big and you get three more tiles.', 'When the last tile is laid, the valley is done.'],
  skills: ['spatial', 'strategy'], durationRange: [600, 1500], difficultyRange: [1, 10], offline: true, lang: [],
};
export const NAMES = { g: 'meadow', w: 'wood', f: 'field', h: 'village', a: 'water', r: 'rail' }; export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const setup = (d) => ({ stack: 44 - Math.round(d * 1.3), mixed: 0.25 + d * 0.05, path: 0.14 + d * 0.012 });
export const key = (q, r) => `${q},${r}`; export const at = (k) => k.split(',').map(Number); export const beside = (k) => { const [q, r] = at(k); return DIRS.map(([a, b]) => key(q + a, r + b)); };
const firm = (k) => k === 'a' || k === 'r';
/** Two or three kinds of land in runs around the tile; now and then a river or a railway through it. */
export function tile(rng, p) {
  const land = ['w', 'w', 'f', 'f', 'h', 'h', 'g']; const n = rng.next() < p.mixed ? 3 : rng.next() < 0.6 ? 2 : 1; const e = []; const cuts = n === 1 ? [6] : n === 2 ? [rng.int(2, 4), 6] : [2, 4, 6]; let k = null; for (let i = 0, c = 0; i < 6; i++) { if (i === 0 || i === cuts[c]) { if (i) c++; const was = k; do k = rng.pick(land); while (k === was); } e.push(k); }
  if (rng.next() < p.path) { const kind = rng.next() < 0.55 ? 'a' : 'r'; const a = rng.int(0, 5); e[a] = kind; e[(a + (rng.next() < 0.5 ? 3 : 2)) % 6] = kind; } return turn(e, rng.int(0, 5));
}
export const turn = (e, by) => e.map((_, i) => e[(((i - by) % 6) + 6) % 6]);
export function make(rng, d) { const p = setup(d); const s = { rng, d, p, map: { '0,0': { e: ['g', 'w', 'w', 'g', 'f', 'f'], n: 0 } }, hand: [], left: p.stack, laid: 0, score: 0, lit: 0, asked: [], news: null, matched: 0, sides: 0 }; while (s.hand.length < 3) s.hand.push(deal(s)); s.spin = 0; s.cur = null; return s; }
export const freeze = (s) => { const { rng, v, say, fx, news, ...x } = s; return x; }; export const thaw = (x, rng) => ({ ...x, rng, news: null });
/** Every fifth tile or so carries a wish: a wood, a field or a village of a certain size. */
function deal(s) { const t = { e: tile(s.rng, s.p) }; const n = s.laid + s.hand.length; if (n > 2 && n % 5 === 0 && s.asked.filter((q) => !q.done).length < 4) { const k = ['w', 'f', 'h'].filter((x) => t.e.includes(x)); if (k.length) { const kind = s.rng.pick(k); t.wish = { kind, n: s.rng.int(6, 9) + Math.floor(s.laid / 9) * 2 + Math.floor(s.d / 3) }; } } return t; }
export const now = (s) => (s.left > 0 ? { ...s.hand[0], e: turn(s.hand[0].e, s.spin) } : null);
export const free = (s) => [...new Set(Object.keys(s.map).flatMap(beside))].filter((k) => !s.map[k]);
/** What meets what: [sides that touch, sides that match], or null where water or rail would meet something else. */
export function fit(s, k, e) { let touch = 0; let same = 0; const next = beside(k); for (let i = 0; i < 6; i++) { const o = s.map[next[i]]; if (!o) continue; const his = o.e[(i + 3) % 6]; touch++; if (his === e[i]) same++; else if (firm(his) || firm(e[i])) return null; } return touch ? [touch, same] : null; }
/** All the land of one kind that hangs together from a tile: its tiles, and how many sides of it there are. */
export function group(s, k, kind) { const seen = new Set([k]); const queue = [k]; let size = 0; while (queue.length) { const c = queue.pop(); const t = s.map[c]; size += t.e.filter((x) => x === kind).length; beside(c).forEach((n, i) => { if (t.e[i] === kind && !seen.has(n) && s.map[n]?.e[(i + 3) % 6] === kind) { seen.add(n); queue.push(n); } }); } return { size, tiles: [...seen] }; }
export const full = (s, k) => beside(k).every((n, i) => s.map[n] && s.map[n].e[(i + 3) % 6] === s.map[k].e[i]);
export function lay(s, k) {
  const t = now(s); if (!t || s.map[k]) return false; const f = fit(s, k, t.e); if (!f) return false; s.map[k] = { e: t.e, n: ++s.laid }; const news = { k, same: beside(k).flatMap((n, i) => (s.map[n]?.e[(i + 3) % 6] === t.e[i] ? [i] : [])), lit: [], done: [], points: f[1] * 10 }; s.sides += f[0]; s.matched += f[1]; s.left--;
  for (const c of [k, ...beside(k)]) if (s.map[c] && !s.map[c].lit && full(s, c)) { s.map[c].lit = true; s.lit++; s.left++; news.points += 60; news.lit.push(c); }
  if (t.wish) s.asked.push({ ...t.wish, k }); for (const q of s.asked) if (!q.done) { q.has = group(s, q.k, q.kind).size; if (q.has >= q.n) { q.done = true; s.left += 3; news.points += 50; news.done.push(q.k); } }
  s.score += news.points; s.news = news; s.hand.shift(); s.hand.push(deal(s)); s.spin = 0; for (let i = 0; i < 6 && s.left > 0 && !anywhere(s); i++) { s.hand.shift(); s.hand.push(deal(s)); } return true;
}
export const anywhere = (s) => { const list = free(s); return Array.from({ length: 6 }, (_, i) => turn(s.hand[0].e, i)).some((e) => list.some((k) => fit(s, k, e))); };
/** What a sound valley makes at this level: found by letting a careful player lay 40 of them. */
export const par = (d) => 2400 - d * 165;
export function over(s, stop = false) { if (s.left > 0 && !stop) return null; const share = s.score / par(s.d); return { text: `${s.laid} tiles, ${s.lit} ${s.lit === 1 ? 'lantern' : 'lanterns'}, ${s.score} points.`, ok: !stop && share >= 0.7, accuracy: s.sides ? s.matched / s.sides : 0, performance: Math.min(1, share * 0.8) * (stop ? 0.7 : 1), score: s.score }; }
