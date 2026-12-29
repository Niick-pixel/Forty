// The bookshelf. Every book is a spine: thicker with more pages, fuller the further you are.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, nothing, pill, iconButton } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { act, undoToast, nice } from './forms.js';
import { doneAround } from '../../shared/books.js';

const life = window.api.life; const OWN = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const share = (b) => (b.finished_at ? 1 : b.pages ? Math.min(1, b.current_page / b.pages) : 0);

export function bookForm(b = null) {
  const title = h('input', { type: 'text', maxlength: 200, required: true, autofocus: true, value: b?.title || '' }); const author = h('input', { type: 'text', maxlength: 120, value: b?.author || '' }); const pages = h('input', { type: 'number', min: 1, max: 20000, value: b?.pages || '' });
  const f = (label, el) => h('label', { class: 'f' }, h('span', {}, label), el);
  return sheet((close) => h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); const x = { title: title.value, author: author.value, pages: pages.value ? Number(pages.value) : null }; if (b) await life.editBook(b.id, x); else await life.addBook(x); close(true); }) }, h('h2', {}, b ? 'Change this book' : 'A new book'), f('Title', title), h('div', { class: 'two' }, f('Author (optional)', author), f('Pages', pages)), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, b ? 'Save' : 'Put it on the shelf'))), { label: 'Book' });
}

function openBook(b, today) {
  let page = b.current_page || 0; const at = h('div', { class: 'figure', style: { fontSize: '44px' }, role: 'status' }); const say = h('p', { class: 'muted', style: { margin: '4px 0 0' } });
  const draw = () => { at.textContent = String(page); const w = doneAround({ ...b, current_page: page }, today); say.textContent = b.finished_at ? `Finished on ${nice(new Date(b.finished_at).toLocaleDateString('en-CA'))}.` : w ? `At your pace of ${w.pace} pages a day, done around ${nice(w.date)}.` : b.pages ? `${plural(Math.max(0, b.pages - page), 'page')} to go. Read on three days, and it says when you’ll be done.` : 'Add its pages and it says when you’ll be done.'; };
  const by = (n) => h('button', { class: 'btn', type: 'button', 'aria-label': `${n > 0 ? 'Add' : 'Take away'} ${plural(Math.abs(n), 'page')}`, onclick: act(async () => { const next = Math.max(0, Math.min(b.pages || 1e5, page + n)); if (next === page) return; await life.read(b.id, next - page); page = next; draw(); }) }, n > 0 ? `+${n}` : `−${-n}`); draw();
  return sheet((close) => [h('h2', {}, b.title), h('p', { class: 'muted' }, [b.author, b.pages && plural(b.pages, 'page')].filter(Boolean).join(', ')),
    b.finished_at ? null : [h('div', { class: 'row', style: { gap: '14px' } }, h('div', {}, h('div', { class: 'label' }, 'You’re on page'), at), h('div', { class: 'row' }, by(-1), by(1), by(5), by(10), by(25)))], say,
    h('div', { class: 'actions' }, h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { const x = await life.removeBook(b.id); close(true); undoToast('Taken off the shelf.', () => life.restoreBook(x)); }) }, 'Remove'), h('button', { class: 'btn', type: 'button', onclick: () => { close(); bookForm(b); } }, 'Change'),
      b.finished_at ? h('button', { class: 'btn', type: 'button', onclick: act(async () => { await life.finishBook(b.id, false); close(true); }) }, 'Read it again') : h('button', { class: 'btn', type: 'button', onclick: act(async () => { await life.finishBook(b.id); close(true); undoToast(`Finished “${b.title}”.`, () => life.finishBook(b.id, false)); }) }, 'Finished it'), h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Done'))], { label: b.title });
}

const spine = (b, today) => { const n = hash(b.title); return h('button', { class: `spine own-${OWN[n % OWN.length]}`, type: 'button', title: `${b.title}${b.author ? `, ${b.author}` : ''}`, 'aria-label': `${b.title}${b.finished_at ? ', finished' : b.pages ? `, page ${b.current_page} of ${b.pages}` : ''}`, style: { '--w': `${Math.round(Math.min(74, 30 + (b.pages || 200) / 16))}px`, '--h': `${72 + (n % 7) * 4}%`, '--read': String(share(b)) }, onclick: () => openBook(b, today) }, h('span', {}, b.title)); };

/** The card on Body: what you're reading, and the last ones you finished. */
export const shelfCard = {
  icon: 'learn', part: (d) => d.shelf, actions: () => iconButton('plus', 'A new book', () => bookForm()),
  draw: (d) => (d.shelf?.books.length ? h('div', { class: 'shelf-row-b', style: { height: '100%', minHeight: 0 } }, d.shelf.books.slice(0, 14).map((b) => spine(b, d.shelf.today))) : nothing('A few pages a day finish a book.', pill('Add a book', () => bookForm()), 'bars')),
};

export async function renderBooks(view) {
  const page = h('div', { class: 'life books-page fills' }); view.append(page); let gone = false; let sig = '';
  function paint(d) {
    const now = d.books.filter((b) => !b.finished_at); const done = d.books.filter((b) => b.finished_at); const years = [...new Set(done.map((b) => new Date(b.finished_at).getFullYear()))]; const y = Number(d.today.slice(0, 4)); const n = done.filter((b) => new Date(b.finished_at).getFullYear() === y).length; const first = now.find((b) => b.days) || now[0]; const w = first && doneAround(first, d.today);
    fill(page, h('a', { class: 'back small', href: '#/life/body' }, '← Body'), pageHead('Books', [n ? `${plural(n, 'book')} finished in ${y}.` : null, w ? `“${first.title}” is done around ${nice(w.date)}.` : null].filter(Boolean).join(' ') || 'Click a book to say how far you are.', pill('A new book', () => bookForm(), { ic: 'plus' })),
      h('div', { class: 'books-in' }, h('section', { class: 'lg-card' }, h('h2', {}, 'Reading'), now.length ? h('div', { class: 'shelf-row-b' }, now.map((b) => spine(b, d.today))) : nothing('No book open. What would you like to read?', pill('Add a book', () => bookForm()), 'bars')),
        h('section', { class: 'lg-card' }, h('h2', {}, 'Finished'), done.length ? h('div', { class: 'shelf-row-b scroll-in', style: { overflowX: 'auto' } }, years.flatMap((q) => { const mine = done.filter((b) => new Date(b.finished_at).getFullYear() === q); return [h('div', { class: 'shelf-year' }, h('div', { class: 'figure' }, String(q)), h('div', { class: 'label' }, plural(mine.length, 'book'))), ...mine.map((b) => spine(b, d.today))]; })) : nothing('Finished books stay here, by year.', null, 'bars'))));
  }
  async function draw() { const d = await life.shelf(); if (gone) return; const s = JSON.stringify(d); if (s === sig) return; sig = s; paint(d); }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {})); return () => { gone = true; off(); };
}
