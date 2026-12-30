// Shared renderer state (settings mirror, loaded once and kept in sync by shell.js).
/** Where Life starts. */
export const lifeStart = () => '/life/today';
/** Goals and Focus are off until you switch them on. While they're off, nothing else in Life points to them. */
export const pageOn = (id) => state.settings.nav.life.some((n) => n.id === id && !n.off);
export const state = {
  settings: null,
  cameFrom: null, // the page Settings was opened from
};

// The last thing you were doing in Mind, for "Continue where you left off". Losing it costs a click.
const KINDS = [[/^\/gym\/play\//, 'Game'], [/^\/gym\/learn\/keyword\//, 'Topic'], [/^\/gym\/chess\/./, 'Chess lesson'], [/^\/gym\/train\/playlist\//, 'Playlist']];
export const continueAt = {
  get() { try { const x = JSON.parse(localStorage.getItem('continue')); return x && KINDS.some(([re]) => re.test(x.path)) && typeof x.label === 'string' ? x : null; } catch { return null; } },
  set(path, label) { const kind = KINDS.find(([re]) => re.test(path))?.[1]; if (kind && label) try { localStorage.setItem('continue', JSON.stringify({ path, label: label.slice(0, 80), kind })); } catch { /* fine */ } },
};
