// Learn: one page with four views. The map is a sky of all topics, Topics is the same as a list, then Cards and Watch.
import { h, fill, plural, toast, pct } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { segmented, iconButton, pill, sheet, choices } from '../../ui/kit.js';
import { pageHead, toolbar } from '../../ui/board.js';
import { barsChart } from '../../ui/charts.js';
import { calm } from '../../ui/glass/quality.js';
import { loadTopics } from '../topics.js';
import { skyView } from '../sky-view.js';

const VIEWS = [['map', 'Map'], ['keywords', 'Topics'], ['cards', 'Cards'], ['watch', 'Watch']];
export const errText = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
/** The head of all four views, with the bar that goes between them. */
export const learnHead = (view, sub, ...actions) => pageHead('Learn', sub, ...actions, segmented({ label: 'What to see', options: VIEWS, value: view, onChange: (v) => { setTimeout(() => { location.hash = `#/gym/learn/${v}`; }, calm.matches ? 0 : 140); } }));
const day = (at, year = false) => new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) });
const go = (t) => { location.hash = `#/gym/learn/keyword/${t.id}`; };
const small = matchMedia('(max-height: 860px)');

/** Any topic at all, or one from the fields you know least. */
async function surprise(mode) { try { const k = await window.api.randomKeyword({ mode }); go(k); } catch (err) { toast(errText(err)); } }

