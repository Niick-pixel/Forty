// Falling blocks: turn and place the shapes, fill whole rows. Four rows at once count most.
export const meta = {
  id: 'falling-blocks', name: 'Falling blocks', blurb: 'Turn the falling shapes, close whole rows, and don’t let the pile reach the top.',
  howTo: ['Left and right move a shape, up turns it, down brings it down faster, Space drops it.', 'A full row disappears. Clear all the rows you’re asked for before the pile reaches the top.', 'C puts a shape aside for later. It gets faster as you go.'],
  skills: ['spatial', 'attention'], durationRange: [150, 480], difficultyRange: [1, 10], offline: true, lang: [],
};
export const COLS = 10; export const ROWS = 18;
export const SHAPES = [[[0, 1], [1, 1], [2, 1], [3, 1]], [[1, 0], [2, 0], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[2, 0], [0, 1], [1, 1], [2, 1]]];
const SIZE = [4, 0, 3, 3, 3, 3, 3];
export const turned = (k, r) => { let c = SHAPES[k]; if (SIZE[k]) for (let i = 0; i < r % 4; i++) c = c.map(([x, y]) => [SIZE[k] - 1 - y, x]); return c; };
export const cells = (p) => turned(p.k, p.r).map(([x, y]) => [x + p.x, y + p.y]);
export const free = (s, p) => cells(p).every(([x, y]) => x >= 0 && x < COLS && y < ROWS && (y < 0 || s.grid[y * COLS + x] < 0));
const pull = (s) => { if (!s.bag.length) s.bag = s.rng.shuffle([0, 1, 2, 3, 4, 5, 6]); return s.bag.pop(); };
const enter = (s, k) => { s.p = { k, r: 0, x: 3, y: 0 }; s.fall = 0; s.rest = 0; if (!free(s, s.p)) s.lost = true; };
export const goal = (d) => 12 + d * 2;
/** Seconds for one row: slower at the start, faster with every five rows. */
export const pace = (s) => Math.max(0.07, (0.95 - s.d * 0.065) * 0.9 ** Math.floor(s.rows / 5));
export function make(rng, d) { const s = { rng, d, grid: Array(COLS * ROWS).fill(-1), bag: [], rows: 0, goal: goal(d), points: 0, lost: false, aside: -1, swapped: false, slide: 0, flash: 0 }; s.next = pull(s); enter(s, pull(s)); return s; }
export function shift(s, dx) { const p = { ...s.p, x: s.p.x + dx }; if (!free(s, p)) return false; s.p = p; s.rest = 0; return true; }
/** Turn, and step aside by one or two if a wall or a block is in the way. */
export function turn(s) { for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [2, 0], [-2, 0]]) { const p = { ...s.p, r: (s.p.r + 1) % 4, x: s.p.x + dx, y: s.p.y + dy }; if (free(s, p)) { s.p = p; s.rest = 0; return true; } } return false; }
export function lands(s) { let p = s.p; while (free(s, { ...p, y: p.y + 1 })) p = { ...p, y: p.y + 1 }; return p; }
export function lock(s) {
  for (const [x, y] of cells(s.p)) if (y >= 0) s.grid[y * COLS + x] = s.p.k; else s.lost = true;
  const keep = []; for (let y = 0; y < ROWS; y++) { const row = s.grid.slice(y * COLS, y * COLS + COLS); if (row.some((v) => v < 0)) keep.push(row); }
  const n = ROWS - keep.length; if (n) { s.grid = [...Array(n * COLS).fill(-1), ...keep.flat()]; s.rows += n; s.points += [0, 100, 300, 500, 800][n]; s.flash = 0.25; }
  s.swapped = false; if (!s.lost && s.rows < s.goal) { enter(s, s.next); s.next = pull(s); }
}
export function drop(s) { s.p = lands(s); lock(s); }
export function swap(s) { if (s.swapped) return false; const k = s.aside; s.aside = s.p.k; if (k < 0) { enter(s, s.next); s.next = pull(s); } else enter(s, k); s.swapped = true; return true; }
export function tick(s, dt, held) {
  if (over(s)) return; s.flash = Math.max(0, s.flash - dt);
  const way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); if (way) { s.slide += dt; if (s.slide > 0.19) { shift(s, way); s.slide -= 0.045; } } else s.slide = 0;
  s.fall += dt * (held.has('down') ? Math.max(1, pace(s) / 0.045) : 1);
  while (s.fall >= pace(s)) { s.fall -= pace(s); const p = { ...s.p, y: s.p.y + 1 }; if (free(s, p)) s.p = p; }
  if (!free(s, { ...s.p, y: s.p.y + 1 })) { s.rest += dt; if (s.rest > 0.45) lock(s); } else s.rest = 0;
}
export const key = (s, n) => (n === 'left' ? shift(s, -1) : n === 'right' ? shift(s, 1) : n === 'up' || n === 'x' ? turn(s) : n === 'fire' ? (drop(s), true) : n === 'c' ? swap(s) : false);
export function over(s) { const share = Math.min(1, s.rows / s.goal); if (s.rows >= s.goal) return { text: `All ${s.goal} rows, ${s.points} points.`, ok: true, accuracy: 1, performance: Math.min(1, 0.75 + 0.25 * (s.points / (s.goal * 170))) }; if (s.lost) return { text: `The pile reached the top after ${s.rows} of ${s.goal} rows.`, ok: false, accuracy: share, performance: share * 0.7 }; return null; }
