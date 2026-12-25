import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as r from '../src/lib/rules.ts';
import type { Change } from '../shared/types.ts';
import { begin, DETAILS } from '../src/lib/plans.ts';

const T = '2026-12-25';
const q = (n: number) => ({ question: `q${n}`, meaning: '', answer: 'a', source: 's' });
const base = (): r.Progress => ({ ...r.fresh(T), goals: ['exam', 'fitness'], subjects: [{ ...r.newSubject('Physics'), id: 's', remake: false }], cards: r.toCards([q(1), q(2), q(3)], T, 's') });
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
  const first = (goal: 'exam' | 'fitness', blocker: 'phone' | 'start' | 'forget' | 'quit') => r.questsFor({ goals: [goal], blocker, cards: [1], tasks: [] })[0];
  assert.deepEqual([first('exam', 'phone'), first('exam', 'forget'), first('fitness', 'quit'), first('fitness', 'phone')], ['focus', 'recall', 'body', 'focus']);
});
test('fitness works without notes, and adding notes later does not pay twice', () => {
  const fit = { ...r.fresh(T), goals: ['fitness' as const], blocker: 'phone' as const };
  let p = r.finishQuest(r.finishQuest(fit, 'body'), 'focus');
  assert.deepEqual([p.points, p.streak, r.allDone(p)], [3, 1, true]);
  p = r.finishQuest({ ...p, cards: r.toCards([q(1)], T, 's') }, 'recall');
  assert.deepEqual([p.points, p.streak], [3, 1]);
  const missed = r.roll(r.roll({ ...p, cards: [] }, '2026-12-26'), '2026-12-27'); assert.equal(missed.day.recovery, 'due');
  assert.equal(r.finishQuest(missed, 'body').day.recovery, 'done');
});
test('older saved progress keeps its level, questions, exercise and subject', () => {
  const { goals, subjects, ...rest } = base(), blank = { goals: [], subjects: [] };
  const old = r.adopt({ ...rest, ...blank, goal: 'exam', topic: 'Physics', exam: '2027-01-12', notes: 'n', ai: true, remake: false, level: 4 });
  assert.deepEqual([old.goals, old.level, old.subjects.map(s => [s.topic, s.exam, s.notes, s.ai]), old.cards.every(c => c.of === old.subjects[0].id)], [['exam', 'fitness'], 4, [['Physics', '2027-01-12', 'n', true]], true]);
  assert.equal('goal' in old, false);
  assert.deepEqual(r.adopt({ ...rest, ...blank, goal: '', topic: '' }).goals, ['skill', 'fitness']);
  assert.deepEqual(r.adopt(r.fresh(T)).goals, []); const now = base(); assert.deepEqual(r.adopt(now), now);
});
test('several subjects: they take turns, stay apart, and new questions replace only their own', () => {
  let p = r.saveSubject(base(), r.newSubject('Chemistry')); const c = p.subjects[1].id;
  assert.equal(p.subjects[1].remake, true);
  p = r.setCards(p, c, [q(7), q(8)], 'lesson');
  assert.deepEqual([p.cards.length, p.subjects[1].notes, p.subjects[1].ai, p.subjects[1].remake], [5, 'lesson', true, false]);
  assert.deepEqual(r.daily(p.cards, 4, T).map(x => x.of), ['s', c, 's', c]);
  const early = p.cards.map(x => x.of === 's' ? { ...x, due: '2026-12-28' } : x);
  assert.deepEqual(r.daily(early, 3, T).map(x => x.of), [c, c, 's']);
  assert.match(r.items(p)[0].name, /on Physics and Chemistry$/);
  const edited = r.saveSubject(p, { ...p.subjects[1], topic: 'Biology' }); assert.deepEqual([edited.subjects[1].remake, edited.subjects[1].notes, edited.cards.length], [true, '', 5]);
  assert.equal(r.saveSubject(p, { ...p.subjects[1], exam: '2027-02-01' }).subjects[1].remake, false);
  const gone = r.removeSubject(p, c); assert.deepEqual([gone.subjects.length, gone.cards.length], [1, 3]);
  assert.equal(r.setCards(gone, c, [q(9)]), gone);
  for (let i = 0; i < 9; i++) p = r.saveSubject(p, r.newSubject(`x${i}`)); assert.equal(p.subjects.length, r.MOST_SUBJECTS);
});
test('changes the assistant prepared', () => {
  const now = new Date(2026, 11, 25, 12), p = r.addTasks(base(), [{ kind: 'do', name: 'Walk', move: 'squats', amount: 0, daily: true }]), go = (what: Change['what'], value: string) => r.applyChange(p, { what, value }, now);
  assert.deepEqual([go('remove', 'Walk').tasks.length, go('remove', 'Swim').tasks.length, go('subject', 'Maths').subjects.length, go('subject', 'Physics').subjects.length], [0, 1, 2, 1]);
  assert.deepEqual([go('drop', 'Physics').cards.length, go('call', '07:00').callTime, go('call', '07:00').callAt, go('call', '18:30').callAt, go('minutes', '45').minutes, go('exercise', 'plank').move], [0, '07:00', -1, 0, 45, 'plank']);
});

test('boss health reaches zero exactly when the boss is beaten', () => {
  for (let n = 1; n <= 5; n++) for (let right = 0; right <= n; right++) {
    const marks = Array.from({ length: n }, (_, i) => i < right ? 'right' as const : 'partly' as const);
    assert.equal(r.bossHealth(marks, n).left === 0, r.bossWon(marks), `${right} of ${n}`);
  }
  assert.deepEqual(r.bossHealth([], 5), { full: 4, left: 4 });
  assert.deepEqual(r.bossHealth(['right', 'wrong'], 5), { full: 4, left: 3 });
});