/** Add a topic of your own: find the article, pick the field it belongs to. */
export const addTopic = (domains) => sheet((close) => {
  let field = null; let t = 0; let turn = 0; const list = h('div', { class: 'add-list', 'data-scroll': '' }, h('p', { class: 'muted' }, 'Type a word. The articles come from Wikipedia, so this needs the internet.'));
  const say = (text) => fill(list, h('p', { class: 'muted' }, text));
  const add = async (title, b) => { if (!field) { toast('Choose the field it belongs to first.'); fields.scrollIntoView({ block: 'nearest' }); return; } b.disabled = true; try { const k = await window.api.addKeyword(title, field); close(); location.hash = `#/gym/learn/keyword/${k.id}`; } catch (err) { b.disabled = false; toast(errText(err)); } };
  const show = (rs) => fill(list, rs.map((r) => h('button', { class: 'add-one', type: 'button', onclick: (e) => add(r.title, e.currentTarget) }, h('strong', {}, r.title), r.description ? h('span', { class: 'muted small' }, r.description) : null, icon('plus'))));
  const input = h('input', { type: 'search', placeholder: 'For example Tardigrade', 'aria-label': 'Topic to add', oninput: () => { clearTimeout(t); const mine = ++turn; t = setTimeout(async () => { if (!input.value.trim()) return; try { const rs = await window.api.wikiSearch(input.value); if (mine === turn) { if (rs.length) show(rs); else say('No article has that name.'); } } catch (err) { if (mine === turn) say(`Couldn’t look it up. You may be offline. (${errText(err)})`); } }, 300); } });
  const fields = choices({ label: 'Field', cols: 5, options: domains.map((d) => [d.id, d.label]), onChange: (v) => { field = v; } });
  setTimeout(() => input.focus(), 30);
  return [h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Add a topic'), iconButton('close', 'Close', () => close())), h('h3', {}, 'Its field'), fields, h('div', { class: 'row' }, input, pill('Any article', async () => { say('Drawing one…'); try { show([await window.api.wikiRandom()]); } catch (err) { say(`Couldn’t draw one. You may be offline. (${errText(err)})`); } }, { ic: 'shuffle' })), list];
}, { cls: 'add-topic', label: 'Add a topic' });

// ---- the sky
export async function renderMap(view, params) {
  const d = await loadTopics(); const lit = d.byId.get(params?.get('lit')) || newest(d); const sky = skyView(d, { lit });
  const hue = new Map(d.domains.map((x) => [x.id, x.hue])); const mine = d.mine.length; const weeks = Array.from({ length: 12 }, (_, i) => { const end = Date.now() - (11 - i) * 604800000; return { label: i === 11 ? 'This week' : day(end), value: d.mine.filter((t) => t.mine.first <= end && t.mine.first > end - 604800000).length }; });
  const nextRow = (t) => h('div', { class: 'nx' }, h('button', { type: 'button', class: 'nx-go', onclick: () => sky.flyTo(t), title: 'Show it in the sky' }, h('i', { style: { '--h': hue.get(t.domain) } }), h('span', {}, h('strong', {}, t.term), h('span', { class: 'label' }, t.via ? `next to ${t.via.slice(0, 2).map((v) => v.term).join(' and ')}` : t === d.today ? 'today’s topic' : t.label))), h('a', { class: 'btn small', href: `#/gym/learn/keyword/${t.id}`, 'aria-label': `Explore ${t.term}` }, 'Explore'));
  const nextList = () => { const first = d.today && !d.today.mine ? [d.today] : []; const xs = [...first, ...d.next.filter((t) => t !== d.today)].slice(0, 12); return h('div', { class: 'nx-list', 'data-scroll': '' }, xs.map(nextRow)); };
  const farList = () => { const on = d.domains.filter((x) => x.seen).sort((a, b) => b.seen / b.total - a.seen / a.total); const off = d.domains.filter((x) => !x.seen); const row = (x) => h('button', { type: 'button', class: 'far', onclick: () => sky.island(x), title: 'Show it in the sky' }, h('span', {}, x.label), h('span', { class: 'label' }, `${x.seen} of ${x.total}`), h('i', { class: 'far-bar', style: { '--v': `${Math.max(2, (x.seen / x.total) * 100)}%`, '--h': x.hue } }));
    return [h('div', { class: 'far-list', 'data-scroll': '' }, on.map(row), off.length ? h('details', {}, h('summary', {}, `${off.length} not started`), off.map(row)) : null)]; };
  const cardNext = h('section', { class: 'lg-card ln-next' }); const cardFar = h('section', { class: 'lg-card ln-far' }); const side = h('div', { class: 'ln-side' }); let tab = 'next';
  const drawSide = () => {
    if (small.matches) { const body = tab === 'next' ? nextList() : farList(); fill(cardNext, segmented({ label: 'Beside the sky', options: [['next', 'Next'], ['far', 'How far']], value: tab, onChange: (v) => { tab = v; drawSide(); } }), body); fill(side, cardNext); return; }
    fill(cardNext, h('h2', {}, mine ? 'Next to what you know' : 'Start here'), nextList());
    fill(cardFar, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'How far'), h('span', { class: 'label' }, `${mine} of ${d.topics.length}`)), mine > 3 ? h('div', { class: 'ln-weeks' }, barsChart(weeks, { name: 'New topics', ariaLabel: 'New topics each week, for twelve weeks', labelEvery: 11 })) : null, farList()); fill(side, cardNext, cardFar);
  };
  drawSide(); small.addEventListener('change', drawSide);
  const intro = mine ? null : h('div', { class: 'lg-card sky-first' }, h('h2', {}, `${d.topics.length.toLocaleString('en')} topics. Light your first one.`), h('p', { class: 'muted' }, 'Every point is something to know about. What you explore starts to shine, and shows what’s next to it.'), d.today ? h('a', { class: 'btn primary', href: `#/gym/learn/keyword/${d.today.id}` }, `Start with ${d.today.term}`) : null);
  view.append(h('div', { class: 'page wide fills learn' }, learnHead('map', mine ? `${plural(mine, 'topic')} lit of ${d.topics.length.toLocaleString('en')}` : 'A sky full of things to know', toolbar(iconButton('plus', 'Add a topic', () => addTopic(d.domains)), iconButton('shuffle', 'A topic from a field you know least', () => surprise('comfort')))),
    h('div', { class: 'ln-main' }, h('section', { class: 'ln-sky' }, sky.el, intro), side)));
  return () => { sky.stop(); small.removeEventListener('change', drawSide); };
}
/** The topic you explored a moment ago, once: it lights up when you come back to the sky. */
let shone = null; const newest = (d) => { const t = [...d.mine].sort((a, b) => b.mine.last - a.mine.last)[0]; if (!t || t.id === shone || Date.now() - t.mine.first > 1800000) return null; shone = t.id; return t; };

