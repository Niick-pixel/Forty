// One job: where it stands, what they ask for, and everything you want to find back before you speak with them.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, choices, iconButton, nothing, pill } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { STAGES, ENDS, HAVE, REASONS, typeName, stageName, payText } from '../../shared/work.js';
import { addDays, daysBetween } from '../../shared/recurrence.js';
import { work, live, act, field, field2, undoToast, moveTo, talkForm, short, ago, when, whereText, reason } from './parts.js';
import { jobForm } from './job-form.js';

const LOG = { followup: 'You followed up', thanks: 'You said thank you', reply: 'They wrote', note: 'Note' };

export async function renderJob(view, params) {
  const id = params.id; const page = h('div', { class: 'life work job-page fills' }); view.append(page); const today = () => d.today; let d = null;

  const edited = (m) => sheet((close) => { // the day of a step, and why
    const on = h('input', { type: 'date', value: m.date, max: today(), required: true, autofocus: true }); const why = REASONS[m.stage] ? choices({ label: 'Reason', cols: 2, clear: true, options: REASONS[m.stage].map((r) => [r, r]), value: m.reason || null }) : null;
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await work.editMove(m.id, { date: on.value, ...(why && { reason: why.value || '' }) }); close(); }) }, h('h2', {}, stageName(m.stage)), field('On which day?', on), why ? field2('Reason', why) : null,
      h('div', { class: 'actions' }, d.path.length > 1 ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await work.undoMove(m.id); close(); }) }, 'Take this step out') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: stageName(m.stage) });
  const logSheet = (kind) => sheet((close) => {
    const text = h('textarea', { rows: 4, autofocus: true, placeholder: { followup: 'What did you write? (optional)', reply: 'What did they say?', note: 'Anything worth keeping', thanks: 'Optional' }[kind] }); const on = h('input', { type: 'date', value: today(), max: today() });
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await work.note(id, { kind, date: on.value, text: text.value }); close(); }) }, h('h2', {}, LOG[kind]), field('What', text), field('When', on), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: LOG[kind] });
  const personSheet = (p) => sheet((close) => {
    const name = h('input', { type: 'text', value: p?.name || '', maxlength: 80, required: true, autofocus: true }); const role = h('input', { type: 'text', value: p?.role || '', maxlength: 80, placeholder: 'Recruiter, team lead…' }); const contact = h('input', { type: 'text', value: p?.contact || '', maxlength: 160, placeholder: 'Email, phone or profile' });
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await work.savePerson(id, { id: p?.id, name: name.value, role: role.value, contact: contact.value }); close(); }) }, h('h2', {}, p ? 'Change' : 'Someone there'), field('Name', name), field('What they do', role), field('How to reach them', contact),
      h('div', { class: 'actions' }, p ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await work.removePerson(p.id); close(); undoToast('Removed.', () => work.savePerson(id, { name: p.name, role: p.role, contact: p.contact })); }) }, 'Delete') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: 'Someone there' });
  const showAd = () => sheet((close) => [h('h2', {}, `${d.title}, ${d.company}`), h('p', { class: 'small muted' }, 'Your copy of the advert.'), h('div', { class: 'ad-text', tabindex: 0 }, d.ad), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))], { label: 'The advert', cls: 'wide-sheet' });

  /** What it needs from you now, with the button for it. */
  function nudge() {
    const x = d.due; if (!x) return null; const later = h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await work.edit(id, { quietUntil: addDays(today(), 7) }); undoToast('Asks again in a week.', () => work.edit(id, { quietUntil: null })); }) }, 'In a week');
    const [text, label, go] = { thanks: [`You spoke with them ${ago(x.on, today())}. A short thank you keeps you in mind.`, 'I thanked them', () => work.note(id, { kind: 'thanks' })], followup: [`No word for ${x.days} days. A friendly question is normal now.`, 'I followed up', () => work.note(id, { kind: 'followup' })], silent: [`No word for ${x.days} days. Most answers come sooner than this.`, 'Close it: no answer', () => moveTo(d, 'silent')] }[x.kind];
    return h('div', { class: 'job-nudge' }, icon('bell'), h('span', {}, text), h('button', { class: 'btn small primary', type: 'button', onclick: act(go) }, label), later);
  }

  function stand() {
    const done = new Map(d.path.map((m) => [m.stage, m])); const at = STAGES.findIndex(([s]) => s === d.reached);
    return h('section', { class: 'lg-card job-stand' }, h('div', { class: 'steps', role: 'group', 'aria-label': 'Where it stands' }, STAGES.map(([s, name], i) => { const m = done.get(s); return h('button', { type: 'button', class: [i < at || (i === at && !d.open) ? 'past' : '', s === d.stage ? 'now' : ''].join(' ').trim() || null, 'aria-pressed': String(s === d.stage), onclick: () => act(moveTo)(d, s) }, h('b', {}, name), h('span', { class: 'small' }, m ? short(m.date) : '')); })),
      h('div', { class: 'ends' }, d.open ? h('span', { class: 'small muted' }, 'Finished?') : h('span', { class: 'small' }, `${stageName(d.stage)} ${short(d.since)}${d.reason ? `: ${d.reason.toLowerCase()}` : ''}.`), ENDS.map(([s, name]) => h('button', { type: 'button', class: `btn small s-${s}`, 'aria-pressed': String(s === d.stage), onclick: () => act(moveTo)(d, s) }, name))), nudge());
  }

  function wants() {
    const word = { yes: 'Have it', partly: 'Partly', no: 'Missing' }; const input = h('input', { type: 'text', maxlength: 200, placeholder: 'Something they ask for', 'aria-label': 'Add something they ask for' }); const n = (h1) => d.wants.filter((w) => w.have === h1).length;
    const row = (w) => h('div', { class: `want ${w.have || ''}` }, h('span', {}, w.text), choices({ label: w.text, cols: 3, clear: true, options: HAVE.map(([v]) => [v, word[v]]), value: w.have, onChange: (v) => act(work.want)(w.id, v) }), iconButton('close', `Remove “${w.text}”`, act(async () => { const all = d.wants.map((x) => x.text); await work.edit(id, { wants: all.filter((t) => t !== w.text) }); undoToast('Removed.', () => work.edit(id, { wants: all })); }), { class: 'icon-btn mini' }));
    return h('section', { class: 'lg-card job-wants' }, h('header', {}, h('h2', {}, 'What they ask for'), d.wants.length ? h('span', { class: 'label' }, `${n('yes')} of ${d.wants.length} you have${n('no') ? `, ${n('no')} missing` : ''}`) : null), d.wants.length ? h('div', { class: 'items', 'data-scroll': 'wants' }, d.wants.map(row)) : nothing(d.ad ? 'Forty found no list in the advert. Add what matters, then mark what you have.' : 'Add what the advert asks for, then mark what you have. Your reports show what comes back often.', null, 'list'),
      h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; await work.edit(id, { wants: [...d.wants.map((w) => w.text), t] }); page.querySelector('.job-wants .quick input')?.focus(); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add')));
  }

  function facts() {
    const row = (name, v) => (v ? h('div', { class: 'fact' }, h('span', { class: 'small muted' }, name), h('span', {}, v)) : null); const live = d.open; const notes = h('textarea', { 'aria-label': 'Notes', placeholder: 'What you want to remember', onchange: act((e) => work.edit(id, { notes: e.target.value })) }); notes.value = d.notes; notes.defaultValue = d.notes;
    const waited = d.appliedOn ? (d.answeredOn ? `They answered after ${plural(daysBetween(d.appliedOn, d.answeredOn), 'day')}` : live ? `${plural(daysBetween(d.appliedOn, today()), 'day')} without an answer` : null) : null;
    return h('section', { class: 'lg-card job-facts' }, h('header', {}, h('h2', {}, 'The job'), h('div', { class: 'row' }, d.ad ? pill('The advert', showAd, { ic: 'notes' }) : null, d.url ? pill('Open the link', act(() => work.openJob(id)), { ic: 'link' }) : null)),
      h('div', { class: 'fact-list' }, row('Pay', payText(d.pay)), row('Where', whereText(d)), row('Contract', typeName(d.type)), row('Found on', d.source), row('CV', d.cv), row('Closes', d.stage === 'saved' && d.deadline ? `${short(d.deadline)}, ${ago(d.deadline, today())}` : null), row('Applied', d.appliedOn ? `${short(d.appliedOn)}, ${ago(d.appliedOn, today())}` : null), row('Answer', waited)),
      d.also.length ? h('p', { class: 'small muted' }, 'Also there: ', d.also.slice(0, 3).map((x, i) => [i ? ', ' : '', h('a', { href: `#/work/job/${x.id}` }, x.title), ` (${stageName(x.stage).toLowerCase()})`])) : null,
      h('header', { class: 'sub' }, h('h3', {}, 'People'), iconButton('plus', 'Add someone', () => personSheet(), { class: 'icon-btn mini' })), d.people.length ? h('div', { class: 'people' }, d.people.map((p) => h('button', { type: 'button', class: 'person', title: 'Change', onclick: () => personSheet(p) }, h('b', {}, p.name), h('span', { class: 'small muted' }, [p.role, p.contact].filter(Boolean).join(' · '))))) : h('p', { class: 'small muted' }, 'Who you write to, or who interviews you.'), h('h3', {}, 'Notes'), notes);
  }

  function story() {
    const all = [...d.path.map((m) => ({ on: m.date, at: 1, name: stageName(m.stage), text: m.reason, cls: `s-${m.stage}`, go: () => edited(m) })), ...d.talks.map((t) => ({ on: t.date, at: 2, name: t.name, text: [t.time, t.who, t.date < today() && t.how ? ['', 'went badly', 'went all right', 'went well'][t.how] : ''].filter(Boolean).join(', '), cls: 'talk', go: () => { location.hash = `#/work/interviews?id=${t.id}`; } })), ...d.log.map((l) => ({ on: l.date, at: 3, name: LOG[l.kind], text: l.text, cls: 'log', del: l }))].sort((a, b) => b.on.localeCompare(a.on) || b.at - a.at);
    return h('section', { class: 'lg-card job-story' }, h('header', {}, h('h2', {}, 'What happened')), h('div', { class: 'row adds' }, pill('Interview', () => talkForm(id), { ic: 'plus' }), pill('I followed up', () => logSheet('followup')), pill('They wrote', () => logSheet('reply')), pill('Note', () => logSheet('note'))),
      h('ol', { class: 'story', 'data-scroll': 'story' }, all.map((x) => h('li', { class: `${x.cls} ${x.on > today() ? 'ahead' : ''}`.trim() }, h('span', { class: 'small muted' }, short(x.on)), h(x.go ? 'button' : 'div', x.go ? { type: 'button', class: 'what', title: x.cls === 'talk' ? 'Open the interview' : 'Change the day', onclick: x.go } : { class: 'what' }, h('b', {}, x.name), x.text ? h('span', { class: 'small' }, x.text) : null), x.del ? iconButton('close', `Remove “${x.name}” of ${short(x.on)}`, act(async () => { await work.removeNote(x.del.id); undoToast('Removed.', () => work.note(id, x.del)); }), { class: 'icon-btn mini' }) : null))));
  }

  function paint() {
    const next = d.talks.find((t) => t.date >= today());
    fill(page, h('a', { class: 'back small', href: '#/work/jobs' }, '← Applications'), pageHead(d.title, [d.company, next && `${next.name.toLowerCase()} ${when(next, today())}`].filter(Boolean).join(', '),
      pill(d.star ? 'Starred' : 'Star', act(() => work.edit(id, { star: !d.star })), { ic: 'star', cls: d.star ? 'now' : '', 'aria-pressed': String(d.star) }), pill('Change', () => jobForm(d)), pill('Delete', act(async () => { location.hash = '#/work/jobs'; await work.remove(id); undoToast(`${d.title} at ${d.company} deleted.`, () => work.restore(id)); }), { ic: 'trash' })),
    h('div', { class: 'job-grid' }, stand(), wants(), story(), facts()));
  }
  try { return await live(page, () => work.job(id), (x) => { d = x; paint(); }); } catch (err) { fill(page, h('section', { class: 'lg-card' }, nothing(reason(err), h('a', { class: 'btn', href: '#/work/jobs' }, 'All applications')))); return () => {}; }
}
