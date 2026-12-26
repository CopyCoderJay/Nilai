import { MOST, MOVES, moveName, questName, type Say } from '../../shared/quests.ts';
import { tr } from './words.ts';
import type { Blocker, Change, Goal, Lang, Mark, Move, NewQuest, Question } from '../../shared/types.ts';

export type Stat = 'Memory' | 'Focus' | 'Strength' | 'Will';
export type Quest = 'recall' | 'focus' | 'body';
/** Something they study. `ai` means Nilai wrote the notes, `remake` that its questions still have to be made. */
export interface Subject { id: string; topic: string; exam: string; notes: string; ai: boolean; remake: boolean }
/** `of` is the subject's id. */
export interface Card extends Question { id: string; of: string; due: string; step: number; misses: number }
export interface Day { date: string; call: boolean; quests: Record<Quest, boolean>; boss: boolean; paid?: boolean; extras?: number; recovery: 'none' | 'due' | 'done' }
export type Minutes = 10 | 25 | 45;
/** A quest the person made. `done` is the date it was last finished. */
export interface Task extends NewQuest { id: string; done: string }
/** What is being done now: today's own quest, one of their quests (its id), or something extra. */
export interface Run { id: string; kind: Quest; amount: number; move: Move; name?: string }
export interface Progress {
  goals: Goal[]; blocker: Blocker | ''; minutes: Minutes; // goals is empty until setup is finished
  move: Move; tasks: Task[];
  lang: Lang; callTime: string; subjects: Subject[]; cards: Card[];
  level: number; xp: number; points: number; stats: Record<Stat, number>;
  streak: number; callsInRow: number; titles: string[]; day: Day; callAt: number; snoozes: number; timer: (Run & { ends: number }) | null;
}

const GAPS = [3, 7, 14];
const REWARD: Record<Quest, Stat> = { recall: 'Memory', focus: 'Focus', body: 'Strength' };

export const dateOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (date: string, n: number) => { const [y, m, d] = date.split('-').map(Number); return dateOf(new Date(y, m - 1, d + n)); };
export const today = () => dateOf(new Date());
export const many = (n: number, word: 'question' | 'subject' | 'day' | 'point' | 'daily quest', say: Say = tr) => say(`{n} ${word}${n === 1 ? '' : 's'}`, { n });
const newDay = (date: string, recovery: Day['recovery'] = 'none'): Day => ({ date, call: false, quests: { recall: false, focus: false, body: false }, boss: false, recovery });

export const fresh = (today: string): Progress => ({
  goals: [], blocker: '', minutes: 25, move: 'squats', tasks: [], lang: 'ta', callTime: '19:00', subjects: [], cards: [], level: 1, xp: 0, points: 0,
  stats: { Memory: 1, Focus: 1, Strength: 1, Will: 1 }, streak: 0, callsInRow: 0, titles: [], day: newDay(today), callAt: 0, snoozes: 0, timer: null
});

export const need = (level: number) => level * 50;
export const STAGES = ['Kural', 'Arivu', 'Thunai'];
export const stage = (level: number) => (level >= 10 ? 2 : level >= 5 ? 1 : 0) as 0 | 1 | 2;
export const reps = (level: number) => Math.min(9 + level, 25);

