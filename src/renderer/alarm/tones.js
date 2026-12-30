// The alarm's sounds, made here so there's no file to go missing. Four strengths, and from the third
// on the pattern changes every minute, so you can't get used to it.
let ac = null; let out = null; let timer = null; let playing = null;

function audio() {
  if (!ac || ac.state === 'closed') {
    ac = new AudioContext();
    // a limiter, so "loud" stays clean instead of crackling
    out = new DynamicsCompressorNode(ac, { threshold: -10, ratio: 12, attack: 0.003, release: 0.1 });
    out.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function beep(f, at, len, gain, type = 'sine') {
  const t = ac.currentTime + at;
  const o = new OscillatorNode(ac, { frequency: f, type });
  const g = new GainNode(ac, { gain: 0 });
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.setValueAtTime(gain, t + Math.max(0.01, len - 0.04));
  g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + len + 0.02);
}
const BELL = [[1, 0.5, 3.4], [2, 0.22, 2.6], [2.76, 0.14, 1.6], [5.4, 0.05, 0.7]]; // what a small bell is made of: how high, how loud, how long
/** The calm start: three soft strokes, about eight seconds, and it stops by itself. */
export function bell() {
  const own = new AudioContext(); const soft = new GainNode(own, { gain: 0.42 }); soft.connect(own.destination);
  const now = own.currentTime + 0.05;
  [[0, 587.33], [2.2, 783.99], [4.4, 587.33]].forEach(([at, f]) => BELL.forEach(([k, gain, len]) => {
    const o = new OscillatorNode(own, { frequency: f * k }); const g = new GainNode(own, { gain: 0 }); const t = now + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(soft); o.start(t); o.stop(t + len + 0.05);
  }));
  setTimeout(() => own.close().catch(() => {}), 8500);
}
const gentle = (gain) => [523.25, 659.25, 783.99].forEach((f, i) => beep(f, i * 0.28, 0.5, gain));
// two high tones that cut through; a siren; a hammer; a stutter
const HARSH = [
  () => { for (let i = 0; i < 8; i++) beep(i % 2 ? 960 : 1240, i * 0.2, 0.17, 0.75, 'square'); },
  () => { for (let i = 0; i < 16; i++) beep(700 + 60 * (i < 8 ? i : 16 - i), i * 0.1, 0.11, 0.75, 'sawtooth'); },
  () => { for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) beep(1480, i * 0.6 + k * 0.13, 0.09, 0.8, 'square'); },
  () => { for (let i = 0; i < 6; i++) { beep(880, i * 0.28, 0.12, 0.7, 'square'); beep(1318, i * 0.28 + 0.12, 0.12, 0.7, 'square'); } },
];
const EVERY = [4000, 2200, 1900, 1900];

/** stage −1 is silence. `minute` picks the pattern. */
export function ring(stage, minute = 0) {
  const key = stage < 0 ? null : `${stage}:${stage >= 2 ? minute % HARSH.length : 0}`;
  if (key === playing) return;
  playing = key;
  clearInterval(timer);
  if (stage < 0) { if (ac && ac.state !== 'closed') ac.close().catch(() => {}); return; } // stops at once, mid-note
  audio();
  const go = () => { try { audio(); if (stage === 0) gentle(0.3); else if (stage === 1) gentle(0.85); else HARSH[minute % HARSH.length](); } catch { /* the main process beeps when audio fails */ } };
  go();
  timer = setInterval(go, EVERY[Math.min(stage, 3)]);
}

let lastTime = -1;
/** Is sound really coming out? The audio clock only moves while it does. */
export function audioRuns() {
  if (!playing) { lastTime = -1; return true; }
  if (!ac || ac.state !== 'running') return false;
  const moved = ac.currentTime !== lastTime;
  lastTime = ac.currentTime;
  return moved;
}
