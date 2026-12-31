// What's new: the bundled CHANGELOG.md, newest version first. Shown once after an update
// (Home links here until you've seen it), and any time from Settings.
import { h, fill } from '../ui/dom.js';
import { motion } from '../ui/motion.js';
import { lookOf } from '../ui/themes.js';
import { face } from '../life/feel.js';
import { icon } from '../ui/icons.js';
import { openRest } from '../rest/panel.js';
import { parseChangelog } from '../../shared/changelog.js';

/** Inline markdown: **bold**, *italic* and `code`; everything else is plain text (never HTML). */
function inline(text) {
  const parts = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|`([^`]+)`/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(m[1] ? h('strong', {}, m[1]) : m[2] ? h('em', {}, m[2]) : h('code', {}, m[3]));
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

/** Bullets (nested by indentation), bold-only lines as small headings, paragraphs. */
export function renderBody(lines) {
  const root = h('div', { class: 'changelog' });
  const stack = [{ indent: -1, el: root }];
  for (const raw of lines) {
    if (!raw.trim()) continue;
    const b = /^(\s*)- (.*)$/.exec(raw);
    if (b) {
      const indent = b[1].length;
      while (stack.length > 1 && stack.at(-1).indent > indent) stack.pop();
      let top = stack.at(-1);
      if (top.indent < indent) {
        const ul = h('ul', {});
        const host = top.el.tagName === 'UL' ? top.el.lastElementChild || top.el : top.el;
        host.append(ul);
        stack.push({ indent, el: ul });
        top = stack.at(-1);
      }
      top.el.append(h('li', {}, inline(b[2])));
      continue;
    }
    stack.length = 1;
    const head = /^\*\*(.+)\*\*$/.exec(raw.trim());
    root.append(head ? h('h3', {}, head[1]) : h('p', {}, inline(raw.trim())));
  }
  return root;
}

/** The big ones of a version: a small moving picture, a sentence, and where to try it. A version without them is only its text. */
const FEATURES = {
  '6.2.0': [
    ['Breather', 'Breaks and standing have a name, run smoothly, and do everything Focus Point did. Behind the round cup.', null, () => h('div', { class: 'wn-cup' }, icon('coffee'))],
    ['Skill paths with their games', 'Every path shows the games of your level, and all ten levels on its own page.', '#/gym/train/paths', () => h('div', { class: 'wn-games' }, ['mastermind', 'kakuro', 'word-groups', 'simon', 'tangram', 'backgammon'].map((id) => h('i', { style: { backgroundImage: `url("gym/covers/${id}-light.webp")` } })))],
  ],
  '6.1.0': [
    ['Focus Point lives here now', 'Breaks, standing, sounds and quiet times, behind the round cup at the bottom left, above the themes.', null, () => h('div', { class: 'wn-cup' }, icon('coffee'))],
    ['A medicine still comes first', 'A break closes at once when a dose is due, also in strict mode, and comes back later.', '#/life/meds', () => h('div', { class: 'wn-cup' }, icon('pill'))],
  ],
  '6.0.0': [
    ['A wallpaper that moves', 'Sheets, dunes or northern lights drift behind the glass. Pick one with the round button at the bottom left.', '#/settings/look', () => h('div', { class: 'wn-walls' }, ['day', 'dusk', 'forest', 'night'].map((t) => h('i', { style: { background: lookOf(t) } })))],
    ['A check-in of taps', 'How you feel, what fits, what the day should be. After the ring has said good morning, and nothing to type.', '#/life/today?ask=checkin', () => h('div', { class: 'wn-faces' }, [0, 1, 2, 3, 4].map((i) => h('i', { class: `m${i + 1}` }, face(i))))],
    ['Home is one page', 'Today and Home are one now: your day, your three, water, habits and medicine, in cards you arrange.', '#/life/today', () => h('div', { class: 'wn-cards' }, [1, 2, 3, 4, 5].map(() => h('i', {})))],
    ['Six long games', 'Fly the night mail, build a valley, mend a clock. And every other game got a stage, pieces that move, and sounds.', '#/gym/games', () => h('div', { class: 'wn-games' }, ['night-mail', 'lantern-valley', 'clockmaker', 'stairs-of-glass', 'hands-of-fortune', 'lost-page'].map((id) => h('i', { style: { backgroundImage: `url("gym/covers/${id}-light.webp")` } })))],
  ],
};

export async function renderWhatsNew(el) {
  const [md, info] = await Promise.all([window.api.changelog(), window.api.info()]);
  const versions = parseChangelog(md); window.api.setSettings({ lastSeenVersion: info.version });
  const num = (v) => v.title.split(':')[0].trim(); let at = 0; const big = h('div', { class: 'wn-big' }); const text = h('section', { class: 'lg-card wn-text scroll-in', tabindex: 0 });
  const pills = h('div', { class: 'wn-pills', role: 'group', 'aria-label': 'Versions' }, versions.map((v, i) => h('button', { type: 'button', class: 'chip', title: v.title, onclick: () => { at = i; draw(true); } }, num(v))));
  function draw(move = false) {
    const v = versions[at]; if (!v) return; const f = FEATURES[num(v)] || []; [...pills.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === at))); big.hidden = !f.length;
    fill(big, f.map(([title, say, href, pic]) => h('article', { class: 'lg-card wn-card' }, h('div', { class: 'wn-pic', 'aria-hidden': 'true' }, pic()), h('h3', {}, title), h('p', {}, say), href ? h('a', { class: 'btn small', href }, 'Try it') : h('button', { class: 'btn small', type: 'button', onclick: () => openRest() }, 'Try it'))));
    fill(text, h('h2', {}, v.title), h('div', { class: 'wn-cols' }, renderBody(v.body))); text.scrollTop = 0; if (move) motion.run([...big.children, text], { translateY: [18, 0], opacity: [0, 1], duration: 260, delay: (_, i) => i * 45, ease: 'outCubic' });
  }
  el.append(h('div', { class: 'page fills whats-new' }, h('div', { class: 'page-head' }, h('h1', {}, 'What’s new'), h('span', { class: 'muted small' }, `You have Forty ${info.version}`)), versions.length ? [pills, big, text] : h('p', { class: 'muted' }, 'The changelog isn’t available.')));
  draw();
}