/** Questions and focus minutes that fit the chosen time. People who usually stop get one size smaller. */
const SIZES = [[2, 3], [3, 5], [5, 15], [10, 30]];
export function size(p: Pick<Progress, 'blocker' | 'minutes'>) {
  const [questions, focus] = SIZES[{ 10: 1, 25: 2, 45: 3 }[p.minutes] - (p.blocker === 'quit' ? 1 : 0)];
  return { questions, focus };
}
type Chosen = Pick<Progress, 'goals' | 'blocker'> & { cards: unknown[]; tasks: Pick<Task, 'kind' | 'daily'>[] };
/** The built-in quests that fit the goals. Exercise is there only for people who picked fitness, and questions only once there is a subject. */
export function questsFor(p: Chosen): Quest[] {
  const fit = p.goals.includes('fitness'), studies = p.goals.includes('exam') || p.goals.includes('skill'), mine = p.tasks.filter(t => t.daily);
  const fits: Record<Quest, boolean> = { recall: p.cards.length > 0, body: fit, focus: studies || (p.blocker === 'phone' && !mine.some(t => t.kind === 'focus')) };
  const order: Quest[] = p.blocker === 'phone' ? ['focus', 'recall', 'body'] : !studies ? ['body', 'focus', 'recall'] : p.blocker === 'start' ? ['recall', 'body', 'focus'] : ['recall', 'focus', 'body'];
  const list = order.filter(q => fits[q]);
  return list.length || mine.length ? list : ['focus']; // a day always has something in it
}
export interface Item { id: string; kind: Quest | 'do'; name: string; done: boolean; task?: Task }
/** Today's whole list: built-in quests, then the person's own daily ones. With a distracting phone, timers come first. */
export function items(p: Progress, say: Say = tr): Item[] {
  const { quests } = p.day, asked = p.subjects.filter(s => p.cards.some(c => c.of === s.id)).map(s => s.topic);
  const names: Record<Quest, string> = { recall: say('{questions} on {topics}', { questions: many(Math.min(p.cards.length, goalFor(p, 'recall')), 'question', say), topics: asked.length > 2 ? many(asked.length, 'subject', say) : asked.length > 1 ? say('{a} and {b}', { a: asked[0], b: asked[1] }) : asked.join('') }), focus: say(p.subjects.length === 1 ? '{n} minutes on {topic}' : p.subjects.length ? '{n} minutes of study' : '{n} minutes of focus', { n: goalFor(p, 'focus'), topic: p.subjects[0]?.topic ?? '' }), body: quests.body ? say('Exercise') : moveName(p.move, goalFor(p, 'body'), say) };
  const all: Item[] = [...questsFor(p).map(q => ({ id: q, kind: q, name: names[q], done: quests[q] })),
    ...p.tasks.filter(t => t.daily).map(t => ({ id: t.id, kind: t.kind, name: questName(t, say), done: t.done === p.day.date, task: t }))];
  return p.blocker === 'phone' ? [...all.filter(x => x.kind === 'focus'), ...all.filter(x => x.kind !== 'focus')] : all;
}
export const nextItem = (p: Progress) => items(p).find(x => !x.done);
export const runFor = (p: Progress, x: Item): Run => x.task ? taskRun(x.task) : dailyRun(p, x.kind as Quest);
export const taskRun = (t: Task): Run => ({ id: t.id, kind: t.kind as Quest, amount: t.amount, move: t.move, name: t.name });
/** `paid` keeps a finished day finished when someone adds something later that day. */
export const allDone = (p: Progress) => !!p.day.paid || !nextItem(p);
/** Pays 3 points and the streak once, when the last thing on today's list is done. */
const settle = (p: Progress): Progress => allDone(p) && !p.day.paid ? { ...p, points: p.points + 3, streak: p.streak + 1, day: { ...p.day, paid: true } } : p;
/** What a call is about: the subject that is most due, or the next thing on the list. */
export const subject = (p: Progress) => (p.subjects.find(s => s.id === daily(p.cards, 1, p.day.date)[0]?.of) ?? p.subjects[0])?.topic ?? nextItem(p)?.name ?? tr('your daily quest');
/** Progress saved when Nilai knew one goal and one subject. Everything is kept, exercise too. */
type Old = Progress & { goal?: Goal | ''; topic?: string; exam?: string; notes?: string; ai?: boolean; remake?: boolean };
export function adopt({ goal, topic = '', exam = '', notes = '', ai = false, remake = false, ...p }: Old): Progress {
  if (p.goals.length || !(goal || p.cards.length)) return p;
  const main = goal || (exam ? 'exam' : 'skill'), studied = topic || p.cards.length;
  return { ...p, goals: main === 'exam' || main === 'skill' ? [main, 'fitness'] : [main], cards: p.cards.map(c => ({ ...c, of: 'first' })),
    subjects: studied ? [{ id: 'first', topic: topic || 'How to study', exam, notes, ai, remake }] : [] };
}

export const MOST_SUBJECTS = 5;
/** Adds a subject, or saves a changed one. New words to study need new questions; the old ones stay until those are ready. */
export function saveSubject(p: Progress, s: Omit<Subject, 'remake'>): Progress {
  const old = p.subjects.find(x => x.id === s.id);
  if (!old && p.subjects.length >= MOST_SUBJECTS) return p;
  // Notes that Nilai wrote belong to the old topic, so a new topic gets new ones.
  const stale = !!old && s.ai && s.notes === old.notes && s.topic !== old.topic, notes = stale ? '' : s.notes;
  const next = { ...s, notes, ai: s.ai && !!notes, remake: !old || old.remake || notes !== old.notes || (!notes && s.topic !== old.topic) };
  return { ...p, subjects: old ? p.subjects.map(x => x.id === s.id ? next : x) : [...p.subjects, next] };
}
export const newSubject = (topic: string, exam = '', notes = ''): Omit<Subject, 'remake'> => ({ id: crypto.randomUUID(), topic, exam, notes, ai: false });
export const removeSubject = (p: Progress, id: string): Progress => settle({ ...p, subjects: p.subjects.filter(s => s.id !== id), cards: p.cards.filter(c => c.of !== id) });
/** Puts finished questions in place, unless the subject was removed while they were being written. */
export const setCards = (p: Progress, id: string, questions: Question[], notes?: string): Progress => !p.subjects.some(s => s.id === id) ? p
  : { ...p, subjects: p.subjects.map(s => s.id === id ? { ...s, remake: false, ...(notes && { notes, ai: true }) } : s), cards: [...p.cards.filter(c => c.of !== id), ...toCards(questions, p.day.date, id)] };

