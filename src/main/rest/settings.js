// What you can choose about breaks. Kept in rest.json next to the other settings, one set per computer: the desk,
// the screens and the music belong to the PC in front of you.
const crypto = require('crypto');

const TIPS = ['Look at something far away. Let your eyes soften.', 'Roll your shoulders back, slowly, five times.', 'Unclench your jaw. Drop your shoulders.', 'Stand up and stretch toward the ceiling.',
  'Take a sip of water.', 'Close your eyes and just listen.', 'Blink slowly a few times. Your eyes will thank you.', 'Stretch your wrists and fingers gently.'];

const DEFAULTS = {
  enabled: false, // until you start it, or your Focus Point settings come along
  // rhythm
  workMinutes: 45, breakMinutes: 2, longBreakEnabled: true, longBreakEvery: 4, longBreakMinutes: 10, warningSeconds: 60, pauseMedia: true, idleResetMinutes: 5,
  // the break screen
  strictMode: false, allowSkip: true, allowSnooze: true, snoozeMinutes: 5, confirmEnd: false, breakActivity: 'alternate', showTips: true, tips: TIPS,
  // when it waits
  zones: [], holdForFullscreen: true, fullscreenMaxWaitMinutes: 0, holdForFocus: true, holdForGames: true,
  // standing
  standEnabled: false, standEveryMinutes: 60, standMinutes: 15, standRoutine: 'short', standVoice: false, standMuted: false, standGuideSeen: false, smartOrder: true,
  // sound
  soundEnabled: true, masterVolume: 0.7, mix: { rain: 0.7, ocean: 0, wind: 0, fire: 0, dream: 0.5, custom: 0 }, customFiles: [], customShuffle: true,
};
const NUMBERS = { workMinutes: [5, 180], breakMinutes: [0.5, 30], longBreakEvery: [2, 12], longBreakMinutes: [1, 60], warningSeconds: [0, 300], idleResetMinutes: [0, 60], snoozeMinutes: [1, 30], fullscreenMaxWaitMinutes: [0, 240], standEveryMinutes: [15, 240], standMinutes: [5, 90], masterVolume: [0, 1] };
const ONE_OF = { breakActivity: ['breathe', 'eyes', 'alternate', 'none'], standRoutine: ['short', 'full', 'stretch', 'mix', 'none'] };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MUSIC = /\.(mp3|wav|ogg|flac|m4a|aac|opus|webm)$/i;

const line = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const zone = (z) => (z && TIME.test(z.start) && TIME.test(z.end) ? {
  id: /^[\w-]{1,60}$/.test(z.id) ? z.id : crypto.randomUUID(), label: line(z.label, 60), start: z.start, end: z.end, enabled: z.enabled !== false,
  days: [...new Set((Array.isArray(z.days) ? z.days : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort(),
} : null);

/** Only what we know, and only if it makes sense. Everything else is left out. */
function clean(partial, now = DEFAULTS) {
  const out = {};
  for (const [k, v] of Object.entries(partial && typeof partial === 'object' ? partial : {})) {
    if (!(k in DEFAULTS)) continue;
    if (NUMBERS[k]) { const n = Number(v); if (Number.isFinite(n)) out[k] = Math.min(NUMBERS[k][1], Math.max(NUMBERS[k][0], n)); }
    else if (ONE_OF[k]) { if (ONE_OF[k].includes(v)) out[k] = v; }
    else if (k === 'zones') { if (Array.isArray(v)) out[k] = v.map(zone).filter(Boolean).slice(0, 12); }
    else if (k === 'tips') { if (Array.isArray(v)) out[k] = v.map((t) => line(t, 160)).filter(Boolean).slice(0, 40); }
    else if (k === 'customFiles') { if (Array.isArray(v)) out[k] = [...new Set(v.filter((f) => typeof f === 'string' && f.length < 1000 && MUSIC.test(f)))].slice(0, 200); }
    else if (k === 'mix') { out[k] = { ...now.mix }; for (const id of Object.keys(DEFAULTS.mix)) { const n = Number(v?.[id]); if (v?.[id] !== undefined && Number.isFinite(n)) out[k][id] = Math.min(1, Math.max(0, n)); } }
    else if (typeof v === typeof DEFAULTS[k]) out[k] = v;
  }
  return out;
}

module.exports = { DEFAULTS, clean, MUSIC };
