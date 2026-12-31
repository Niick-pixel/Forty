// 2.0 routing: every link that existed in 1.3 still opens the same page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canonical, spaceOf, isTraining, resumePath, HOME } from '../src/shared/routes.js';

const OLD = {
  '#/': '/life/today', '': '/life/today', '#/mix': '/gym/train/mix', '#/checkin': '/gym/train/checkin',
  '#/marathon': '/gym/train/marathon', '#/playlists': '/gym/train/playlists', '#/playlist/my-list': '/gym/train/playlist/my-list',
  '#/skill/deep-thinking': '/gym/train/skill/deep-thinking', '#/games': '/gym/games', '#/play/stroop': '/gym/play/stroop',
  '#/play/stroop?d=4&seed=k9x2mf': '/gym/play/stroop?d=4&seed=k9x2mf', '#/chess': '/gym/chess', '#/chess/mate-in-2': '/gym/chess/mate-in-2',
  '#/keywords': '/gym/learn/keywords', '#/keyword/entropy': '/gym/learn/keyword/entropy', '#/map': '/gym/learn/map',
  '#/watch': '/gym/learn/watch', '#/watch?tab=latest': '/gym/learn/watch?tab=latest', '#/watch/recall/youtube%3Aabc': '/gym/learn/watch/recall/youtube%3Aabc',
  '#/learned': '/gym/learn/keywords?show=mine', '#/review': '/gym/learn/cards', '#/cards': '/gym/learn/cards', '#/stats': '/gym/stats',
  '#/settings': '/settings', '#/licenses': '/licenses', '#/whats-new': '/whats-new',
};

test('routes: every 1.3 link lands on its new page, query included', () => {
  for (const [from, to] of Object.entries(OLD)) assert.equal(canonical(from), to, from);
});

test('routes: tabs that became part of another one in 2.7', () => {
  assert.equal(canonical('#/life/week'), '/life/plan?view=week'); assert.equal(canonical('#/life/week?from=2026-12-21'), '/life/plan?view=week&from=2026-12-21');
  assert.equal(canonical('#/life/calendar?m=2026-11'), '/life/plan?view=month&m=2026-11'); assert.equal(canonical('#/life/maps?y=2025&node=a'), '/life/notes?view=map&y=2025&node=a');
  assert.equal(canonical('#/life/plan?view=month'), '/life/plan?view=month');
  // 4.1: Home is Today, the check-in is a window over it, To-do is a part of Plan
  assert.equal(canonical('#/life/home'), '/life/today'); assert.equal(canonical('#/life/morning'), '/life/today?ask=checkin'); assert.equal(resumePath('/life/today?ask=checkin'), '/life/today');
  assert.equal(canonical('#/life/todo'), '/life/plan?view=todo'); assert.equal(canonical('#/life/todo?view=again&id=a'), '/life/plan?view=lists&id=a');
});

test('routes: new links are stable', () => {
  for (const to of Object.values(OLD)) assert.equal(canonical(`#${to}`), to);
  assert.equal(canonical('#/gym'), HOME.gym);
  assert.equal(canonical('#/life'), HOME.life);
  assert.deepEqual(HOME, { life: '/life/today', work: '/work/jobs', gym: '/gym/home' });
  assert.equal(canonical('#/work'), HOME.work); assert.equal(spaceOf('/work/job/x'), 'work');
});

test('routes: spaces, training pages and what is reopened', () => {
  assert.equal(spaceOf('/life/today'), 'life');
  assert.equal(spaceOf('/gym/play/stroop'), 'gym');
  assert.equal(spaceOf('/settings'), null);
  assert.equal(spaceOf('/gymnastics'), null);
  for (const p of ['/mix', '/checkin', '/marathon', '/playlist/x', '/skill/logic', '/play/x', '/chess/rook', '/review', '/keyword/entropy']) assert.ok(isTraining(canonical(p)), p);
  for (const p of ['/', '/gym', '/games', '/keywords', '/map', '/stats', '/settings']) assert.ok(!isTraining(canonical(p)), p);
  assert.equal(resumePath('/gym/play/stroop?d=2'), '/gym/games');
  assert.equal(resumePath('/gym/stats'), '/gym/stats');
});
