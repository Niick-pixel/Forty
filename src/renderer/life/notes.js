// Notes: a list, and one note written in Markdown. It saves by itself.
import { h, fill, toast, extLink } from '../ui/dom.js';
import { iconButton, segmented, sheet, choices, pill } from '../ui/kit.js';
import { savePicture, chooseFile, picture } from '../ui/pictures.js';
import { shelf } from '../ui/pages.js';
import { colourPick } from './todo-more.js';
import { slashMenu } from './slash.js';
import { NOTES } from './templates.js';
import { icon } from '../ui/icons.js';
import { act, undoToast, reason, field2 } from './forms.js';
import { blocks, inline, toggleLine, continueList } from '../../shared/markdown.js';
import { keyOf } from '../../shared/recurrence.js';
import { notesTabs } from './notes-tabs.js';
import { pageHead, toolbar } from '../ui/board.js';
import { motion } from '../ui/motion.js';

const life = window.api.life;
const ago = (t) => { const d = new Date(t); const today = keyOf(new Date()) === keyOf(d); return today ? d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false }) : d.toLocaleDateString('en', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }); };

const dayName = (d) => d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });

/** Markdown → elements. onCheck(line) makes the checkboxes work. */
export function rendered(source, { onCheck, onTag, onSend } = {}) {
  const one = (x) => {
    if (typeof x === 'string') return x;
    if (x.t === 'link') return extLink(x.href, x.text);
    if (x.t === 'code') return h('code', {}, x.text);
    if (x.t === 'tag') return h('button', { class: 'tag', type: 'button', onclick: () => onTag?.(x.text) }, `#${x.text}`);
    return h(x.t, {}, x.kids.map(one));
  };
  const spans = (t) => inline(t).map(one);
  const withBreaks = (ls) => ls.flatMap((l, i) => (i ? [h('br'), ...spans(l)] : spans(l)));
  return blocks(source).map((b) => {
    switch (b.t) {
      case 'h': return h(`h${b.level + 1}`, {}, spans(b.text));
      case 'code': return h('pre', {}, h('code', {}, b.text));
      case 'quote': return h('blockquote', {}, withBreaks(b.lines));
      case 'hr': return h('hr');
      case 'pic': { const img = picture(b.id, b.alt || 'Picture', { class: 'md-pic' }); img.addEventListener('gone', () => img.replaceWith(h('p', { class: 'muted small' }, 'This picture isn’t here any more.')), { once: true }); return img; }
      case 'table': return h('div', { class: 'md-table' }, h('table', {}, h('thead', {}, h('tr', {}, b.head.map((c) => h('th', {}, spans(c))))), h('tbody', {}, b.rows.map((r) => h('tr', {}, b.head.map((_, i) => h('td', {}, spans(r[i] || ''))))))));
      case 'item': return h('div', { class: `md-item ${b.check ? 'done' : ''}`, role: 'listitem', style: { marginLeft: `${b.depth * 24}px` } }, b.check === null ? h('span', { class: 'mark', 'aria-hidden': 'true' }, b.n === null ? '•' : `${b.n}.`) : h('input', { type: 'checkbox', class: 'check', checked: b.check, 'aria-label': b.text, onchange: () => onCheck?.(b.line) }), h('div', { class: 'grow' }, spans(b.text)), onSend && b.check === false && b.text.trim() ? iconButton('today', `Add “${b.text}” to your to-dos`, () => onSend(b.text), { class: 'icon-btn mini send' }) : null);
      default: return h('p', {}, withBreaks(b.lines));
    }
  });
}

