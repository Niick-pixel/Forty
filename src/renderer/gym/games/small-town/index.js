import { meta, make, over, put, now, brings, value, score, KINDS } from './logic.js';
import { tableGame } from '../_engine/table.js';
import { house, EMPTY } from './houses.js';
import { still } from '../../stage/pieces.js';
import { h } from '../../../ui/dom.js';

export { meta };
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`; const svg = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstChild; };
const look = (i) => (i * 7 + 3) % 3;
export const game = tableGame({ meta, make, over, cls: 'small-town', sound: null, giveUp: (s) => over(s, true), hud: (s) => [['Town', `${score(s)} points`], ['Places left', s.offers.length - s.round]], colors: ['#ffd76a', '#ffb45a', '#fff3c4'],
  stage: (stage, s) => stage.grid(s.size, s.size / 2 + 1.1, { cap: 300, frame: 0 }),
  key(s, n, ui) { if (!/^[123]$/.test(n)) return false; ui.act(() => { s.pick = Number(n) - 1; }, 'tap'); return true; },
  mount(board, ui) {
    const lots = []; let town = null; let before = null;
    const fly = (el, n, k) => { const b = h('b', { class: `st-fly ${n < 0 ? 'bad' : ''}` }, signed(n)); el.append(b); b.animate(still() ? [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }] : [{ opacity: 0, translate: '0 60%', scale: '.6' }, { opacity: 1, translate: '0 0', scale: '1.15', offset: 0.2 }, { opacity: 1, translate: '0 -20%', scale: '1', offset: 0.7 }, { opacity: 0, translate: '0 -90%' }], { duration: 1150, delay: k * 110, fill: 'both', easing: 'ease-out' }).finished.then(() => b.remove(), () => b.remove()); ui.sound('note', { note: n < 0 ? 0 : 3 + k * 2, after: 0.16 + k * 0.11, gain: 0.7 }); };
    const build = (s) => { town = h('div', { class: 'st-town', style: { '--n': s.size } }, s.map.map((v, i) => { const x = i % s.size; const y = Math.floor(i / s.size); const el = h('div', { class: 'st-lot', style: { '--x': x, '--y': y, zIndex: x + y } }); lots.push({ el, kind: undefined }); return el; })); board.append(town); };
    return { draw(s) {
      if (!town) build(s); const list = now(s); const k = list[s.pick]; const fresh = before && s.last >= 0 && before.map[s.last] !== s.map[s.last];
      s.map.forEach((v, i) => {
        const lot = lots[i]; const { el } = lot; if (v) { if (lot.kind !== v) { lot.kind = v; el.className = `st-lot has ${v}`; el.replaceChildren(svg(house(v, look(i)))); el.append(h('span', { class: 'st-tag' })); } const n = value(s, i); const tag = el.querySelector('.st-tag'); tag.textContent = v === 'lake' ? '' : String(n).replace('-', '−'); tag.classList.toggle('bad', n < 0); tag.title = `${KINDS[v][1]}: ${n}`; return; }
        const n = k ? brings(s, k, i) : 0; const id = `${k}${n}${ui.over}`; if (lot.kind === id) return; lot.kind = id; el.className = 'st-lot'; const had = el.contains(document.activeElement);
        const b = h('button', { type: 'button', 'data-k': `p${i}`, class: n > 0 ? 'up' : n < 0 ? 'down' : '', disabled: !k || ui.over, 'aria-label': `Place ${i + 1}, brings ${n}`, onclick: () => ui.act(() => { put(s, i); ui.say(`${KINDS[k][1]}: ${signed(s.gain)}.`, s.gain < 0 ? 'bad' : 'ok'); }) }); const ghost = k ? svg(house(k, look(i))) : null; ghost?.classList.add('ghost'); el.replaceChildren(svg(EMPTY), b, ...(ghost ? [ghost] : []), h('b', { class: 'st-gain' }, signed(n))); if (had) b.focus({ preventScroll: true });
      });
      if (fresh) { const i = s.last; ui.sound('wood', { at: lots[i].el }); const pic = lots[i].el.querySelector('svg'); if (!still()) { pic.animate([{ translate: '0 -46%', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.62, easing: 'ease-out' }, { scale: '1.05 .9', offset: 0.76 }, { scale: '1' }], { duration: 380, easing: 'cubic-bezier(.4, 0, .8, .6)' }); for (let q = 0; q < 6; q++) { const p = h('i', { class: 'st-dust' }); lots[i].el.append(p); p.animate([{ translate: '0 0', scale: '.4', opacity: 0.9 }, { translate: `${(q - 2.5) * 34}% ${q % 2 ? 24 : -8}%`, scale: '1.3', opacity: 0 }], { duration: 480, delay: 210, easing: 'ease-out', fill: 'both' }).finished.then(() => p.remove(), () => p.remove()); } }
        let c = 0; const order = [i, ...s.map.keys()].filter((j, q, all) => all.indexOf(j) === q); for (const j of order) { if (!s.map[j]) continue; const n = value(s, j) - (before.map[j] ? value(before, j) : 0); if (n) fly(lots[j].el, n, c++); } }
      before = { ...s, map: s.map.slice() }; if (ui.over && !town.classList.contains('night')) { town.classList.add('night'); town.querySelectorAll('.w').forEach((w, i) => { w.style.transitionDelay = `${200 + ((i * 37) % 60) * 20}ms`; }); }
    } };
  },
  side(s, ui) { const list = now(s); return h('div', { class: 'st-side' }, list.length ? null : h('strong', {}, 'The town is finished'), list.map((q, i) => h('button', { type: 'button', class: `st-offer${i === s.pick ? ' on' : ''}`, 'aria-pressed': String(i === s.pick), onclick: () => ui.act(() => { s.pick = i; }, 'tap') }, h('span', { class: 'e' }, svg(house(q, i))), h('span', {}, h('b', {}, KINDS[q][1]), h('small', {}, KINDS[q][2])), h('kbd', {}, String(i + 1))))); } });
export const start = game.start;
