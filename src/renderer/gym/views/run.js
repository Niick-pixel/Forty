// Plays a queue, one step after another, and ends it: what you did, what moved, and one more if you like.
//   step = { kind: 'game', gameId } | { kind: 'review', count } | { kind: 'keyword', keyword } | { kind: 'videos', keyword }
import { h, clear, fill, fmtMinutes, plural, pct, toast } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { ring, pill } from '../../ui/kit.js';
import { calm } from '../../ui/glass/quality.js';
import { mountGame } from './play.js';
import { reviewSession } from './review.js';
import { videoCard } from './video.js';
import { finished } from './milestones.js';
import { byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { taken, todaysMix, checkin, context } from '../queue.js';
import { nextMarathonGame } from '../../../shared/mix-plan.js';
import { makeRng, randomSeed } from '../../../shared/rng.js';
import { SKILL_LABELS } from '../../../shared/game-contract.js';
import { state } from '../../state.js';

export const stepName = (s) => (s.kind === 'game' ? byId(s.gameId)?.meta.name || s.gameId : s.kind === 'review' ? `Review ${plural(s.count, 'card')}` : s.kind === 'keyword' ? s.keyword?.term || 'Keyword' : 'Something to watch');
/** A step's picture: the game's cover, or a sign for what isn't a game. */
export const stepPicture = (s) => (s.kind === 'game' ? gameCover(byId(s.gameId).meta, true) : h('span', { class: `q-sign ${s.kind}` }, icon({ review: 'review', keyword: 'learn', videos: 'video' }[s.kind])));

/** A number that runs from one value to the next. */
export function count(el, from, to, say = (v) => String(Math.round(v)), ms = 700) {
  el.textContent = say(to); if (calm.matches || document.hidden || from === to) return; const t0 = performance.now();
  const go = (t) => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / ms); el.textContent = say(from + (to - from) * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(go); }; el.textContent = say(from); requestAnimationFrame(go);
}
const rise = (els, gap = 60) => { if (!calm.matches) [...els].forEach((x, i) => x.animate([{ translate: '0 18px', scale: '.94', opacity: 0 }, { translate: '0 0', scale: '1', opacity: 1 }], { duration: 380, delay: i * gap, easing: 'cubic-bezier(.2, 1.12, .32, 1)', fill: 'backwards' })); };

