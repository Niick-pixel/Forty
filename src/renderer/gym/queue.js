// A session is a queue: games, cards, a keyword. Every way to train makes one, Train shows it, run.js plays it.
import { state } from '../state.js';
import { GAMES, byId } from './games/registry.js';
import { SKILL_LABELS } from '../../shared/game-contract.js';
import { planMix, planCheckin, nextMarathonGame, estimateSec, gameWeight } from '../../shared/mix-plan.js';
import { makeRng, randomSeed, localDateKey } from '../../shared/rng.js';

const SEC = { review: (s) => s.count * 12, keyword: () => 180, videos: () => 30 };
export const secOf = (s) => (s.kind === 'game' ? estimateSec(byId(s.gameId).meta) : SEC[s.kind](s));
export const minutes = (steps) => Math.max(1, Math.round(steps.reduce((a, s) => a + secOf(s), 0) / 60));

// what you chose last on Train. Only taste, so it stays in this window's own storage
const FIRST = { mode: 'mix', lean: 'weak', cards: true, keyword: true, skill: null, rounds: 3, stop: 0 };
export const prefs = { ...FIRST, ...(() => { try { return JSON.parse(localStorage.getItem('train')) || {}; } catch { return {}; } })() };
export const prefer = (patch) => { Object.assign(prefs, patch); try { localStorage.setItem('train', JSON.stringify(prefs)); } catch { /* fine */ } };

/** Everything the planners need, and the games that can be offered now. */
export async function context() {
  const [ctx, engine] = await Promise.all([window.api.mixContext(), window.api.engineStatus()]);
  const metas = GAMES.map((g) => g.meta).filter((m) => (m.id !== 'chess-engine' || engine.installed) && !(ctx.offline && m.offline === false) && !(m.needsCards && !ctx.hasCards));
  return { ...ctx, metas, favourites: state.settings.favourites || [] };
}
const newest = (ctx) => ctx.recent.reduce((m, r) => Math.max(m, r.at), 0);
const step = (meta, label = SKILL_LABELS[meta.skills[0]]) => ({ kind: 'game', gameId: meta.id, label, skill: meta.skills[0] });

let made = null; // today's mix, with what you swapped in it, until something new is played
/** Today's mix: the same all day for the same choices, on Home and on Train. */
export async function todaysMix() {
  const c = await context(); const key = [localDateKey(), c.minutes, newest(c), c.reviewsDue, prefs.lean, prefs.cards, prefs.keyword].join(':'); if (made?.key === key) return made;
  const plan = planMix({ ...c, rng: makeRng(`mix:${localDateKey()}${prefs.lean === 'weak' ? '' : prefs.lean}`), reviewsDue: prefs.cards ? c.reviewsDue : 0, lean: prefs.lean, keyword: prefs.keyword, exclude: ['chess-engine'] });
  if (prefs.keyword) { // a topic from a field you haven't been in for the last few days
    let keyword = await window.api.keywordOfTheDay(); if (c.recentDomains.includes(keyword.domain)) { const alt = await window.api.randomKeyword({ mode: 'comfort', exclude: [keyword.id] }).catch(() => null); if (alt && !c.recentDomains.includes(alt.domain)) keyword = alt; }
    plan.steps = plan.steps.map((s) => (s.kind === 'keyword' || s.kind === 'videos' ? { ...s, keyword } : s));
  }
  made = { key, title: 'Daily Mix', steps: plan.steps, c, gone: [] }; return made;
}

/** Another game for one place in a queue: the same skill, at about the same length. */
export async function swapStep(q, i) {
  const c = q.c || (q.c = await context()); const old = byId(q.steps[i].gameId).meta; q.gone ||= []; const used = new Set([...q.steps.map((s) => s.gameId), ...q.gone]);
  let from = c.metas.filter((m) => !used.has(m.id) && m.id !== 'chess-engine' && m.skills[0] === old.skills[0] && m.durationRange[0] <= 480); const near = from.filter((m) => estimateSec(m) <= Math.max(150, estimateSec(old) * 1.5)); if (near.length) from = near;
  if (!from.length) { if (q.gone.length) { q.gone = []; return swapStep(q, i); } return false; }
  const next = makeRng(`swap:${localDateKey()}:${old.id}:${q.gone.length}`).weighted(from, (m) => gameWeight(m, c)); q.gone.push(old.id); q.steps[i] = { ...step(next, q.steps[i].label) }; return true;
}

export async function skillQueue(skill, rounds = 3) {
  const c = await context(); const rng = makeRng(`skill:${skill}:${randomSeed()}`); const pool = c.metas.filter((m) => m.skills.includes(skill) && m.durationRange[0] <= 480); const steps = [];
  while (steps.length < rounds) { const left = pool.filter((m) => !steps.some((s) => s.gameId === m.id)); if (!left.length) break; steps.push(step(rng.weighted(left, (x) => gameWeight(x, c) * (x.skills[0] === skill ? 1 : 0.4)))); }
  return { title: SKILL_LABELS[skill], steps, c };
}

/** One game after another, until you or the clock stops it. The first ones are already known. */
export async function marathon(stop = 0) {
  const c = await context(); const rng = makeRng(`marathon:${randomSeed()}`); const last = [];
  const more = () => { const id = nextMarathonGame({ ...c, rng, lastIds: last }); if (id) last.push(id); return id ? step(byId(id).meta) : null; };
  return { title: 'Marathon', steps: Array.from({ length: 5 }, more).filter(Boolean), more, stopMs: stop * 60000, c };
}

export const playlistQueue = (p) => ({ title: p.name, playlist: p.id, steps: p.games.filter(byId).map((id) => step(byId(id).meta)) });

export async function surprise() {
  const c = await context(); const rng = makeRng(randomSeed()); const metas = c.metas.filter((m) => m.id !== 'chess-engine');
  return rng.chance(0.75) ? { title: 'Surprise', steps: [step(rng.pick(metas))], c } : { title: 'Surprise', steps: [{ kind: 'keyword', label: 'A topic', keyword: await window.api.randomKeyword({ mode: 'any' }) }], c };
}

/** The short session a reminder asks for. */
export async function checkin() {
  const [x, engine] = await Promise.all([window.api.checkinContext(), window.api.engineStatus()]);
  const plan = planCheckin({ ...x, metas: GAMES.map((g) => g.meta), rng: makeRng(`checkin:${x.now}`), exclude: engine.installed ? [] : ['chess-engine'] });
  return { title: x.status.due ? 'Check-in' : 'Quick check-in', steps: plan.steps, status: x.status, minutes: x.minutes, doneText: 'Check-in done. See you at the next one.' };
}

// the queue Start was pressed for, until the session page takes it
let waiting = null;
export const start = (q) => { waiting = { ...q, steps: q.steps.slice() }; location.hash = '#/gym/train/session'; };
export const taken = () => { const q = waiting; waiting = null; return q; };
