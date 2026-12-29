// When a book will be done, from how much you've really read lately. Nothing until three days with pages.
import { addDays } from './recurrence.js';

/** b: { pages, current_page, pace (pages a day, days off included), finished_at } → { date, pace } or null. */
export function doneAround(b, today) {
  if (!b.pages || b.finished_at || !(b.pace > 0) || b.current_page >= b.pages) return null;
  const days = Math.ceil((b.pages - b.current_page) / b.pace); return days > 730 ? null : { date: addDays(today, days), pace: b.pace < 10 ? Math.round(b.pace * 10) / 10 : Math.round(b.pace) };
}
