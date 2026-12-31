// Settings, Work: when it reminds you, the CVs you send, and lists in and out.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, pill, iconButton } from '../ui/kit.js';
import { act, undoToast } from '../ui/forms.js';
import { stageName } from '../../shared/work.js';
import { work, short } from './parts.js';

/** A CSV file: shows what was understood, then adds it. */
export async function bringList() {
  const f = await work.pickCsv(); if (!f) return;
  const yes = await sheet((close) => [h('h2', {}, f.n ? `${plural(f.n, 'job')} in ${f.file}` : 'Nothing new in this file'), h('p', { class: 'muted' }, [f.same && `${f.same} you already have.`, f.skipped && `${plural(f.skipped, 'row')} without a company or a job.`, f.unsure && 'Dates like 3/4/2026 are read as day first.'].filter(Boolean).join(' ') || 'This is what Forty understood.'), f.n ? h('table', {}, h('thead', {}, h('tr', {}, ['Company', 'Job', 'Status', 'Applied'].map((t) => h('th', {}, t)))), h('tbody', {}, f.first.map((j) => h('tr', {}, h('td', {}, j.company), h('td', {}, j.title), h('td', {}, stageName(j.stage)), h('td', {}, j.applied ? short(j.applied) : 'No date'))))) : null, f.n > 5 ? h('p', { class: 'small muted' }, `And ${f.n - 5} more.`) : null,
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, f.n ? 'Cancel' : 'Close'), f.n ? h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close(true) }, `Add ${plural(f.n, 'job')}`) : null)], { label: 'Bring in a list', cls: 'wide-sheet' });
  if (yes) { const n = await work.importCsv(); undoToast(`${plural(n, 'job')} added.`, () => work.undoImport()); }
}

export async function workOptions() {
  const box = h('div', {}); const row = (name, hint, ...c) => h('div', { class: 'field' }, h('div', {}, name, hint ? h('div', { class: 'hint' }, hint) : null), h('div', { class: 'row' }, c));
  async function draw() {
    const [r, cvs, gone] = await Promise.all([work.rules(), work.cvs(), work.removed()]); const set = act(async (p) => { await work.setRules(p); });
    const num = (k, label, max) => h('input', { type: 'number', min: 0, max, value: r[k], 'aria-label': label, style: { width: '76px' }, onchange: (e) => set({ [k]: Number(e.target.value) }) }); const sw = (k, label) => h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: r[k], 'aria-label': label, onchange: (e) => set({ [k]: e.target.checked }) });
    const name = h('input', { type: 'text', maxlength: 60, placeholder: 'What you call it', 'aria-label': 'Name of a new CV' });
    fill(box,
      h('div', { class: 'lg-card opt-card' }, h('h3', {}, 'Reminders'), row('Follow up after', 'When a company says nothing. Zero turns it off. Asked twice at most, on weekdays.', num('followDays', 'Follow up after how many days', 60), 'days'), row('Suggest “No answer” after', 'Forty never closes one by itself.', num('silentDays', 'Suggest no answer after how many days', 180), 'days'), row('Say thank you', 'The day after an interview.', sw('thanks', 'Remind me to say thank you')), row('The evening before an interview', 'At 18:00, with what’s left to prepare.', sw('dayBefore', 'Remind me the evening before')), row('Right before an interview', 'Zero turns it off.', num('before', 'Minutes before an interview', 240), 'minutes'), row('Interviews in Life’s calendar', 'The only thing from Work that Life shows.', sw('inLife', 'Show interviews in Life’s calendar'))),
      h('div', { class: 'lg-card opt-card' }, h('h3', {}, 'Your CVs'), h('p', { class: 'small muted' }, 'Only their names. Note which one you sent, and the reports show which one works.'), cvs.map((c) => h('div', { class: 'field' }, h('input', { type: 'text', value: c.name, maxlength: 60, 'aria-label': `Name of ${c.name}`, onchange: act(async (e) => { await work.saveCv({ ...c, name: e.target.value }); }) }), h('div', { class: 'row' }, h('span', { class: 'small muted' }, c.n ? `Sent ${plural(c.n, 'time')}` : 'Not sent yet'), pill(c.off ? 'Use again' : 'Put away', act(async () => { await work.saveCv({ ...c, off: !c.off }); draw(); })), c.n ? null : iconButton('close', `Delete ${c.name}`, act(async () => { await work.removeCv(c.id); draw(); }), { class: 'icon-btn mini' })))),
        h('form', { class: 'row', style: { marginTop: '10px' }, onsubmit: act(async (e) => { e.preventDefault(); if (!name.value.trim()) return; await work.saveCv({ name: name.value }); await draw(); }) }, name, h('button', { class: 'btn small', type: 'submit' }, 'Add'))),
      h('div', { class: 'lg-card opt-card' }, h('h3', {}, 'Lists'), row('Bring in a list', 'A CSV file from Excel, Google Sheets or another tracker. The first row names the columns: Company, Job, Status, Applied on, Link and so on. You see what was found before anything is added.', pill('Choose a file', act(bringList))), row('Save as a CSV file', 'Opens in Excel.', pill('Save', act(async () => { const f = await work.exportCsv(); if (f) toast(`Saved ${f}`); }))),
        gone.length ? h('div', { class: 'field' }, h('div', {}, 'Deleted lately', h('div', { class: 'hint' }, 'Kept for 30 days, with everything in them.')), h('div', { class: 'gone' }, gone.slice(0, 20).map((g) => h('div', { class: 'row' }, h('span', { class: 'small' }, g.name), pill('Bring back', act(async () => { await work.restore(g.id); draw(); })))))) : null));
  }
  await draw(); return box;
}
