// The daily five: five games, the same for everyone on that date, one try each. Then a medal,
// by how you did against yourself, and a calendar of the days you played.
import { h, fill, toast, pct, plural } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHead } from '../../ui/board.js';
import { pill, iconButton } from '../../ui/kit.js';
import { BASE, BEFORE, byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { mountGame } from './play.js';
import { SKILL_LABELS } from '../../../shared/game-contract.js';
import { minutesOf } from '../../../shared/browse.js';
import { localDateKey } from '../../../shared/rng.js';
import { fiveFor, usual, against, medal, shareText } from '../../../shared/daily-five.js';

const HOW = ['Below your average', 'About your average', 'Better than your average']; const MEDAL = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
const set = (date, games, longest) => fiveFor(date, games.map((g) => g.meta), longest);
/** Today's games. A five you began before an update goes on with the games it began with. */
export function todaysFive(date = localDateKey(), begun = []) {
  const now = set(date, BASE); if (begun.every((r) => now.some((s) => s.gameId === r.gameId))) return now;
  const old = set(date, BEFORE, 200); return begun.every((r) => old.some((s) => s.gameId === r.gameId)) ? old : now;
}

/** A game as a card: its picture, what it is, how it works. */
export function fiveCard(step, { result = null, how = false, href = null, onclick = null, action = null } = {}) {
  const { meta } = byId(step.gameId); const hit = result ? against(result) : null;
  const inside = [gameCover(meta, true), h('span', { class: 'kw-term' }, meta.name), how ? h('span', { class: 'muted small blurb' }, meta.howTo[0]) : h('span', { class: 'muted small blurb' }, meta.blurb),
    h('span', { class: 'label' }, result ? [h('i', { class: `five-dot r${hit}` }), `${pct(result.performance)}. ${HOW[hit]}`] : `${SKILL_LABELS[meta.skills[0]]} · ${minutesOf(meta)}`)];
  const main = href ? h('a', { href }, inside) : onclick ? h('button', { class: 'plain-card', type: 'button', onclick }, inside) : h('div', { class: 'plain-card' }, inside);
  return h('div', { class: `lg-card game-card five-card ${result ? 'played' : ''}` }, main, action);
}

/** The result as a picture: five bars and a medal. It says how it went, never what the answers were. */
function picture(date, results) {
  const css = getComputedStyle(document.documentElement); const v = (n) => css.getPropertyValue(n).trim(); const c = h('canvas', { width: 1080, height: 566 }); const g = c.getContext('2d'); const m = medal(results); const font = v('--font-figure') || 'sans-serif';
  g.fillStyle = v('--bg') || '#fff'; g.fillRect(0, 0, 1080, 566); g.fillStyle = v('--text'); g.font = `700 64px ${font}`; g.fillText('The daily five', 70, 122); g.font = `500 34px ${font}`; g.fillStyle = v('--muted'); g.fillText(long(date), 70, 172); g.textAlign = 'right'; g.fillStyle = v('--accent'); g.font = `700 64px ${font}`; g.fillText(MEDAL[m] || '', 1010, 122); g.textAlign = 'left';
  results.forEach((r, i) => { const x = 70 + i * 192; const tall = 40 + r.performance * 190; g.globalAlpha = 0.16; g.fillStyle = v('--text'); g.beginPath(); g.roundRect(x, 232, 172, 230, 18); g.fill(); g.globalAlpha = [0.45, 0.7, 1][against(r)]; g.fillStyle = v('--accent'); g.beginPath(); g.roundRect(x, 462 - tall, 172, tall, 18); g.fill(); g.globalAlpha = 1; g.fillStyle = v('--muted'); g.font = `500 28px ${font}`; g.fillText(SKILL_LABELS[byId(r.gameId)?.meta.skills[0]] || '', x + 4, 506); });
  g.fillStyle = v('--muted'); g.font = `500 26px ${font}`; g.fillText('Forty', 70, 544); return c.toDataURL('image/png');
}

/** The month, a medal for each finished day. */
function month(days, today, at, move) {
  const [y, m] = at.split('-').map(Number); const first = new Date(y, m - 1, 1, 12); const lead = (first.getDay() + 6) % 7; const n = new Date(y, m, 0).getDate();
  return [h('div', { class: 'five-month' }, h('h2', {}, first.toLocaleDateString('en', { month: 'long', year: 'numeric' })), h('span', { class: 'row' }, iconButton('left', 'The month before', () => move(-1), { class: 'icon-btn mini' }), iconButton('right', 'The next month', () => move(1), { class: 'icon-btn mini', ...(at >= today.slice(0, 7) ? { disabled: true } : {}) }))),
    h('div', { class: 'five-days' }, [...'MTWTFSS'].map((d) => h('span', { class: 'label', 'aria-hidden': 'true' }, d)), Array.from({ length: lead }, () => h('span', {})), Array.from({ length: n }, (_, i) => { const k = `${at}-${String(i + 1).padStart(2, '0')}`; const r = days[k]; const won = medal(r); const text = `${long(k)}: ${won ? MEDAL[won] : r ? `${r.length} of 5 played` : k > today ? 'still to come' : 'not played'}`; return h('span', { class: `five-day ${won || (r ? 'some' : '')} ${k === today ? 'today' : ''}`, title: text, role: 'img', 'aria-label': text }, String(i + 1)); }))];
}

export async function renderFive(view, params) {
  const date = localDateKey(); const page = h('div', { class: 'page wide fills five-page' }); view.append(page);
  let rec = await window.api.gymRecords(); const plan = todaysFive(date, rec.daily[date]); let stop = () => {}; let at = date.slice(0, 7); let gone = false; const resultOf = (id) => (rec.daily[date] || []).find((r) => r.gameId === id) || null;

  function play(step) {
    stop(); fill(page); page.classList.remove('fills', 'wide'); const base = usual(rec.rounds, step.gameId, byId(step.gameId).meta.skills[0]); const left = plan.filter((s) => !resultOf(s.gameId) && s !== step);
    mountGame(page, { ...step, once: true, subtitle: `The daily five, ${plan.indexOf(step) + 1} of 5. One try.`, doneLabel: left.length ? `Next: ${byId(left[0].gameId).meta.name}` : 'See how you did',
      onResult: async (r) => { try { await window.api.saveDaily(date, { ...r, usual: base }); } catch (err) { toast(err.message); } },
      onDone: async (out) => { stop(); stop = () => {}; rec = await window.api.gymRecords(); if (gone) return; const next = out && plan.find((s) => !resultOf(s.gameId)); if (next) play(next); else home(); } }).then((c) => { if (gone) c(); else stop = c; });
  }

  function home() {
    page.classList.add('fills', 'wide'); const mine = rec.daily[date] || []; const next = plan.find((s) => !resultOf(s.gameId)); const m = medal(mine); const cal = h('section', { class: 'lg-card five-cal' }); const drawCal = () => fill(cal, month(rec.daily, date, at, (n) => { const [y, mo] = at.split('-').map(Number); at = localDateKey(new Date(y, mo - 1 + n, 1, 12).getTime()).slice(0, 7); drawCal(); })); drawCal();
    const all = Object.values(rec.daily).map(medal).filter(Boolean); const count = (k) => all.filter((x) => x === k).length;
    const copy = async () => { try { await window.api.copyPicture(picture(date, mine)); toast('The picture is copied. Paste it where you like.'); } catch (err) { toast(`Couldn’t copy it: ${err.message}`); } };
    const words = async () => { const t = h('textarea', { class: 'sr-only', 'aria-hidden': 'true' }); t.value = shareText(date, mine); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); toast('Copied as five squares.'); };
    fill(page, pageHead('The daily five', next ? `${long(date)}. The same five for everyone, one try each.` : `${long(date)}. Done. A new five comes tomorrow.`, pill('All games', () => { location.hash = '#/gym/games'; })),
      h('div', { class: 'five-row' }, plan.map((s) => { const r = resultOf(s.gameId); return fiveCard(s, { result: r, onclick: r ? null : () => play(s) }); })),
      h('div', { class: 'five-low' }, h('section', { class: 'lg-card five-sum' },
        m ? [h('div', { class: `five-medal ${m}`, 'aria-hidden': 'true' }, icon('spark')), h('div', {}, h('h2', {}, MEDAL[m]), h('p', { class: 'muted' }, m === 'gold' ? 'Better than you usually are.' : m === 'silver' ? 'About as good as you usually are.' : 'Below what you usually manage. All five done, and that’s the point.')), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: copy }, icon('image'), 'Copy as a picture'), h('button', { class: 'btn', type: 'button', onclick: words }, 'Copy as squares'))]
          : [h('div', {}, h('h2', {}, mine.length ? `${plural(5 - mine.length, 'game')} to go` : 'Five games'), h('p', { class: 'muted' }, 'Each one is held against your own average, not anyone else’s. Better gives gold.')), h('button', { class: 'btn primary big-btn', type: 'button', onclick: () => play(next) }, mine.length ? `Go on: ${byId(next.gameId).meta.name}` : 'Start', icon('arrow'))],
        h('p', { class: 'small muted five-count' }, all.length ? `So far: ${count('gold')} gold, ${count('silver')} silver, ${count('bronze')} bronze.` : 'Your medals add up here.')), cal));
  }
  const first = params?.get('go') === '1' && plan.find((s) => !resultOf(s.gameId)); if (first) play(first); else home();
  return () => { gone = true; stop(); };
}
