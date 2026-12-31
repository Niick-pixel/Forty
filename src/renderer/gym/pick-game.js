// Pick a game out of all of them: a search field, the skills, and covers. Used wherever a list of games is made.
import { h, fill } from '../ui/dom.js';
import { sheet, segmented, iconButton } from '../ui/kit.js';
import { GAMES } from './games/registry.js';
import { gameCover } from './cover.js';
import { matches, minutesOf } from '../../shared/browse.js';
import { SKILLS, SKILL_LABELS } from '../../shared/game-contract.js';

/** Resolves with a game's id, or undefined. */
export const pickGame = (title = 'Add a game', { not = [] } = {}) => sheet((close) => {
  let skill = ''; const find = h('input', { type: 'search', placeholder: 'Find a game', 'aria-label': 'Find a game', oninput: () => draw(), onkeydown: (e) => { if (e.key === 'Enter') box.querySelector('button')?.click(); } }); const box = h('div', { class: 'pick-grid', 'data-scroll': '' });
  const draw = () => { const xs = GAMES.filter((g) => matches(g.meta, { q: find.value, skill }) && !not.includes(g.meta.id)); fill(box, xs.length ? xs.map(({ meta }) => h('button', { class: 'pick-one', type: 'button', onclick: () => close(meta.id) }, gameCover(meta, true), h('strong', {}, meta.name), h('span', { class: 'label' }, `${SKILL_LABELS[meta.skills[0]]}, ${minutesOf(meta).toLowerCase()}`))) : h('p', { class: 'muted' }, 'No game fits that.')); box.scrollTop = 0; };
  draw(); setTimeout(() => find.focus(), 30);
  return [h('header', { class: 'row' }, h('h2', { class: 'grow' }, title), find, iconButton('close', 'Close', () => close())), segmented({ label: 'Skill', options: [['', 'All'], ...SKILLS.map((s) => [s, SKILL_LABELS[s]])], value: skill, onChange: (v) => { skill = v; draw(); } }), box];
}, { cls: 'pick-sheet', label: title });
