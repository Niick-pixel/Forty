// What the board games against the computer share: who is who on the right, and men that keep their name while they move.
import { h } from '../../../ui/dom.js';

/** You and the computer, whose turn it is, a number each and one line below. you, pc: a piece to show · */
export function sides(ui, { you, pc, a, b, text = '', names = ['You', 'Computer'] }) {
  return h('div', { class: 'sides' }, h('p', { class: ui.mine ? 'on' : '' }, you, h('b', {}, names[0]), h('strong', {}, String(a))), h('p', { class: ui.mine || ui.over ? '' : 'on' }, pc, h('b', {}, names[1]), h('strong', {}, String(b))), text ? h('small', {}, text) : null);
}

/** Gives every man a name and follows him: a place that lost its man and a place that got one of the same side are one move. */
export function names(owner = (v) => v) {
  let old = null; let id = []; let n = 0;
  return (b) => {
    const now = new Array(b.length).fill(0); const gone = [];
    b.forEach((v, i) => { const was = old && owner(old[i]); if (owner(v) && was === owner(v)) now[i] = id[i]; else if (was) gone.push(i); });
    b.forEach((v, i) => { if (!owner(v) || now[i]) return; const k = gone.findIndex((g) => owner(old[g]) === owner(v)); now[i] = k >= 0 ? id[gone.splice(k, 1)[0]] : ++n; });
    old = b.slice(); id = now; return now;
  };
}
