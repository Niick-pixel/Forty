// The sounds of the games, all made here with Web Audio: wood, stone, card, paper, bead, and notes on a scale that never clash.
// Off, Soft (the start) or Full. A game says what happened, never how loud it is.
import { state } from '../../state.js';
import { sharedAudio } from '../../ui/sounds.js';

export const LEVELS = [['off', 'Off', 'eyeoff'], ['soft', 'Soft', 'mic'], ['full', 'Full', 'bell']];
export const loudness = () => { const s = state.settings || {}; return s.gameSounds === false ? 'off' : ['off', 'full'].includes(s.gameSound) ? s.gameSound : 'soft'; };
export const setLoudness = (v) => { Object.assign(state.settings, { gameSound: v, gameSounds: v !== 'off' }); return window.api.setSettings({ gameSound: v, gameSounds: v !== 'off' }); };

const SCALE = [0, 2, 4, 7, 9]; // pentatonic
/** The frequency of step n of the scale, from C4. */
export const step = (n) => 261.63 * 2 ** ((12 * Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5]) / 12);

let noise = null; const busy = [];
const db = (x) => 10 ** (x / 20);
function hiss(ac) { if (!noise || noise.sampleRate !== ac.sampleRate) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; return s; }
function shape(ac, t, len, peak, attack = 0.002) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); return g; }
function sine(ac, out, { f, to = f, at = 0, len, gain, type = 'sine', attack }) { const t = ac.currentTime + at; const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); o.connect(shape(ac, t, len, gain, attack)).connect(out); o.start(t); o.stop(t + len + 0.02); }
function air(ac, out, { type = 'bandpass', f, to = f, q = 1, at = 0, len, gain }) { const t = ac.currentTime + at; const s = hiss(ac); const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(b).connect(shape(ac, t, len, gain)).connect(out); s.start(t, Math.random() * 0.6); s.stop(t + len + 0.02); }

// k: ±3 % each time. n: a step on the scale, where a sound has a pitch
const SOUNDS = {
  wood: (a, o, k) => { air(a, o, { f: 900 * k, q: 2, len: 0.035, gain: db(-8) }); sine(a, o, { f: 180 * k, to: 120, len: 0.08, gain: db(-10) }); },
  stone: (a, o, k) => { air(a, o, { f: 2400 * k, q: 3, len: 0.016, gain: db(-5) }); sine(a, o, { f: 320 * k, len: 0.05, gain: db(-11) }); },
  drop: (a, o, k, n) => { air(a, o, { f: 1500 * k, q: 2, len: 0.025, gain: db(-8) }); sine(a, o, { f: step(n - 5) * k, to: step(n - 5) * 0.8, len: 0.12, gain: db(-10) }); },
  card: (a, o, k) => air(a, o, { f: 3000 * k, to: 1000, q: 0.8, len: 0.09, gain: db(-15) }),
  paper: (a, o, k) => air(a, o, { type: 'highpass', f: 4000 * k, len: 0.06, gain: db(-21) }),
  pencil: (a, o, k) => { air(a, o, { f: 5200 * k, q: 1.4, len: 0.05, gain: db(-19) }); air(a, o, { f: 4300 * k, q: 1.4, at: 0.06, len: 0.06, gain: db(-20) }); },
  slide: (a, o, k) => { air(a, o, { type: 'lowpass', f: 700 * k, len: 0.09, gain: db(-13) }); air(a, o, { f: 1800 * k, q: 2, at: 0.07, len: 0.015, gain: db(-14) }); },
  bead: (a, o, k, n) => sine(a, o, { f: step(n + 5) * k, to: step(n + 5) * 1.5 * k, len: 0.08, gain: db(-14) }),
  tap: (a, o, k) => sine(a, o, { f: 640 * k, to: 420, len: 0.045, gain: db(-18) }),
  note: (a, o, _k, n) => { sine(a, o, { f: step(n), len: 0.42, gain: db(-14), attack: 0.006 }); sine(a, o, { f: step(n) * 2, len: 0.22, gain: db(-26), attack: 0.004 }); },
  lamp: (a, o, _k, n) => { sine(a, o, { f: step(n), len: 0.5, gain: db(-11), type: 'triangle', attack: 0.012 }); },
  no: (a, o) => { for (const at of [0, 0.09]) sine(a, o, { f: 140, at, len: 0.06, gain: db(-14) }); },
  dice: (a, o, k) => { for (let i = 0; i < 7; i++) air(a, o, { f: (1400 + i * 130) * k, q: 3, at: i * 0.07 + (i * i) * 0.006, len: 0.03, gain: db(-10 - i) }); },
  splash: (a, o, k) => { air(a, o, { type: 'lowpass', f: 1800 * k, to: 400, len: 0.4, gain: db(-13) }); for (const [i, at] of [0.04, 0.11, 0.2].entries()) sine(a, o, { f: 420 + i * 140, to: 760 + i * 120, at, len: 0.07, gain: db(-19) }); },
  pour: (a, o, k) => { air(a, o, { f: 700 * k, to: 1500, q: 1.2, len: 0.8, gain: db(-19) }); for (let i = 0; i < 7; i++) sine(a, o, { f: 380 + i * 55, to: 520 + i * 70, at: 0.05 + i * 0.1, len: 0.06, gain: db(-23) }); },
  boom: (a, o, k) => { air(a, o, { type: 'lowpass', f: 900 * k, to: 90, len: 0.35, gain: db(-6) }); sine(a, o, { f: 95, to: 40, len: 0.3, gain: db(-8) }); },
  win: (a, o) => { [0, 2, 4, 5, 7].forEach((n, i) => { const f = step(n + 5); sine(a, o, { f, at: i * 0.09, len: i === 4 ? 1.2 : 0.6, gain: db(-13), attack: 0.008 }); sine(a, o, { f: f * 2, at: i * 0.09, len: 0.4, gain: db(-25) }); }); },
  loss: (a, o) => [3, 1].forEach((n, i) => sine(a, o, { f: step(n), at: i * 0.24, len: 0.55, gain: db(-16), attack: 0.02 })),
};

/** Plays one. pan: −1 to 1, softly. note: a step of the scale. after: seconds from now. */
export function say(name, { pan = 0, note = 0, after = 0, gain = 1 } = {}) {
  const how = loudness(); if (how === 'off' || !SOUNDS[name] || document.hidden) return;
  if (after > 0.02) { const id = setTimeout(() => { waiting.delete(id); say(name, { pan, note, gain }); }, after * 1000); waiting.add(id); return; }
  try {
    const ac = sharedAudio(); const now = ac.currentTime; while (busy.length && busy[0] < now) busy.shift(); if (busy.length >= 8 && name !== 'win' && name !== 'loss') return; busy.push(now + 0.12);
    const out = ac.createGain(); out.gain.value = gain * (how === 'full' ? 1.1 : 0.45); const side = ac.createStereoPanner(); side.pan.value = Math.max(-0.3, Math.min(0.3, pan * 0.3)); out.connect(side).connect(ac.destination);
    SOUNDS[name](ac, out, 1 + (Math.random() - 0.5) * 0.06, note);
  } catch { /* no audio device: stay silent */ }
}
const waiting = new Set();
/** Forgets the sounds that haven't started: when a round is paused or left. */
export function hush() { for (const id of waiting) clearTimeout(id); waiting.clear(); }