/** Does what the assistant prepared, once the person has tapped the button. */
export function applyChange(p: Progress, { what, value }: Change, now: Date): Progress {
  const task = p.tasks.find(t => questName(t) === value), old = p.subjects.find(s => s.topic === value);
  switch (what) {
    case 'remove': return task ? removeTask(p, task.id) : p;
    case 'subject': return old ? p : saveSubject(p, newSubject(value));
    case 'drop': return old ? removeSubject(p, old.id) : p;
    case 'call': return { ...p, callTime: value, callAt: p.day.call ? p.callAt : firstCall(value, now) };
    case 'minutes': return { ...p, minutes: Number(value) as Minutes };
    case 'exercise': return { ...p, move: value as Move };
  }
}

function gain(p: Progress, xp: number, stat: Stat, n = 1): Progress {
  let level = p.level, left = p.xp + xp;
  while (left >= need(level)) left -= need(level++);
  return { ...p, level, xp: left, stats: { ...p.stats, [stat]: p.stats[stat] + n } };
}
const addTitle = (p: Progress, title: string): Progress => p.titles.includes(title) ? p : { ...p, titles: [title, ...p.titles] };

export function finishQuest(p: Progress, quest: Quest): Progress {
  if (p.day.quests[quest]) return p;
  const day = { ...p.day, quests: { ...p.day.quests, [quest]: true } };
  if (day.recovery === 'due' && !p.cards.length) day.recovery = 'done'; // no questions to recover with, so any quest saves the streak
  return settle(gain({ ...p, day }, 20, REWARD[quest]));
}
/** Their own quests pay 20 XP when daily and 10 otherwise, extra work pays 10. Five a day count, so nobody has to grind. */
const EXTRAS = 5;
function extra(p: Progress, stat: Stat, xp = 10): Progress {
  const n = p.day.extras ?? 0;
  return n >= EXTRAS ? p : gain({ ...p, day: { ...p.day, extras: n + 1 } }, xp, stat);
}
export const goalFor = (p: Progress, kind: Quest) => kind === 'focus' ? size(p).focus : kind === 'body' ? Math.min(Math.round(reps(p.level) * MOVES[p.move].share * (p.blocker === 'quit' ? 0.5 : 1)), MOST) : size(p).questions;
export const dailyRun = (p: Progress, kind: Quest): Run => ({ id: 'daily', kind, amount: goalFor(p, kind), move: p.move });
/** Pays for whatever was just done. Something extra that is as big as today's quest finishes today's quest. */
export function finishRun(p: Progress, run: Run): Progress {
  if (run.id === 'daily') return finishQuest(p, run.kind);
  if (run.id !== 'extra') return finishTask(p, run.id);
  const enough = run.kind === 'body' ? run.amount >= Math.round(reps(p.level) * MOVES[run.move].share) || run.amount >= MOST : run.amount >= goalFor(p, run.kind);
  return enough && !p.day.quests[run.kind] ? finishQuest(p, run.kind) : extra(p, REWARD[run.kind]);
}
export function finishTask(p: Progress, id: string): Progress {
  const t = p.tasks.find(x => x.id === id);
  if (!t || t.done === p.day.date) return p;
  const day = t.daily && p.day.recovery === 'due' && !p.cards.length ? { ...p.day, recovery: 'done' as const } : p.day;
  return settle(extra({ ...p, day, tasks: p.tasks.map(x => x.id === id ? { ...x, done: p.day.date } : x) }, t.kind === 'do' ? 'Will' : REWARD[t.kind], t.daily ? 20 : 10));
}
export const removeTask = (p: Progress, id: string): Progress => settle({ ...p, tasks: p.tasks.filter(t => t.id !== id) });
const MOST_TASKS = 20;
export const addTasks = (p: Progress, quests: NewQuest[]): Progress =>
  ({ ...p, tasks: [...p.tasks, ...quests.map(q => ({ ...q, id: crypto.randomUUID(), done: '' }))].slice(0, MOST_TASKS) });
