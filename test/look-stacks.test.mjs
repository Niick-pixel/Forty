// 4.3: cards on top of each other, one page, and medicine never below anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { cleanBoard, stackCard, unstackCard, dropCard, stackOf, onePage, pageOut, sizeCard, moveCard, TODAY } from '../src/shared/look.js';
import lifeDb from '../src/main/life/db.js'; import medsModule from '../src/main/life/meds.js'; import spaceModule from '../src/main/life/space.js';

const L = (...x) => x.map(([id, ...under]) => ({ id, w: 5, h: 6, ...(under.length && { under }) }));
const ids = (l) => l.map((c) => stackOf(c).join('+')).join(' ');

test('stacking, taking out, hiding: every card stays exactly once', () => {
  let l = L(['a'], ['b', 'c'], ['d']);
  l = stackCard(l, 'b', 'a'); assert.equal(ids(l), 'a+b+c d'); assert.equal(ids(stackCard(l, 'a', 'a')), 'a+b+c d');
  assert.equal(ids(unstackCard(l, 'b', { w: 7, h: 8 })), 'a+c b d'); assert.deepEqual(unstackCard(l, 'b', { w: 7, h: 8 })[1], { id: 'b', w: 7, h: 8 });
  assert.equal(ids(unstackCard(l, 'a', { w: 7, h: 8 })), 'b+c a d', 'the top one can leave too'); assert.equal(ids(dropCard(l, 'a')), 'b+c d'); assert.equal(ids(dropCard(l, 'd')), 'a+b+c');
  assert.equal(ids(sizeCard(l, 'a', { w: 9 })), 'a+b+c d'); assert.equal(ids(moveCard(l, 'a', 1)), 'd a+b+c');
  assert.equal(ids(cleanBoard([{ id: 'a', under: ['b', 'b', 'a', '<x>', 4] }, { id: 'b' }, { id: 'c', under: 'no' }])), 'a b c', 'a card with a place of its own keeps it');
});

test('one page, whatever the window: what doesn’t fit goes below, nothing gets lost', () => {
  let s = 7; const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (let i = 0; i < 400; i++) {
    const budget = 6 + rnd(24); const list = [{ id: 'meds', w: 20, h: 3 }, ...Array.from({ length: 2 + rnd(14) }, (_, k) => ({ id: `c${k}`, w: 4 + rnd(12), h: 3 + rnd(14) }))];
    const now = onePage(list, { fits: (l) => pageOut(l, budget).length < 2, stay: (x) => x === 'meds', host: (x) => x !== 'meds', best: (_c, hosts) => hosts[rnd(hosts.length)].id });
    assert.deepEqual(now.flatMap(stackOf).sort(), list.map((c) => c.id).sort()); assert.ok(now.some((c) => c.id === 'meds' && !c.under)); if (now.length > 2) assert.equal(pageOut(now, budget).length, 1);
  }
});

test('Today keeps stacks, and medicine is always in the open', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-stack-')); const life = new lifeDb.LifeDb(dir); t.after(() => life.close()); const now = () => new Date(2026, 5, 10, 9).getTime();
  const s = new spaceModule.LifeSpace({ life, meds: new medsModule.Meds({ getLife: () => life, dir, now }), now });
  assert.deepEqual(s.layout(), TODAY); assert.equal(TODAY.flatMap(stackOf).length, 19, 'every card of before, and more, some in stacks');
  assert.equal(ids(s.setLayout([{ id: 'water', w: 5, h: 9, under: ['meds', 'score', 'nope'] }, { id: 'plan', w: 9, h: 12 }])), 'water+score meds plan');
  assert.equal(ids(s.setLayout([{ id: 'meds', w: 6, h: 5, under: ['score'] }, { id: 'plan', w: 9, h: 12 }])), 'meds score plan', 'and nothing hides below it');
  assert.equal(ids(s.setLayout([{ id: 'plan', w: 9, h: 12 }, { id: 'hero', w: 6, h: 5, under: ['week'] }, { id: 'meds', w: 6, h: 5 }])), 'plan hero+week meds');
});
