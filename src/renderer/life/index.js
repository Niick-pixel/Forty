// The Life space: its pages, its navigation and its search.
import { renderStory } from './story.js';
import { renderToday } from './today.js';
import { renderPlan } from './plan.js';
import { renderProjects, renderProject } from './projects.js';
import { renderHabit } from './habit.js';
import { renderReview } from './review.js';
import { renderMonthReview } from './month-review.js';
import { renderNewYear } from './new-year.js';
import { renderFocus } from './focus.js';
import { renderGoal } from './goal.js';
import { renderMeds } from './meds.js';
import { renderYear } from './year.js';
import { renderMaps } from './maps.js';
import { renderNotes } from './notes.js';
import { renderHabits } from './habits.js';
import { renderBody } from './body.js';
import { renderRoutine } from './routine.js';
import { renderThing } from './thing.js';
import { renderBooks } from './books.js';

const PAGES = [
  { id: 'today', label: 'Home', render: renderToday },
  { id: 'plan', label: 'Plan', render: renderPlan },
  { id: 'habits', label: 'Habits', render: renderHabits },
  { id: 'body', label: 'Body', render: renderBody },
  { id: 'meds', label: 'Meds', render: renderMeds },
  { id: 'notes', label: 'Notes', render: (view, params) => (params?.get('view') === 'map' ? renderMaps(view, params) : renderNotes(view, params)) },
  // off until you switch them on in Settings; Search opens them either way
  { id: 'year', label: 'Goals', render: renderYear },
  { id: 'focus', label: 'Focus', render: renderFocus },
];
export function life() {
  const pages = PAGES;
  return {
    nav: pages.map((p) => ({ id: p.id, label: p.label, href: `#/life/${p.id}` })),
    routes: [...pages.map((p) => [new RegExp(`^/life/${p.id}$`), p.id, p.render]), [/^\/life\/story$/, 'today', renderStory], [/^\/life\/review$/, 'today', renderReview], [/^\/life\/review\/month$/, 'today', renderMonthReview], [/^\/life\/new-year$/, 'year', renderNewYear], [/^\/life\/projects$/, 'year', renderProjects], [/^\/life\/habit\/([\w-]+)$/, 'habits', renderHabit], [/^\/life\/routine\/([\w-]+)$/, 'today', renderRoutine], [/^\/life\/body\/([\w-]+)$/, 'body', renderThing], [/^\/life\/books$/, 'body', renderBooks], [/^\/life\/projects\/([\w-]+)\/map$/, 'year', renderMaps], [/^\/life\/projects\/([\w-]+)$/, 'year', renderProject], [/^\/life\/year\/goal\/([\w-]+)$/, 'year', renderGoal]],
    search: async (q) => [
      ...pages.filter((p) => `${p.label}${p.id === 'today' ? ' today' : ''}`.toLowerCase().includes(q.toLowerCase())).map((p) => ({ label: p.label, kind: 'Page', href: `#/life/${p.id}` })),
      ...[['Projects', '#/life/projects'], ['Year', '#/life/year'], ['Progress', '#/life/body'], ['Books', '#/life/books'], ['Water', '#/life/body/water'], ['How rested', '#/life/body/sleep_q'], ['Moving', '#/life/body/move_min'], ['Mood', '#/life/body/mood'], ['For the doctor', '#/life/meds?view=doctor'], ['Medicine by month', '#/life/meds?view=month'], ['Week', '#/life/plan?view=week'], ['Month', '#/life/plan?view=month'], ['Day', '#/life/plan?view=day'], ['To-do', '#/life/plan?view=todo'], ['Lists you use again', '#/life/plan?view=lists'], ['Your year as a story', '#/life/story'], ['Monthly review', '#/life/review/month'], ['Focus map', '#/life/notes?view=map'], ['Weekly review', '#/life/review'], ['Check-in', '#/life/today?ask=checkin'], ['Evening check', '#/life/today?ask=tomorrow'], ['Set up the new year', '#/life/new-year']].filter(([t]) => t.toLowerCase().includes(q.toLowerCase())).map(([label, href]) => ({ label, kind: 'Page', href })),
      ...await window.api.life.find(q).catch(() => []), // without life.db the pages can still be found
    ],
  };
}