export const tasksFull = (p: Progress) => p.tasks.length >= MOST_TASKS;

export function answerCall(p: Progress): Progress {
  if (p.day.call) return p;
  const callsInRow = p.callsInRow + 1;
  const next = gain({ ...p, callsInRow, day: { ...p.day, call: true } }, 10, 'Will');
  return callsInRow >= 7 ? addTitle(next, 'Never missed a call') : next;
}
export function beatBoss(p: Progress): Progress {
  return p.day.boss ? p : addTitle(gain({ ...p, day: { ...p.day, boss: true } }, 50, 'Memory', 2), 'Chapter breaker');
}
export const finishRecovery = (p: Progress): Progress => ({ ...p, day: { ...p.day, recovery: 'done' } });
export const spend = (p: Progress, stat: Stat): Progress => p.points < 1 ? p : { ...p, points: p.points - 1, stats: { ...p.stats, [stat]: p.stats[stat] + 1 } };

/** Starts a new day. A missed day offers one recovery quest; ignoring it ends the streak. Levels are never lost. */
export function roll(p: Progress, today: string): Progress {
  if (p.day.date >= today) return p;
  if (!p.goals.length) return { ...p, day: newDay(today) };
  const missed = !allDone(p) || addDays(p.day.date, 1) !== today;
  const streak = p.day.recovery === 'due' ? 0 : p.streak;
  const callsInRow = p.day.call && addDays(p.day.date, 1) === today ? p.callsInRow : 0;
  return { ...p, streak, callsInRow, callAt: 0, snoozes: 0, timer: null, tasks: p.tasks.filter(t => t.daily || !t.done), day: newDay(today, missed && streak > 0 ? 'due' : 'none') };
}

export function review(card: Card, mark: Mark, today: string): Card {
  if (mark !== 'right') return { ...card, step: 0, misses: card.misses + 1, due: addDays(today, 1) };
  if (card.due > today) return card; // extra practice does not push a review further away
  return { ...card, step: Math.min(card.step + 1, GAPS.length - 1), due: addDays(today, GAPS[card.step]) };
}
export const toCards = (questions: Question[], today: string, of: string): Card[] =>
  questions.map((q, i) => ({ ...q, of, id: `${of}-${today}-${i}-${q.question.slice(0, 12)}`, due: today, step: 0, misses: 0 }));
/** Questions that are due come first, and subjects take turns, so none of them is left behind. */
export function daily(cards: Card[], n: number, today: string): Card[] {
  const seen: Record<string, number> = {};
  return [...cards].sort((a, b) => a.due.localeCompare(b.due) || b.misses - a.misses).map(card => ({ card, early: +(card.due > today), turn: seen[card.of] = (seen[card.of] ?? 0) + 1 }))
    .sort((a, b) => a.early - b.early || a.turn - b.turn).slice(0, n).map(x => x.card);
}
export const weakest = (cards: Card[], n: number) => [...cards].sort((a, b) => b.misses - a.misses || a.step - b.step).slice(0, n);
/** The boss has one health for each right answer needed to win: 4 for 5 questions. */
export function bossHealth(marks: Mark[], questions: number) {
  const full = Math.ceil(questions * 0.8);
  return { full, left: Math.max(0, full - marks.filter(m => m === 'right').length) };
}
export const bossWon = (marks: Mark[]) => marks.length > 0 && bossHealth(marks, marks.length).left === 0;
/** Both tries of a boss question as one answer. The Worker takes 600 characters, and neither try may push the other out. */
export function joinTries(first: string, second: string): string {
  const more = second.trim().slice(0, 400);
  return `${first.trim().slice(0, 599 - more.length)} ${more}`.trim();
}

/** When the in-app call should ring. Quiet from 10 PM to 6 AM, and for at most an hour after the set time. */
export function shouldRing(p: Progress, now: Date): boolean {
  if (p.day.call || !p.goals.length || now.getHours() >= 22 || now.getHours() < 6) return false;
  if (p.callAt) return p.callAt > 0 && now.getTime() >= p.callAt;
  const [h, m] = p.callTime.split(':').map(Number);
  const late = now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
  return late >= 0 && late < 60;
}
/** A call time that is already over today starts tomorrow, so a new plan never rings the moment it is saved. */
export const firstCall = (callTime: string, now: Date) => callTime <= `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` ? -1 : 0;
/** callAt: 0 = use the daily time, -1 = no more calls today, otherwise the time to ring again. */
export const snooze = (p: Progress, now: number): Progress =>
  p.snoozes >= 2 ? { ...p, callAt: -1 } : { ...p, snoozes: p.snoozes + 1, callAt: now + 10 * 60_000 };
