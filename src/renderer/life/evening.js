// The evening check. Left: one tap for each thing that's still open, with what usually fits as an outline; right: how
// today was, what you did, and three for tomorrow. After 23:00 it's one question and one button.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, choices, iconButton } from '../ui/kit.js';
import { calm } from '../ui/glass/quality.js';
import { act, nice, undoToast } from './forms.js';
import { FEEL, face } from './feel.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const BEST = [['people', 'People', 'users'], ['work', 'Work', 'briefcase'], ['food', 'Food', 'utensils'], ['outside', 'Outside', 'tree-pine'], ['quiet', 'Quiet', 'moon-star'], ['finished', 'Something finished', 'check'], ['learned', 'Learned', 'book-open'], ['laughed', 'Laughed', 'heart']];

export async function eveningCheck() {
  const { date, to, late, plans, sent, habits, top, mood, best, ideas = [] } = await life.closePage(); // what's true now, not when the page was drawn
  const things = [...plans.map((p) => ({ kind: 'plans', id: p.id, date: p.date, name: p.title, repeats: p.repeats, time: p.time })), ...sent.map((x) => ({ kind: 'sent', id: x.id, name: x.text }))].map((x) => ({ ...x, what: null, hint: x.repeats ? 'drop' : 'tomorrow', to: addDays(to, 1) }));
  const did = new Set(); const was = [...top]; const three = [...top]; let short = new Date().getHours() >= 23 || late; const day = late ? 'yesterday' : 'today';
  return sheet((close) => {
    const body = h('div', { class: 'eve-body' }); const foot = h('div', { class: 'ck-foot' }); const note = h('p', { class: 'muted' });
    const feel = () => h('section', { class: 'eve-q' }, h('h3', {}, `How was ${day}?`), choices({ label: `How was ${day}?`, cols: 5, cls: 'faces', clear: true, value: mood, options: FEEL.map(([v, w], i) => [v, w, () => face(i)]), onChange: act((v) => life.metric(date, 'mood', v)) }));
    const row = (x) => {
      const when = h('input', { type: 'date', value: x.to, min: to, 'aria-label': `Which day: ${x.name}`, hidden: x.what !== 'day', onchange: (e) => { x.to = e.target.value || x.to; } });
      const box = choices({ label: x.name, cols: 4, clear: true, options: [['done', 'Done'], ['tomorrow', late ? 'Today' : 'Tomorrow'], ['day', 'Other day'], ['drop', x.repeats ? 'Skip it' : 'Drop it']], value: x.what, onChange: (v) => { x.what = v; when.hidden = v !== 'day'; box.suggest(v ? null : x.hint); count(); } }); box.suggest(x.what ? null : x.hint);
      return h('div', { class: 'eve-row' }, h('span', { class: 'grow' }, x.name, x.time ? h('small', { class: 'muted' }, ` ${x.time}`) : null), h('div', { class: 'q-with' }, box, when));
    };
    const count = () => { const open = things.filter((x) => !x.what).length; note.textContent = !things.length ? 'Nothing is left. Well done.' : open ? `${plural(open, 'thing')} still open${late ? ` from ${nice(date)}` : ''}. The outline is what fits; what you leave alone stays where it is.` : 'Every open thing has its place.'; take.hidden = short || !open; };
    const take = h('button', { class: 'btn', type: 'button', onclick: () => { for (const x of things) x.what ||= x.hint; draw(); } }, 'Take all suggestions');

    const places = h('div', { class: 'eve-three' });
    function drawThree() {
      const free = ideas.map((x) => x.text).filter((t) => !three.includes(t)).slice(0, 4);
      fill(places, three.map((t, i) => h('div', { class: `ck-place ${t ? 'full' : ''}` }, h('b', { class: 'figure' }, String(i + 1)), h('input', { type: 'text', class: 'plain', value: t, placeholder: ['The one that matters most', 'Then this', 'And this'][i], 'aria-label': `${late ? 'Today' : 'Tomorrow'}’s ${i + 1}`, maxlength: 200, oninput: (e) => { three[i] = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.closest('.ck-place').nextElementSibling?.querySelector('input')?.focus(); } } }), t ? iconButton('close', `Clear ${i + 1}`, () => { three[i] = ''; drawThree(); }, { class: 'icon-btn mini' }) : null)),
        free.length ? h('div', { class: 'choices ck-ideas', role: 'group', 'aria-label': 'Ideas', style: { '--cols': 2 } }, free.map((t) => h('button', { type: 'button', onclick: () => { const i = three.findIndex((x) => !x.trim()); if (i < 0) { toast('Three is enough. Clear one of them first.', 3000); return; } three[i] = t; drawThree(); } }, h('span', {}, t)))) : null);
    }
    const save = act(async (e) => {
      e?.preventDefault(); const pickOf = (kind) => things.filter((x) => x.kind === kind && x.what).map(({ id, date: d, what, to: t }) => ({ id, date: d, what, to: t }));
      const { undo, items } = await life.evening({ plans: pickOf('plans'), sent: pickOf('sent'), habits: [...did], top: three.map((t, i) => (t === was[i] ? null : t)), date }); close(true);
      const gone = things.filter((x) => x.what === 'drop' && !x.repeats).length;
      if (gone) undoToast(`${late ? 'Your day' : 'Tomorrow'} is ready. ${gone === 1 ? 'One thing' : `${gone} things`} dropped.`, async () => { for (const n of [...undo].reverse()) await life.undo(n); for (const r of items) await life.restoreItem(r); });
      else toast(late ? 'All set for today.' : 'Tomorrow is ready. Good night.', 4000);
    });
    function draw() {
      if (short) fill(body, h('div', { class: 'eve-short' }, feel(), things.length ? h('ul', { class: 'eve-list' }, things.slice(0, 7).map((x) => h('li', {}, x.name)), things.length > 7 ? h('li', { class: 'muted' }, `and ${things.length - 7} more`) : null) : null));
      else {
        drawThree(); const bestBox = h('section', { class: 'eve-q' }, h('h3', {}, 'The best thing about it?'), choices({ label: 'The best thing about it?', cols: 4, cls: 'tall', clear: true, value: best, options: BEST, onChange: act((v) => life.answer(date, 'evening', v)) }));
        const left = h('div', { class: 'eve-left' }, things.length ? things.map(row) : null, habits.length ? h('section', { class: 'eve-q' }, h('h3', {}, `Did you do these ${day}?`), choices({ label: 'Habits you did', many: true, value: did, cols: Math.min(3, habits.length), options: habits.map((x) => [x.id, x.name]), onChange: () => {} })) : null);
        const parts = things.length || habits.length; body.classList.toggle('one', !parts); fill(body, parts ? left : null, h('div', { class: 'eve-right' }, feel(), bestBox, h('section', { class: 'eve-q' }, h('h3', {}, late ? 'The three that matter today' : 'The three that matter tomorrow'), places)));
      }
      body.classList.toggle('brief', short);
      fill(foot, h('button', { class: 'btn ghost', type: 'button', onclick: () => close() }, 'Later'), h('span', { class: 'grow' }), short ? h('button', { class: 'btn', type: 'button', onclick: () => { short = false; draw(); if (!calm.matches) body.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 280, easing: 'ease-out' }); } }, things.length || habits.length ? 'Go through it' : 'More') : take,
        h('button', { class: 'btn primary big', type: 'button', onclick: (e) => { if (short) for (const x of things) x.what ||= x.hint; save(e); } }, short && things.length ? (late ? 'Bring the rest to today' : 'Move the rest to tomorrow') : 'Done'));
      count();
    }
    draw();
    return h('form', { class: 'evening', onsubmit: save }, h('header', { class: 'ck-head' }, h('div', { class: 'grow' }, h('h2', { tabindex: -1, autofocus: true }, 'Evening check'), note), iconButton('close', 'Later', () => close())), body, foot);
  }, { cls: 'checkin evening-check', label: 'Evening check' });
}