/** @param q { title, steps, more?, stopMs?, doneText?, strip? (an element above the first step) }. Returns cleanup. */
export function runQueue(page, q) {
  const steps = q.steps; const played = []; let at = -1; let ms = 0; let cards = 0; let cleanup = () => {}; let gone = false; const began = performance.now();
  const rail = h('ol', { class: 'q-rail', 'aria-label': 'This session' }); const clock = h('span', { class: 'label' });
  const top = h('div', { class: 'q-top' }, h('strong', {}, q.title), rail, clock, pill('End', () => finish(), { ic: 'close' })); const room = h('div', { class: 'q-room' }); fill(page, top, q.strip || null, room);
  const drawRail = () => { const list = steps.length > 9 ? steps.slice(Math.max(0, at - 4), Math.max(9, at + 5)) : steps; fill(rail, list.map((s) => { const i = steps.indexOf(s); return h('li', { class: i < at ? 'done' : i === at ? 'now' : null, title: stepName(s), 'aria-current': i === at ? 'step' : null }, stepPicture(s), h('span', { class: 'sr' }, `${stepName(s)}${i < at ? ', done' : ''}`)); })); clock.textContent = q.more ? `${plural(played.length, 'round')}${q.stopMs ? `, ${Math.max(0, Math.ceil((q.stopMs - (performance.now() - began)) / 60000))} min left` : ''}` : `${Math.min(at + 1, steps.length)} of ${steps.length}`; };

  function next(out) {
    if (gone) return; if (out?.result) { ms += out.result.timeMs; played.push({ gameId: steps[at].gameId, ...out }); }
    cleanup(); cleanup = () => {}; clear(room); if (out === null) { if (played.length || cards) finish(); else location.hash = '#/gym/train'; return; } // you left a round
    at += 1; if (at) q.strip?.remove(); if (q.more && !(q.stopMs && performance.now() - began >= q.stopMs)) while (steps.length < at + 4) { const s = q.more(); if (!s) break; steps.push(s); }
    const s = q.stopMs && at && performance.now() - began >= q.stopMs ? null : steps[at]; if (!s) { finish(); return; } drawRail();
    const label = steps[at + 1] ? `Next: ${stepName(steps[at + 1])}` : 'Finish'; const sub = [s.label, q.more ? null : `${at + 1} of ${steps.length}`].filter(Boolean).join(' · ');
    if (s.kind === 'game') mountGame(room, { gameId: s.gameId, subtitle: sub, onDone: next, doneLabel: label }).then((c) => { if (gone) c(); else cleanup = c; });
    else if (s.kind === 'review') { room.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Review'), h('div', { class: 'muted small' }, sub)))); cleanup = reviewSession(room, { limit: s.count, onDone: (r) => { cards += r.reviewed; next({}); } }); }
    else (s.kind === 'keyword' ? keywordStep : videosStep)(s.keyword, sub, label);
  }

  function keywordStep(k, sub, label) {
    const box = h('textarea', { placeholder: 'From memory. No looking things up.', 'aria-label': 'What you know about it' });
    room.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, k.term), h('div', { class: 'muted small' }, `${sub} · ${k.domainLabel}`))),
      h('div', { class: 'lg-card hero' }, h('h3', {}, 'Explain it as if to a friend'), h('p', { class: 'muted' }, 'Even if you’re unsure. What you read about it afterwards sticks better.'), box,
        h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn primary', type: 'button', onclick: () => next({}) }, label), h('a', { class: 'btn', href: `#/gym/learn/keyword/${k.id}` }, 'Learn it properly')))); box.focus(); window.api.exploreKeyword(k.id);
  }
  function videosStep(k, sub, label) {
    const list = h('div', { class: 'vid-grid' }, h('p', { class: 'muted' }, 'Looking for something good to watch…'));
    room.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Something to watch'), h('div', { class: 'muted small' }, sub))), h('div', { class: 'lg-card hero' }, h('p', { class: 'muted' }, `Videos about ${k.term}, or close to it. Save one for later.`), list, h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn primary', type: 'button', onclick: () => next({}) }, label))));
    window.api.suggestVideos(k.id).then((r) => { if (!gone) fill(list, r.videos.length ? r.videos.slice(0, 3).map((v) => videoCard(v, { keywordId: k.id })) : h('p', { class: 'muted' }, 'Nothing from your channels fits right now.')); }).catch(() => fill(list, h('p', { class: 'muted' }, 'Couldn’t look for videos. You may be offline.')));
  }

  /** The end: the best moment of it all. */
  async function finish() {
    if (gone) return; gone = true; cleanup(); cleanup = () => {}; q.strip?.remove(); if (!played.length && !cards && at < steps.length - 1) { location.hash = '#/gym/train'; return; }
    page.classList.add('q-done'); const [sum, c] = await Promise.all([window.api.statsSummary(), context()]); const goal = state.settings.dailyGoalMinutes; const today = sum.today.ms / 60000; const before = Math.max(0, today - ms / 60000);
    const moved = new Map(); for (const p of played) for (const [k, x] of Object.entries(p.changes || {})) moved.set(k, { from: moved.get(k)?.from ?? x.before, to: x.after });
    const id = nextMarathonGame({ ...c, rng: makeRng(randomSeed()), lastIds: played.map((p) => p.gameId) }); const more = id && byId(id).meta;
    const mins = h('span', { class: 'figure' }); const r = ring(before / goal, 'Today’s goal', h('span', { class: 'figure' }, today >= goal ? icon('check') : `${Math.floor(today)}/${goal}`)); const stones = h('p', { class: 'q-stone', role: 'status', hidden: true });
    const tiles = played.slice(-10).map((p) => h('div', { class: `q-got ${p.beat ? 'best' : ''}` }, gameCover(byId(p.gameId).meta, true), h('strong', {}, byId(p.gameId).meta.name), h('span', { class: 'label' }, p.beat ? `${pct(p.result.accuracy)}, a new best` : pct(p.result.accuracy))));
    const rows = [...moved].sort((a, b) => Math.abs(b[1].to - b[1].from) - Math.abs(a[1].to - a[1].from)).map(([k, x]) => { const n = h('span', { class: 'figure' }); const d = Math.round(x.to - x.from); return { n, x, el: h('div', { class: 'q-moved' }, h('span', {}, SKILL_LABELS[k]), n, h('span', { class: `label ${d > 0 ? 'up' : ''}` }, d ? `${d > 0 ? 'up' : 'down'} ${Math.abs(d)}` : 'the same')) }; });
    const doneBtn = h('a', { class: 'btn primary big-btn', href: '#/gym/home' }, 'Done');
    fill(page, h('section', { class: 'lg-card q-end' },
      h('div', { class: 'q-end-head' }, h('div', { class: 'grow' }, h('h1', {}, mins, ms ? ' of your own thinking' : 'All done'), h('p', { class: 'muted' }, q.doneText || [played.length ? plural(played.length, 'round') : null, cards ? plural(cards, 'card') : null].filter(Boolean).join(' and ') + (today >= goal && before < goal ? '. That closes today’s goal.' : today >= goal ? '. Today’s goal is met.' : `. ${plural(goal - Math.floor(today), 'minute')} to today’s goal.`))), r),
      tiles.length ? h('div', { class: 'q-gots', style: { '--n': Math.min(5, tiles.length) } }, tiles) : null, rows.length ? h('div', { class: 'q-moves', style: { '--n': rows.length > 5 ? Math.ceil(rows.length / 2) : rows.length } }, rows.map((x) => x.el)) : null, stones,
      h('div', { class: 'row' }, doneBtn, more ? h('button', { class: 'btn big-btn', type: 'button', onclick: () => { page.classList.remove('q-done'); cleanup = runQueue(page, { title: 'One more', steps: [{ kind: 'game', gameId: id, label: SKILL_LABELS[more.skills[0]] }] }); } }, `One more: ${more.name}`) : null)));
    const whole = ms < 60000 ? ms : Math.floor(ms / 60000) * 60000; if (ms) count(mins, 0, whole, (v) => fmtMinutes(v), 900); /* rounded down like the ring beside it: 8 and 8, never 9 and 8 */
    rows.forEach((x) => count(x.n, x.x.from, x.x.to)); rise(tiles); rise(rows.map((x) => x.el), 50);
    setTimeout(() => { r.set(today / goal); if (today >= goal && before < goal && !calm.matches) r.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 520, delay: 500, easing: 'ease-out' }); }, calm.matches ? 0 : 200 + tiles.length * 60);
    doneBtn.focus({ preventScroll: true }); const got = (await Promise.all(played.filter((p) => p.at).map((p) => finished(p.at).catch(() => [])))).flat(); if (got.length) { stones.hidden = false; fill(stones, icon('spark'), `Milestone: ${got.map((a) => a.title).join(', ')}`); rise([stones]); }
  }
  next();
  return () => { gone = true; cleanup(); };
}

