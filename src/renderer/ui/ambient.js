// Sounds to work by: rain, waves, brown noise, a fire. Forty makes them itself from noise, so there are no
// files and nothing to download. They play while a focus session runs, and fall silent when it pauses or
// ends, and whenever a medicine is waiting for an answer.
const RATE = 44100;
export const AMBIENT = [['none', 'Quiet'], ['rain', 'Rain'], ['waves', 'Waves'], ['brown', 'Brown'], ['fire', 'Fire']];
const white = () => Math.random() * 2 - 1;

/** One loop of a sound, as samples from -1 to 1. Pure, so it can be tested. The ends are blended, so the loop has no click. */
export function loop(kind, seconds = 12, rate = RATE) {
  const n = Math.floor(seconds * rate); const over = Math.floor(rate * 0.6); const out = new Float32Array(n + over); let b = 0; let lo = 0; let last = 0;
  const brown = () => { b = (b + 0.02 * white()) / 1.02; return b * 3.2; };
  if (kind === 'brown') for (let i = 0; i < out.length; i++) out[i] = brown();
  if (kind === 'waves') for (let i = 0; i < out.length; i++) { const t = (i % n) / n; const swell = 0.22 + 0.78 * Math.sin(Math.PI * ((t * 2) % 1)) ** 3; const w = white(); lo += (w - lo) * (0.05 + 0.14 * swell); out[i] = (lo * 1.5 + brown() * 0.35) * swell; }
  if (kind === 'rain') { for (let i = 0; i < out.length; i++) { const w = white(); lo += (w - lo) * 0.42; const high = w - last; last = w; out[i] = lo * 0.2 + high * 0.05 + brown() * 0.09; } drops(out, rate, 34, (t, f) => Math.sin(t * f * 6.283) * Math.exp(-t * 220) * 0.16, 1400, 4200); }
  if (kind === 'fire') { for (let i = 0; i < out.length; i++) out[i] = brown() * (0.3 + 0.08 * Math.sin((i / rate) * 2.1)); drops(out, rate, 7, (t) => white() * Math.exp(-t * 480) * 0.55, 0, 0); drops(out, rate, 22, (t) => white() * Math.exp(-t * 1300) * 0.22, 0, 0); }
  const res = out.slice(0, n); for (let i = 0; i < over; i++) { const k = i / over; res[i] = out[i] * Math.sqrt(k) + out[n + i] * Math.sqrt(1 - k); } // the tail runs into the start
  let top = 0; for (const v of res) top = Math.max(top, Math.abs(v)); if (top > 0) for (let i = 0; i < n; i++) res[i] *= 0.7 / top; return res;
}
/** Short sounds at random moments: `per` of them in a second. */
function drops(out, rate, per, shape, f0, f1) { const count = Math.floor((out.length / rate) * per); const len = Math.floor(rate * 0.03); for (let k = 0; k < count; k++) { const at = Math.floor(Math.random() * (out.length - len)); const f = f0 + Math.random() * (f1 - f0); const g = 0.3 + Math.random() * 0.7; for (let i = 0; i < len; i++) out[at + i] += shape(i / rate, f) * g; } }

let ctx = null; let now = null; let gain = null; let volume = 0.4; let kind = 'none'; let watch = [];
const read = (k, d) => { try { return localStorage.getItem(`ambient.${k}`) ?? d; } catch { return d; } }; const keep = (k, v) => { try { localStorage.setItem(`ambient.${k}`, String(v)); } catch { /* fine */ } };
export const chosen = () => ({ kind: AMBIENT.some(([k]) => k === read('kind', 'none')) ? read('kind', 'none') : 'none', volume: Math.min(1, Math.max(0, Number(read('volume', 0.4)) || 0)) });
export const playing = () => kind;

/** Plays one, or stops with 'none'. Remembers the choice; it starts only when you're in a session. */
export function ambient(next = chosen().kind, v = chosen().volume, { save = true } = {}) {
  if (save) { keep('kind', next); keep('volume', v); } volume = v; if (gain && next === kind) { gain.gain.setTargetAtTime(volume * volume, ctx.currentTime, 0.1); return; }
  hush(); if (next === 'none') return;
  try {
    ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); const data = loop(next); const buf = ctx.createBuffer(1, data.length, RATE); buf.copyToChannel(data, 0);
    gain = ctx.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(volume * volume, ctx.currentTime, 0.8); gain.connect(ctx.destination); now = ctx.createBufferSource(); now.buffer = buf; now.loop = true; now.connect(gain); now.start(); kind = next;
    watch = [window.api.onLifeChanged(check), window.api.onMedsChanged(check)]; check();
  } catch { hush(); /* no sound device: stay quiet */ }
}
async function check() { const [f, m] = await Promise.all([window.api.life.focus(), window.api.meds.page().catch(() => null)]).catch(() => [null, null]); if (!f?.current?.runningSince || m?.open.length) hush(); }
/** Fades out. The choice stays for next time. */
export function hush() { for (const off of watch) off(); watch = []; kind = 'none'; const [g, s] = [gain, now]; gain = null; now = null; if (!g) return; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => { try { s.stop(); g.disconnect(); if (!now) ctx.suspend().catch(() => {}); } catch { /* already gone */ } }, 900); }