export async function renderNotes(view, params) {
  let q = ''; let tag = ''; let cur = null; let gone = false; let timer = null; let turn = 0; let mode = 'write'; let folder = ''; let all = { notes: [], folders: [] }; let slash = null; let sideTimer = null;
  const list = h('div', { class: 'note-list', role: 'group', 'aria-label': 'Notes' }); const tags = h('div', { class: 'chips note-tags' }); const folders = h('div', { class: 'chips note-tags' }); const pane = h('section', { class: 'lg-card note-pane' });
  const find = h('input', { type: 'text', placeholder: 'Search notes', 'aria-label': 'Search notes', autocomplete: 'off', oninput: () => { q = find.value; drawList(); }, onkeydown: (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('button')?.focus(); } } });
  const state = h('span', { class: 'small muted', role: 'status' });

  async function drawList() {
    const mine = ++turn; const d = await life.notes({ q, tag }); if (gone || mine !== turn) return; all = d; if (folder && !d.folders.some((f) => f.folder === folder)) folder = ''; const shown = d.notes.filter((n) => !folder || n.folder === folder);
    if (tag && !d.tags.some((t) => t.tag === tag)) { tag = ''; drawList(); return; }
    const on = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    fill(folders, d.folders.map((f) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(f.folder === folder), title: 'Only this folder. Double-click to rename it.', onclick: () => { folder = folder === f.folder ? '' : f.folder; drawList(); }, ondblclick: act(() => rename(f.folder)) }, icon('list'), f.folder, h('span', { class: 'label' }, String(f.n)))));
    fill(tags, d.tags.slice(0, 14).map((t) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(t.tag === tag), onclick: () => { tag = tag === t.tag ? '' : t.tag; drawList(); } }, `#${t.tag}`)));
    if (!cur) cards.show(shown, noteCard, { keep: true }); if (!cur) emptyLook(shown.length);
    fill(list, shown.length ? shown.map((n) => h('button', { type: 'button', class: n.colour ? `tinted own-${n.colour}` : null, 'data-id': n.id, 'aria-current': cur?.id === n.id ? 'true' : null, onclick: () => openNote(n.id) }, h('b', {}, n.pinned ? icon('pin') : null, n.title || n.preview || 'Untitled'), h('span', { class: 'small muted' }, h('span', { class: 'label' }, ago(n.updatedAt)), n.title && n.preview ? ` ${n.preview}` : ''))) : h('p', { class: 'muted', style: { padding: '8px 12px' } }, q || tag || folder ? 'No note matches.' : 'No notes yet.'));
    if (on) list.querySelector(`[data-id="${on}"]`)?.focus();
  }
  list.addEventListener('keydown', (e) => { const b = e.target.closest('button'); const to = e.key === 'ArrowDown' ? b?.nextElementSibling : e.key === 'ArrowUp' ? b?.previousElementSibling || find : null; if (to) { e.preventDefault(); to.focus(); } });

  // --- saving
  const dirty = () => cur && (cur.title !== cur.saved.title || cur.body !== cur.saved.body);
  async function flush() {
    clearTimeout(timer); timer = null; const n = cur; if (!dirty()) return true;
    const now = { title: n.title, body: n.body };
    try { await life.saveNote(n.id, now); n.saved = now; if (cur === n && !dirty()) state.textContent = 'Saved'; if (!gone) drawList(); return true; } catch (err) { state.textContent = `Not saved: ${reason(err)}`; return false; }
  }
  const typed = () => { state.textContent = ''; clearTimeout(timer); timer = setTimeout(flush, 500); };
  /** Leaves the open note: saves it, or removes it if nothing was ever written in it. */
  async function leave() { const n = cur; if (!n) return true; if (!await flush()) return false; if (!n.body.trim() && !n.links.length && (n.daily || !n.title.trim())) await life.removeNote(n.id); return true; }

  async function openNote(id, { write = false } = {}) {
    if (cur?.id === id) return; if (!await leave() || gone) return;
    const n = await life.note(id); if (gone) return;
    if (!n) { cur = null; empty(); drawList(); return; }
    cur = { ...n, saved: { title: n.title, body: n.body } }; mode = write || !n.body ? 'write' : 'read'; state.textContent = ''; history.replaceState(null, '', `#/life/notes?id=${id}`); paint(); drawList();
  }
  const make = act(async () => { if (!await leave()) return; const id = await life.addNote({ body: tag ? `\n\n#${tag}` : '' }); if (folder) await life.noteLook(id, { folder }); cur = null; q = find.value = ''; await openNote(id, { write: true }); pane.querySelector('.note-title')?.focus(); });
  const daily = act(async () => { if (!await leave()) return; const d = new Date(); const id = await life.dailyNote(keyOf(d), d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })); cur = null; await openNote(id, { write: true }); const t = pane.querySelector('textarea'); t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); });
  const remove = act(async () => { await flush(); const n = cur; cur = null; const old = await life.removeNote(n.id); empty(); drawList(); undoToast('Note deleted.', async () => { await life.restoreNote(old); drawList(); openNote(old.id); }); });
  const linkTo = act(async () => {
    const box = h('input', { type: 'text', placeholder: 'Find a plan, goal or project', 'aria-label': 'Find a plan, goal or project', autofocus: true, autocomplete: 'off' }); const menu = h('div', { class: 'menu', style: { maxHeight: '44vh', overflow: 'auto' } });
    const pick = await sheet((close) => { const run = async () => { const xs = await life.linkable(box.value); fill(menu, xs.length ? xs.map((x) => h('button', { type: 'button', onclick: () => close(x) }, h('span', { class: 'grow' }, x.title), h('span', { class: 'label' }, x.when))) : h('p', { class: 'muted' }, 'Nothing found.')); }; box.addEventListener('input', run); run(); return [h('h2', {}, 'Link this note to…'), box, menu, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))]; }, { label: 'Link this note' });
    if (pick) { await life.linkNote(cur.id, pick.kind, pick.id); cur.links = (await life.note(cur.id)).links; paint(); }
  });

  async function rename(f) { const i = h('input', { type: 'text', value: f, maxlength: 40, 'aria-label': 'Name of the folder', autofocus: true }); const to = await sheet((close) => h('form', { onsubmit: (e) => { e.preventDefault(); close(i.value.trim() || null); } }, h('h2', {}, 'Rename the folder'), i, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Rename'))), { label: 'Rename the folder' }); if (to && to !== f) { await life.renameFolder(f, to); if (folder === f) folder = to; drawList(); } }
  const look = act(async () => {
    const n = cur; let colour = n.colour; let where = n.folder || ''; const fresh = h('input', { type: 'text', maxlength: 40, placeholder: 'Or a new folder', 'aria-label': 'A new folder', autocomplete: 'off' });
    const ok = await sheet((close) => h('form', { onsubmit: (e) => { e.preventDefault(); close(true); } }, h('h2', {}, 'Colour and folder'), colourPick(colour, (v) => { colour = v; }), field2('Folder', h('div', { class: 'q-with' }, choices({ label: 'Folder', options: [['', 'None'], ...all.folders.map((f) => [f.folder, f.folder])], value: where, cols: 3, onChange: (v) => { where = v; fresh.value = ''; } }), fresh)), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: 'Colour and folder' });
    if (!ok) return; const to = fresh.value.trim() || where; await life.noteLook(n.id, { colour, folder: to }); n.colour = colour; n.folder = to || null; paint(); drawList();
  });
  /** What the page shows while no note is open: the last ones as cards, with their picture. */
  const cards = shelf({ minW: 250, height: 176, gap: 12, label: 'Your last notes' }); const hint = h('div', { class: 'note-empty' });
  const noteCard = (n) => h('button', { type: 'button', class: `note-card lg-inset ${n.colour ? `tinted own-${n.colour}` : ''} ${n.picture ? 'pic' : ''}`, onclick: () => openNote(n.id) }, n.picture ? picture(n.picture, '', { class: 'note-thumb' }) : null, h('b', {}, n.pinned ? icon('pin') : null, n.title || 'Untitled'), h('span', { class: 'small muted' }, n.preview || (n.picture ? '' : 'Empty')), h('span', { class: 'label' }, [ago(n.updatedAt), n.folder].filter(Boolean).join(', ')));
  const emptyLook = (some) => { hint.hidden = some > 0; cards.el.hidden = !some; };
  /** Today's note, ready to write in without opening it first. */
  function quickToday() {
    const d = new Date(); const box = h('textarea', { 'aria-label': 'Today’s note', placeholder: 'What’s on your mind?', maxlength: 20000, spellcheck: 'true', 'data-keep': 'today-note' });
    const keep = act(async () => { const t = box.value.trim(); if (!t) { box.focus(); return; } const id = await life.dailyNote(keyOf(d), dayName(d)); const n = await life.note(id); await life.saveNote(id, { title: n.title, body: n.body.trim() ? `${n.body.trimEnd()}\n\n${t}` : t }); box.value = ''; toast('Kept in today’s note.'); drawList(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); keep(); } });
    return h('div', { class: 'note-today' }, h('div', { class: 'row' }, h('div', { class: 'visit-day' }, h('b', { class: 'figure' }, String(d.getDate())), h('span', {}, d.toLocaleDateString('en', { month: 'short' }))), h('div', { class: 'grow' }, h('h2', {}, 'Today’s note'), h('p', { class: 'muted small' }, dayName(d))), pill('Open it', daily), pill('Keep', keep, { cls: 'primary' })), box);
  }
  const TEMPLATE = { journal: ['notes', 'What happened, how it felt, what was good.'], meeting: ['interviews', 'Who, what was said, what to do.'], recipe: ['heart', 'What you need and how to make it.'], trip: ['globe', 'Days, places and what to pack.'] };
  const starters = () => h('div', { class: 'note-starts' }, Object.entries(NOTES).map(([k, t]) => h('button', { type: 'button', class: 'note-start', onclick: () => fromTemplate(k) }, icon(TEMPLATE[k][0]), h('b', {}, t.name), h('span', { class: 'small muted' }, TEMPLATE[k][1]))));
  function empty() { slash?.stop(); slash = null; history.replaceState(null, '', '#/life/notes'); pane.className = 'lg-card note-pane note-first'; fill(hint, h('p', {}, 'Nothing here yet.'), h('p', { class: 'muted small' }, 'Type / in a note for headings, checklists, tables and pictures. Write #word anywhere to tag it.')); fill(pane, quickToday(), h('h2', {}, 'Start with a template'), starters(), h('h2', {}, 'Your last notes'), cards.el, hint); const xs = all.notes.filter((n) => !folder || n.folder === folder); cards.show(xs, noteCard); emptyLook(xs.length); }
  const fromTemplate = (k) => act(async () => { if (!await leave()) return; const t = NOTES[k]; const id = await life.addNote({ title: t.title(), body: t.body }); if (folder) await life.noteLook(id, { folder }); cur = null; await openNote(id, { write: true }); const e = pane.querySelector(t.title() ? 'textarea' : '.note-title'); e?.focus(); e?.setSelectionRange(0, 0); })();

  function paint() {
    const n = cur; slash?.stop(); pane.classList.remove('note-first'); pane.classList.toggle('tinted', Boolean(n.colour)); pane.className = pane.className.replace(/ ?own-\w+/g, ''); if (n.colour) pane.classList.add(`own-${n.colour}`);
    const title = h('input', { type: 'text', class: 'plain note-title', value: n.title, placeholder: 'Title', 'aria-label': 'Title', maxlength: 200, oninput: () => { n.title = title.value; typed(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (mode === 'read') setMode('write'); pane.querySelector('textarea').focus(); } } });
    const body = h('div', { class: 'note-body' });
    const text = h('textarea', { 'aria-label': 'Note', placeholder: 'Write…', maxlength: 500000, spellcheck: 'true', oninput: () => { n.body = text.value; typed(); clearTimeout(sideTimer); sideTimer = setTimeout(drawSide, 250); } }, n.body);
    const put = (from, to, s) => { text.focus(); text.setSelectionRange(from, to); document.execCommand(s ? 'insertText' : 'delete', false, s); }; // this way Ctrl+Z in the box keeps working
    const start = () => text.value.lastIndexOf('\n', text.selectionStart - 1) + 1; const insert = (s, back = 0) => { put(text.selectionStart, text.selectionEnd, s); if (back) text.setSelectionRange(text.selectionStart - back, text.selectionStart - back); };
    const block = (s, back = 0) => insert(`${text.selectionStart > start() ? '\n' : ''}${s}`, back);
    const addPic = act(async (file) => { const at = text.selectionStart; state.textContent = 'Adding the picture…'; try { const id = await savePicture(file); text.setSelectionRange(at, at); block(`![${(file.name || '').replace(/\.\w+$/, '').replace(/[[\]\n]/g, ' ').slice(0, 60)}](pic:${id})\n`); if (cur === n) state.textContent = ''; } catch (err) { state.textContent = ''; throw err; } });
    const goalLink = act(async () => { const at = text.selectionStart; const xs = (await life.linkable('')).filter((x) => x.kind === 'goal'); if (!xs.length) { toast('You have no goals yet.'); return; } const x = await sheet((close) => [h('h2', {}, 'Link to a goal'), h('div', { class: 'menu' }, xs.slice(0, 20).map((g) => h('button', { type: 'button', onclick: () => close(g) }, g.title))), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))], { label: 'Link to a goal' }); if (x) { await flush(); await life.linkNote(n.id, 'goal', x.id); n.links = (await life.note(n.id)).links; paint(); pane.querySelector('textarea')?.setSelectionRange(at, at); toast(`Linked to “${x.title}”.`); } });
    slash = slashMenu(text, [{ id: 'h', name: 'Heading', icon: 'notes', words: 'title big', run: () => block('## ') }, { id: 'check', name: 'Checklist', icon: 'check', words: 'todo task tick', run: () => block('- [ ] ') }, { id: 'list', name: 'List', icon: 'list', words: 'bullet', run: () => block('- ') }, { id: 'date', name: 'Today’s date', icon: 'today', words: 'day', run: () => insert(new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) }, { id: 'table', name: 'Table', icon: 'panel', words: 'columns rows', run: () => block('| One | Two |\n| --- | --- |\n|  |  |\n') }, { id: 'pic', name: 'Picture', icon: 'image', words: 'photo image', run: async () => { const f = await chooseFile(); if (f) addPic(f); } }, { id: 'goal', name: 'Link to a goal', icon: 'flag', words: 'year', run: goalLink }], put);
    text.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); addPic(f); } });
    pane.ondragover = (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }; pane.ondrop = async (e) => { const fs = [...e.dataTransfer.files].filter((x) => x.type.startsWith('image/')); if (!e.dataTransfer.files.length) return; e.preventDefault(); if (cur !== n) return; if (!fs.length) { toast('Only pictures can go into a note.'); return; } if (mode === 'read') setMode('write'); for (const f of fs.slice(0, 10)) await addPic(f); };
    const around = (m) => { const { selectionStart: a, selectionEnd: b } = text; put(a, b, `${m}${text.value.slice(a, b)}${m}`); text.setSelectionRange(a + m.length, b + m.length); };
    text.addEventListener('keydown', (e) => {
      if (e.isComposing) return; const k = e.key.toLowerCase();
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && text.selectionStart === text.selectionEnd) { const at = text.selectionStart; const r = continueList(text.value, at); if (r) { e.preventDefault(); if (r.at > at) put(at, at, r.text.slice(at, r.at)); else put(r.at, at, ''); } } else if (e.ctrlKey && !e.shiftKey && !e.altKey && (k === 'b' || k === 'i')) { e.preventDefault(); around(k === 'b' ? '**' : '*'); }
    });
    const side = h('aside', { class: 'note-side' });
    function drawSide() {
      const heads = [...n.body.matchAll(/^(#{1,4}) +(.+)$/gm)].map((m) => ({ level: m[1].length, text: m[2], at: m.index })); const tagsIn = [...new Set([...n.body.matchAll(/(?:^|\s)#([\p{L}][\p{L}\p{N}_-]*)/gu)].map((m) => m[1]))]; const boxes = [...n.body.matchAll(/^\s*[-*] \[( |x|X)\]/gm)]; const ticked = boxes.filter((m) => m[1] !== ' ').length; const count = (n.body.match(/[\p{L}\p{N}]+/gu) || []).length;
      const go = (x, i) => { if (mode === 'read') { const e = body.querySelectorAll('.md > :is(h2, h3, h4, h5)')[i]; e?.scrollIntoView({ block: 'start', behavior: motion.off?.() ? 'auto' : 'smooth' }); return; } text.focus(); text.setSelectionRange(x.at, x.at); text.scrollTop = Math.max(0, (text.value.slice(0, x.at).split('\n').length - 3) * 25.6); };
      fill(side, h('section', {}, h('h3', {}, 'Belongs to'), h('div', { class: 'note-links' }, n.links.map((l) => h('span', { class: 'chip' }, h('a', { href: l.href }, l.title), h('button', { type: 'button', class: 'x', 'aria-label': `Remove the link to ${l.title}`, onclick: act(async () => { await life.unlinkNote(n.id, l.kind, l.id); n.links = n.links.filter((x) => x !== l); drawSide(); }) }, icon('close')))), h('button', { class: 'chip add', type: 'button', onclick: linkTo }, icon('plus'), 'Plan, goal or project'), h('button', { class: 'chip add', type: 'button', onclick: look }, icon('list'), n.folder || 'Folder'), tagsIn.map((t) => h('button', { class: 'chip', type: 'button', onclick: () => { tag = t; drawList(); } }, `#${t}`)))),
        heads.length > 1 ? h('section', { class: 'note-outline' }, h('h3', {}, 'In this note'), h('div', { class: 'scroll-in' }, heads.map((x, i) => h('button', { type: 'button', style: { paddingLeft: `${(x.level - 1) * 12 + 10}px` }, onclick: () => go(x, i) }, x.text)))) : null,
        boxes.length ? h('section', {}, h('h3', {}, 'Ticked'), h('div', { class: 'row' }, h('div', { class: 'meter grow' }, h('div', { style: { width: `${(ticked / boxes.length) * 100}%` } })), h('span', { class: 'label' }, `${ticked} of ${boxes.length}`))) : null,
        h('p', { class: 'small muted note-count' }, `${count} ${count === 1 ? 'word' : 'words'}${count > 220 ? `, about ${Math.round(count / 220)} min to read` : ''}`));
    }
    const read = () => h('div', { class: 'md' }, n.body.trim() ? rendered(n.body, { onCheck: (line) => { n.body = toggleLine(n.body, line); const top = body.scrollTop; text.value = n.body; fill(body, read()); body.scrollTop = top; typed(); drawSide(); }, onTag: (t) => { tag = t; drawList(); }, onSend: act(async (t) => { await life.addItem(t); toast('In your to-dos, under Someday.'); }) }) : h('p', { class: 'muted' }, 'Nothing written yet.'));
    const setMode = (m) => { mode = m; seg.set?.(m); fill(body, m === 'write' ? text : read()); body.classList.toggle('writing', m === 'write'); if (m === 'write') text.focus({ preventScroll: true }); };
    const seg = segmented({ label: 'View', options: [['write', 'Write'], ['read', 'Read']], value: mode, onChange: setMode });
    n.toggle = () => setMode(mode === 'write' ? 'read' : 'write');
    fill(pane, h('header', { class: 'note-head' }, title, state, seg, iconButton('pin', n.pinned ? 'Unpin' : 'Pin to the top', act(async (e) => { n.pinned = !n.pinned; e?.currentTarget?.setAttribute('aria-pressed', String(n.pinned)); await life.pinNote(n.id, n.pinned); paint(); drawList(); }), { 'aria-pressed': String(n.pinned) }), iconButton('palette', 'Colour and folder', look), iconButton('image', 'Add a picture', act(async () => { const f = await chooseFile(); if (f) { if (mode === 'read') setMode('write'); await addPic(f); } })), iconButton('copy', 'Save as a Markdown file', act(async () => { const f = await life.saveFile(n.title || 'Note', 'md', `${n.title ? `# ${n.title}\n\n` : ''}${n.body}`); if (f) toast(`Saved as ${f}.`); })), iconButton('trash', 'Delete this note', remove)),
      h('div', { class: 'note-in' }, body, side)); drawSide();
    setMode(mode); if (mode === 'write' && !n.body) title.focus();
  }

  const keys = (e) => { if (!e.ctrlKey || e.altKey || e.shiftKey || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(); if (k === 'n') { e.preventDefault(); make(); } else if (k === 'e' && cur) { e.preventDefault(); cur.toggle(); } else if (k === 's') { e.preventDefault(); flush(); } };
  document.addEventListener('keydown', keys); const hide = () => { flush(); }; addEventListener('blur', hide); addEventListener('pagehide', hide);
  view.append(h('div', { class: 'life notes-page fills' }, pageHead('Notes', 'It saves by itself. Ctrl+N starts a new one.', toolbar(notesTabs('notes'), h('button', { class: 'btn', type: 'button', onclick: daily }, 'Today’s note')), h('button', { class: 'btn primary', type: 'button', title: 'Ctrl+N', onclick: make }, icon('plus'), ' New note')), h('div', { class: 'notes' }, h('aside', { class: 'lg-card' }, h('div', { class: 'row note-find' }, find), folders, tags, list), pane)));
  empty(); const want = params?.get('id'); if (want) await openNote(want); await drawList();
  return () => { gone = true; clearTimeout(sideTimer); slash?.stop(); cards.stop(); document.removeEventListener('keydown', keys); removeEventListener('blur', hide); removeEventListener('pagehide', hide); leave(); };
}
