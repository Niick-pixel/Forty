// The bookshelf. Every book is a spine: thicker with more pages, fuller the further you are.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, nothing, pill, iconButton, ring } from '../ui/kit.js';
import { barsChart } from '../ui/charts.js';
import { pageHead } from '../ui/board.js';
import { icon } from '../ui/icons.js';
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
    const cover = (b) => h('button', { class: `book-cover own-${OWN[hash(b.title) % OWN.length]}`, type: 'button', 'aria-label': `${b.title}, open`, onclick: () => openBook(b, d.today) }, h('b', {}, b.title), h('span', {}, b.author || ''));
    const open = (b) => { const w = doneAround(b, d.today); return h('div', {}, cover(b), h('div', { class: 'grow' }, h('div', { class: 'row' }, b.pages ? ring(share(b), `${Math.round(share(b) * 100)} percent read`, h('div', { class: 'figure', style: { fontSize: '19px' } }, `${Math.round(share(b) * 100)}%`)) : null, h('div', {}, h('div', { class: 'figure' }, String(b.current_page || 0)), h('div', { class: 'label' }, b.pages ? `of ${b.pages} pages` : 'pages'))), h('p', { class: 'small muted', style: { margin: 0 } }, w ? `Done around ${nice(w.date)}.` : 'Read on three days, and it says when you’ll be done.'),
      h('div', { class: 'row' }, h('button', { class: 'btn small primary', type: 'button', 'aria-label': `${b.title}: 10 pages more`, onclick: act(() => life.read(b.id, 10)) }, '+10 pages'), h('button', { class: 'btn small', type: 'button', onclick: () => openBook(b, d.today) }, 'Other')))); };
    const months = Array.from({ length: 12 }, (_, i) => { const mine = done.filter((b) => { const q = new Date(b.finished_at); return q.getFullYear() === y && q.getMonth() === i; }); return { label: `${new Date(y, i, 1).toLocaleDateString('en', { month: 'long' })}: ${mine.map((b) => b.title).join(', ') || 'none'}`, short: new Date(y, i, 1).toLocaleDateString('en', { month: 'narrow' }), value: mine.length }; }); const read = done.filter((b) => new Date(b.finished_at).getFullYear() === y).reduce((a, b) => a + (b.pages || 0), 0);
    fill(page, h('a', { class: 'back small', href: '#/life/body' }, '← Body'), pageHead('Books', [n ? `${plural(n, 'book')} finished in ${y}.` : null, w ? `“${first.title}” is done around ${nice(w.date)}.` : null].filter(Boolean).join(' ') || 'A few pages a day finish a book.', pill('A new book', () => bookForm(), { ic: 'plus' })),
      h('div', { class: 'books-in' }, h('section', { class: 'lg-card' }, h('h2', {}, 'Now reading'), now.length ? h('div', { class: 'reading' }, now.slice(0, 3).map(open)) : nothing('No book open. What would you like to read?', pill('Add a book', () => bookForm()), 'bars')),
        h('section', { class: 'lg-card' }, h('h2', {}, `This year, ${plural(n, 'book')}${read ? `, ${read} pages` : ''}`), n ? h('div', { class: 'chart-room' }, barsChart(months, { format: (v) => String(v), name: 'Books', ariaLabel: `Books finished in ${y}, by month` })) : nothing('Every book you finish adds to its month.', null, 'bars')),
        h('section', { class: 'lg-card shelf' }, h('h2', {}, 'Your shelf'), d.books.length ? h('div', { class: 'shelf-row-b scroll-in', style: { overflowX: 'auto' } }, now.length ? [h('div', { class: 'shelf-year' }, h('div', { class: 'figure' }, 'Now'), h('div', { class: 'label' }, plural(now.length, 'book'))), ...now.map((b) => spine(b, d.today))] : null, years.flatMap((q) => { const mine = done.filter((b) => new Date(b.finished_at).getFullYear() === q); return [h('div', { class: 'shelf-year' }, h('div', { class: 'figure' }, String(q)), h('div', { class: 'label' }, plural(mine.length, 'book'))), ...mine.map((b) => spine(b, d.today))]; }), h('button', { class: 'spine new-spine', type: 'button', 'aria-label': 'Put a book on the shelf', onclick: () => bookForm() }, icon('plus'))) : nothing('Every book is a spine: thicker with more pages, fuller the further you are.', null, 'bars'))));
  }
  async function draw() { const d = await life.shelf(); if (gone) return; const s = JSON.stringify(d); if (s === sig) return; sig = s; paint(d); }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {})); return () => { gone = true; off(); };
}
