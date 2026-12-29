// Plan: a day with its hours, your week, or the month as a whole. One page, and it remembers which one you looked at.
import { segmented } from '../ui/kit.js';
import { renderWeek } from './week.js';
import { renderCalendar } from './calendar.js';

const VIEWS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];
const kept = () => { try { return localStorage.getItem('plan.view'); } catch { return null; } };

export function renderPlan(view, params) {
  const asked = params?.get('view'); const now = VIEWS.some(([v]) => v === asked) ? asked : params?.get('from') ? 'week' : params?.get('m') ? 'month' : params?.get('day') ? 'day' : VIEWS.some(([v]) => v === kept()) ? kept() : 'week';
  try { localStorage.setItem('plan.view', now); } catch { /* fine */ }
  const tabs = segmented({ label: 'Day, week or month', options: VIEWS, value: now, onChange: (v) => { location.hash = `#/life/plan?view=${v}`; } });
  return now === 'month' ? renderCalendar(view, params, tabs) : renderWeek(view, params, tabs, { one: now === 'day' });
}
