import { meta, make, over, roll, hold, write, computer, points, total, BOXES } from './logic.js';
import { tableGame } from '../_engine/table.js';
import { die } from '../_engine/dice.js';
import { h } from '../../../ui/dom.js';

export { meta };
/** The same five dice all game long: a new throw tumbles, the ones you kept stay where they are. */
function dice(s, ui) { const v = ui.view; v.dice ||= s.dice.map((n) => die(n)); const key = `${s.round}/${s.who}/${s.thrown}`; if (s.thrown && v.key !== key) { s.dice.forEach((n, i) => { if (s.thrown > 1 && v.keep?.[i]) v.dice[i].show(n); else { v.dice[i].roll(n, { ms: 640 + i * 70, delay: i * 45 }); ui.sound('dice', { after: i * 0.045, gain: 0.5 }); } }); } v.key = key; v.keep = s.keep.slice(); return v.dice; }
const turn = (s, ui) => { if (s.who !== 1 || over(s)) { ui.say(s.last?.who === 1 ? `The computer writes ${s.last.got} for ${BOXES[s.last.box][0].toLowerCase()}. Your turn.` : ''); return; } ui.after(850, () => { computer(s); turn(s, ui); }); };
export const game = tableGame({ meta, make, over, cls: 'five-dice', stage: (st) => st.low(), sound: null, giveUp: (s) => over(s, true), hud: (s) => [['Round', `${Math.min(13, s.round)} of 13`], ['You', total(s.cards[0])], ['Computer', total(s.cards[1])]],
  key(s, n, ui) { if (s.who) return false; if (/^[1-5]$/.test(n)) { ui.act(() => hold(s, Number(n) - 1)); return true; } if (n === ' ' && !document.activeElement?.closest?.('.fd-box')) { ui.act(() => roll(s)); return true; } return false; },
  draw(s, ui) {
    const five = dice(s, ui); const mine = s.who === 0 && !ui.over; const put = (b) => ui.act(() => { if (write(s, b)) turn(s, ui); });
    const box = (b) => { const [name, how] = BOXES[b]; const v = s.cards[0][b]; const can = mine && s.thrown > 0 && v === null; const p = can ? points(b, s.dice) : null; return h('div', { class: 'fd-line' }, h('button', { type: 'button', 'data-k': `b${b}`, class: `fd-box${can ? ' can' : ''}${can && p ? ' good' : ''}${v !== null ? ' full' : ''}`, disabled: !can, title: how, onclick: () => put(b) }, h('span', {}, name), h('b', {}, v ?? (can ? `+${p}` : '–'))), h('span', { class: `fd-other${s.last?.who === 1 && s.last.box === b ? ' new' : ''}` }, s.cards[1][b] ?? '–')); };
    const up = s.cards[0].slice(0, 6).reduce((a, v) => a + (v ?? 0), 0);
    return [h('div', { class: 'fd-dice' }, s.dice.map((v, i) => h('button', { type: 'button', 'data-k': `d${i}`, class: `fd-die${s.keep[i] ? ' kept' : ''}${s.thrown ? '' : ' blank'}`, 'aria-pressed': String(s.keep[i]), 'aria-label': s.thrown ? `Die ${i + 1}: ${v}${s.keep[i] ? ', kept' : ''}` : `Die ${i + 1}`, disabled: !mine || !s.thrown || s.thrown > 2, onclick: () => ui.act(() => hold(s, i)) }, five[i])),
      h('button', { type: 'button', 'data-k': 'roll', class: 'btn primary', disabled: !mine || s.thrown > 2 || (s.thrown > 0 && s.keep.every(Boolean)), onclick: () => ui.act(() => roll(s)) }, !mine ? 'The computer’s turn' : s.thrown > 2 ? 'Pick a box' : s.thrown ? `Throw again (${3 - s.thrown} left)` : 'Throw')),
    h('div', { class: 'fd-card' }, h('section', {}, h('header', {}, h('span', {}, 'Upper half'), h('small', {}, up >= 63 ? '35 extra' : `${up} of 63 for the extra`)), [0, 1, 2, 3, 4, 5].map(box)), h('section', {}, h('header', {}, h('span', {}, 'Lower half'), h('small', {}, 'You, then the computer')), [6, 7, 8, 9, 10, 11, 12].map(box)))];
  } });
export const start = game.start;
