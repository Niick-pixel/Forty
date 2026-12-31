// Awards that belong together: ten, fifty and a hundred rounds are one family with steps.
const FAMILY = { r: 'Rounds', d: 'Days trained', s: 'Days in a row', h: 'Hours', g: 'Different games', w: 'Wins', p: 'Clean rounds', e: 'Ratings', f: 'Daily fives', gold: 'Gold days', k: 'Keywords', c: 'Reviews', a: 'Chess lessons', l: 'Hard levels' };
/** @returns [{ name, icon, steps }] the families, then everything that stands alone */
export function families(list) {
  const by = new Map(); const rest = []; for (const a of list) { const k = a.id.match(/^([a-z]+)\d/)?.[1]; if (FAMILY[k]) by.set(k, [...(by.get(k) || []), a]); else rest.push(a); }
  return [...[...by].map(([k, steps]) => ({ name: FAMILY[k], icon: steps[0].icon, steps })), { name: 'One of a kind', icon: 'star', steps: rest }];
}
