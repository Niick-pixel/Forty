// The daily five: five games, the same for everyone on that date, one try each. Then a medal,
// by how you did against yourself, and a calendar of the days you played.
import { h, fill, toast, pct, plural, fmtMinutes } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHead } from '../../ui/board.js';
import { pill, iconButton } from '../../ui/kit.js';
import { svg, spark } from '../../ui/charts.js';
import { calm } from '../../ui/glass/quality.js';
import { BASE, BEFORE, byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { mountGame } from './play.js';
import { SKILL_LABELS } from '../../../shared/game-contract.js';
import { minutesOf } from '../../../shared/browse.js';
import { localDateKey } from '../../../shared/rng.js';
import { fiveFor, usual, against, medal, shareText } from '../../../shared/daily-five.js';

const KINDS = ['bronze', 'silver', 'gold']; const HOW = ['Below your average', 'About your average', 'Better than your average']; const MEDAL = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
const set = (date, games, longest) => fiveFor(date, games.map((g) => g.meta), longest);
/** Today's games. A five you began before an update goes on with the games it began with. */
export function todaysFive(date = localDateKey(), begun = []) {
  const now = set(date, BASE); if (begun.every((r) => now.some((s) => s.gameId === r.gameId))) return now;
  const old = set(date, BEFORE, 200); return begun.every((r) => old.some((s) => s.gameId === r.gameId)) ? old : now;
}

/** A medal of real metal. size: small, or big. */
export const medalPic = (kind, size = '') => h('span', { class: `medal ${kind} ${size}`, role: 'img', 'aria-label': MEDAL[kind] }, h('i', {}));

/** A game as a card: its picture, how it works, and after your one try how it went. */
function fiveCard(step, { result = null, before = [], onclick = null } = {}) {
  const { meta } = byId(step.gameId); const top = [h('span', { class: 'fv-pic' }, gameCover(meta, true)), h('strong', {}, meta.name)];
  if (!result) return h('button', { class: 'lg-card fv', type: 'button', onclick, 'data-game': meta.id }, top, h('span', { class: 'muted small' }, meta.howTo[0]), h('span', { class: 'label' }, `${SKILL_LABELS[meta.skills[0]]}, ${minutesOf(meta).toLowerCase()}`));
  const hit = against(result); return h('div', { class: 'lg-card fv played', 'data-game': meta.id }, top, h('div', { class: 'fv-got' }, medalPic(KINDS[hit], 'mid'), h('div', {}, h('span', { class: 'figure' }, pct(result.performance)), h('span', { class: 'label' }, result.usual == null ? HOW[hit] : `your usual is ${pct(result.usual)}`))), before.length > 1 ? spark(before, `Your last ${before.length} rounds of it`) : h('span', { class: 'label' }, HOW[hit]));
}
/** A day as a ring in five parts, one for each game. */
function dayRing(results, n) {
  const arc = (i) => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + 0.11; const b = ((i + 1) / 5) * Math.PI * 2 - Math.PI / 2 - 0.11; return `M${20 + 16 * Math.cos(a)} ${20 + 16 * Math.sin(a)}A16 16 0 0 1 ${20 + 16 * Math.cos(b)} ${20 + 16 * Math.sin(b)}`; };
  return svg('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' }, Array.from({ length: 5 }, (_, i) => svg('path', { d: arc(i), class: results[i] ? KINDS[against(results[i])] : 'none' })), svg('text', { x: 20, y: 20.5, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, String(n)));
}

/** The result as a picture: five bars and a medal. It says how it went, never what the answers were. */
function picture(date, results) {
  const css = getComputedStyle(document.documentElement); const v = (n) => css.getPropertyValue(n).trim(); const c = h('canvas', { width: 1080, height: 566 }); const g = c.getContext('2d'); const m = medal(results); const font = v('--font-figure') || 'sans-serif';
  g.fillStyle = v('--bg') || '#fff'; g.fillRect(0, 0, 1080, 566); g.fillStyle = v('--text'); g.font = `700 64px ${font}`; g.fillText('The daily five', 70, 122); g.font = `500 34px ${font}`; g.fillStyle = v('--muted'); g.fillText(long(date), 70, 172); g.textAlign = 'right'; g.fillStyle = v('--accent'); g.font = `700 64px ${font}`; g.fillText(MEDAL[m] || '', 1010, 122); g.textAlign = 'left';
  results.forEach((r, i) => { const x = 70 + i * 192; const tall = 40 + r.performance * 190; g.globalAlpha = 0.16; g.fillStyle = v('--text'); g.beginPath(); g.roundRect(x, 232, 172, 230, 18); g.fill(); g.globalAlpha = [0.45, 0.7, 1][against(r)]; g.fillStyle = v('--accent'); g.beginPath(); g.roundRect(x, 462 - tall, 172, tall, 18); g.fill(); g.globalAlpha = 1; g.fillStyle = v('--muted'); g.font = `500 28px ${font}`; g.fillText(SKILL_LABELS[byId(r.gameId)?.meta.skills[0]] || '', x + 4, 506); });
  g.fillStyle = v('--muted'); g.font = `500 26px ${font}`; g.fillText('Forty', 70, 544); return c.toDataURL('image/png');
}

