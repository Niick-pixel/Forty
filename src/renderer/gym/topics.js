// All topics in one shape, for the sky, the list of topics and Home.
import { skyOf } from '../../shared/sky.js';

let places = null; // worked out once: it depends only on the bank, and your own topics move nothing
export async function loadTopics() {
  const d = await window.api.keywordSky();
  const topics = d.topics.map(([id, term, dom, level, , user]) => ({ id, term, domain: d.domains[dom].id, label: d.domains[dom].label, level, user: Boolean(user), links: [], mine: d.mine[id] || null }));
  d.topics.forEach(([, , , , rel], i) => { for (const r of rel) { if (r === i) continue; const a = topics[i]; const b = topics[r]; if (!a.links.includes(b)) a.links.push(b); if (!b.links.includes(a)) b.links.push(a); } });
  const byId = new Map(topics.map((t) => [t.id, t]));
  // one step from what you know: the more links lead there, the earlier it comes
  const next = topics.filter((t) => !t.mine && t.links.some((l) => l.mine)).map((t) => { t.via = t.links.filter((l) => l.mine); return t; }).sort((a, b) => b.via.length - a.via.length || Math.max(...b.via.map((v) => v.mine.last)) - Math.max(...a.via.map((v) => v.mine.last)) || a.term.localeCompare(b.term));
  const domains = d.domains.map((x) => { const all = topics.filter((t) => t.domain === x.id); return { ...x, total: all.length, seen: all.filter((t) => t.mine).length }; });
  const key = topics.length; if (places?.key !== key) places = { key, sky: skyOf(d.domains, d.topics.map(([id, , dom, , rel, user]) => ({ id, domain: d.domains[dom].id, related: rel.map((r) => d.topics[r][0]), user: Boolean(user) }))) };
  for (const t of topics) [t.x, t.y] = places.sky.at.get(t.id); for (const x of domains) Object.assign(x, places.sky.islands.find((i) => i.id === x.id));
  return { topics, byId, domains, next, today: byId.get(d.today) || null, mine: topics.filter((t) => t.mine).sort((a, b) => b.mine.first - a.mine.first) };
}
