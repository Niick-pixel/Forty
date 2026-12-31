// Skill paths: ten levels for each of the nine skills. The page of one path shows what the next level needs.
import { h, fill, plural, pct } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHead } from '../../ui/board.js';
import { pill, ring } from '../../ui/kit.js';
import { BASE, BEFORE, byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { pathOf, weakest, LEVELS } from '../../../shared/paths.js';

const metas = BASE.map((g) => g.meta); const before = BEFORE.map((g) => g.meta);
export const allPaths = (rounds) => SKILLS.map((s) => pathOf(s, metas, rounds, before));
const steps = (p) => h('div', { class: 'path-steps', role: 'img', 'aria-label': `Level ${p.level} of ${LEVELS}` }, p.levels.map((l) => h('i', { class: l.done ? 'on' : l.n === p.level + 1 ? 'now' : '' })));
const playAt = (id, level) => `#/gym/play/${id}?d=${level}`;

export async function renderPaths(view) {
  const rec = await window.api.gymRecords(); const paths = allPaths(rec.rounds); const low = weakest(paths, rec.ratings); const lessons = rec.lessons;
  view.append(h('div', { class: 'page wide fills paths-page' }, pageHead('Skill paths', `Ten levels for each skill. ${low ? `${SKILL_LABELS[low.skill]} needs it most.` : 'All of them are finished.'}`, pill('Milestones', () => { location.hash = '#/gym/stats/milestones'; }), pill('Train', () => { location.hash = '#/gym/train'; })),
    h('div', { class: 'path-grid' }, paths.map((p) => { const now = p.levels[Math.min(p.level, LEVELS - 1)]; return h('a', { class: `lg-card path-card ${p === low ? 'low' : ''}`, href: `#/gym/train/path/${p.skill}` }, h('span', { class: 'row' }, h('strong', { class: 'grow' }, SKILL_LABELS[p.skill]), h('span', { class: 'figure' }, String(p.level))), p.next ? gameCover(byId(p.next).meta, true, true) : null, steps(p), h('ul', { class: 'path-list', 'aria-label': `Level ${now.n}` }, now.games.map((g) => h('li', { class: g.done ? 'on' : g.id === p.next ? 'now' : null }, h('i', { 'aria-hidden': 'true' }, g.done ? icon('check') : null), h('span', {}, byId(g.id).meta.name), h('span', { class: 'label' }, g.done ? 'done' : g.best === null ? '' : pct(g.best))))), h('span', { class: 'small muted' }, p.next ? `Level ${now.n}: ${now.have} of ${now.need}. Next, ${byId(p.next).meta.name}` : 'Finished')); }),
      h('a', { class: 'lg-card path-card', href: '#/gym/chess' }, h('span', { class: 'row' }, h('strong', { class: 'grow' }, 'Chess'), h('span', { class: 'figure' }, String(lessons))), h('span', { class: 'path-chess', 'aria-hidden': 'true' }, '♞'), h('span', { class: 'small muted' }, `${plural(lessons, 'lesson')} done in the Academy. It has a path of its own.`)))));
}

export async function renderPath(view, params) {
  const skill = SKILLS.includes(params.id) ? params.id : 'logic'; const rec = await window.api.gymRecords(); const p = pathOf(skill, metas, rec.rounds, before); let open = Math.min(p.level, LEVELS - 1);
  const body = h('section', { class: 'lg-card path-level' }); const all = h('div', { class: 'path-all', role: 'group', 'aria-label': 'The whole path' }); const rail = h('div', { class: 'path-rail', role: 'group', 'aria-label': 'Levels' });
  function draw() {
    const l = p.levels[open]; const locked = open > p.level;
    fill(rail, p.levels.map((x, i) => h('button', { type: 'button', class: `path-stop ${x.done ? 'done' : ''} ${i === p.level ? 'now' : ''}`, 'aria-pressed': String(i === open), 'aria-label': `Level ${x.n}${x.done ? ', done' : ''}`, onclick: () => { open = i; draw(); } }, x.done ? icon('check') : h('span', { class: 'figure' }, String(x.n)))));
    fill(body, h('div', { class: 'path-head' }, ring(l.have / l.need, `${l.have} of ${l.need}`, h('span', { class: 'figure' }, `${l.have}/${l.need}`)), h('div', { class: 'grow' }, h('h2', {}, `Level ${l.n}`), h('p', { class: 'muted' }, l.done ? 'Done. You can still play these.' : `Three good rounds out of these ${l.games.length}, at level ${l.n} or above. Good is 60 % of what a round can give.${locked ? ' You can start here already: rounds count for every level below too.' : ''}`)),
      p.next && open === p.level ? h('a', { class: 'btn primary', href: playAt(p.next, l.n) }, `Play ${byId(p.next).meta.name}`, icon('arrow')) : null),
    h('div', { class: 'path-games' }, l.games.map((g) => { const { meta } = byId(g.id); return h('div', { class: `gt ${g.done ? 'played' : ''}` }, h('a', { href: playAt(g.id, l.n), title: meta.blurb }, h('span', { class: 'gt-pic' }, gameCover(meta)), h('strong', {}, meta.name), h('span', { class: 'label' }, g.done ? [h('i', { class: 'five-dot r2' }), 'Done'] : g.best === null ? 'Not tried at this level' : `Best here: ${pct(g.best)}`))); })), h('h3', { class: 'path-all-h' }, 'The whole path'), all);
    fill(all, p.levels.map((x, i) => h('button', { type: 'button', class: `path-row ${x.done ? 'on' : ''}`, 'aria-pressed': String(i === open), 'aria-label': `Level ${x.n}: ${x.games.map((g) => byId(g.id).meta.name).join(', ')}`, onclick: () => { open = i; draw(); } }, h('span', { class: 'figure' }, String(x.n)), h('span', { class: 'path-pics', 'aria-hidden': 'true' }, x.games.map((g) => gameCover(byId(g.id).meta))), h('span', { class: 'label' }, x.done ? 'done' : `${x.have} of ${x.need}`))));
  }
  draw(); view.append(h('div', { class: 'page wide fills paths-page' }, pageHead(SKILL_LABELS[skill], p.level >= LEVELS ? 'The whole path is done.' : `Level ${p.level} of ${LEVELS} done.`, pill('All paths', () => { location.hash = '#/gym/train/paths'; }), pill('Three rounds of it', () => { location.hash = `#/gym/train/skill/${skill}`; })), rail, body));
}
