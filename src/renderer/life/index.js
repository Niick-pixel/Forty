// The Life space: its pages, its navigation and its search.
import { renderStory } from './story.js';
import { renderHome } from './home.js';
import { renderToday } from './today.js';
import { renderTodo } from './todo.js';
import { renderPlan } from './plan.js';
import { renderProjects, renderProject } from './projects.js';
import { renderHabit } from './habit.js';
import { renderReview } from './review.js';
import { renderMonthReview } from './month-review.js';
import { renderNewYear } from './new-year.js';
import { renderFocus } from './focus.js';
import { renderGoal } from './goal.js';
import { renderMeds } from './meds.js';
import { renderMorning } from './morning.js';
import { renderYear } from './year.js';
import { renderMaps } from './maps.js';
import { renderNotes } from './notes.js';
import { renderHabits } from './habits.js';
import { renderBody } from './body.js';
import { renderRoutine } from './routine.js';
import { renderThing } from './thing.js';
import { renderBooks } from './books.js';

const PAGES = [
  { id: 'home', label: 'Home', render: renderHome },
  { id: 'today', label: 'Today', render: renderToday },
  { id: 'todo', label: 'To-do', render: renderTodo },
  { id: 'plan', label: 'Plan', render: renderPlan },
  { id: 'habits', label: 'Habits', render: renderHabits },
  { id: 'body', label: 'Body', render: renderBody },
  { id: 'meds', label: 'Meds', render: renderMeds },
  { id: 'year', label: 'Goals', render: renderYear },
  { id: 'focus', label: 'Focus', render: renderFocus },
  { id: 'notes', label: 'Notes', render: (view, params) => (params?.get('view') === 'map' ? renderMaps(view, params) : renderNotes(view, params)) },
];
export function life() {
  const pages = PAGES;
  return {
    nav: pages.map((p) => ({ id: p.id, label: p.label, href: `#/life/${p.id}` })),
    routes: [...pages.map((p) => [new RegExp(`^/life/${p.id}$`), p.id, p.render]), [/^\/life\/story$/, 'year', renderStory], [/^\/life\/morning$/, 'today', renderMorning], [/^\/life\/review$/, 'today', renderReview], [/^\/life\/review\/month$/, 'today', renderMonthReview], [/^\/life\/new-year$/, 'year', renderNewYear], [/^\/life\/projects$/, 'year', renderProjects], [/^\/life\/habit\/([\w-]+)$/, 'habits', renderHabit], [/^\/life\/routine\/([\w-]+)$/, 'today', renderRoutine], [/^\/life\/body\/([\w-]+)$/, 'body', renderThing], [/^\/life\/books$/, 'body', renderBooks], [/^\/life\/projects\/([\w-]+)\/map$/, 'year', renderMaps], [/^\/life\/projects\/([\w-]+)$/, 'year', renderProject], [/^\/life\/year\/goal\/([\w-]+)$/, 'year', renderGoal]],
    search: async (q) => [
      ...pages.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).map((p) => ({ label: p.label, kind: 'Page', href: `#/life/${p.id}` })),
      ...[['Projects', '#/life/projects'], ['Year', '#/life/year'], ['Progress', '#/life/body'], ['Books', '#/life/books'], ['Water', '#/life/body/water'], ['Sleep', '#/life/body/sleep_min'], ['Moving', '#/life/body/move_min'], ['Mood', '#/life/body/mood'], ['For the doctor', '#/life/meds?view=doctor'], ['Medicine by month', '#/life/meds?view=month'], ['Week', '#/life/plan?view=week'], ['Month', '#/life/plan?view=month'], ['Day', '#/life/plan?view=day'], ['Lists you use again', '#/life/todo?view=again'], ['Monthly review', '#/life/review/month'], ['Focus map', '#/life/notes?view=map'], ['Weekly review', '#/life/review'], ['Morning check-in', '#/life/morning'], ['Set up the new year', '#/life/new-year']].filter(([t]) => t.toLowerCase().includes(q.toLowerCase())).map(([label, href]) => ({ label, kind: 'Page', href })),
      ...await window.api.life.find(q).catch(() => []), // without life.db the pages can still be found
    ],
  };
}
