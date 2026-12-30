// The flow picture: how many applications went where. Width is number, left is the start, right is how it ended.
import { h, plural } from '../ui/dom.js';
import { svg, fit } from '../ui/charts.js';
import { stageName } from '../../shared/work.js';

const COL = { applied: 0, screening: 1, interview: 2, offer: 3 }; const LAST = ['accepted', 'waiting', 'withdrew', 'rejected', 'silent'];
export const nodeName = (id) => (id === 'waiting' ? 'Still open' : stageName(id));

/** Where every box and band goes. Pure, so a test can check that nothing gets lost. */
export function layoutFlow(flows, W, H, { box = 12, gap = 16, top = 6, side = 118 } = {}) {
  const nodes = new Map(); const node = (id) => { if (!nodes.has(id)) nodes.set(id, { id, in: 0, out: 0 }); return nodes.get(id); };
  for (const f of flows) { node(f.from).out += f.n; node(f.to).in += f.n; }
  const main = ['applied', 'screening', 'interview', 'offer'].filter((id) => nodes.has(id)); const ends = LAST.filter((id) => nodes.has(id)); const cols = main.length; // a stage nobody reached takes no room
  const place = new Map(main.map((id, i) => [id, i])); const total = Math.max(1, nodes.get('applied')?.out || 0); const x = (c) => (c * (W - side - box)) / Math.max(1, cols);
  const scale = Math.max(0.0001, (H - top * 2 - gap * Math.max(0, ends.length - 1)) / total); const thick = (n) => Math.max(1.5, n * scale); // ends decide: they're the tallest column
  for (const id of main) Object.assign(node(id), { x: x(place.get(id)), y: top, h: thick(Math.max(node(id).in, node(id).out)) });
  const need = ends.reduce((a, id) => a + thick(node(id).in), 0) + gap * Math.max(0, ends.length - 1); let y = top + Math.max(0, (H - top * 2 - need) / 2); for (const id of ends) { Object.assign(node(id), { x: W - side - box, y, h: thick(node(id).in) }); y += node(id).h + gap; }
  const order = (id) => (id in COL ? place.get(id) : 10 + LAST.indexOf(id)); const outAt = new Map(); const inAt = new Map(); const bands = [];
  // the furthest stages leave from the top, the endings below them
  for (const f of [...flows].sort((a, b) => order(a.from) - order(b.from) || (a.to in COL ? -order(a.to) + 5 : order(a.to)) - (b.to in COL ? -order(b.to) + 5 : order(b.to)))) {
    const a = nodes.get(f.from); const b = nodes.get(f.to); const w = thick(f.n); const y0 = outAt.get(f.from) ?? a.y; outAt.set(f.from, y0 + w); bands.push({ ...f, w, x0: a.x + box, y0: y0 + w / 2, x1: b.x });
  }
  for (const b of [...bands].sort((p, q) => p.y0 - q.y0)) { const y1 = inAt.get(b.to) ?? nodes.get(b.to).y; inAt.set(b.to, y1 + b.w); b.y1 = y1 + b.w / 2; }
  return { nodes: [...nodes.values()].map((n) => ({ ...n, w: box, n: Math.max(n.in, n.out) })), bands };
}

export function flowChart(flows, total) {
  const say = flows.map((f) => `${nodeName(f.from)} to ${nodeName(f.to).toLowerCase()}: ${f.n}`).join('. ');
  return h('div', { class: 'flow-box' }, fit((W, H) => {
    const narrow = W < 560; const { nodes, bands } = layoutFlow(flows, W, H, { side: narrow ? 92 : 124 }); const tip = h('div', { class: 'flow-tip small', role: 'status' });
    const show = (text) => { tip.textContent = text; }; const share = (n) => `${plural(n, 'application')}, ${Math.round((n / Math.max(1, total)) * 100)}% of all`;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg flow', role: 'img', 'aria-label': `Where your applications went. ${say}.` },
      bands.map((b) => { const m = (b.x0 + b.x1) / 2; const p = svg('path', { d: `M${b.x0},${b.y0}C${m},${b.y0} ${m},${b.y1} ${b.x1},${b.y1}`, 'stroke-width': b.w, class: `band to-${b.to}` }); p.addEventListener('pointerenter', () => show(`${nodeName(b.from)} → ${nodeName(b.to)}: ${share(b.n)}`)); p.addEventListener('pointerleave', () => show('')); return p; }),
      nodes.map((n) => { const last = !(n.id in COL); const tall = n.h > 34; const g = svg('g', {}, svg('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: Math.min(4, n.h / 2), class: `node n-${n.id}` }), svg('text', { x: n.x + n.w + 7, y: last ? n.y + n.h / 2 + 4.5 : n.y + (tall ? 18 : n.h / 2 + 5), class: 'name' }, svg('tspan', { class: 'num' }, `${n.n} `), svg('tspan', {}, nodeName(n.id)))); g.addEventListener('pointerenter', () => show(`${nodeName(n.id)}: ${share(n.n)}`)); g.addEventListener('pointerleave', () => show('')); return g; }));
    return h('div', { class: 'chart' }, s, tip);
  }, { min: 150 }), h('table', { class: 'only-read' }, h('caption', {}, 'Where your applications went'), h('tbody', {}, flows.map((f) => h('tr', {}, h('td', {}, nodeName(f.from)), h('td', {}, nodeName(f.to)), h('td', {}, String(f.n)))))));
}