/** The month: each day a ring. Tap one to see how it went. */
function month(days, today, at, picked, move, pick) {
  const [y, m] = at.split('-').map(Number); const first = new Date(y, m - 1, 1, 12); const lead = (first.getDay() + 6) % 7; const n = new Date(y, m, 0).getDate();
  return [h('header', { class: 'row' }, h('h2', { class: 'grow' }, first.toLocaleDateString('en', { month: 'long', year: 'numeric' })), iconButton('left', 'The month before', () => move(-1), { class: 'icon-btn mini' }), iconButton('right', 'The next month', () => move(1), { class: 'icon-btn mini', disabled: at >= today.slice(0, 7) || null })),
    h('div', { class: 'fv-days', style: { '--rows': Math.ceil((lead + n) / 7) } }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('span', { class: 'label', 'aria-hidden': 'true' }, d)), Array.from({ length: lead }, () => h('span', {})), Array.from({ length: n }, (_, i) => { const k = `${at}-${String(i + 1).padStart(2, '0')}`; const r = days[k] || []; const won = medal(r); const cls = `fv-day ${won || ''} ${k === today ? 'today' : ''} ${k === picked ? 'on' : ''}`; return r.length || k === today ? h('button', { type: 'button', class: cls, 'aria-label': `${long(k)}: ${won ? MEDAL[won] : r.length ? `${r.length} of 5 played` : 'not played yet'}`, 'aria-pressed': String(k === picked), onclick: () => pick(k) }, dayRing(r, i + 1)) : h('span', { class: `${cls} off` }, dayRing(r, i + 1)); }))];
}

