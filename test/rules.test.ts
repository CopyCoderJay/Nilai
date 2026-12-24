import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as r from '../src/rules.ts';

const T = '2026-12-25';
const q = (n: number) => ({ question: `q${n}`, meaning: '', answer: 'a', source: 's' });
const base = (): r.Progress => ({ ...r.fresh(T), goal: 'exam' as const, cards: r.toCards([q(1), q(2), q(3)], T) });
const full = (p: r.Progress) => (['recall', 'focus', 'body'] as const).reduce(r.finishQuest, p);

test('quests pay once, and all three give 3 points', () => {
  const p = full(full(base()));
  assert.deepEqual([p.level, p.xp, p.points, p.streak], [2, 10, 3, 1]);
  assert.deepEqual(p.stats, { Memory: 2, Focus: 2, Strength: 2, Will: 1 });
});
test('a big reward can pass several levels', () => {
  const p = r.beatBoss({ ...base(), xp: 49 });
  assert.deepEqual([p.level, p.xp], [2, 49]);
  assert.equal(r.beatBoss(p), p);
});
test('points can only be spent once', () => {
  let p = { ...base(), points: 1 }; p = r.spend(r.spend(p, 'Focus'), 'Focus');
  assert.deepEqual([p.points, p.stats.Focus], [0, 2]);
});
test('dates cross months and years', () => assert.equal(r.addDays('2026-12-31', 1), '2027-01-01'));
test('review gaps are 3, 7, 14 and a miss comes back tomorrow', () => {
  let c = base().cards[0], day = T;
  for (const due of ['2026-12-28', '2027-01-04', '2027-01-18', '2027-02-01']) { c = r.review(c, 'right', day); assert.equal(c.due, due); day = due; }
  c = r.review(c, 'partly', day);
  assert.deepEqual([c.due, c.step, c.misses], ['2027-02-02', 0, 1]);
});
test('early practice does not delay a review', () => { const c = r.review(base().cards[0], 'right', T); assert.equal(r.review(c, 'right', T), c); });
test('missing a day offers recovery, ignoring it ends the streak, levels stay', () => {
  const done = full(base());
  const ok = r.roll(done, '2026-12-26'); assert.deepEqual([ok.streak, ok.day.recovery], [1, 'none']);
  const missed = r.roll(ok, '2026-12-27'); assert.deepEqual([missed.streak, missed.day.recovery], [1, 'due']);
  assert.equal(r.roll(r.finishRecovery(missed), '2026-12-28').streak, 1);
  const lost = r.roll(missed, '2026-12-28'); assert.deepEqual([lost.streak, lost.level], [0, 2]);
});
test('a clock set back does not reset the day', () => { const p = full(base()); assert.equal(r.roll(p, '2026-12-24'), p); });
test('boss needs 4 of 5', () => {
  assert.equal(r.bossWon(['right', 'right', 'right', 'right', 'wrong']), true);
  assert.equal(r.bossWon(['right', 'right', 'right', 'partly', 'wrong']), false);
  assert.equal(r.bossWon([]), false);
});
test('the call rings on time, snoozes twice, then stops', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 25, h, m); let p = base() as r.Progress;
  assert.deepEqual([at(18, 59), at(19), at(19, 59), at(20)].map(d => r.shouldRing(p, d)), [false, true, true, false]);
  p = r.snooze(p, at(19).getTime());
  assert.deepEqual([at(19, 9), at(19, 10)].map(d => r.shouldRing(p, d)), [false, true]);
  p = r.snooze(r.snooze(p, 1), 1); assert.equal(r.shouldRing(p, at(19, 30)), false);
  assert.equal(r.shouldRing(r.answerCall(base()), at(19)), false);
  assert.equal(r.shouldRing({ ...base(), callTime: '22:30' }, at(22, 30)), false);
});

test('the answers change the size and order of the quests', () => {
  assert.deepEqual([10, 25, 45].map(m => r.size({ blocker: 'phone', minutes: m as r.Minutes }).questions), [3, 5, 10]);
  assert.deepEqual(r.size({ blocker: 'quit', minutes: 10 }), { questions: 2, focus: 3 });
  const first = (goal: 'exam' | 'fitness', blocker: 'phone' | 'start' | 'forget' | 'quit') => r.questsFor({ goal, blocker, cards: [1] })[0];
  assert.deepEqual([first('exam', 'phone'), first('exam', 'forget'), first('fitness', 'quit'), first('fitness', 'phone')], ['focus', 'recall', 'body', 'focus']);
});
test('fitness works without notes, and adding notes later does not pay twice', () => {
  const fit = { ...r.fresh(T), goal: 'fitness' as const };
  let p = r.finishQuest(r.finishQuest(fit, 'body'), 'focus');
  assert.deepEqual([p.points, p.streak, r.allDone(p)], [3, 1, true]);
  p = r.finishQuest({ ...p, cards: r.toCards([q(1)], T) }, 'recall');
  assert.deepEqual([p.points, p.streak], [3, 1]);
  const missed = r.roll(r.roll({ ...p, cards: [] }, '2026-12-26'), '2026-12-27'); assert.equal(missed.day.recovery, 'due');
  assert.equal(r.finishQuest(missed, 'body').day.recovery, 'done');
});
test('older saved progress keeps its level and gets a plan', () => {
  const old = r.adopt({ ...base(), goal: '', exam: '2027-01-12', level: 4 });
  assert.deepEqual([old.goal, old.level, r.adopt(r.fresh(T)).goal], ['exam', 4, '']);
});
