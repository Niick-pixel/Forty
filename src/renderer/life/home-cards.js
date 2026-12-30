// The low cards at the top of Home: one picture, one number, one thing to tap. Their name is inside, so there's
// no header, and the same shape works from 92 to 150 px.
import { h, plural } from '../ui/dom.js';
import { ring } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act } from './forms.js';
import { RESTED, FEEL, ENERGY } from './feel.js';
import { addDays } from '../../shared/recurrence.js';
import { goingLine } from './progress.js';

export const glance = (name, ic, viz, figure, sub, ...side) => h('div', { class: 'glance' }, h('div', { class: 'glance-viz' }, viz),
  h('div', { class: 'glance-say' }, h('h2', {}, icon(ic), name), h('div', { class: 'glance-figure' }, figure), sub ? h('p', { class: 'small muted' }, sub) : null), side.some(Boolean) ? h('div', { class: 'glance-side' }, side) : null);

const roll = (text) => h('span', { class: 'figure', 'data-roll': '1', style: { '--fs': 'clamp(30px, 34cqh, 46px)' } }, text);

/** What you've finished today, out of everything today asks. */
export const doneCard = {
  name: 'Done today', icon: 'check', quiet: true, href: '#/life/plan?view=day', tall: 142, part: (d) => [d.date, d.share, d.things, goingLine(d), d.did?.length],
  draw(d) {
    const n = Math.round(d.share * d.things); const all = d.things > 0 && n === d.things; const more = d.did?.length || 0;
    return glance('Done today', 'check', ring(d.things ? d.share : 0, d.things ? `${n} of ${d.things} done` : 'Nothing planned', all ? icon('check') : h('div', { class: 'figure' }, d.things ? `${Math.round(d.share * 100)}` : '0', h('small', {}, '%'))),
      d.things ? [roll(String(n)), h('span', { class: 'of' }, `of ${d.things}`)] : h('b', {}, 'Nothing planned'), all ? 'Everything is done. The rest of the day is yours.' : goingLine(d) || (d.things ? `${plural(d.things - n, 'thing')} left${more > n ? `, ${more} ticked in all` : ''}.` : 'A free day, or add something with New.'));
  },
};

/** How you are: what the check-in says, and the last two weeks as small squares. */
export function feelCard({ face, battery, open }) {
  return {
    name: 'How you are', icon: 'heart', quiet: true, href: '#/life/body/mood', tall: 142, part: (d) => [d.date, d.mood, d.energy, d.sleepWell, d.tags, d.answers, d.recent.map((x) => x.mood)],
    draw(d) {
      const mood = Object.fromEntries(d.recent.map((x) => [x.date, x.mood])); const days = Array.from({ length: 14 }, (_, i) => addDays(d.date, i - 13));
      const squares = h('div', { class: 'glance-days', role: 'img', 'aria-label': `Mood, the last 14 days: ${days.map((x) => (mood[x] ? FEEL[mood[x] - 1][1].toLowerCase() : 'nothing noted')).join(', ')}` }, days.map((x) => h('i', { class: [mood[x] && `m${mood[x]}`, x === d.date && 'today'].filter(Boolean).join(' ') || null })));
      const go = h('button', { class: `btn small ${d.mood ? '' : 'primary'}`, type: 'button', onclick: act(open) }, d.mood ? 'Change' : 'Check in');
      if (!d.mood) return glance('How you are', 'heart', h('span', { class: 'glance-face empty' }, face(2)), h('b', {}, 'Not said yet'), 'A few taps set up the day.', squares, go);
      const rest = [d.energy ? `${ENERGY[d.energy - 1].toLowerCase()} energy` : null, d.sleepWell ? ['not rested', 'a bit rested', 'rested'][d.sleepWell - 1] : null].filter(Boolean).join(', ');
      return glance('How you are', 'heart', h('span', { class: `glance-face m${d.mood}` }, face(d.mood - 1)), [h('b', {}, FEEL[d.mood - 1][1]), d.energy ? h('span', { class: 'glance-bat', title: ENERGY[d.energy - 1] }, battery(d.energy - 1)) : null], d.answers?.word?.length ? [d.answers.word.join(', '), rest].filter(Boolean).join(' · ') : d.tags?.length ? d.tags.slice(0, 3).join(', ') : rest, squares, go);
    },
  };
}
