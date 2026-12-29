// How the app looks and what is where: checked here, so an odd settings file can't break the screen.
import { HEX } from './colour.js';

export const BACKDROPS = [['forty', 'Forty'], ['colour', 'One colour'], ['plain', 'Plain']];
export const TYPES = [['forty', 'Forty'], ['system', 'System'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Mono']];
export const LOOK = { accentLife: '', accentGym: '', backdrop: 'forty', clarity: 85, radius: 100, space: 100, size: 100, type: 'forty' };
const RANGE = { clarity: [0, 100], radius: [20, 160], space: [60, 160], size: [85, 125] };
export const NAV = { life: ['home', 'today', 'todo', 'plan', 'habits', 'body', 'meds', 'year', 'focus', 'notes'], gym: ['home', 'train', 'games', 'chess', 'learn', 'review', 'stats'] };
export const ALWAYS = ['today', 'train']; // can be moved, not taken out of the bar
/** The short bar of 3.1, one of the three you can choose from. A page that's off is only out of the bar. */
export const SHORT = ['today', 'todo', 'plan', 'body', 'meds'];
const NOW = { week: 'plan', calendar: 'plan', maps: 'notes', projects: 'year', cards: 'today', me: 'body' }; // pages that became part of another one
const HOST = { maps: 'notes', projects: 'year', cards: 'today' }; // these only move in: where the page they joined is in the list, it stays there
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export function cleanLook(v, base = LOOK) {
  const x = obj(v); const out = { ...LOOK, ...base };
  for (const k of ['accentLife', 'accentGym']) if (x[k] === '' || HEX.test(x[k])) out[k] = x[k].toLowerCase();
  for (const b of [x.backdrop, out.backdrop, LOOK.backdrop]) if (BACKDROPS.some(([id]) => id === b)) { out.backdrop = b; break; } // Rings, Aurora and Still are gone since 2.6
  if (TYPES.some(([id]) => id === x.type)) out.type = x.type;
  for (const [k, [lo, hi]] of Object.entries(RANGE)) if (Number.isFinite(x[k])) out[k] = Math.min(hi, Math.max(lo, Math.round(x[k])));
  return out;
}

/** { life: [{ id, off }], gym: [...] } with every page exactly once; new pages turn up at their own place. */
export function cleanNav(v) {
  const out = {};
  for (const [space, ids] of Object.entries(NAV)) {
    const seen = new Map(); const had = Array.isArray(obj(v)[space]) ? v[space] : []; const list = [];
    for (const n of had) {
      const id = NOW[n?.id] && !(HOST[n.id] && had.some((x) => x?.id === HOST[n.id])) ? NOW[n.id] : n?.id; if (!ids.includes(id)) continue;
      if (!seen.has(id)) { seen.set(id, { id, off: Boolean(n.off) && !ALWAYS.includes(id) }); list.push(seen.get(id)); } else if (id !== n.id && !n.off) seen.get(id).off = false; // one of the two was in the bar, so it stays
    }
    ids.forEach((id, i) => { if (!seen.has(id)) list.splice(i, 0, { id, off: false }); });
    out[space] = list;
  }
  return out;
}

/** All ten pages in their usual order. Gym keeps its own. */
export const fullNav = (nav) => ({ ...cleanNav(nav), life: NAV.life.map((id) => ({ id, off: false })) });

/** The five pages first, the others switched off in the order they had. Gym keeps its own. */
export function shortNav(nav) {
  const life = cleanNav(nav).life; const rest = life.filter((n) => !SHORT.includes(n.id));
  return { ...cleanNav(nav), life: [...SHORT.map((id) => ({ id, off: false })), ...rest.map((n) => ({ id: n.id, off: true }))] };
}

export const COLS = 20;
/** A list of cards: [{ id, w, h }]. w in twentieths of the page, h in rows; h 0 fits the content. */
export function cleanBoard(v) {
  if (!Array.isArray(v)) return null;
  const seen = new Set();
  return v.filter((c) => typeof c?.id === 'string' && /^[a-z0-9-]{1,30}$/.test(c.id) && !seen.has(c.id) && seen.add(c.id)).slice(0, 40)
    .map((c) => ({ id: c.id, w: Math.min(COLS, Math.max(4, Math.round(Number(c.w)) || 5)), h: Math.min(40, Math.max(0, Math.round(Number(c.h)) || 0)) }));
}
/** Today: the day in the middle, the glass of water next to it, and around them what you tap. The rest is one page further. */
export const TODAY = [['hero', 4, 4], ['plan', 8, 13], ['meds', 4, 4], ['sleep', 4, 5], ['water', 4, 9], ['habits', 4, 8], ['three', 4, 6], ['tomorrow', 4, 6], ['checkin', 4, 5], ['line', 4, 4], ['dump', 8, 4],
  ['list', 5, 17], ['reading', 8, 9], ['move', 7, 9], ['streaks', 8, 8], ['year', 7, 8]].map(([id, w, h]) => ({ id, w, h }));
export const BOARDS = ['life-home', 'life-today', 'life-habits', 'life-body', 'life-calendar', 'life-year', 'gym-home', 'gym-stats'];
export function cleanBoards(v) {
  const out = {};
  for (const id of BOARDS) { const b = cleanBoard(obj(v)[id]); if (b) out[id] = b; }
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
export function pageOut(cards, budget) {
  const pages = []; let page = null; let top = [];
  const open = () => { page = { rows: 0, cards: [] }; top = Array(COLS).fill(0); pages.push(page); };
  for (const c of cards) {
    const w = Math.min(COLS, c.w); let h = Math.max(1, Math.min(budget, c.h));
    const spot = () => { let best = null; for (let x = 0; x + w <= COLS; x++) { const y = Math.max(...top.slice(x, x + w)); if (!best || y < best.y) best = { x, y }; } return best; };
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
const covered = (p, rows) => p.cards.reduce((a, c) => a + c.w * c.h, 0) / (COLS * rows);

/**
 * Lets cards grow into the room that's left, so no page has a bare corner: first down, then to the side.
 * A card with `fixed` keeps its size. Changes the page in place.
 */
export function fillPage(page, rows = page.rows, fixed = () => false) {
  page.rows = rows;
  const free = (x, y, w, h, me) => x >= 0 && y >= 0 && x + w <= COLS && y + h <= rows && !page.cards.some((c) => c !== me && c.x < x + w && c.x + c.w > x && c.y < y + h && c.y + c.h > y);
  const grow = page.cards.filter((c) => !fixed(c.id));
  for (let go = true; go;) { go = false; for (const c of grow) if (free(c.x, c.y + c.h, c.w, 1, c)) { c.h++; go = true; } }
  for (let go = true; go;) { go = false; for (const c of grow) if (free(c.x + c.w, c.y, 1, c.h, c)) { c.w++; go = true; } else if (free(c.x - 1, c.y, 1, c.h, c)) { c.x--; c.w++; go = true; } }
  for (let go = true; go;) { go = false; for (const c of grow) if (free(c.x, c.y + c.h, c.w, 1, c)) { c.h++; go = true; } else if (free(c.x, c.y - 1, c.w, 1, c)) { c.y--; c.h++; go = true; } }
  return page;
}

/**
 * The pages for a window of `room` pixels: as few as possible, and of all ways with that few the one where the
 * emptiest page is fullest. least/most: the smallest and the tallest a row should get. Then the cards fill what's left.
 */
export function bestPages(cards, room, { least = 36, most = 58, fixed } = {}) {
  const hi = Math.max(5, Math.floor(room / least)); const lo = Math.min(hi, Math.max(5, Math.ceil(room / most))); let best = null;
  for (let b = hi; b >= lo; b--) {
    const pages = pageOut(cards, b); const thin = Math.min(...pages.map((p) => covered(p, Math.max(p.rows, lo)))); const score = -pages.length * 10 + thin;
    if (!best || score > best.score + 0.02) best = { score, pages };
  }
  return (best?.pages || []).map((p) => fillPage(p, Math.max(p.rows, lo), fixed));
}
