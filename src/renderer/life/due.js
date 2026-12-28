// What is due today and has a page of its own, as a button next to the title: on Home and on Today.
import { pill } from '../ui/kit.js';

const life = window.api.life;
const hour = () => new Date().getHours();

/** Until it's done, the morning check-in stays one click away. */
export function morningPill() { const b = pill('Morning check-in', () => { location.hash = '#/life/morning'; }, { cls: hour() < 12 ? 'now' : '' }); b.hidden = true; life.morningDue().then((on) => { b.hidden = !on; }).catch(() => {}); return b; }
export function reviewPill() { const b = pill('Weekly review', () => { location.hash = '#/life/review'; }, { cls: 'now' }); b.hidden = true; return b; }

/** The same three for Today, twice: next to the title, and in the plan card where a low window has no room for that row. */
export function dueSet() {
  const review = reviewPill(); const year = pill('', () => { location.hash = '#/life/new-year'; }); year.hidden = true;
  return { all: [morningPill(), review, year], show(d) { review.hidden = !d.review; year.hidden = !d.newYear || Boolean(d.back); if (d.newYear) year.textContent = `Set up ${d.newYear.year}`; } };
}
