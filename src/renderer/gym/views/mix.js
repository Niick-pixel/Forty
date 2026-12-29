// Daily Mix: the planner (src/shared/mix-plan.js) builds today's arc from your ratings, what you
// played recently and how long you want to train. Same plan all day (seeded by the date).
import { h } from '../../ui/dom.js';
import { runPlan } from './run.js';
import { GAMES, byId } from '../games/registry.js';
import { planMix, estimateSec, gameWeight } from '../../../shared/mix-plan.js';
import { makeRng, localDateKey } from '../../../shared/rng.js';

let made = null; // today's session, with the games you swapped, until something new is played
const newest = (ctx) => ctx.recent.reduce((m, r) => Math.max(m, r.at), 0);

/** Another game for one place in the session: the same skill, at about the same length. */
export async function swapStep(i) {
  const { plan, ctx, metas } = await todaysMix(); const old = byId(plan.steps[i].gameId).meta; const used = new Set([...plan.steps.map((s) => s.gameId), ...(made.gone ||= [])]); const like = metas.filter((m) => !used.has(m.id) && m.skills[0] === old.skills[0]); const pool = like.filter((m) => estimateSec(m) <= Math.max(150, estimateSec(old) * 1.5)); const from = pool.length ? pool : like;
  if (!from.length) { made.gone = []; return plan; }
  const next = makeRng(`swap:${localDateKey()}:${made.gone.length}`).weighted(from, (m) => gameWeight(m, ctx)); made.gone.push(old.id); plan.steps[i] = { ...plan.steps[i], gameId: next.id }; plan.estimatedSec += estimateSec(next) - estimateSec(old); return plan;
}

export async function todaysMix() {
  const ctx = await window.api.mixContext();
  const key = `${localDateKey()}:${ctx.minutes}:${newest(ctx)}:${ctx.reviewsDue}`; if (made?.key === key) return made;
  const [engine, kotd] = await Promise.all([window.api.engineStatus(), window.api.keywordOfTheDay()]);
  const rng = makeRng(`mix:${localDateKey()}`);
  const plan = planMix({
    metas: GAMES.map((g) => g.meta), ratings: ctx.ratings, recent: ctx.recent, now: ctx.now, rng,
    minutes: ctx.minutes, reviewsDue: ctx.reviewsDue, offline: ctx.offline, hasCards: ctx.hasCards,
    exclude: engine.installed ? [] : ['chess-engine'],
  });
  const metas = GAMES.map((g) => g.meta).filter((m) => m.id !== 'chess-engine' && !(ctx.offline && m.offline === false) && !(m.needsCards && !ctx.hasCards) && m.durationRange[0] <= 480);
  // domain variety: if today's keyword is from a domain you explored in the last few days, pick
  // one from a domain you've visited least instead
  let keyword = kotd;
  if (ctx.recentDomains.includes(kotd.domain)) {
    const alt = await window.api.randomKeyword({ mode: 'comfort', exclude: [kotd.id] }).catch(() => null);
    if (alt && !ctx.recentDomains.includes(alt.domain)) keyword = alt;
  }
  plan.steps = plan.steps.map((s) => (s.kind === 'keyword' || s.kind === 'videos' ? { ...s, keyword } : s));
  made = { key, plan, ctx, metas }; return made;
}

export async function renderMix(el, params) {
  const page = h('div', { class: 'page' });
  el.append(page);
  const { plan } = await todaysMix();
  return runPlan(page, {
    title: 'Daily Mix',
    intro: 'Today’s mix leans towards your weaker skills and skips what you played in the last few days. Levels adjust to you as you play.',
    steps: plan.steps,
    autostart: params?.get('go') === '1',
    estimateSec: plan.estimatedSec,
    extraButtons: h('a', { class: 'btn', href: '#/settings/training' }, 'Change length'),
  });
}
