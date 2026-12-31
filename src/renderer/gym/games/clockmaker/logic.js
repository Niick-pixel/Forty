// The Clockmaker: put wheels on the pins until every hand turns at its own pace. All in exact fractions, so a machine can be proved.
// A wheel of size n has 8n teeth and a radius of n half steps. Two wheels in the same layer turn each other when they just touch.
export const meta = {
  id: 'clockmaker', name: 'The Clockmaker', blurb: 'Broken clocks, a tray of brass wheels, and hands that must turn at just the right pace.',
  howTo: ['Drag a wheel from the tray onto a pin. Click it on its pin to take it back.', 'Wheels that touch turn each other, the other way round. A small wheel turns a big one more slowly.', 'A double wheel sits in two layers, back and front, and turns as one. Only wheels in the same layer touch.', 'Each hand says how fast it has to go, and which way. When every hand is right, the clock runs.', 'Three clocks to a round. Some wheels in the tray are not needed.'],
  skills: ['logic', 'math', 'spatial'], durationRange: [360, 1200], difficultyRange: [1, 10], offline: true, lang: [],
};
export const COLS = 13; export const ROWS = 8; const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a)); export const frac = (n, d) => { const g = gcd(n, d) || 1; return d < 0 ? [-n / g, -d / g] : [n / g, d / g]; };
export const same = (a, b) => a[0] === b[0] && a[1] === b[1];
/** Sizes in the two layers; 0 is nothing there. */
export const layers = (w) => [w.a, w.b || 0];
const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
/** Two wheels, 2r apart in half steps: they touch (4·d² = (n+m)²), stay clear, or are in each other's way. */
export function meet(p, n, q, m) { const far = 4 * d2(p, q); const near = (n + m) ** 2; return far === near ? 1 : far > near ? 0 : -1; }
/** Can this wheel lie on this pin? */
export const room = (all, pin, w) => all.every((o) => o.pin === pin ? false : layers(w).every((n, l) => !n || !layers(o.w)[l] || meet(pin, n, o.pin, layers(o.w)[l]) >= 0) && layers(w).every((n) => !n || 4 * d2(pin, o.pin) > n * n * 0.98 || d2(pin, o.pin) > 0));
/** Turns every wheel that hangs on the motor. → { speed: Map(wheel → fraction), jam: [wheels] } */
export function run(all) { const speed = new Map(); const jam = []; const first = all.find((o) => o.motor); if (!first) return { speed, jam }; speed.set(first, [1, 1]); const queue = [first]; while (queue.length) { const o = queue.shift(); const v = speed.get(o); for (const q of all) { if (q === o) continue; layers(o.w).forEach((n, l) => { const m = layers(q.w)[l]; if (!n || !m || meet(o.pin, n, q.pin, m) !== 1) return; const u = frac(-v[0] * n, v[1] * m); if (!speed.has(q)) { speed.set(q, u); queue.push(q); } else if (!same(speed.get(q), u)) jam.push(o, q); }); } } return { speed, jam: [...new Set(jam)] }; }
export const setup = (d) => ({ steps: [3, 3, 3, 4, 4, 5, 5, 6, 6, 7][d - 1], double: d >= 3, hands: d >= 6 ? 2 : 1, extra: d < 3 ? 1 : d < 7 ? 2 : 3, spare: d < 5 ? 3 : 5 });
const inside = (x, y, n) => x - n / 2 >= -0.5 && y - n / 2 >= -0.5 && x + n / 2 <= COLS - 0.5 && y + n / 2 <= ROWS - 0.5;
/** One machine, built from the motor outwards, so that at least one answer exists. */
export function machine(rng, d, more = 0) {
  const p = setup(d); for (let again = 0; again < 900; again++) {
    const motor = { pin: { x: rng.int(1, 3), y: rng.int(2, ROWS - 3) }, w: { a: rng.int(1, 2) }, motor: true, fixed: true }; const all = [motor]; const hands = []; let ok = true;
    for (let hnd = 0; hnd < p.hands && ok; hnd++) { let from = hnd ? rng.pick(all.filter((o) => !o.hand)) : motor; const steps = hnd ? Math.max(1, Math.floor(p.steps / 2)) : p.steps + more; for (let i = 0; i < steps && ok; i++) { const last = i === steps - 1; let put = null; for (let t = 0; t < 40 && !put; t++) { const l = layers(from.w)[1] && rng.next() < 0.85 ? 1 : 0; const n = layers(from.w)[l]; if (!n) continue; const m = rng.int(1, 3) + (last && rng.next() < 0.5 ? 1 : 0); const far = (n + m) / 2; const [dx, dy] = rng.pick([[1, 0], [1, 0], [0, 1], [0, -1], [-1, 0]]); const pin = { x: from.pin.x + dx * far, y: from.pin.y + dy * far }; const two = p.double && !last && rng.next() < 0.6; const w = two ? (() => { let o; do o = rng.int(1, 3); while (o === m); return l ? { a: o, b: m } : { a: m, b: o }; })() : l ? { a: 0, b: m } : { a: m }; if (![w.a, w.b || 0].every((k) => !k || inside(pin.x, pin.y, k)) || !room(all, pin, w)) continue; const next = { pin, w, hand: last, fixed: last }; if (run([...all, next]).jam.length) continue; const touching = all.filter((o) => layers(w).some((k, q) => k && layers(o.w)[q] && meet(pin, k, o.pin, layers(o.w)[q]) === 1)); if (touching.length !== 1) continue; put = next; } if (!put) { ok = false; break; } all.push(put); from = put; } if (ok) { from.hand = true; from.fixed = true; hands.push(from); } }
    if (!ok) continue; const { speed, jam } = run(all); if (jam.length || hands.some((o) => !speed.has(o))) continue; const goals = hands.map((o) => speed.get(o)); if (goals.some((g) => Math.abs(g[0]) > 9 || g[1] > 24 || (d > 2 && g[0] === -g[1]) || (d > 2 && same(g, [1, 1])))) continue; const loose = all.filter((o) => !o.fixed); if (!loose.length) continue; if (hands.length > 1 && same(goals[0], goals[1])) continue;
    const pins = loose.map((o) => o.pin); const used = [...all.map((o) => o.pin)]; for (let t = 0; t < 60 && pins.length < loose.length + p.spare; t++) { const q = { x: rng.int(0, COLS * 2 - 2) / 2, y: rng.int(0, ROWS * 2 - 2) / 2 }; if (used.every((u) => d2(u, q) >= 1) && all.filter((o) => o.fixed).every((o) => 4 * d2(o.pin, q) > (Math.max(...layers(o.w)) + 0.6) ** 2)) { pins.push(q); used.push(q); } }
    const tray = rng.shuffle([...loose.map((o) => o.w), ...Array.from({ length: p.extra }, () => { const a = rng.int(1, 3); return p.double && rng.next() < 0.5 ? { a, b: a === 1 ? rng.int(2, 3) : 1 } : { a }; })]);
    const bare = [motor, ...hands].map((o) => ({ pin: o.pin, w: o.w, motor: o.motor, hand: o.hand, fixed: true })); const goal = goals.map((g) => g); const at0 = run(bare); if (hands.every((_, i) => at0.speed.has(bare[i + 1]) && same(at0.speed.get(bare[i + 1]), goal[i]))) continue;
    return { fixed: bare, pins: rng.shuffle(pins), tray, goals: goal, answer: loose.map((o) => ({ pin: pins.indexOf(o.pin), w: o.w })).map((a, i) => ({ pin: loose[i].pin, w: a.w })) };
  } return machine(rng, Math.max(1, d - 1), 0);
}
export function make(rng, d) { const clocks = [0, 1, 2].map((i) => machine(rng, Math.min(10, d + (i === 2 ? 1 : 0)), 0)); return start({ d, clocks, at: 0, moves: 0, looked: 0, done: false }); }
function start(s) { s.on = []; s.tray = s.clocks[s.at].tray.map((w, i) => ({ id: i, w })); s.good = false; return s; }
export const freeze = (s) => { const { v, say, fx, rng, ...x } = s; return x; }; export const thaw = (x) => x;
export const pinAt = (s, i) => s.clocks[s.at].pins[i];
/** Everything on the board: the fixed wheels first, then yours. */
export const wheels = (s) => [...s.clocks[s.at].fixed, ...s.on.map((o) => o.see ||= { pin: pinAt(s, o.i), w: o.w, id: o.id })].map((o) => o);
export function put(s, id, i) { if (s.good || !pinAt(s, i) || s.on.some((o) => o.i === i && o.id !== id)) return false; const old = s.on.find((o) => o.id === id); const w = old?.w || s.tray.find((o) => o.id === id)?.w; if (!w) return false; const rest = s.on.filter((o) => o.id !== id); const others = [...s.clocks[s.at].fixed, ...rest.map((o) => ({ pin: pinAt(s, o.i), w: o.w }))]; if (!room(others, pinAt(s, i), w)) return false; s.on = [...rest, { id, w, i }]; s.moves++; check(s); return true; }
export function take(s, id) { if (s.good || !s.on.some((o) => o.id === id)) return false; s.on = s.on.filter((o) => o.id !== id); s.moves++; return true; }
export function state(s) { const all = wheels(s); const r = run(all); const hands = all.filter((o) => o.hand); return { all, ...r, right: hands.map((o, i) => !r.jam.length && r.speed.has(o) && same(r.speed.get(o), s.clocks[s.at].goals[i])) }; }
function check(s) { s.good = state(s).right.every(Boolean); }
export function next(s) { if (!s.good) return false; if (s.at === s.clocks.length - 1) { s.done = true; return true; } s.at++; start(s); return true; }
/** One wheel put where it belongs. */
export function hint(s) { const c = s.clocks[s.at]; if (s.good) return false; const eq = (a, b) => a.a === b.a && (a.b || 0) === (b.b || 0); for (const a of c.answer) { const i = c.pins.findIndex((p) => p.x === a.pin.x && p.y === a.pin.y); const on = s.on.find((o) => o.i === i); if (on && eq(on.w, a.w)) continue; const right = (o) => c.answer.some((b) => { const p = pinAt(s, o.i); return p.x === b.pin.x && p.y === b.pin.y && eq(o.w, b.w); }); s.on = s.on.filter(right); const w = s.tray.find((o) => eq(o.w, a.w) && !s.on.some((q) => q.id === o.id)); if (!w) return false; s.looked++; return put(s, w.id, i) && w.id; } return false; }
export const slack = (s) => s.clocks.reduce((a, c) => a + c.answer.length, 0);
export function over(s, stop = false) { if (!s.done && !stop) return null; const n = s.at + (s.good ? 1 : 0); const share = n / s.clocks.length; const neat = Math.max(0.55, 1 - Math.max(0, s.moves - slack(s) * 4) * 0.008 - s.looked * 0.06); return { text: s.done ? 'All three clocks run again.' : `${n} of ${s.clocks.length} clocks run.`, ok: Boolean(s.done), accuracy: share * neat, performance: share * neat * (s.done ? 1 : 0.6) }; }