test('two tries become one answer that the Worker accepts', () => {
  assert.equal(r.joinTries('carbon dioxide ', ' and water'), 'carbon dioxide and water');
  const long = r.joinTries('a'.repeat(600), 'b'.repeat(600));
  assert.equal(long.length, 600);
  assert.ok(long.includes('a') && long.includes('b'));
});

test('own quests pay once, five a day count, and daily ones are part of the streak', () => {
  const quest = { kind: 'do' as const, name: 'Walk', move: 'squats' as const, amount: 0, daily: false };
  let p = r.addTasks(base(), Array(7).fill(quest));
  p = r.finishTask(r.finishTask(p, p.tasks[0].id), p.tasks[0].id);
  assert.deepEqual([p.xp, p.stats.Will, p.streak], [10, 2, 0]);
  for (const t of p.tasks) p = r.finishTask(p, t.id);
  assert.deepEqual([p.level, p.xp, p.tasks.every(t => t.done === T)], [2, 0, true]);
  assert.equal(r.roll(p, '2026-12-26').tasks.length, 0);
  assert.equal(r.addTasks(p, Array(50).fill(quest)).tasks.length, 20);
  let d = r.addTasks({ ...r.fresh(T), goals: ['unsure'], blocker: 'start' }, Array(2).fill({ ...quest, daily: true }));
  d = r.finishTask(d, d.tasks[0].id); assert.deepEqual([d.xp, d.streak], [20, 0]);
  assert.deepEqual([r.finishTask(d, d.tasks[1].id).streak, r.finishTask(d, d.tasks[1].id).points], [1, 3]);
  assert.equal(r.removeTask(d, d.tasks[1].id).streak, 1);
  assert.equal(r.roll(d, '2026-12-26').tasks.length, 2);
});
test('the plan holds what the person picked and nothing else', () => {
  const pick = (goal: 'fitness' | 'unsure', ...labels: string[]) => { const d = DETAILS[goal]; return 'picks' in d ? labels.map(l => d.picks.find(x => x.label === l)!.quest) : []; };
  type G = 'exam' | 'skill' | 'fitness' | 'unsure';
  const plan = (goals: G[], blocker: 'phone' | 'start' | 'forget' | 'quit', quests: ReturnType<typeof pick> = [], ...topics: string[]) => {
    const p = begin({ lang: 'en', goals, blocker, subjects: topics.map(topic => ({ topic, exam: '' })), quests }, 25, '19:00');
    return r.items(p.subjects.reduce((x, s) => r.setCards(x, s.id, Array(10).fill(q(1))), p)).map(x => x.name);
  };
  assert.deepEqual(plan(['unsure'], 'start', pick('unsure', 'Read every day')), ['Read a book, 10 minutes']);
  assert.deepEqual(plan(['unsure'], 'quit', pick('unsure', 'Less time on my phone', 'Move more')), ['No phone, 10 minutes', 'Take a 10 minute walk']);
  assert.deepEqual(plan(['unsure'], 'phone', pick('unsure', 'Move more', 'Read every day')), ['Read a book, 10 minutes', 'Take a 10 minute walk']);
  assert.deepEqual(plan(['fitness'], 'start', pick('fitness', 'Core', 'Legs')), ['20 second plank', '10 squats']);
  assert.deepEqual(plan(['exam'], 'forget', [], 'NEET biology'), ['5 questions on NEET biology', '15 minutes on NEET biology']);
  assert.deepEqual(plan(['exam', 'fitness', 'unsure'], 'start', [...pick('fitness', 'Legs'), ...pick('unsure', 'Read every day')], 'Physics', 'Maths'), ['5 questions on Physics and Maths', '10 squats', '15 minutes of study', 'Read a book, 10 minutes']);
  for (const goal of ['exam', 'skill', 'fitness', 'unsure'] as const) for (const b of ['phone', 'start', 'quit'] as const) assert.ok(plan([goal], b).length > 0);
});
test('extra work as big as the daily quest finishes it, smaller work only pays a little', () => {
  const run = { id: 'extra', kind: 'focus' as const, amount: 5, move: 'squats' as const }, small = r.finishRun(base(), run), big = r.finishRun(base(), { ...run, amount: 15 });
  assert.deepEqual([small.day.quests.focus, small.xp, big.day.quests.focus, big.xp], [false, 10, true, 20]);
  assert.equal(r.finishRun(base(), { ...run, kind: 'body', amount: 5, move: 'pushups' }).day.quests.body, true);
  assert.equal(r.goalFor({ ...base(), level: 99, move: 'plank' }, 'body'), 25);
});
test('someone with an exam still gets exercise and focus, and progress saved before this version still works', () => {
  assert.deepEqual([...r.questsFor(base())].sort(), ['body', 'focus', 'recall']);
  const { extras: _, ...day } = base().day; assert.equal(r.finishRun({ ...base(), day }, { id: 'extra', kind: 'focus', amount: 1, move: 'squats' }).xp, 10);
});
test('a new plan does not ring the moment it is saved', () => {
  const now = new Date(2026, 11, 25, 19, 40), plan = (callTime: string) => ({ ...base(), callTime, callAt: r.firstCall(callTime, now) });
  assert.equal(r.shouldRing(plan('19:00'), now), false);
  assert.equal(r.shouldRing(plan('20:15'), new Date(2026, 11, 25, 20, 15)), true);
  assert.equal(r.shouldRing(r.roll(plan('19:00'), '2026-12-26'), new Date(2026, 11, 26, 19, 0)), true);
});
