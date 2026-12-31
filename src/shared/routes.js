// Three spaces, one router. Every link from 1.x still works: it is rewritten to its new home here.
// Pure, so test/routes.test.mjs can check all of them.

// [old pattern, new path]. $1 is the captured part.
const MOVED = [
  [/^\/$/, '/life/today'],
  [/^\/life$/, '/life/today'],
  [/^\/life\/home$/, '/life/today'],
  [/^\/life\/morning$/, '/life/today?ask=checkin'],
  [/^\/gym$/, '/gym/home'],
  [/^\/work$/, '/work/jobs'],
  [/^\/life\/week$/, '/life/plan?view=week'],
  [/^\/life\/calendar$/, '/life/plan?view=month'],
  [/^\/life\/maps$/, '/life/notes?view=map'],
  [/^\/life\/cards$/, '/life/today'],
  [/^\/life\/me$/, '/life/body'],
  [/^\/life\/goals$/, '/life/year'],
  [/^\/mix$/, '/gym/train/mix'],
  [/^\/checkin$/, '/gym/train/checkin'],
  [/^\/marathon$/, '/gym/train/marathon'],
  [/^\/playlists$/, '/gym/train/playlists'],
  [/^\/playlist\/([a-z0-9-]+)$/, '/gym/train/playlist/$1'],
  [/^\/skill\/([a-z-]+)$/, '/gym/train/skill/$1'],
  [/^\/games$/, '/gym/games'],
  [/^\/play\/([a-z0-9-]+)$/, '/gym/play/$1'],
  [/^\/chess$/, '/gym/chess'],
  [/^\/chess\/([a-z0-9-]+)$/, '/gym/chess/$1'],
  [/^\/gym\/learn$/, '/gym/learn/map'],
  [/^\/keywords$/, '/gym/learn/keywords'],
  [/^\/keyword\/([a-z0-9-]+)$/, '/gym/learn/keyword/$1'],
  [/^\/map$/, '/gym/learn/map'],
  [/^\/watch$/, '/gym/learn/watch'],
  [/^\/watch\/recall\/([^/]+)$/, '/gym/learn/watch/recall/$1'],
  [/^\/learned$/, '/gym/learn/keywords?show=mine'],
  [/^\/gym\/learn\/learned$/, '/gym/learn/keywords?show=mine'],
  [/^\/(?:gym\/)?review$/, '/gym/learn/cards'],
  [/^\/(?:gym\/review\/)?cards$/, '/gym/learn/cards'],
  [/^\/stats$/, '/gym/stats'],
];

/** "#/play/stroop?d=3" → "/gym/play/stroop?d=3". New paths come back unchanged. */
export function canonical(hash) {
  const raw = String(hash || '').replace(/^#/, '') || '/';
  const q = raw.indexOf('?');
  const path = q < 0 ? raw : raw.slice(0, q);
  const query = q < 0 ? '' : raw.slice(q);
  if (path === '/life/todo') { const p = new URLSearchParams(query); p.set('view', p.get('view') === 'again' ? 'lists' : 'todo'); return `/life/plan?${p}`; } // To-do moved into Plan
  for (const [re, to] of MOVED) {
    const m = re.exec(path);
    if (m) { const now = to.replace('$1', m[1] ?? ''); return now.includes('?') && query ? `${now}&${query.slice(1)}` : now + query; }
  }
  return path + query;
}

/** Which space a path belongs to, or null for shared pages (settings, licenses…). */
export function spaceOf(path) {
  const m = /^\/(life|gym|work)(\/|$)/.exec(path);
  return m ? m[1] : null;
}

/** Pages where you're already training: a training reminder doesn't pull you out of them. */
export const isTraining = (path) => /^\/gym\/(play\/|chess|learn\/(?:keyword\/|cards)|train\/(session|mix|checkin|marathon|playlist|skill))/.test(path);

/** The page to reopen when you come back to a space. A game in progress becomes the games list. */
export const resumePath = (path) => (/^\/gym\/play\//.test(path) ? '/gym/games' : path.replace(/[?&](?:edit|ask|new)=[^&]*/, ''));

/** The spaces in the order of the switch. */
export const SPACES = [['life', 'Life'], ['work', 'Work'], ['gym', 'Mind']];
export const HOME = { life: '/life/today', gym: '/gym/home', work: '/work/jobs' };
