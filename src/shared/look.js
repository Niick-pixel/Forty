// How the app looks and what is where: checked here, so an odd settings file can't break the screen.
import { HEX } from './colour.js';

export const BACKDROPS = [['forty', 'Forty'], ['colour', 'One colour'], ['plain', 'Plain']];
export const TYPES = [['forty', 'Forty'], ['system', 'System'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Mono']];
export const LOOK = { accentLife: '', accentGym: '', accentWork: '', backdrop: 'forty', clarity: 85, radius: 100, space: 100, size: 100, type: 'forty' };
const RANGE = { clarity: [0, 100], radius: [20, 160], space: [60, 160], size: [85, 125] };
export const NAV = { life: ['today', 'plan', 'habits', 'body', 'meds', 'notes', 'year', 'focus'], gym: ['home', 'train', 'games', 'chess', 'learn', 'stats'], work: ['jobs', 'interviews', 'results'] };
export const ALWAYS = ['today', 'train', 'jobs']; // can be moved, not taken out of the bar
/** Pages you can switch on in Settings. Until you do, nothing in Life leads to them. */
export const OPTIONAL = ['year', 'focus'];
const NOW = { week: 'plan', calendar: 'plan', maps: 'notes', projects: 'year', cards: 'today', me: 'body', home: 'today', todo: 'plan', review: 'learn' }; // pages that became part of another one
const HOST = { maps: 'notes', projects: 'year', cards: 'today', home: 'today', todo: 'plan' }; // these only move in: where the page they joined is in the list, it stays there
const BEFORE = ['home', 'todo', 'week', 'cards']; // a list with one of these is from before 4.1
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export function cleanLook(v, base = LOOK) {
  const x = obj(v); const out = { ...LOOK, ...base };
  for (const k of ['accentLife', 'accentGym', 'accentWork']) if (x[k] === '' || HEX.test(x[k])) out[k] = x[k].toLowerCase();
  for (const b of [x.backdrop, out.backdrop, LOOK.backdrop]) if (BACKDROPS.some(([id]) => id === b)) { out.backdrop = b; break; } // Rings, Aurora and Still are gone since 2.6
  if (TYPES.some(([id]) => id === x.type)) out.type = x.type;
  for (const [k, [lo, hi]] of Object.entries(RANGE)) if (Number.isFinite(x[k])) out[k] = Math.min(hi, Math.max(lo, Math.round(x[k])));
  return out;
}

/** { life: [{ id, off }], gym: [...] } with every page exactly once; new pages turn up at their own place. */
export function cleanNav(v) {
  const out = {};
  for (const [space, ids] of Object.entries(NAV)) {
    const seen = new Map(); const had = Array.isArray(obj(v)[space]) ? v[space] : []; const list = []; const old = space === 'life' && had.some((x) => BEFORE.includes(x?.id));
    for (const n of had) {
      const id = !ids.includes(n?.id) && NOW[n?.id] && !(HOST[n.id] && had.some((x) => x?.id === HOST[n.id])) ? NOW[n.id] : n?.id; if (!ids.includes(id)) continue;
      if (!seen.has(id)) { seen.set(id, { id, off: Boolean(n.off) && !ALWAYS.includes(id) }); list.push(seen.get(id)); } else if (id !== n.id && !n.off) seen.get(id).off = false; // one of the two was in the bar, so it stays
    }
    ids.forEach((id, i) => { if (!seen.has(id)) list.splice(i, 0, { id, off: space === 'life' && OPTIONAL.includes(id) }); });
    if (old) { for (const n of list) if (OPTIONAL.includes(n.id)) n.off = true; if (had.some((x) => x?.id === 'todo' && !x.off)) list.find((n) => n.id === 'plan').off = false; } // 4.1 took Goals and Focus out of the bar, once
    out[space] = list;
  }
  return out;
}

/** All six pages in their usual order. Mind keeps its own. */
export const fullNav = (nav) => ({ ...cleanNav(nav), life: NAV.life.map((id) => ({ id, off: OPTIONAL.includes(id) })) });

export const COLS = 20;
/** Cards are placed in sixtieths, so thirds, quarters and fifths of a page all come out even. Widths are saved in twentieths, thirds of one included: older versions just round them. */
export const FINE = 60;
export const fine = (w) => Math.round(w * 3);
const third = (w) => Math.round(w * 3) / 3;
/** A list of cards: [{ id, w, h, under? }]. w in twentieths of the page, h in rows; h 0 fits the content. under: the cards stacked below this one, which take its place one at a time. */
export function cleanBoard(v) {
  if (!Array.isArray(v)) return null;
  const seen = new Set(); const known = (id) => typeof id === 'string' && /^[a-z0-9-]{1,30}$/.test(id) && !seen.has(id) && seen.add(id);
  const list = v.filter((c) => known(c?.id)).slice(0, 40);
  return list.map((c) => { const under = (Array.isArray(c.under) ? c.under : []).filter(known).slice(0, 12); return { id: c.id, w: Math.min(COLS, Math.max(4, third(Number(c.w)) || 5)), h: Math.min(40, Math.max(0, Math.round(Number(c.h)) || 0)), ...(under.length && { under }) }; });
}
/** Every card in the place of a card: the one on top first. */
export const stackOf = (c) => [c.id, ...(c.under || [])];
/** Only the cards that exist here. When the top one doesn't, the next one takes its place. */
export const knownCards = (list, known) => list.map((c) => { const [id, ...under] = stackOf(c).filter(known); return id ? { id, w: c.w, h: c.h, ...(under.length && { under }) } : null; }).filter(Boolean);
/** Takes one card off the page, out of its stack too. */
export const dropCard = (list, id) => knownCards(list, (x) => x !== id);
/** Puts a card, with everything below it, under another one. */
export function stackCard(list, id, onto, at = Infinity) {
  const c = list.find((x) => x.id === id); if (!c || id === onto || !list.some((x) => x.id === onto)) return list;
  return list.filter((x) => x.id !== id).map((x) => (x.id === onto ? { ...x, under: (x.under || []).toSpliced(at, 0, ...stackOf(c)) } : x));
}
/** Takes a card out of its stack, onto the page right after it. */
export function unstackCard(list, id, size) {
  const i = list.findIndex((c) => c.under && stackOf(c).includes(id)); if (i < 0) return list;
  const rest = dropCard(list, id); rest.splice(i + 1, 0, { id, w: size.w, h: size.h }); return rest;
}
/**
 * One page, always: while the cards don't fit, the last one goes under another. fits(list) tells; stay(id): never goes
 * under; host(id): may have cards below it; best(id, hosts): where it goes.
 */
export function onePage(list, { fits, stay, host, best }) {
  let now = list; const own = new Map(list.map((c) => [c.id, c.under?.length || 0])); // the last one goes first, so it's put before the ones already there
  while (now.length > 1 && !fits(now)) {
    const c = [...now].reverse().find((x) => !stay(x.id) && now.some((y) => y !== x && host(y.id))); if (!c) break;
    const to = best(c.id, now.filter((y) => y !== c && host(y.id))); now = stackCard(now, c.id, to, own.get(to));
  }
  return now;
}
/** Home: four low cards, then your day beside the three that matter and your habits, then five of the week. 24 rows, so nothing is stretched. */
export const TODAY = [['meds', 5, 3], ['water', 5, 3], ['hero', 5, 3], ['feel', 5, 3], ['plan', 40 / 3, 12], ['three', 20 / 3, 5, ['week3']], ['habits', 20 / 3, 7, ['trend', 'streaks']], ['dates', 4, 9], ['week', 4, 9, ['score', 'heat']], ['move', 4, 9], ['line', 4, 9, ['memory']], ['count', 4, 9, ['reading']]].map(([id, w, h, under]) => ({ id, w, h, ...(under && { under }) }));
export const BOARDS = ['life-home', /* until 4.0; kept, not shown */ 'life-today', 'life-habits', 'life-body', 'life-calendar', 'life-year', 'gym-home', 'gym-stats', 'work-results'];
const ONE = { sleepline: 'over', mood: 'over', energy: 'over', waterline: 'over', moveline: 'over', affects: 'goes' }; // cards of Body that became one in 4.1
const joined = (b) => (Array.isArray(b) ? b.filter((c) => c?.id !== 'feel').map((c) => (ONE[c?.id] ? { ...c, id: ONE[c.id], w: Math.max(10, Number(c.w) || 0) } : c)) : b);
export function cleanBoards(v) {
  const out = {};
  for (const id of BOARDS) { const b = cleanBoard(id === 'life-body' ? joined(obj(v)[id]) : obj(v)[id]); if (b) out[id] = b; }
  return out;
}

/** Saved setups: a name plus everything above. */
export function cleanSetups(v, themes) {
  return (Array.isArray(v) ? v : []).filter((s) => s && typeof s.name === 'string' && s.name.trim()).slice(0, 12).map((s) => ({
    name: s.name.trim().slice(0, 40), theme: themes.includes(s.theme) ? s.theme : 'night', look: cleanLook(s.look), nav: cleanNav(s.nav), boards: cleanBoards(s.boards),
  }));
}

/** Moves or resizes one card and returns a new list. */
export const moveCard = (list, id, to) => { const c = list.find((x) => x.id === id); if (!c) return list; const rest = list.filter((x) => x.id !== id); rest.splice(Math.max(0, Math.min(rest.length, to)), 0, c); return rest; };
export const sizeCard = (list, id, patch) => cleanBoard(list.map((c) => (c.id === id ? { ...c, ...patch } : c)));

/**
 * Places cards on pages that never scroll. Each card goes to the highest free spot, in order; a card
 * that doesn't fit any more starts the next page. cards: [{ id, w, h }], h in rows.
 * → [{ rows, cards: [{ id, x, y, w, h }] }]
 */
export function pageOut(cards, budget, cols = COLS) {
  const pages = []; let page = null; let top = [];
  const open = () => { page = { rows: 0, cards: [] }; top = Array(cols).fill(0); pages.push(page); };
  for (const c of cards) {
    const w = Math.min(cols, c.w); let h = Math.max(1, Math.min(budget, c.h));
    const spot = () => { let best = null; for (let x = 0; x + w <= cols; x++) { const y = Math.max(...top.slice(x, x + w)); if (!best || y < best.y) best = { x, y }; } return best; };
    if (!page) open();
    let at = spot();
    const left = budget - at.y;
    if (h > left && (c.h >= 10 || c.min) && left >= (c.min || Math.max(6, c.h / 2))) h = left; // a tall card gives up some height rather than leave half a page empty
    if (at.y + h > budget) { open(); at = spot(); }
    top.fill(at.y + h, at.x, at.x + w);
    page.cards.push({ id: c.id, ...at, w, h });
    page.rows = Math.max(page.rows, at.y + h);
  }
  return pages;
}

/** How much of a page its cards cover, 0..1. */
const covered = (p, rows, cols) => p.cards.reduce((a, c) => a + c.w * c.h, 0) / (cols * rows);

/**
 * Lets cards grow into the room that's left, so no page has a bare corner: first down, then to the side.
 * A card with `fixed` keeps its size. top(id): the rows it should have at most; it only gets more when nothing else
 * can take the room. Changes the page in place.
 */
export function fillPage(page, rows = page.rows, fixed = () => false, cols = COLS, top = () => Infinity) {
  page.rows = rows;
  const free = (x, y, w, h, me) => x >= 0 && y >= 0 && x + w <= cols && y + h <= rows && !page.cards.some((c) => c !== me && c.x < x + w && c.x + c.w > x && c.y < y + h && c.y + c.h > y);
  const grow = page.cards.filter((c) => !fixed(c.id));
  for (const limit of [top, () => Infinity]) {
    const low = (c) => c.h < limit(c.id);
    for (let go = true; go;) { go = false; for (const c of grow) if (low(c) && free(c.x, c.y + c.h, c.w, 1, c)) { c.h++; go = true; } }
    for (let go = true; go;) { go = false; for (const c of grow) if (free(c.x + c.w, c.y, 1, c.h, c)) { c.w++; go = true; } else if (free(c.x - 1, c.y, 1, c.h, c)) { c.x--; c.w++; go = true; } }
    for (let go = true; go;) { go = false; for (const c of grow) if (low(c) && free(c.x, c.y + c.h, c.w, 1, c)) { c.h++; go = true; } else if (low(c) && free(c.x, c.y - 1, c.w, 1, c)) { c.y--; c.h++; go = true; } }
  }
  return page;
}

/**
 * The pages for a window of `room` pixels: as few as possible, and of all ways with that few the one where the
 * emptiest page is fullest. least/most: the smallest and the tallest a row should get. Then the cards fill what's left.
 */
export function bestPages(cards, room, { least = 36, most = 58, fixed, cols = COLS, top } = {}) {
  const hi = Math.max(5, Math.floor(room / least)); const lo = Math.min(hi, Math.max(5, Math.ceil(room / most))); let best = null;
  for (let b = hi; b >= lo; b--) {
    const pages = pageOut(cards, b, cols); const thin = Math.min(...pages.map((p) => covered(p, Math.max(p.rows, lo), cols))); const score = -pages.length * 10 + thin;
    if (!best || score > best.score + 0.02) best = { score, pages };
  }
  return (best?.pages || []).map((p) => fillPage(p, Math.max(p.rows, lo), fixed, cols, top && ((id) => top(id, room / Math.max(p.rows, lo)))));
}
