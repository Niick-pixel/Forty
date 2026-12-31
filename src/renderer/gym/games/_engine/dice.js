// Dice that really tumble: a cube of six faces, turned until the right one is in front.
import { h } from '../../../ui/dom.js';
import { still } from '../../stage/pieces.js';
const DOTS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
const TURN = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
/** One die. --die is its size. roll(n) tumbles to n, show(n) lies there at once. */
export function die(n = 1, cls = '') {
  const cube = h('span', { class: 'die-cube' }, [1, 2, 3, 4, 5, 6].map((k) => h('i', { class: `f${k}` }, DOTS[k].map(([x, y]) => h('b', { style: { left: `${24 + x * 26}%`, top: `${24 + y * 26}%` } }))))); const el = h('span', { class: `die ${cls}`, role: 'img' }, cube); let run = null;
  const to = (k) => { const [x, y] = TURN[k]; return `rotateX(${x}deg) rotateY(${y}deg)`; };
  const show = (k) => { run?.cancel(); cube.style.transform = to(k); el.setAttribute('aria-label', `Die: ${k}`); el.value = k; };
  show(n); return Object.assign(el, { show, roll(k, { ms = 700, delay = 0 } = {}) { show(k); if (still()) return; const [x, y] = TURN[k]; const s = Math.random() < 0.5 ? 1 : -1; const a = 360 + Math.round(Math.random()) * 360; run = cube.animate([{ transform: `rotateX(${x + a * s}deg) rotateY(${y - a}deg) rotateZ(${s * 200}deg)` }, { transform: `rotateX(${x}deg) rotateY(${y}deg) rotateZ(0deg)` }], { duration: ms, delay, easing: 'cubic-bezier(.16, .7, .3, 1)', fill: 'backwards' }); el.animate([{ translate: `${-s * 130}% -160%`, scale: '1.35' }, { translate: `${-s * 30}% 0`, scale: '1', offset: 0.42 }, { translate: `${-s * 12}% -34%`, offset: 0.62 }, { translate: '0 0', offset: 0.84 }, { translate: '0 0' }], { duration: ms, delay, easing: 'ease-out', fill: 'backwards' }); } });
}