// ---- all topics
export async function renderTopics(view, params) {
  const [d, learned] = await Promise.all([loadTopics(), window.api.learnedItems().catch(() => [])]); const SHOW = [['next', 'Next'], ['all', 'All'], ['mine', 'Mine'], ['new', 'Not started']];
  let show = SHOW.some(([v]) => v === params?.get('show')) ? params.get('show') : d.mine.length ? 'next' : 'all'; let field = params?.get('d') || ''; let shown = 0; let xs = [];
  const find = h('input', { type: 'search', placeholder: `Find one of ${d.topics.length.toLocaleString('en')} topics`, 'aria-label': 'Find a topic', oninput: () => { if (find.value && show !== 'all') { show = 'all'; bar.set('all'); } draw(); } });
  const side = h('div', { class: 'tp-fields', 'data-scroll': '', role: 'group', 'aria-label': 'Fields' }); const grid = h('div', { class: 'tp-grid', 'data-scroll': '' }); const end = h('div', { class: 'tp-end' });
  const state = (t) => (t.mine ? (t.mine.sessions ? h('span', { class: 'tp-state full' }, icon('check'), `Quiz ${pct(t.mine.quiz)}`) : h('span', { class: 'tp-state' }, 'Looked at')) : null);
  const card = (t, note) => h('a', { class: `tp ${t.mine ? 'lit' : ''}`, href: `#/gym/learn/keyword/${t.id}` }, h('strong', {}, t.term), h('span', { class: 'label' }, t.via && !t.mine ? `Next to ${t.via.slice(0, 2).map((v) => v.term).join(' and ')}` : `${t.label}${t.user ? ', added by you' : ''}`), note ? h('span', { class: 'tp-note' }, note) : t.links.length && !t.via && !t.mine ? h('span', { class: 'tp-note muted' }, `Leads to ${t.links.slice(0, 3).map((l) => l.term).join(', ')}`) : null, state(t) || h('span', { class: 'tp-level', role: 'img', 'aria-label': `Level ${t.level} of 5` }, Array.from({ length: 5 }, (_, i) => h('i', { class: i < t.level ? 'on' : null }))));
  const more = () => { const part = xs.slice(shown, shown + 60); shown += part.length; end.before(...part.map((x) => x.head ? h('h3', { class: 'tp-month' }, x.head) : x.video ? h('div', { class: 'tp lit' }, h('strong', {}, x.video.title), h('span', { class: 'label' }, `Video, ${x.video.channel || 'saved'}`), x.video.note ? h('span', { class: 'tp-note' }, x.video.note) : null, h('span', { class: 'tp-state' }, icon('play'), 'Watched')) : card(x.t || x, x.note))); };
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && shown < xs.length) more(); }, { root: grid, rootMargin: '400px' }); io.observe(end);
  /** What you know, newest first, by month, with your own words where you left some. */
  function journal() {
    const notes = new Map(learned.filter((l) => l.kind === 'video' && l.keywordId && l.note).map((l) => [l.keywordId, l.note])); const rows = [...d.mine.map((t) => ({ at: t.mine.first, t, note: notes.get(t.id) })), ...learned.filter((l) => l.kind === 'video').map((l) => ({ at: l.at, video: l }))].filter((r) => !field || r.t?.domain === field || d.byId.get(r.video?.keywordId)?.domain === field).sort((a, b) => b.at - a.at);
    const out = []; let month = ''; for (const r of rows) { const m = new Date(r.at).toLocaleDateString('en', { month: 'long', year: 'numeric' }); if (m !== month) { month = m; out.push({ head: m }); } out.push(r); } return out;
  }
  async function draw() {
    const q = find.value.trim(); const fit = (t) => !field || t.domain === field; let found = null;
    if (q) { const ids = await window.api.searchKeywords(q, { domain: field || null, limit: 100 }); if (find.value.trim() !== q) return; found = ids.map((k) => d.byId.get(k.id)).filter(Boolean); }
    xs = found || (show === 'mine' ? journal() : show === 'next' ? further(d.next.filter(fit), d.topics.filter((t) => fit(t) && !t.mine && !t.via)) : d.topics.filter((t) => fit(t) && (show === 'all' || !t.mine))); if (!q && show === 'all' && field === '') xs = mixed(xs);
    fill(grid, end); shown = 0; grid.scrollTop = 0;
    if (xs.length) more(); else end.before(h('div', { class: 'tp-none' }, h('p', { class: 'muted' }, q ? 'No topic has that name. You can add it.' : show === 'mine' ? 'Nothing of your own here yet. What you explore collects here, with your quiz results and your notes.' : 'Nothing next to what you know here. Look at all of them.'), q ? pill('Add a topic', () => addTopic(d.domains), { ic: 'plus' }) : pill('Show all', () => { show = 'all'; bar.set('all'); draw(); })));
    if (!calm.matches) [...grid.querySelectorAll('.tp')].slice(0, 18).forEach((x, i) => x.animate([{ translate: '0 12px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 260, delay: i * 14, easing: 'cubic-bezier(.2, 1.12, .32, 1)', fill: 'backwards' }));
  }
  /** Not A to Z: one from each field in turn, so the first screen isn't all architecture. */
  const further = (near, far) => (near.length > 40 || !far.length ? near : [...near, { head: 'Further away' }, ...mixed(far).slice(0, 60)]);
  const mixed = (ts) => { const by = d.domains.map((x) => ts.filter((t) => t.domain === x.id)); const out = []; for (let i = 0; out.length < ts.length; i++) for (const g of by) if (g[i]) out.push(g[i]); return out; };
  const drawSide = () => { const one = (id, label, seen, total) => h('button', { type: 'button', class: 'far', 'aria-pressed': String(field === id), onclick: () => { field = field === id ? '' : id; side.querySelectorAll('.far').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === field))); draw(); }, 'data-id': id }, h('span', {}, label), h('span', { class: 'label' }, `${seen} of ${total}`), h('i', { class: 'far-bar', style: { '--v': `${seen ? Math.max(2, (seen / total) * 100) : 0}%` } })); fill(side, one('', 'All fields', d.mine.length, d.topics.length), [...d.domains].sort((a, b) => b.seen - a.seen || a.label.localeCompare(b.label)).map((x) => one(x.id, x.label, x.seen, x.total))); };
  const bar = segmented({ label: 'Which topics', options: d.mine.length ? SHOW : SHOW.slice(1), value: show, onChange: (v) => { show = v; find.value = ''; draw(); } });
  drawSide(); view.append(h('div', { class: 'page wide fills learn' }, learnHead('keywords', `${d.mine.length} explored of ${d.topics.length.toLocaleString('en')}`, toolbar(iconButton('plus', 'Add a topic', () => addTopic(d.domains)), iconButton('shuffle', 'A topic from a field you know least', () => surprise('comfort')))),
    h('div', { class: 'ln-topics' }, h('section', { class: 'lg-card tp-side' }, h('h2', {}, 'Fields'), side), h('section', { class: 'lg-card tp-main' }, h('header', { class: 'row' }, bar, h('span', { class: 'grow' }), find), grid)))); draw();
  return () => io.disconnect();
}
