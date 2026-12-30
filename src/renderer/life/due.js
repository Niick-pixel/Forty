// What is due today, as a button next to the title.
import { pill } from '../ui/kit.js';
import { act } from './forms.js';
import { face, battery, FEEL } from './feel.js';
import { icon } from '../ui/icons.js';
import { h, fill } from '../ui/dom.js';
import { openCheckin } from './checkin.js';
import { pageOn } from '../state.js';


/** The check-in is always one tap away, and stands out until you did it. */
function checkinPill() { const b = pill('Check-in', act(() => openCheckin()), { ic: 'heart' }); b.classList.add('ck-open');
  b.mark = (d) => { b.classList.toggle('dot', Boolean(d.canCheckIn)); const said = d.checkedIn && d.mood; b.setAttribute('aria-label', said ? `Check-in: ${FEEL[d.mood - 1][1].toLowerCase()} today. Change it` : 'Check-in'); fill(b, said ? [face(d.mood - 1), d.energy ? battery(d.energy - 1) : null] : [icon('heart'), 'Check-in']); }; return b; }
function reviewPill() { const b = pill('Weekly review', () => { location.hash = '#/life/review'; }, { cls: 'dot' }); b.hidden = true; return b; }

/** The same three, twice: next to the title, and in the plan card where a low window has no room for that row. */
export function dueSet() {
  const review = reviewPill(); const year = pill('', () => { location.hash = '#/life/new-year'; }); year.hidden = true;
  const checkin = checkinPill();
  return { all: [checkin, review, year], show(d) { checkin.mark(d); review.hidden = !d.review; year.hidden = !pageOn('year') || !d.newYear || Boolean(d.back); if (d.newYear) year.textContent = `Set up ${d.newYear.year}`; } };
}
