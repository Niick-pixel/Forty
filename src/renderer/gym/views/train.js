// Train: one button to start, three things worth doing, and below them the other ways to play.
import { h, fmtMinutes, plural, toast, fill } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { GAMES } from '../games/registry.js';
import { state, continueAt } from '../../state.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { checkinCard } from './checkin.js';
import { todaysMix, swapStep } from './mix.js';
import { stepName } from './run.js';
import { byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { todaysFive } from './five.js';
import { iconButton } from '../../ui/kit.js';
import { estimateSec } from '../../../shared/mix-plan.js';
import { localDateKey } from '../../../shared/rng.js';

export async function renderTrain(el) {
  const [kotd, summary, cards, streak, srs, settings, reminders] = await Promise.all([
    window.api.keywordOfTheDay(), window.api.statsSummary(), window.api.cardCount(), window.api.streak(), window.api.srsStats(),
    window.api.getSettings(), window.api.reminderStatus().catch(() => null),
  ]);
  const { ms } = summary.today; const goal = settings.dailyGoalMinutes;
  const due = srs.dueNow + srs.newAvailable;
  const cont = continueAt.get();
  const done = ms >= goal * 60000;
  const card = (href, eyebrow, big, small, cls = '') => h('a', { class: `lg-card ${cls}`, href }, h('div', { class: 'eyebrow' }, eyebrow), h('div', { class: 'big' }, big), h('div', { class: 'muted small' }, small));

  async function random() {
    if (Math.random() < 0.5) {
      const pool = GAMES.filter((g) => !(g.meta.needsCards && !cards));
      location.hash = `#/gym/play/${pool[Math.floor(Math.random() * pool.length)].meta.id}`;
    } else rabbit();
  }
  const rabbit = async () => { location.hash = `#/gym/learn/keyword/${(await window.api.randomKeyword({ mode: 'any' })).id}`; };
  const way = (name, title, text, go) => h(typeof go === 'string' ? 'a' : 'button', { class: 'lg-card way', ...(typeof go === 'string' ? { href: go } : { type: 'button', onclick: go }) }, icon(name), h('span', {}, h('strong', {}, title), h('span', { class: 'muted small' }, text)));
  // the whole session as a row, and any game in it can be another one
  const row = h('div', { class: 'mix-row' }); const mins = (sec) => `${Math.max(1, Math.round(sec / 60))} min`; const SEC = { review: (s) => s.count * 12, keyword: () => 180, videos: () => 30 };
  async function drawMix() {
    const { plan } = await todaysMix();
    fill(row, plan.steps.map((s, i) => { const g = s.kind === 'game' ? byId(s.gameId).meta : null; return h('div', { class: 'mix-step' }, g ? gameCover(g, true) : h('span', { class: 'mix-pic' }, icon({ review: 'review', keyword: 'learn', videos: 'video' }[s.kind])), h('strong', { title: g?.blurb || null }, stepName(s)), h('span', { class: 'label' }, mins(g ? estimateSec(g) : SEC[s.kind](s))), g ? iconButton('shuffle', `Another game instead of ${g.name}`, async () => { await swapStep(i); await drawMix(); row.children[i]?.querySelector('button')?.focus(); }, { class: 'icon-btn mini' }) : null); }));
  }
  drawMix().catch((err) => fill(row, h('p', { class: 'muted' }, `Couldn’t plan a session: ${err.message}`)));
  const five = (await window.api.gymRecords()).daily[localDateKey()]?.length || 0;
  const past = h('div', {});
  window.api.homeExtras().then(({ onThisDay: d }) => { // only when there's a connection
    if (d) fill(past, h(d.keywordId ? 'a' : 'div', { class: 'lg-card', href: d.keywordId ? `#/gym/learn/keyword/${d.keywordId}` : null }, h('div', { class: 'eyebrow' }, `On this day in ${d.year < 0 ? `${-d.year} BC` : d.year}`), h('div', {}, d.text), h('div', { class: 'muted small' }, d.keywordId ? 'Open the keyword' : 'From Wikipedia')));
  }).catch(() => {});

  el.append(h('div', { class: 'page train' },
    h('div', { class: 'train-top' },
      h('p', { class: 'muted' }, summary.today.games ? `Today: ${plural(summary.today.games, 'round')}, ${fmtMinutes(ms)}${done ? '. Goal reached.' : ` of your ${goal} minutes.`}` : 'Nothing trained yet today.'),
      settings.showStreaks && streak.current ? h('p', { class: 'muted', title: 'Days trained in a row. Rest days are allowed and don’t break it.' }, `${streak.current}-day streak${streak.trainedToday ? '' : ', train today to keep it'}`) : null),
    h('section', { class: 'lg-card hero start' },
      h('h1', {}, done ? 'Goal reached. One more?' : 'Ready when you are'),
      row,
      h('a', { class: 'btn primary big-btn', href: '#/gym/train/mix?go=1' }, done ? `Another ${settings.sessionMinutes} minutes` : `Start today’s ${settings.sessionMinutes} minutes`, icon('arrow'))),
    h('div', { class: 'train-three' },
      card('#/gym/review', 'Reviews due', due ? plural(due, 'card') : 'None', due ? 'Just before you’d forget them' : cards ? 'All caught up' : 'Cards from keywords land here', due ? 'due' : ''),
      card(`#/gym/learn/keyword/${kotd.id}`, 'Keyword of the day', kotd.term, kotd.domainLabel),
      cont ? card(`#${cont.path}`, 'Continue where you left off', cont.label, cont.kind) : card('#/gym/games', 'Continue where you left off', 'Pick a game', 'Your last game or topic shows up here')),
    askCount(settings),
    checkinCard(reminders),
    h('section', {}, h('h2', {}, 'More ways to play'), h('div', { class: 'ways' },
      way('spark', 'The daily five', five >= 5 ? 'Done for today' : five ? `${five} of 5 played` : `Starts with ${byId(todaysFive()[0].gameId).meta.name}`, '#/gym/five'),
      way('route', 'Skill paths', 'Ten levels for each skill', '#/gym/train/paths'),
      way('train', 'Marathon', 'Game after game until you stop', '#/gym/train/marathon'),
      way('list', 'Your playlists', settings.playlists.length ? plural(settings.playlists.length, 'playlist') : 'Your own games, in your order', '#/gym/train/playlists'),
      way('shuffle', 'Random', 'A game or a topic, by surprise', random),
      way('learn', 'Rabbit hole', 'One topic that leads to the next', rabbit)),
    h('div', { class: 'lg-card skill-row' }, h('span', { class: 'muted small' }, 'Three rounds of one skill:'), SKILLS.map((s) => h('a', { class: 'btn small ghost', href: `#/gym/train/skill/${s}` }, SKILL_LABELS[s])))),
    past));
}

/** Asked once: Life has reminders of its own now, so are several training check-ins still right? */
function askCount(s) {
  if (s.checkinCountAsked || !s.dailyReminder || s.reminderTimes.length < 2) return null;
  const n = s.reminderTimes.length; const words = { 2: 'two', 3: 'three' }[n] || n;
  const el = h('section', { class: 'lg-card ask-count' });
  const save = async (patch, said) => { try { state.settings = await window.api.setSettings({ checkinCountAsked: true, ...patch }); el.remove(); toast(said, 5000); } catch (err) { toast(`Couldn’t save that: ${err.message}`); } };
  const time = h('select', { 'aria-label': 'Which check-in to keep' }, s.reminderTimes.map((t) => h('option', { value: t }, t)));
  fill(el, h('div', {}, h('h3', {}, `Still ${words} training check-ins a day?`), h('p', { class: 'muted small' }, 'Life has its own reminders now, so one may be enough. You can change this in Settings any time.')),
    h('div', { class: 'row' }, h('span', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => save({ reminderTimes: [time.value] }, `One check-in a day, at ${time.value}.`) }, 'Just one, at'), time),
      h('button', { class: 'btn', type: 'button', onclick: () => save({}, `Keeping all ${words}.`) }, `Keep all ${words}`)));
  return el;
}
