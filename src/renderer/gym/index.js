// The Mind space: its pages, its navigation and its search.
import { h } from '../ui/dom.js';
import { searchGames, choose } from './games/registry.js';
import { renderHome } from './views/home.js';
import { renderTrain } from './views/train.js';
import { renderMix } from './views/mix.js';
import { renderGames } from './views/games.js';
import { renderPlay } from './views/play.js';
import { renderKeywords } from './views/keywords.js';
import { renderSession } from './views/session.js';
import { renderStats } from './views/stats.js';
import { renderReview, renderCards } from './views/review.js';
import { renderMap } from './views/map.js';
import { renderSkill, renderMarathon, renderPlaylists, renderPlaylist } from './views/modes.js';
import { renderWatch, renderRecall, renderLearned } from './views/watch.js';
import { renderCheckin } from './views/checkin.js';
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
  { id: 'learn', label: 'Learn', href: '#/gym/learn/keywords' },
  { id: 'review', label: 'Review', href: '#/gym/review' },
  { id: 'stats', label: 'Stats', href: '#/gym/stats' },
];

// Learn is one page with four tabs.
const LEARN = [['keywords', 'Keywords'], ['map', 'Curiosity map'], ['watch', 'Watch'], ['learned', 'Learned']];
const learn = (tab, render) => (view, params) => {
  view.append(h('nav', { class: 'subnav', 'aria-label': 'Learn' }, LEARN.map(([id, label]) => h('a', { href: `#/gym/learn/${id}`, 'aria-current': id === tab ? 'page' : null }, label))));
  return render(view, params);
};

export const routes = [
  [/^\/gym\/home$/, 'home', renderHome],
  [/^\/gym\/train$/, 'train', renderTrain],
  [/^\/gym\/five$/, 'train', renderFive],
  [/^\/gym\/train\/paths$/, 'train', renderPaths],
  [/^\/gym\/train\/path\/([a-z-]+)$/, 'train', renderPath],
  [/^\/gym\/train\/mix$/, 'train', renderMix],
  [/^\/gym\/train\/checkin$/, 'train', renderCheckin],
  [/^\/gym\/train\/marathon$/, 'train', renderMarathon],
  [/^\/gym\/train\/playlists$/, 'train', renderPlaylists],
  [/^\/gym\/train\/playlist\/([a-z0-9-]+)$/, 'train', renderPlaylist],
  [/^\/gym\/train\/skill\/([a-z-]+)$/, 'train', renderSkill],
  [/^\/gym\/games$/, 'games', renderGames],
  [/^\/gym\/play\/([a-z0-9-]+)$/, 'games', renderPlay],
  [/^\/gym\/chess$/, 'chess', renderAcademy],
  [/^\/gym\/chess\/([a-z0-9-]+)$/, 'chess', renderLesson],
  [/^\/gym\/learn\/keywords$/, 'learn', learn('keywords', renderKeywords)],
  [/^\/gym\/learn\/keyword\/([a-z0-9-]+)$/, 'learn', renderSession],
  [/^\/gym\/learn\/map$/, 'learn', learn('map', renderMap)],
  [/^\/gym\/learn\/watch$/, 'learn', learn('watch', renderWatch)],
  [/^\/gym\/learn\/watch\/recall\/([^/]+)$/, 'learn', renderRecall],
  [/^\/gym\/learn\/learned$/, 'learn', learn('learned', renderLearned)],
  [/^\/gym\/review$/, 'review', renderReview],
  [/^\/gym\/review\/cards$/, 'review', renderCards],
  [/^\/gym\/stats\/milestones$/, 'stats', renderMilestones],
  [/^\/gym\/stats$/, 'stats', renderStats],
];

const PAGES = [['The daily five', '#/gym/five'], ['Skill paths', '#/gym/train/paths'], ['Milestones', '#/gym/stats/milestones']];
export async function search(q) {
  const pages = PAGES.filter(([l]) => l.toLowerCase().includes(q.trim().toLowerCase())).map(([label, href]) => ({ label, kind: 'Page', href }));
  const games = searchGames(q).slice(0, 6).map(({ meta }) => ({ label: meta.name, kind: 'Game', href: `#/gym/play/${meta.id}` }));
  const keywords = (await window.api.searchKeywords(q, { limit: 8 })).map((k) => ({ label: k.term, kind: k.domainLabel, href: `#/gym/learn/keyword/${k.id}` }));
  return [...pages, ...games, ...keywords];
}
