// Once a day, the first time Forty opens: the logo lights up to forty percent, and then the rest. What the name means,
// in five seconds; any tap or key goes on. A medicine that rings always comes first.
import { h } from './dom.js';
import { calm } from './glass/quality.js';
import { dateFacts } from '../../shared/date-facts.js';

const NS = 'http://www.w3.org/2000/svg'; const R = 88; const C = 2 * Math.PI * R; const EASE = 'cubic-bezier(.5, 0, .15, 1)';
const s = (tag, a) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
const arc = (cls, from, to) => s('circle', { cx: 100, cy: 100, r: R, class: cls, transform: `rotate(${-90 + from * 360} 100 100)`, 'stroke-dasharray': `${C * (to - from)} ${C}` });

/** Shows it and resolves once it's gone. name: what Forty calls you. */
export function hello(name = '') {
  return new Promise((done) => {
    const svg = s('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true' }); const g = s('linearGradient', { id: 'hello-rest', x1: 0, y1: 1, x2: 1, y2: 0 }); g.append(s('stop', { offset: 0, 'stop-color': '#ff7a3d' }), s('stop', { offset: 1, 'stop-color': '#ffc26b' }));
    const track = arc('track', 0, 1); const lit = arc('lit', 0, .4); const rest = arc('rest', .43, .97); svg.append(g, track, rest, lit); const num = h('div', { class: 'hello-num' }, '40'); const box = h('div', { class: 'hello-ring' }, svg, num);
    const f = dateFacts(new Date()); const first = h('p', {}, 'When your mind says you’re done, you’re at 40 %.'); const second = h('p', { class: 'second' }, 'Forty is for the rest.'); const hi = h('p', { class: 'hi' }, `${f.hello.replace(/[.?]$/, '')}${name ? `, ${name}` : ''}${f.hello.slice(-1)} ${f.weekday}, ${f.day} ${f.month}.`);
    const el = h('dialog', { class: 'hello', 'aria-label': 'Forty. When your mind says you’re done, you’re at 40 percent. Forty is for the rest.', tabindex: 0 }, box, first, second, hi);
    let over = false; const timers = []; const later = (fn, ms) => timers.push(setTimeout(fn, ms)); const still = calm.matches; const off = window.api.onAlarmActive?.((on) => { if (on) end(true); });
    function end(now = false) {
      if (over) return; over = true; timers.forEach(clearTimeout); off?.(); const away = () => { if (el.open) el.close(); el.remove(); done(); };
      const to = document.querySelector('.brand .logo')?.getBoundingClientRect(); if (now || still || document.hidden || !to?.width) { away(); return; }
      const r = box.getBoundingClientRect(); [first, second, hi, num].forEach((x) => x.animate([{ opacity: getComputedStyle(x).opacity }, { opacity: 0 }], { duration: 160, fill: 'forwards' })); // the ring goes home, to the corner where the logo lives
      el.classList.add('leaving'); el.animate([{ background: getComputedStyle(el).backgroundColor }, { background: 'transparent' }], { duration: 460, fill: 'forwards' }); box.animate([{ transform: 'none' }, { transform: `translate(${to.left + to.width / 2 - r.left - r.width / 2}px, ${to.top + to.height / 2 - r.top - r.height / 2}px) scale(${to.width / r.width})` }], { duration: 480, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' }); setTimeout(away, 490);
    }
    el.addEventListener('click', () => end()); el.addEventListener('keydown', (e) => { if (!['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) { e.preventDefault(); end(); } }); el.addEventListener('cancel', (e) => { e.preventDefault(); end(); });
    document.body.append(el); el.showModal(); el.focus();
    if (still) { rest.style.opacity = .9; later(() => end(), 4200); return; }
    const show = (x, at, by = 16) => x.animate([{ opacity: 0, translate: `0 ${by}px` }, { opacity: 1, translate: '0 0' }], { duration: 520, delay: at, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'backwards' });
    const draw = (c, len, at, ms) => c.animate([{ strokeDashoffset: C * len, opacity: 0 }, { opacity: 1, offset: .04 }, { strokeDashoffset: 0, opacity: 1 }], { duration: ms, delay: at, easing: EASE, fill: 'backwards' });
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); box.animate([{ scale: .86 }, { scale: 1 }], { duration: 900, easing: 'cubic-bezier(.2, .9, .3, 1)' }); draw(lit, .4, 250, 1100); draw(rest, .54, 2350, 1200);
    const t0 = performance.now() + 250; const count = () => { if (over || num.textContent === '') return; const p = Math.min(1, Math.max(0, (performance.now() - t0) / 1100)); num.textContent = String(Math.round(40 * (1 - (1 - p) ** 2.4))); if (p < 1) requestAnimationFrame(count); }; count(); // it slows down as it gets there, like you
    later(() => box.animate([{ scale: 1 }, { scale: 1.045 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }), 3480); show(first, 1100); show(second, 2650); show(hi, 3300, 8); later(() => end(), 5600);
  });
}