const run = (view, q) => { const page = h('div', { class: 'page run wide fills' }); view.append(page); return runQueue(page, q); };
/** The session Start was pressed for. Opened any other way there's nothing to play, so Train shows. */
export function renderSession(view) { const q = taken(); if (!q?.steps.length) { location.replace('#/gym/train'); return null; } return run(view, q); }
export async function renderMixNow(view) { return run(view, { ...(await todaysMix()), steps: (await todaysMix()).steps.slice() }); }
/** A reminder's check-in starts at once. "Later" is above the first round, until it's done. */
export async function renderCheckin(view) {
  const q = await checkin(); const due = q.status.due; if (!q.steps.length) { location.replace('#/gym/train'); return null; }
  const later = due && (due.snoozesLeft == null || due.snoozesLeft > 0) ? pill(due.snoozesLeft == null ? 'Later' : `Later, ${due.snoozesLeft} left`, async () => { try { await window.api.snoozeReminder(due.time); } catch (err) { toast(err.message); } location.hash = '#/gym/train'; }) : null;
  q.strip = h('div', { class: 'lg-card q-strip' }, icon('bell'), h('span', { class: 'grow' }, due ? `Your ${due.time} check-in, about ${q.minutes} minutes.${due.progress > 0 ? ` ${Math.round(due.progress * 100)} % is done already.` : ''}` : `A quick ${q.minutes} minutes.${q.status.next ? ` The next check-in is at ${q.status.next.time}.` : ''}`, due && q.status.mandatory && !later ? ' This one can’t wait any longer.' : ''), later);
  return run(view, q);
}
