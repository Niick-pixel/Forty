// Where every topic stands in the sky on Learn. Pure and always the same: the fields are islands, close to the ones
// they're linked with, and the topics of an island sit so that linked ones are near each other. A topic you add yourself
// goes to the edge of its island, so nothing you already know the way to ever moves.
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); const STEP = 27;
const seat = (i) => { const r = STEP * Math.sqrt(i + 0.6); return [Math.cos(i * GOLDEN) * r, Math.sin(i * GOLDEN) * r]; };

/** @param domains [{ id }]  @param topics [{ id, domain, related: [id], user? }]  @returns {{ islands: [{ id, x, y, r }], at: Map<id, [x, y]> }} */
export function skyOf(domains, topics) {
  const own = topics.filter((t) => !t.user); const home = new Map(topics.map((t) => [t.id, t.domain])); const n = domains.length; const idx = new Map(domains.map((d, i) => [d.id, i]));
  const groups = domains.map((d) => own.filter((t) => t.domain === d.id)); const R = groups.map((g) => STEP * Math.sqrt(g.length + 1) + 34);
  const pull = Array.from({ length: n }, () => new Float64Array(n)); for (const t of own) for (const r of t.related || []) { const a = idx.get(t.domain); const b = idx.get(home.get(r)); if (a !== undefined && b !== undefined && a !== b) { pull[a][b] += 1; pull[b][a] += 1; } }
  // the islands: they start on a spiral, linked ones move together, none may touch
  const p = domains.map((_, i) => { const r = 250 * Math.sqrt(i + 0.5); return [Math.cos(i * GOLDEN) * r, Math.sin(i * GOLDEN) * r]; });
  for (let k = 0; k < 500; k++) {
    const heat = 1 - k / 500;
    for (let a = 0; a < n; a++) { let fx = -p[a][0] * 0.012; let fy = -p[a][1] * 0.015; for (let b = 0; b < n; b++) if (pull[a][b]) { const w = Math.min(0.03, pull[a][b] * 0.004); fx += (p[b][0] - p[a][0]) * w; fy += (p[b][1] - p[a][1]) * w; } p[a][0] += fx * heat; p[a][1] += fy * heat; }
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const dx = p[b][0] - p[a][0]; const dy = p[b][1] - p[a][1]; const d = Math.hypot(dx, dy) || 1; const over = R[a] + R[b] + 26 - d; if (over > 0) { const x = (dx / d) * over * 0.5; const y = (dy / d) * over * 0.5; p[a][0] -= x; p[a][1] -= y; p[b][0] += x; p[b][1] += y; } }
  }
  const at = new Map();
  groups.forEach((g, i) => {
    const ids = g.map((t) => t.id); const where = new Map(ids.map((id, k) => [id, k])); const links = new Map(ids.map((id) => [id, []])); for (const t of g) for (const r of t.related || []) if (where.has(r) && r !== t.id) { links.get(t.id).push(r); links.get(r).push(t.id); }
    const seats = ids.map((_, k) => seat(k)); const cost = (id, k) => links.get(id).reduce((s, o) => { const a = seats[k]; const b = seats[where.get(o)]; return s + Math.hypot(a[0] - b[0], a[1] - b[1]); }, 0);
    for (let round = 0; round < 6; round++) { let better = false; for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) { const x = ids[a]; const y = ids[b]; if (!links.get(x).length && !links.get(y).length) continue; const was = cost(x, a) + cost(y, b); where.set(x, b); where.set(y, a); if (cost(x, b) + cost(y, a) < was - 0.01) { ids[a] = y; ids[b] = x; better = true; } else { where.set(x, a); where.set(y, b); } } if (!better) break; }
    ids.forEach((id, k) => at.set(id, [p[i][0] + seats[k][0], p[i][1] + seats[k][1]]));
    topics.filter((t) => t.user && t.domain === domains[i].id).forEach((t, k) => { const [x, y] = seat(ids.length + k); at.set(t.id, [p[i][0] + x, p[i][1] + y]); });
  });
  return { islands: domains.map((d, i) => ({ id: d.id, x: p[i][0], y: p[i][1], r: R[i] })), at };
}
