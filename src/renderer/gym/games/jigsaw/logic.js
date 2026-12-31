// Jigsaw: real pieces that lie about on the table. Two that belong together hold on to each other and move as one.
// Places are in piece widths; the frame is from 0 to n in both directions, and a piece is known by its middle.
export const meta = {
  id: 'jigsaw', name: 'Jigsaw', blurb: 'Put a painted picture back together, piece by piece.',
  howTo: ['Drag the pieces into the frame. Two that belong together click and stay together.', 'A piece in its right place in the frame stays there.', 'From level 6 on some pieces are turned: click one to turn it.'],
  skills: ['spatial', 'attention'], durationRange: [60, 600], difficultyRange: [1, 10], offline: true, lang: [],
};
export const setup = (d) => ({ n: [3, 4, 4, 5, 5, 5, 6, 6, 7, 8][d - 1], turns: d >= 6 });
export const NEAR = 0.2;
export const SCENES = ['valley', 'harbour', 'city', 'balloons'];
/** The piece's own place in the picture. */
export const home = (p, i) => [(i % p.n) + 0.5, Math.floor(i / p.n) + 0.5];
/** How wide the table is on each side of the frame, in pieces. */
const columns = (n) => Math.ceil(n / 3); export const margin = (n) => columns(n) * 1.12 + 0.3;
export function generate(rng, d) {
  const { n, turns } = setup(d); const N = n * n; const cols = columns(n); const rows = Math.ceil(N / 2 / cols); const spots = []; for (const side of [0, 1]) for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) spots.push([side ? n + 0.9 + c * 1.12 : -0.9 - c * 1.12, 0.35 + (r * (n - 0.7)) / (rows - 1)]);
  const mixed = rng.shuffle(spots).slice(0, N); const edge = () => Array.from({ length: n }, () => Array.from({ length: n }, () => (rng.chance(0.5) ? 1 : -1)));
  return { n, turns, scene: { kind: rng.pick(SCENES), seed: rng.int(1, 1e6), hue: rng.int(0, 359) }, down: edge(), across: edge(), at: mixed.map(([x, y]) => [x + (rng.next() - 0.5) * 0.12, y + (rng.next() - 0.5) * 0.12]), rot: mixed.map(() => (turns ? rng.int(0, 3) : 0)) };
}
/** One sign for each side of piece i: up, right, down, left. 1 is a knob, −1 a hole, 0 the straight edge. */
export function sides(p, i) { const x = i % p.n; const y = Math.floor(i / p.n); return [y ? -p.down[y - 1][x] : 0, x < p.n - 1 ? p.across[y][x] : 0, y < p.n - 1 ? p.down[y][x] : 0, x ? -p.across[y][x - 1] : 0]; }
/** group 0 is the frame: what is in it lies where it belongs. */
export const init = (p) => ({ at: p.at.map((q) => q.slice()), rot: p.rot.slice(), group: p.at.map((_, i) => i + 1), top: p.at.map((_, i) => i), joined: 0 });
export const members = (s, i) => s.group.flatMap((g, k) => (g === s.group[i] ? [k] : []));
const turned = ([x, y], r) => (r === 1 ? [-y, x] : r === 2 ? [-x, -y] : r === 3 ? [y, -x] : [x, y]);
/** Where piece b has to lie, seen from piece a, if both belong to the same finished part. */
const offset = (p, s, a, b) => { const [x, y] = home(p, a); const [u, v] = home(p, b); return turned([u - x, v - y], s.rot[a]); };
const next = (p, i) => { const x = i % p.n; const y = Math.floor(i / p.n); return [y && i - p.n, x < p.n - 1 && i + 1, y < p.n - 1 && i + p.n, x && i - 1].filter((k) => k !== false && k !== 0 || (k === 0 && (i === 1 || i === p.n))); };
function shift(s, list, dx, dy) { for (const k of list) s.at[k] = [s.at[k][0] + dx, s.at[k][1] + dy]; }
/** After a move: takes hold of the frame and of every neighbour that lies close enough. */
function settle(p, s, i) {
  for (let again = true; again;) {
    again = false; const mine = members(s, i); if (s.group[i] !== 0 && s.rot[i] === 0) { const [x, y] = home(p, i); const [dx, dy] = [x - s.at[i][0], y - s.at[i][1]]; if (Math.hypot(dx, dy) < NEAR) { for (const k of mine) { s.at[k] = home(p, k); s.group[k] = 0; } s.joined++; again = true; continue; } }
    for (const a of mine) { for (const b of next(p, a)) { if (s.group[b] === s.group[a] || s.rot[a] !== s.rot[b]) continue; const [ox, oy] = offset(p, s, a, b); const [dx, dy] = [s.at[b][0] - ox - s.at[a][0], s.at[b][1] - oy - s.at[a][1]]; if (Math.hypot(dx, dy) >= NEAR) continue; if (s.group[a] !== 0) shift(s, mine, dx, dy); else shift(s, members(s, b), -dx, -dy); const g = Math.min(s.group[a], s.group[b]); const both = [...mine, ...members(s, b)]; for (const k of both) { s.group[k] = g; if (!g) s.at[k] = home(p, k); } s.joined++; again = true; break; } if (again) break; }
  }
  return s;
}
const copy = (s) => ({ ...s, at: s.at.map((q) => q.slice()), rot: s.rot.slice(), group: s.group.slice(), top: s.top.slice() });
/** Piece i, and all that hangs on it, is let go with its middle at x, y. */
export function drop(p, s, i, x, y) { if (s.group[i] === 0) return null; const t = copy(s); const mine = members(t, i); shift(t, mine, x - t.at[i][0], y - t.at[i][1]); t.top = [...t.top.filter((k) => !mine.includes(k)), ...t.top.filter((k) => mine.includes(k))]; return settle(p, t, i); }
/** A quarter turn to the right, around piece i. */
export function turn(p, s, i) { if (!p.turns || s.group[i] === 0) return null; const t = copy(s); for (const k of members(s, i)) { const [dx, dy] = turned([t.at[k][0] - s.at[i][0], t.at[k][1] - s.at[i][1]], 1); t.at[k] = [s.at[i][0] + dx, s.at[i][1] + dy]; t.rot[k] = (t.rot[k] + 1) % 4; } return settle(p, t, i); }
export const solved = (p, s) => s.rot[0] === 0 && s.group.every((g) => g === s.group[0]);
export const answer = (p) => ({ ...init(p), at: p.at.map((_, i) => home(p, i)), rot: p.at.map(() => 0), group: p.at.map(() => 0) });
