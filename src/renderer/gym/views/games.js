// Games: shelves first, then every game with ways to narrow them down.
import { h, fill, toast, plural, pct } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { sheet, segmented, choices, iconButton, pill } from '../../ui/kit.js';
import { pageHead, toolbar } from '../../ui/board.js';
import { shelf } from '../../ui/pages.js';
import { ALL, GAMES, byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { state } from '../../state.js';
import { RETIRED } from '../../../shared/retired.js';
import { putAway } from '../away.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { LENGTHS, MOODS, matches, lengthOf, minutesOf, recentGames } from '../../../shared/browse.js';
import { makeRng, localDateKey } from '../../../shared/rng.js';

const VIEWS = [['', 'For you'], ['all', 'All'], ['fav', 'Favourites'], ['new', 'Never played'], ['away', 'Put away']]; const SORTS = [['played', 'Most played'], ['last', 'Played last'], ['az', 'A to Z'], ['skill', 'By skill']];
const chosen = { q: '', skill: '', length: '', mood: '', view: '', sort: 'played' }; // kept while the app is open
const tatham = (m) => m.id.startsWith('tatham-');
export const ago = (at) => { const d = Math.floor((new Date().setHours(23, 59, 59, 999) - at) / 86400000); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : new Date(at).toLocaleDateString('en', { month: 'long', ...(d > 300 && { year: 'numeric' }) }); };

/** The same inside a sentence. */
const on = (at) => { const t = ago(at); return /^[A-Z]/.test(t) ? `in ${t}` : t; };

/** A game: its picture, its name, one line. */
export function gameTile({ meta }, { line = null, fav = null, bring = null } = {}) {
  return h('div', { class: `gt ${bring ? 'away' : ''}`, 'data-game': meta.id }, h('a', { href: `#/gym/play/${meta.id}`, title: meta.blurb }, h('span', { class: 'gt-pic' }, gameCover(meta)), h('strong', {}, meta.name), h('span', { class: 'label' }, line || `${SKILL_LABELS[meta.skills[0]]}, ${minutesOf(meta).toLowerCase().replace('about ', '')}`)),
    bring ? h('button', { class: 'btn small bring', type: 'button', 'aria-label': `Bring back ${meta.name}`, onclick: () => bring(meta.id) }, 'Bring back') : fav ? h('button', { class: 'icon-btn fav', type: 'button', 'aria-pressed': String(fav.has(meta.id)), 'aria-label': `${meta.name}: favourite`, title: fav.has(meta.id) ? 'Take it out of your favourites' : 'Add it to your favourites', onclick: () => fav.turn(meta.id) }, icon('heart')) : null);
}

export async function renderGames(view) {
  const [rec, sum] = await Promise.all([window.api.gymRecords(), window.api.statsSummary()]); const by = new Map(); for (const r of rec.rounds) { const x = by.get(r.gameId) || { n: 0, at: 0, last: null }; x.n += 1; if (r.at >= x.at) { x.at = r.at; x.last = r; } by.set(r.gameId, x); }
  const low = SKILLS.map((k) => ({ k, r: sum.ratings[k].n ? sum.ratings[k].r : 1201, n: sum.ratings[k].n })).sort((a, b) => a.r - b.r); const any = rec.rounds.length > 0; const rng = makeRng(`shelf:${localDateKey()}`);
  let favs = new Set(state.settings.favourites || []); const fav = { has: (id) => favs.has(id), async turn(id) { const next = new Set(favs); if (!next.delete(id)) next.add(id); try { state.settings = await window.api.setSettings({ favourites: [...next] }); } catch (err) { toast(`Couldn’t save that: ${err.message}`); return; } favs = new Set(state.settings.favourites); page.querySelectorAll(`[data-game="${id}"] .fav`).forEach((b) => b.setAttribute('aria-pressed', String(favs.has(id)))); if (chosen.view === 'fav') draw(true); } };
  const page = h('div', { class: 'page wide fills gm' }); const body = h('div', { class: 'gm-body' }); const count = h('span', { class: 'label', role: 'status' }); const box = shelf({ minW: 214, height: 216, gap: 16, label: 'Games' });
  const lineOf = (m) => { const x = by.get(m.id); return x ? `${pct(x.last.accuracy)}, ${ago(x.at)}` : null; };

  // ---- for you
  function pickOne() {
    const old = GAMES.filter((g) => by.has(g.meta.id) && Date.now() - by.get(g.meta.id).at > 21 * 86400000 && by.get(g.meta.id).n >= 2); const weak = GAMES.filter((g) => g.meta.skills[0] === low[0].k); const loved = GAMES.filter((g) => favs.has(g.meta.id) && Date.now() - (by.get(g.meta.id)?.at || 0) > 10 * 86400000);
    const way = rng.pick([loved, weak, old].filter((x) => x.length)); const g = way ? rng.pick(way) : rng.pick(GAMES); const x = by.get(g.meta.id); const skill = SKILL_LABELS[g.meta.skills[0]];
    return { g, why: way === weak ? `${skill} is your lowest rating, ${Math.round(low[0].r)}. ${x ? `You last played this ${on(x.at)}.` : 'You haven’t tried this one yet.'}` : way === loved ? `One of your favourites. ${x ? `The last time was ${on(x.at)}.` : 'And you haven’t played it yet.'}` : `You’ve played it ${plural(x.n, 'time')}. The last time was ${on(x.at)}.` };
  }
  const strip = (title, list, line = null, tabs = null) => { const row = h('div', { class: 'gm-strip', 'data-scroll': '', onwheel: (e) => { const el = e.currentTarget; if (el.scrollWidth <= el.clientWidth + 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); e.stopPropagation(); const w = el.firstChild.offsetWidth + 16; el.scrollTo({ left: Math.round((el.scrollLeft + Math.sign(e.deltaY) * w * 2) / w) * w, behavior: 'smooth' }); } }, list.map((g) => gameTile(g, { fav, line: line?.(g.meta) || null })));
    const by1 = (d) => row.scrollBy({ left: d * row.clientWidth * 0.8, behavior: 'smooth' }); return h('section', { class: 'lg-card gm-shelf' }, h('header', { class: 'row' }, tabs ? h('div', { class: 'grow' }, tabs) : h('h2', { class: 'grow' }, title), iconButton('left', `${title}: back`, () => by1(-1), { class: 'icon-btn mini' }), iconButton('right', `${title}: more`, () => by1(1), { class: 'icon-btn mini' })), row); };
  function forYou() {
    const recent = recentGames(rec.rounds, 4).map(byId).filter((g) => g && GAMES.includes(g)); const { g, why } = any ? pickOne() : { g: byId(low[0].k === 'logic' ? 'shikaku' : 'twenty48') || GAMES[0], why: 'A good one to begin with. The rules fit in two lines.' }; const x = by.get(g.meta.id); const best = sum.bests[g.meta.id];
    const feature = h('section', { class: 'lg-card gm-feature' }, h('a', { class: 'gm-big', href: `#/gym/play/${g.meta.id}`, 'aria-label': `Open ${g.meta.name}` }, gameCover(g.meta, false, true)), h('div', { class: 'gm-why' }, h('span', { class: 'label' }, any ? 'For you today' : 'Start here'), h('h2', {}, g.meta.name), h('p', {}, g.meta.blurb), h('p', { class: 'muted' }, why), h('p', { class: 'label' }, [SKILL_LABELS[g.meta.skills[0]], minutesOf(g.meta).toLowerCase(), best ? `best ${pct(best.accuracy)}` : null].filter(Boolean).join(', ')), h('div', { class: 'row' }, h('a', { class: 'btn primary big-btn', href: `#/gym/play/${g.meta.id}` }, icon('play'), x ? 'Play it' : 'Try it'), h('a', { class: 'btn', href: `#/gym/train/skill/${g.meta.skills[0]}` }, 'More like it'))));
    const nine = SKILLS.map((k) => GAMES.filter((y) => y.meta.skills[0] === k && !by.has(y.meta.id))[0]).filter(Boolean); const next = h('section', { class: 'lg-card gm-on' }, h('h2', {}, recent.length > 3 ? 'Again' : recent.length ? 'Again, or new' : 'One for each skill'), h('div', { class: 'gm-four' }, (recent.length ? [...recent, ...nine.filter((y) => y !== g)] : nine).slice(0, 4).map((y) => gameTile(y, { line: lineOf(y.meta) || (recent.length ? 'New to you' : null) }))));
    const weak = low.slice(0, 2).flatMap(({ k }) => GAMES.filter((y) => y.meta.skills[0] === k && y !== g)); const fresh = rng.shuffle(GAMES.filter((y) => !by.has(y.meta.id) && y !== g)); const loved = GAMES.filter((y) => favs.has(y.meta.id)); const short = rng.shuffle(GAMES.filter((y) => lengthOf(y.meta) === 'quick'));
    const rows = any ? [['weak', `For ${SKILL_LABELS[low[0].k].toLowerCase()} and ${SKILL_LABELS[low[1].k].toLowerCase()}`, rng.shuffle(weak)], loved.length > 2 ? ['fav', 'Your favourites', loved] : null, fresh.length > 2 ? ['new', 'New to you', fresh] : null, ['short', 'Under two minutes', short]] : [['nine', 'Nine skills, one game each', nine], ['short', 'Under two minutes', short], ['long', 'To get lost in', rng.shuffle(GAMES.filter((y) => lengthOf(y.meta) === 'long'))]];
    const list = rows.filter((r) => r && r[2].length); const fixed = innerHeight > 1150 ? list.shift() : null; let at = 0; const low2 = h('div', { class: 'gm-shelves' }); // tall windows: the first shelf stays, the second one has the tabs
    const tabs = list.length > 1 ? segmented({ label: 'Shelves', options: list.map((r, i) => [i, r[1]]), value: 0, onChange: (v) => { at = Number(v); paint(); } }) : null; const paint = () => fill(low2, fixed ? strip(fixed[1], fixed[2], lineOf) : null, strip(list[at][1], list[at][2], lineOf, tabs)); paint();
    return [h('div', { class: 'gm-top' }, feature, next), low2];
  }

  // ---- all of them
  function draw(keep = false) {
    const f = [chosen.skill, chosen.length, chosen.mood].filter(Boolean).length; filter.classList.toggle('lit', f > 0); filter.lastChild.textContent = f ? `Filter, ${f}` : 'Filter'; const plain = chosen.view === '' && !chosen.q.trim() && !f; sorter.hidden = plain; clearBtn.hidden = !f && !chosen.q.trim();
    if (plain) { box.stop(); count.textContent = plural(GAMES.length, 'game'); fill(body, forYou()); page.classList.add('you'); return; } page.classList.remove('you');
    const away = chosen.view === 'away'; const list = (away ? ALL.filter((g) => !GAMES.includes(g)) : chosen.view === 'fav' ? ALL : GAMES).filter((g) => matches(g.meta, { q: chosen.q, skill: chosen.skill === 'tatham' ? '' : chosen.skill, length: chosen.length, mood: chosen.mood }) && (chosen.skill !== 'tatham' || tatham(g.meta)) && (chosen.view !== 'fav' || favs.has(g.meta.id)) && (chosen.view !== 'new' || !by.has(g.meta.id)));
    const n = (g) => by.get(g.meta.id); const sorts = { played: (a, b) => (n(b)?.n || 0) - (n(a)?.n || 0), last: (a, b) => (n(b)?.at || 0) - (n(a)?.at || 0), az: (a, b) => a.meta.name.localeCompare(b.meta.name), skill: (a, b) => SKILLS.indexOf(a.meta.skills[0]) - SKILLS.indexOf(b.meta.skills[0]) }; list.sort(sorts[chosen.sort]);
    count.textContent = away ? `${list.length} put away` : `${list.length} of ${GAMES.length} games`;
    if (!list.length) { fill(body, h('div', { class: 'lg-card gm-none' }, h('h2', {}, chosen.view === 'fav' && !favs.size ? 'No favourites yet' : away ? 'Nothing is put away' : 'No game fits all of that'), h('p', { class: 'muted' }, chosen.view === 'fav' && !favs.size ? 'The heart on a game puts it here.' : away ? 'A game you don’t want can go here, from its own page. It keeps its rounds.' : 'Take one thing away and there will be some.'), pill('Show all games', () => { clearAll(); chosen.view = 'all'; bar.set('all'); draw(); }))); return; }
    if (box.el.parentElement !== body) fill(body, box.el); box.show(list, (g) => gameTile(g, away ? { line: RETIRED[g.meta.id] || 'You put it away', bring: async (id) => { if (await putAway(id, false)) draw(true); } } : { fav, line: lineOf(g.meta) }), { keep });
  }
  const clearAll = () => { Object.assign(chosen, { q: '', skill: '', length: '', mood: '' }); find.value = ''; }; const leave = () => { if (chosen.view === '') { chosen.view = 'all'; bar.set('all'); } };
  const find = h('input', { type: 'search', value: chosen.q, placeholder: 'Find a game', 'aria-label': 'Find a game', oninput: () => { chosen.q = find.value; if (chosen.q.trim()) leave(); draw(); } });
  const filterSheet = () => sheet((close) => { const one = (key, label, options, cols) => h('div', {}, h('h3', {}, label), choices({ label, cols, clear: true, options, value: chosen[key] || null, onChange: (v) => { chosen[key] = v || ''; leave(); draw(); } })); return [h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Filter'), iconButton('close', 'Close', () => close())), one('skill', 'Skill', [...SKILLS.map((k) => [k, SKILL_LABELS[k]]), ['tatham', 'Simon Tatham’s puzzles']], 5), one('length', 'How long', LENGTHS.map(([v, t]) => [v, t]), 3), one('mood', 'In the mood for', MOODS, 4), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, 'Show them'), pill('Clear all', () => { clearAll(); draw(); close(); }))]; }, { cls: 'gm-filter', label: 'Filter games' });
  const filter = pill('Filter', filterSheet, { ic: 'sliders' }); const clearBtn = pill('Clear', () => { clearAll(); draw(); }, { ic: 'close' });
  const sorter = h('select', { 'aria-label': 'Order', onchange: (e) => { chosen.sort = e.target.value; draw(); } }, SORTS.map(([v, t]) => h('option', { value: v, selected: v === chosen.sort || null }, t)));
  const bar = segmented({ label: 'Which games', options: VIEWS.filter(([v]) => v !== 'away' || GAMES.length < ALL.length), value: chosen.view, onChange: (v) => { chosen.view = v; if (v === '') clearAll(); draw(); } });
  fill(page, pageHead('Games', count, toolbar(filter, clearBtn), sorter, find, bar), body); view.append(page); draw(); let size = innerHeight > 1150; const again = () => { if ((innerHeight > 1150) !== size) { size = !size; draw(true); } }; addEventListener('resize', again);
  return () => { box.stop(); removeEventListener('resize', again); };
}
