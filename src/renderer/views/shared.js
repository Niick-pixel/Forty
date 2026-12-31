// Settings, Your data: the same data on several computers, through OneDrive or another folder. The work is done in core/sync.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';

const reason = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const when = (t) => { const d = new Date(t); const today = d.toDateString() === new Date().toDateString(); const time = d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); return today ? `today, ${time}` : `${d.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'long' })}, ${time}`; };

/** One sentence about how it's going. */
export function describeSync(s) {
  if (s.question) return `${plural(s.question.gone, 'entry', 'entries')} disappeared from this computer at once. Nothing is shared until you say what happened.`;
  if (s.newerApp) return `${s.newerApp} has a newer Forty. Update this one to get its changes; yours still go out.`;
  if (s.problem?.kind === 'away') return 'The folder isn’t there right now. Forty keeps working and catches up when it’s back.';
  if (s.problem?.kind === 'slow') return 'The folder is answering slowly. Forty tries again by itself.';
  if (s.problem) return `The folder can’t be used right now (${s.problem.detail}). Forty tries again by itself.`;
  if (s.waiting) return s.joined ? 'Waiting for a file that is still arriving.' : 'Waiting until everything in the folder has arrived. Your own data is as it was.';
  return s.at ? `In step since ${when(s.at)}.` : 'Starting…';
}

export function sharedSection(field) {
  const box = h('div', { class: 'lg-card shared-data' }); let now = null;
  const button = (label, fn, cls = '') => h('button', { class: `btn small ${cls}`.trim(), type: 'button', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { toast(reason(err), 7000); } finally { b.disabled = false; } } }, label);

  async function begin(where) {
    const yes = await sheet((close) => [
      h('h2', {}, 'The same Forty on all your computers'),
      h('p', {}, 'Your data goes into a folder that OneDrive, or something like it, keeps the same everywhere. This computer keeps its own copy too, so Forty stays fast and works without internet.'),
      h('ul', {}, h('li', {}, 'A backup is made first. What’s in the folder already is put together with what’s here.'), h('li', {}, 'If you change the same thing on two computers, the newest one counts. The other is kept under Older versions.'), h('li', {}, 'The medicine alarm rings on every computer that’s on. An answer on one stops the others a little later, once OneDrive has passed it on.'), h('li', {}, 'The files aren’t encrypted and include your medicines, mood and notes. Keep the folder to yourself.'), h('li', {}, 'API keys and your calendar link stay on this computer.')),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, where === 'onedrive' ? 'Start with OneDrive' : 'Choose the folder…')),
    ], { label: 'The same data on all your computers' });
    if (!yes) return; const s = await window.api.sync.use(where); if (s) { draw(s); toast(s.pcs.length ? `Together with ${s.pcs.map((p) => p.name).join(', ')}.` : 'This computer’s data is in the folder now.', 5000); }
  }

  async function older() {
    const list = await window.api.sync.older();
    await sheet((close) => [
      h('h2', {}, 'Older versions'), h('p', { class: 'muted' }, 'When two computers changed the same thing, the newest one counted. This is what the other one said.'),
      h('div', { class: 'older-list' }, list.map((o) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, o.name || o.what), h('div', { class: 'label' }, [o.name && o.what, o.detail, o.pc ? `from ${o.pc}` : 'from this computer', o.at && when(o.at)].filter(Boolean).join(' · '))),
        button('Use this one', async () => { await window.api.sync.bring(o.id); close(); toast('Put back. The version it replaced is in this list now.', 5000); })))),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close')),
    ], { label: 'Older versions' });
  }

  async function stop() {
    const yes = await sheet((close) => [h('h2', {}, 'Stop sharing on this computer?'), h('p', { class: 'muted' }, 'Everything stays here, and everything stays in the folder. They just stop following each other.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, 'Stop sharing'))], { label: 'Stop sharing' });
    if (yes) draw(await window.api.sync.stop());
  }

  function draw(s) {
    const key = JSON.stringify(s); if (key === now) return; now = key;
    const old = s?.older ? field('Older versions', `${plural(s.older, 'entry', 'entries')} that a newer change replaced.`, button('Look…', older)) : null;
    if (!s) { fill(box, h('p', { class: 'muted' }, 'Sharing with other computers needs the Life database, which isn’t open.')); return; }
    if (!s.on) {
      fill(box, h('h3', {}, 'Your other computers'), field('On all your computers', s.oneDrive ? 'Keep your data in your OneDrive, so every computer with Forty has the same.' : 'Keep your data in a folder that all your computers can reach, for example in OneDrive.',
        h('div', { class: 'row' }, s.oneDrive ? button('Use OneDrive', () => begin('onedrive'), 'primary') : null, button(s.oneDrive ? 'Another folder…' : 'Choose a folder…', () => begin('pick'), s.oneDrive ? '' : 'primary'))), old);
      return;
    }
    fill(box, h('h3', {}, 'Your other computers'),
      field('On all your computers', describeSync(s), s.question
        ? h('div', { class: 'row' }, button('Put them back', async () => draw(await window.api.sync.answer('back')), 'primary'), button('I deleted them', async () => draw(await window.api.sync.answer('gone'))))
        : button('Check now', async () => draw(await window.api.sync.now())), s.question || s.newerApp || s.problem ? 'warn' : ''),
      field('Computers', [`${s.me} (this one)`, ...s.pcs.map((p) => `${p.name}, last change ${when(p.at)}`)].join(' · '), null),
      field('Folder', s.folder, h('div', { class: 'row' }, button('Open', () => window.api.sync.open()), button('Change…', () => begin('pick')), button('Stop sharing', stop))), old);
  }

  window.api.sync.status().then(draw, (err) => fill(box, h('p', { class: 'g-msg bad' }, reason(err))));
  const off = window.api.onSyncChanged(() => window.api.sync.status().then(draw, () => {}));
  return { box, off };
}
