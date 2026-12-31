// The Mind space: its pages, its navigation and its search.
import { h } from '../ui/dom.js';
import { searchGames, choose } from './games/registry.js';
import { renderHome } from './views/home.js';
import { renderTrain } from './views/train.js';
import { renderSession as renderRun, renderMixNow, renderCheckin } from './views/run.js';
import { renderGames } from './views/games.js';
import { renderPlay } from './views/play.js';
import { renderMap, renderTopics } from './views/learn.js';
import { renderSession } from './views/session.js';
import { renderStats } from './views/stats.js';
import { renderCards } from './views/review.js';
import { renderWatch, renderRecall } from './views/watch.js';
import { renderFive } from './views/five.js';
import { renderPaths, renderPath } from './views/paths.js';
import { renderMilestones } from './views/milestones.js';
import { renderAcademy, renderLesson } from './views/academy.js';

/** Which games are in the list is your choice. Called with your settings at the start and after each change. */
export const settled = choose;

export const nav = [
  { id: 'home', label: 'Home', href: '#/gym/home' },
  { id: 'train', label: 'Train', href: '#/gym/train' },
  { id: 'games', label: 'Games', href: '#/gym/games' },
  { id: 'chess', label: 'Chess', href: '#/gym/chess' },
  { id: 'learn', label: 'Learn', href: '#/gym/learn/map' },
  { id: 'stats', label: 'Stats', href: '#/gym/stats' },
];

// the old pages for each way to train are choices on Train now
const way = (mode) => (view, params) => renderTrain(view, Object.assign(params || new URLSearchParams(), { mode }));

export const routes = [
  [/^\/gym\/home$/, 'home', renderHome],
  [/^\/gym\/train$/, 'train', renderTrain],
  [/^\/gym\/five$/, 'train', renderFive],
  [/^\/gym\/train\/paths$/, 'train', renderPaths],
  [/^\/gym\/train\/path\/([a-z-]+)$/, 'train', renderPath],
  [/^\/gym\/train\/session$/, 'train', renderRun],
  [/^\/gym\/train\/mix$/, 'train', (view, params) => (params?.get('go') === '1' ? renderMixNow(view) : way('mix')(view, params))],
  [/^\/gym\/train\/checkin$/, 'train', renderCheckin],
  [/^\/gym\/train\/marathon$/, 'train', way('marathon')],
  [/^\/gym\/train\/playlists$/, 'train', way('playlist')],
  [/^\/gym\/train\/playlist\/([a-z0-9-]+)$/, 'train', way('playlist')],
  [/^\/gym\/train\/skill\/([a-z-]+)$/, 'train', way('skill')],
  [/^\/gym\/games$/, 'games', renderGames],
  [/^\/gym\/play\/([a-z0-9-]+)$/, 'games', renderPlay],
  [/^\/gym\/chess$/, 'chess', renderAcademy],
  [/^\/gym\/chess\/([a-z0-9-]+)$/, 'chess', renderLesson],
  [/^\/gym\/learn\/map$/, 'learn', renderMap],
  [/^\/gym\/learn\/keywords$/, 'learn', renderTopics],
  [/^\/gym\/learn\/cards$/, 'learn', renderCards],
  [/^\/gym\/learn\/watch$/, 'learn', renderWatch],
  [/^\/gym\/learn\/watch\/recall\/([^/]+)$/, 'learn', renderRecall],
  [/^\/gym\/learn\/keyword\/([a-z0-9-]+)$/, 'learn', renderSession],
  [/^\/gym\/stats\/milestones$/, 'stats', renderMilestones],
  [/^\/gym\/stats$/, 'stats', renderStats],
];

const PAGES = [['The daily five', '#/gym/five'], ['Skill paths', '#/gym/train/paths'], ['Milestones', '#/gym/stats/milestones'], ['The sky of topics', '#/gym/learn/map'], ['Topics', '#/gym/learn/keywords'], ['Cards', '#/gym/learn/cards'], ['Watch', '#/gym/learn/watch']];
export async function search(q) {
  const pages = PAGES.filter(([l]) => l.toLowerCase().includes(q.trim().toLowerCase())).map(([label, href]) => ({ label, kind: 'Page', href }));
  const games = searchGames(q).slice(0, 6).map(({ meta }) => ({ label: meta.name, kind: 'Game', href: `#/gym/play/${meta.id}` }));
  const keywords = (await window.api.searchKeywords(q, { limit: 8 })).map((k) => ({ label: k.term, kind: k.domainLabel, href: `#/gym/learn/keyword/${k.id}` }));
  return [...pages, ...games, ...keywords];
}
