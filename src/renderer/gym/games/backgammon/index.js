import { meta, BAR, OFF, initial, moves, play, winner, ai, pips } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { die } from '../_engine/dice.js';
import { h } from '../../../ui/dom.js';
import { pieces } from '../../stage/pieces.js';

export { meta };
const W = 14.5; const H = 11.5; const topRow = (i) => i > 11; const col = (i) => (topRow(i) ? (i < 18 ? i - 12 : i - 11) : i <= 5 ? 12 - i : 11 - i);
/** Where checker k of n lies on a place: a point, the bar or the tray. */
function spot(at, k, n, p) { if (at === BAR) return [6, p === 1 ? 6.3 + k * 0.5 : 4.2 - k * 0.5]; if (at === OFF) return [13.4, p === 1 ? H - 1 - k * 0.27 : k * 0.27]; const gap = n > 5 ? 4 / (n - 1) : 1; return [col(at), topRow(at) ? k * gap : H - 1 - k * gap]; }
function mount(board, { sound }) {
  const men = [1, 2].flatMap((p) => Array.from({ length: 15 }, (_, k) => ({ key: `${p}-${k}`, p, at: null }))); let act = null; let pick = null; let acts = {};
  const hits = Array.from({ length: 24 }, (_, i) => h('button', { type: 'button', 'data-k': i, class: `bk-hit ${topRow(i) ? 'up' : ''} ${i % 2 ? 'odd' : ''}`, style: { '--x': col(i) }, onclick: () => acts[i]?.() }, h('i'), h('s'))); const off = h('button', { type: 'button', 'data-k': 'off', class: 'bk-off', onclick: () => acts.off?.() });
  const dice = Array.from({ length: 4 }, () => die(1)); const cup = h('div', { class: 'bk-dice' }, dice); const field = h('div', { class: 'pcs bk-field', style: { '--cols': W, '--rows': H } }, h('div', { class: 'bk-half' }), h('div', { class: 'bk-half right' }), hits, off); board.append(h('div', { class: 'bk m-wood' }, field, cup)); let rolled = null;
  const p = pieces(field, { make: (x) => h('i', { class: `bk-man ${x.p === 1 ? 'mine' : ''}` }), face: (el, x) => { el.classList.toggle('flat', x.face === 'off'); }, move: 'hop', enter: 'fade' });
  return { draw(s, ui, before) {
    act = ui.act; pick = ui.select; const from = new Set(ui.moves.map((m) => m.from)); const sel = s.bar[1] && ui.mine ? BAR : ui.sel; const to = new Map(ui.moves.filter((m) => m.from === sel).sort((a, b) => b.die - a.die).map((m) => [m.to, m])); acts = {};
    // the state only counts checkers: the ones that are too many somewhere go where some are missing
    for (const side of [1, 2]) { const want = new Map([[BAR, s.bar[side]], [OFF, s.off[side]]]); s.pts.forEach((v, i) => { if (side === 1 ? v > 0 : v < 0) want.set(i, Math.abs(v)); }); const loose = []; const mine = men.filter((m) => m.p === side); for (const m of mine.slice().reverse()) { const n = want.get(m.at) || 0; if (n > 0) want.set(m.at, n - 1); else loose.push(m); } for (const [at, n] of want) for (let k = 0; k < n; k++) { const m = loose.pop(); m.at = at; const i = men.indexOf(m); men.push(...men.splice(i, 1)); } }
    const n = {}; const all = {}; for (const m of men) all[`${m.p}/${m.at}`] = (all[`${m.p}/${m.at}`] || 0) + 1; const topMost = {};
    p.show(men.map((m) => { const id = `${m.p}/${m.at}`; const k = n[id] = (n[id] ?? -1) + 1; const [x, y] = spot(m.at, k, all[id], m.p); topMost[id] = m.key; return { key: m.key, p: m.p, x, y, z: 5 + k, face: m.at === OFF ? 'off' : 'on' }; }), { quick: !before });
    for (const m of men) p.el(m.key).classList.toggle('sel', ui.mine && sel !== null && sel !== undefined && m.key === topMost[`1/${sel}`]);
    hits.forEach((b, i) => { const v = s.pts[i]; const t = to.get(i); const can = from.has(i); if (t) acts[i] = () => act(t); else if (can) acts[i] = () => pick(sel === i ? null : i); b.disabled = !t && !can; b.classList.toggle('can', Boolean(t)); b.classList.toggle('free', can && !t && sel !== i); b.classList.toggle('sel', sel === i); b.classList.toggle('last', ui.last?.to === i); b.style.setProperty('--n', Math.min(4.4, v > 0 ? v : 0)); b.setAttribute('aria-label', `Point ${i + 1}: ${v > 0 ? `${v} of yours` : v < 0 ? `${-v} of the computer` : 'empty'}${t ? ', possible' : ''}`); });
    const o = to.get(OFF); if (o) acts.off = () => act(o); off.disabled = !o; off.classList.toggle('can', Boolean(o)); off.setAttribute('aria-label', `Off the board: you ${s.off[1]}, the computer ${s.off[2]}`);
    const list = s.rolled[0] === s.rolled[1] ? [0, 0, 0, 0].map(() => s.rolled[0]) : s.rolled; const left = s.dice.slice(); const fresh = rolled !== s.rolled; rolled = s.rolled; cup.classList.toggle('left', s.p === 2); dice.forEach((x, i) => { x.hidden = i >= list.length; if (x.hidden) return; const k = left.indexOf(list[i]); if (k >= 0) left.splice(k, 1); x.classList.toggle('used', k < 0); if (fresh) x.roll(list[i], { delay: i * 60 }); }); if (fresh) sound('dice', { gain: 0.8 });
  } };
}
export const game = versusGame({ meta, mount, initial, moves, play, winner, ai, cls: 'bk-game', grid: [W, H, { frame: 26, cap: 96 }], delay: 900, share: (s) => s.off[1] / 15, colors: ['#f3e6cc', '#a8382f', '#e2ae42'], sound: (before, s, m) => (m.pass ? null : s.bar[2] > before.bar[2] || s.bar[1] > before.bar[1] ? 'drop' : 'wood'),
  note: (s, ui) => (ui.mine ? (s.bar[1] ? 'Bring your checker back in first.' : ui.sel !== null && ui.sel !== undefined ? 'Now where to.' : 'Your turn: pick a checker.') : 'The computer plays…'), hud: (s) => [['You still need', pips(s, 1)], ['Computer', pips(s, 2)]],
  side: (s, ui) => h('div', { class: 'sides' }, h('p', { class: ui.mine ? 'on' : '' }, h('i', { class: 'bk-man mine' }), h('b', {}, 'You'), h('strong', {}, String(s.off[1]))), h('p', { class: ui.mine || ui.over ? '' : 'on' }, h('i', { class: 'bk-man' }), h('b', {}, 'Computer'), h('strong', {}, String(s.off[2]))), h('small', { class: 'muted' }, 'Checkers off the board, of 15')) });
export const start = game.start;
