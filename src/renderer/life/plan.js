// Plan: your week with its to-dos beside it, a day with its hours, the month as a whole, or only the to-dos.
// One page, and it remembers which one you looked at.
import { segmented } from '../ui/kit.js';
import { renderWeek } from './week.js';
import { renderCalendar } from './calendar.js';
import { renderTodo } from './todo.js';
import { renderAgain } from './again.js';

const VIEWS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['todo', 'To-do']];
const is = (v) => VIEWS.some(([x]) => x === v);
const kept = () => { try { return localStorage.getItem('plan.view'); } catch { return null; } };

export function renderPlan(view, params) {
  const asked = params?.get('view'); const lists = asked === 'lists';
  const now = lists ? 'todo' : is(asked) ? asked : params?.get('from') ? 'week' : params?.get('m') ? 'month' : params?.get('day') ? 'day' : is(kept()) ? kept() : 'week';
  try { localStorage.setItem('plan.view', now); } catch { /* fine */ }
  const tabs = segmented({ label: 'Day, week, month or to-dos', options: VIEWS, value: now, onChange: (v) => { location.hash = `#/life/plan?view=${v}`; } });
  if (lists) return renderAgain(view, params, tabs);
  if (now === 'todo') return renderTodo(view, params, tabs);
  return now === 'month' ? renderCalendar(view, params, tabs) : renderWeek(view, params, tabs, { one: now === 'day' });
}
