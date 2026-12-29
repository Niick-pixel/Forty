// Puts the light of the hour over the background, if you switched it on. One look every ten minutes, no animation loop.
import { h } from './dom.js';
import { state } from '../state.js';
import { lightAt } from '../../shared/day-light.js';

let veil = null; let timer = 0;

export function applyDayLight(now = new Date()) {
  const on = Boolean(state.settings?.dayLight);
  if (!on) { veil?.remove(); veil = null; clearInterval(timer); timer = 0; return; }
  if (!veil) { veil = h('i', { class: 'daylight' }); document.getElementById('wallpaper').append(veil); }
  if (!timer) timer = setInterval(() => applyDayLight(), 10 * 60 * 1000);
  const { r, g, b, a } = lightAt(now.getHours() + now.getMinutes() / 60); veil.style.background = `linear-gradient(rgba(${r},${g},${b},${a * 0.7}), rgba(${r},${g},${b},${a}))`;
}