export async function renderFive(view, params) {
  const date = localDateKey(); const page = h('div', { class: 'page wide fills fv-page' }); view.append(page);
  let rec = await window.api.gymRecords(); const plan = todaysFive(date, rec.daily[date]); let stop = () => {}; let at = date.slice(0, 7); let gone = false; const resultOf = (id) => (rec.daily[date] || []).find((r) => r.gameId === id) || null;

  function play(step) {
    stop(); fill(page); page.className = 'page run'; const base = usual(rec.rounds, step.gameId, byId(step.gameId).meta.skills[0]); const left = plan.filter((s) => !resultOf(s.gameId) && s !== step);
    mountGame(page, { ...step, once: true, subtitle: `The daily five, ${plan.indexOf(step) + 1} of 5. One try.`, doneLabel: left.length ? `Next: ${byId(left[0].gameId).meta.name}` : 'See how you did',
      onResult: async (r) => { try { await window.api.saveDaily(date, { ...r, usual: base }); } catch (err) { toast(err.message); } },
      onDone: async (out) => { stop(); stop = () => {}; rec = await window.api.gymRecords(); if (gone) return; const next = out && plan.find((s) => !resultOf(s.gameId)); if (next) play(next); else home(); } }).then((c) => { if (gone) c(); else stop = c; });
  }

  let picked = date; let seen = (rec.daily[date] || []).length;
  function home() {
    page.className = 'page wide fills fv-page'; const mine = rec.daily[date] || []; const next = plan.find((s) => !resultOf(s.gameId)); const cal = h('section', { class: 'lg-card fv-cal' }); const sum = h('section', { class: 'lg-card fv-sum' }); const kinds = Object.values(rec.daily).map(medal).filter(Boolean); const fresh = mine.length > seen ? mine.at(-1)?.gameId : null; seen = mine.length;
    const drawCal = () => fill(cal, month(rec.daily, date, at, picked, (n) => { const [y, mo] = at.split('-').map(Number); at = localDateKey(new Date(y, mo - 1 + n, 1, 12)).slice(0, 7); drawCal(); }, (k) => { picked = k; drawCal(); drawSum(); cal.querySelector('.fv-day.on')?.focus({ preventScroll: true }); }));
    const copy = async (k, r) => { try { await window.api.copyPicture(picture(k, r)); toast('The picture is copied. Paste it where you like.'); } catch (err) { toast(`Couldn’t copy it: ${err.message}`); } };
    const words = (k, r) => { const t = h('textarea', { class: 'sr-only', 'aria-hidden': 'true' }); t.value = shareText(k, r); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); toast('Copied as five squares.'); };
    function drawSum() {
      const r = rec.daily[picked] || []; const m = medal(r); const wd = new Date(`${picked}T12:00`).getDay(); const total = (xs) => xs.reduce((a, x) => a + x.performance, 0); const same = Object.entries(rec.daily).filter(([k, x]) => k < picked && x.length >= 5 && new Date(`${k}T12:00`).getDay() === wd).map(([, x]) => total(x)); const best = m && same.length > 2 && total(r) > Math.max(...same); const ms = r.reduce((a, x) => a + (x.timeMs || 0), 0); const day = picked === date ? 'Today' : long(picked);
      if (!r.length) { fill(sum, h('h2', {}, 'How it works'), h('div', { class: 'fv-how' }, [['gold', 'Gold', 'Better than you usually are.'], ['silver', 'Silver', 'About as good as usual.'], ['bronze', 'Bronze', 'Below that. All five done still counts.']].map(([k, t, x]) => h('div', {}, medalPic(k, 'mid'), h('strong', {}, t), h('span', { class: 'muted small' }, x)))), h('p', { class: 'muted' }, 'You play against your own average, nobody else’s. The same five for everyone, one try each.'), h('button', { class: 'btn primary big-btn', type: 'button', onclick: () => play(next) }, 'Play the first', icon('arrow'))); return; }
      fill(sum, h('div', { class: 'fv-top' }, m ? medalPic(m, 'big') : h('span', { class: 'fv-part' }, dayRing(r, r.length)), h('div', {}, h('span', { class: 'label' }, day), h('h2', {}, m ? MEDAL[m] : `${r.length} of 5`), h('p', { class: 'muted' }, [best ? `Your best ${new Date(`${picked}T12:00`).toLocaleDateString('en', { weekday: 'long' })} so far.` : m === 'gold' ? 'Better than you usually are.' : m === 'silver' ? 'About as good as you usually are.' : m ? 'Below your usual. All five are done.' : picked === date ? `${plural(5 - r.length, 'game')} to go.` : 'Not all five were played.', ms ? `${fmtMinutes(ms)} in all.` : ''].join(' ')))),
        h('div', { class: 'fv-five' }, r.map((x) => h('div', {}, medalPic(KINDS[against(x)], 'mid'), h('strong', {}, byId(x.gameId)?.meta.name || x.gameId), h('span', { class: 'fv-bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.max(3, Math.min(1, x.performance) * 100)}%` } }), x.usual == null ? null : h('b', { style: { left: `${Math.min(1, x.usual) * 100}%` } })), h('span', { class: 'label' }, x.usual == null ? pct(x.performance) : `${pct(x.performance)}, usually ${pct(x.usual)}`))),
          picked === date ? plan.filter((s) => !resultOf(s.gameId)).slice(0, 5 - r.length).map((s) => h('div', { class: 'todo' }, h('i', { class: 'fv-none' }), h('strong', {}, byId(s.gameId).meta.name), h('span', { class: 'fv-bar', 'aria-hidden': 'true' }), h('span', { class: 'label' }, 'to play'))) : null),
        h('div', { class: 'row' }, picked === date && next ? h('button', { class: 'btn primary big-btn', type: 'button', onclick: () => play(next) }, `Go on: ${byId(next.gameId).meta.name}`, icon('arrow')) : null, m ? pill('Copy as a picture', () => copy(picked, r), { ic: 'copy' }) : null, m ? pill('Copy as squares', () => words(picked, r)) : null, picked !== date ? pill('Back to today', () => { picked = date; at = date.slice(0, 7); drawCal(); drawSum(); }) : null, kinds.length ? h('span', { class: 'label fv-all' }, `So far ${['gold', 'silver', 'bronze'].map((k) => `${kinds.filter((x) => x === k).length} ${k}`).join(', ')}`) : null));
    }
    const row = h('div', { class: 'fv-row' }, plan.map((s) => { const r = resultOf(s.gameId); return fiveCard(s, { result: r, before: rec.rounds.filter((x) => x.gameId === s.gameId).slice(-10).map((x) => x.performance), onclick: () => play(s) }); }));
    fill(page, pageHead('The daily five', next ? long(date) : `${long(date)}. A new five comes tomorrow.`, pill('All games', () => { location.hash = '#/gym/games'; })), row, h('div', { class: 'fv-low' }, sum, cal)); drawSum(); drawCal();
    if (fresh && !calm.matches) { const c = row.querySelector(`[data-game="${fresh}"]`); c?.animate([{ rotate: 'y -90deg', opacity: 0 }, { rotate: 'y 0deg', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2, 1.12, .32, 1)' }); c?.querySelector('.medal')?.animate([{ translate: '0 -70px', scale: 1.6, opacity: 0 }, { translate: '0 4px', scale: 0.92, opacity: 1, offset: 0.7 }, { translate: '0 0', scale: 1 }], { duration: 480, delay: 300, easing: 'ease-out', fill: 'backwards' }); if (!next) sum.querySelectorAll('.medal').forEach((x, i) => x.animate([{ translate: '0 26px', scale: 0.6, opacity: 0 }, { translate: '0 0', scale: 1, opacity: 1 }], { duration: 420, delay: 500 + i * 60, easing: 'cubic-bezier(.2, 1.3, .32, 1)', fill: 'backwards' })); }
  }
  const first = params?.get('go') === '1' && plan.find((s) => !resultOf(s.gameId)); if (first) play(first); else home();
  return () => { gone = true; stop(); };
}
