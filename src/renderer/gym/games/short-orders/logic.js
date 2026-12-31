// Short orders: a kitchen with a bad habit. The ticket disappears, and then you have to cook it.
export const meta = {
  id: 'short-orders', name: 'Short orders', blurb: 'Tickets hang for a moment, then they’re gone. Cook what was on them, in the right order.',
  howTo: ['A guest’s ticket shows for a few seconds, from the bottom up. Then it turns over.', 'Click the guest you’re cooking for, stack the ingredients from the bottom up, and serve. Number keys work too, Enter serves.', 'You can look at a ticket again, but it costs you the tip. Guests wait only so long.'],
  skills: ['memory', 'attention'], durationRange: [150, 300], difficultyRange: [1, 10], offline: true, lang: [],
};
export const FOOD = [['🍅', 'Tomato'], ['🧀', 'Cheese'], ['🥬', 'Salad'], ['🥓', 'Bacon'], ['🥚', 'Egg'], ['🍄', 'Mushroom'], ['🧅', 'Onion'], ['🥒', 'Pickle'], ['🌶️', 'Chili']];
export const FACES = ['👩‍🦰', '👨‍🦳', '👵', '🧔', '👩‍🦱', '👴', '🧕', '👦', '👩', '👨‍🦱', '👧', '🧑‍🦲']; export const SEATS = 3;
export const setup = (d) => ({ guests: 14 + Math.floor(d / 2), food: 5 + Math.floor(d / 2.4), least: 2 + Math.floor(d / 4), most: 4 + Math.floor(d / 3), show: 3.6 - d * 0.12, patience: 46 - d * 1.7, gap: 13 - d * 0.55 });
export function make(rng, d) { const p = setup(d); const orders = Array.from({ length: p.guests }, (_, i) => { const n = Math.min(p.most, rng.int(p.least, p.most - 1) + (i > p.guests / 2 ? 1 : 0)); const list = []; while (list.length < n) { const f = rng.int(0, p.food - 1); if (list.at(-1) !== f) list.push(f); } return list; }); return { d, ...p, orders, faces: rng.shuffle(FACES), seats: Array(SEATS).fill(null), came: 0, wait: 0.4, at: 0, plate: [], served: 0, exact: 0, tips: 0, left: 0, t: 0, note: '' }; }
export function tick(s, dt) {
  s.t += dt; s.wait -= dt; const free = s.seats.indexOf(null); if (s.came < s.guests && free >= 0 && s.wait <= 0) { const n = s.came++; s.seats[free] = { n, face: s.faces[n % s.faces.length], order: s.orders[n], show: s.show + s.orders[n].length * 0.55, wait: s.patience + s.orders[n].length * 3, looked: false }; if (!s.seats[s.at]) s.at = free; s.wait = s.gap; }
  s.seats.forEach((g, i) => { if (!g) return; if (g.show > 0) { g.show -= dt; return; } g.wait -= dt; if (g.wait <= 0) { s.seats[i] = null; s.left++; s.note = 'A guest has left without eating.'; if (s.at === i) { s.plate = []; choose(s); } } });
}
const choose = (s) => { const i = s.seats.findIndex(Boolean); if (i >= 0) s.at = i; };
export function pick(s, i) { if (!s.seats[i]) return false; if (s.at !== i) s.plate = []; s.at = i; return true; }
export function add(s, f) { if (f >= s.food || s.plate.length >= 8 || !s.seats[s.at]) return false; s.plate.push(f); return true; }
export function again(s) { const g = s.seats[s.at]; if (!g || g.show > 0) return false; g.show = 2; g.looked = true; return true; }
/** Serve: every place that's right counts; all of them right, without a second look, brings a tip. */
export function serve(s) { const g = s.seats[s.at]; if (!g || !s.plate.length) return null; const n = Math.max(g.order.length, s.plate.length); const right = g.order.filter((f, i) => s.plate[i] === f).length / n; s.served++; s.exact += right; if (right === 1 && !g.looked) s.tips++; s.note = right === 1 ? (g.looked ? 'Exactly right.' : 'Exactly right, and a tip.') : `${Math.round(right * 100)} % of it was right: ${g.order.map((f) => FOOD[f][1].toLowerCase()).join(', ')}.`; s.seats[s.at] = null; s.plate = []; choose(s); s.wait = Math.min(s.wait, 1.2); return right; }
export function over(s, stop = false) { if (!stop && (s.came < s.guests || s.seats.some(Boolean))) return null; const share = s.exact / s.guests; return { text: `${s.served} of ${s.guests} guests served, ${s.tips} tips.`, ok: share >= 0.75, accuracy: share, performance: share * 0.85 + 0.15 * (s.tips / s.guests) }; }
