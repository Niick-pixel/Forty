// Interviews: what's coming, what to prepare, and how it went.
import { h, fill, plural } from '../ui/dom.js';
import { choices, nothing, pill, checkCircle, iconButton } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { isEnd } from '../../shared/work.js';
import { work, live, act, undoToast, talkForm, when, ago, short, cap, toast } from './parts.js';

export async function renderInterviews(view, params) {
  let on = params.get('id'); let d = null; const page = h('div', { class: 'talks' }); const sub = h('span', {});
  const add = act(async () => { const { jobs } = await work.page(); const open = jobs.filter((j) => !isEnd(j.stage)).sort((a, b) => a.company.localeCompare(b.company)); if (!open.length) { toast('Add the job first.'); location.hash = '#/work/jobs'; return; } const id = await talkForm(null, null, open); if (id) { on = id; paint(); } });
  view.append(h('div', { class: 'life work fills' }, pageHead('Interviews', sub, pill('Add an interview', add, { ic: 'plus' })), page));
  const all = () => [...d.next, ...d.past]; const left = (t) => t.prep.filter((p) => !p.done).length;
  const pick = (t) => { on = t.id; history.replaceState(null, '', `#/work/interviews?id=${t.id}`); paint(); [...page.querySelectorAll('.talk-row')].find((x) => x.dataset.id === t.id)?.focus({ preventScroll: true }); };
  const row = (t) => h('button', { type: 'button', class: 'talk-row lg-inset', 'data-id': t.id, 'aria-pressed': String(t.id === on), onclick: () => pick(t) }, h('span', { class: 'day' }, h('b', { class: 'figure' }, String(Number(t.date.slice(8)))), h('span', { class: 'small' }, new Date(`${t.date}T12:00`).toLocaleDateString('en', { month: 'short' }))), h('span', { class: 'who' }, h('b', {}, t.job.company), h('span', { class: 'small muted' }, `${t.name}${t.time ? `, ${t.time}` : ''}`)), h('span', { class: 'small muted' }, t.date >= d.today ? (left(t) ? `${left(t)} to prepare` : 'Prepared') : ['Not rated', 'Badly', 'All right', 'Well'][t.how || 0]));

  function detail(t) {
    const past = t.date < d.today || (t.date === d.today && t.time && t.time < new Date().toTimeString().slice(0, 5)); const save = act((p) => work.editTalk(t.id, p)); const link = /^https:\/\/\S+$/.test(t.place);
    const notes = h('textarea', { 'aria-label': 'Notes', placeholder: past ? 'What they asked, what you’d say better' : 'What you want to say, and to ask', onchange: (e) => save({ notes: e.target.value }) }); notes.value = t.notes; notes.defaultValue = t.notes; const input = h('input', { type: 'text', maxlength: 200, placeholder: 'Something to prepare', 'aria-label': 'Add something to prepare' });
    return h('section', { class: 'lg-card talk-page' }, h('header', {}, h('div', {}, h('h2', {}, t.job.company), h('p', { class: 'muted' }, h('a', { href: `#/work/job/${t.job.id}` }, t.job.title))), pill('Change', () => talkForm(null, t))),
      h('div', { class: 'talk-facts' }, h('div', { class: 'lg-inset' }, h('span', { class: 'small muted' }, 'When'), h('b', {}, `${short(t.date)}${t.time ? `, ${t.time}` : ''}`), h('span', { class: 'small' }, cap(ago(t.date, d.today)) + (t.minutes ? `, ${t.minutes} min` : ''))), h('div', { class: 'lg-inset' }, h('span', { class: 'small muted' }, 'How'), h('b', {}, t.name), t.place ? (link ? h('button', { class: 'btn small', type: 'button', onclick: act(() => work.openTalk(t.id)) }, icon('link'), 'Open the link') : h('span', { class: 'small' }, t.place)) : h('span', { class: 'small muted' }, 'No place or link yet')), h('div', { class: 'lg-inset' }, h('span', { class: 'small muted' }, 'With'), h('b', {}, t.who || 'Not known yet'))),
      past ? h('div', { class: 'talk-how' }, h('h3', {}, 'How did it go?'), choices({ label: 'How did it go?', cols: 3, clear: true, options: [[1, 'Badly'], [2, 'All right'], [3, 'Well']], value: t.how, onChange: (v) => save({ how: v }) }), t.thanked ? h('p', { class: 'small muted' }, icon('check'), ' You thanked them.') : h('button', { class: 'btn small', type: 'button', onclick: act(async () => { const n = await work.note(t.job.id, { kind: 'thanks' }); undoToast('Noted.', () => work.removeNote(n)); }) }, 'I sent a thank you')) : null,
      h('div', { class: 'talk-two' }, h('div', { class: 'talk-prep' }, h('h3', {}, 'Prepare'), h('div', { class: 'items', 'data-scroll': 'prep' }, t.prep.map((p, i) => h('div', { class: `item ${p.done ? 'done' : ''}` }, checkCircle(p.text, p.done, (v) => save({ prep: t.prep.map((x, j) => (j === i ? { ...x, done: v } : x)) })), h('span', { class: 'name' }, p.text), iconButton('close', `Remove “${p.text}”`, () => save({ prep: t.prep.filter((_, j) => j !== i) }), { class: 'icon-btn mini' })))),
        h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ''; await work.editTalk(t.id, { prep: [...t.prep, { text: v, done: false }] }); page.querySelector('.talk-prep .quick input')?.focus(); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add')),
        t.job.wants.length && !past ? h('p', { class: 'small muted gaps' }, h('b', {}, 'They may ask about: '), t.job.wants.join(' · ')) : null), h('div', { class: 'talk-notes' }, h('h3', {}, 'Notes'), notes)));
  }

  function paint() {
    const xs = all(); sub.textContent = d.next.length ? `${cap(when(d.next[0], d.today))}: ${d.next[0].job.company}.` : 'Nothing planned right now.'; const t = xs.find((x) => x.id === on) || d.next[0] || d.past[0]; on = t?.id || null;
    if (!t) { fill(page, h('section', { class: 'lg-card talk-none' }, nothing('When someone wants to talk to you, put it here. You get a list to prepare, a reminder the day before and an hour ahead, and it shows in Life’s calendar.', h('button', { class: 'btn primary', type: 'button', onclick: add }, 'Add an interview'), 'list'))); return; }
    fill(page, h('section', { class: 'lg-card talk-list' }, h('h2', {}, 'Coming up'), d.next.length ? d.next.map(row) : h('p', { class: 'small muted' }, 'Nothing planned.'), d.past.length ? [h('h2', {}, 'Before', h('span', { class: 'label' }, ` ${plural(d.past.length, 'interview')}`)), d.past.map(row)] : null), detail(t));
    page.querySelector('.talk-list').dataset.scroll = 'talks';
  }
  return live(page, () => work.talks(), (x) => { d = x; paint(); });
}
