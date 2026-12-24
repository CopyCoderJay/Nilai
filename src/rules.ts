import type { Blocker, Goal, Lang, Mark, Question } from '../worker/prompts.ts';
import { SAMPLE_TOPIC } from './plans.ts';

export type Stat = 'Memory' | 'Focus' | 'Strength' | 'Will';
export type Quest = 'recall' | 'focus' | 'body';
export interface Card extends Question { id: string; due: string; step: number; misses: number }
export interface Day { date: string; call: boolean; quests: Record<Quest, boolean>; boss: boolean; paid?: boolean; recovery: 'none' | 'due' | 'done' }
export type Minutes = 10 | 25 | 45;
export interface Progress {
  goal: Goal | ''; blocker: Blocker | ''; minutes: Minutes; // goal is empty until setup is finished
  lang: Lang; topic: string; exam: string; callTime: string; notes: string; cards: Card[];
  level: number; xp: number; points: number; stats: Record<Stat, number>;
  streak: number; callsInRow: number; titles: string[]; day: Day; callAt: number; snoozes: number; focusEnds: number;
}

const GAPS = [3, 7, 14];
const REWARD: Record<Quest, Stat> = { recall: 'Memory', focus: 'Focus', body: 'Strength' };

export const dateOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (date: string, n: number) => { const [y, m, d] = date.split('-').map(Number); return dateOf(new Date(y, m - 1, d + n)); };
const newDay = (date: string, recovery: Day['recovery'] = 'none'): Day => ({ date, call: false, quests: { recall: false, focus: false, body: false }, boss: false, recovery });

export const fresh = (today: string): Progress => ({
  goal: '', blocker: '', minutes: 25, lang: 'ta', topic: '', exam: '', callTime: '19:00', notes: '', cards: [], level: 1, xp: 0, points: 0,
  stats: { Memory: 1, Focus: 1, Strength: 1, Will: 1 }, streak: 0, callsInRow: 0, titles: [], day: newDay(today), callAt: 0, snoozes: 0, focusEnds: 0
});

export const need = (level: number) => level * 50;
export const stage = (level: number) => (level >= 10 ? 2 : level >= 5 ? 1 : 0) as 0 | 1 | 2;
export const reps = (level: number) => Math.min(9 + level, 25);

type Plan = Pick<Progress, 'goal' | 'blocker' | 'minutes' | 'cards'>;
/** Questions and focus minutes that fit the chosen time. People who usually stop get one size smaller. */
const SIZES = [[2, 3], [3, 5], [5, 15], [10, 30]];
export function size(p: Pick<Plan, 'blocker' | 'minutes'>) {
  const [questions, focus] = SIZES[{ 10: 1, 25: 2, 45: 3 }[p.minutes] - (p.blocker === 'quit' ? 1 : 0)];
  return { questions, focus };
}
/** Today's quests, most useful first. There is no recall quest without questions. */
export function questsFor(p: Pick<Plan, 'goal' | 'blocker'> & { cards: unknown[] }): Quest[] {
  const order: Quest[] = p.blocker === 'phone' ? ['focus', 'recall', 'body'] : p.goal === 'fitness' ? ['body', 'focus', 'recall'] : p.blocker === 'start' ? ['recall', 'body', 'focus'] : ['recall', 'focus', 'body'];
  return p.cards.length ? order : order.filter(q => q !== 'recall');
}
export const nextQuest = (p: Progress) => questsFor(p).find(q => !p.day.quests[q]);
/** `paid` keeps a finished day finished when someone adds notes later that day. */
export const allDone = (p: Progress) => !!p.day.paid || !nextQuest(p);
export const subject = (p: Progress) => p.topic || (p.goal === 'fitness' ? 'squats and focus' : SAMPLE_TOPIC);
/** People who used Nilai before it asked these questions keep everything and get the closest plan. */
export const adopt = (p: Progress): Progress => p.goal || !p.cards.length ? p : { ...p, goal: p.exam ? 'exam' : 'skill' };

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
  const next = gain({ ...p, day }, 20, REWARD[quest]);
  return allDone(next) && !day.paid ? { ...next, points: next.points + 3, streak: next.streak + 1, day: { ...day, paid: true } } : next;
}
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
  if (!p.goal) return { ...p, day: newDay(today) };
  const missed = !allDone(p) || addDays(p.day.date, 1) !== today;
  const streak = p.day.recovery === 'due' ? 0 : p.streak;
  const callsInRow = p.day.call && addDays(p.day.date, 1) === today ? p.callsInRow : 0;
  return { ...p, streak, callsInRow, callAt: 0, snoozes: 0, focusEnds: 0, day: newDay(today, missed && streak > 0 ? 'due' : 'none') };
}

export function review(card: Card, mark: Mark, today: string): Card {
  if (mark !== 'right') return { ...card, step: 0, misses: card.misses + 1, due: addDays(today, 1) };
  if (card.due > today) return card; // extra practice does not push a review further away
  return { ...card, step: Math.min(card.step + 1, GAPS.length - 1), due: addDays(today, GAPS[card.step]) };
}
export const toCards = (questions: Question[], today: string): Card[] =>
  questions.map((q, i) => ({ ...q, id: `${today}-${i}-${q.question.slice(0, 12)}`, due: today, step: 0, misses: 0 }));
export const daily = (cards: Card[], n: number) => [...cards].sort((a, b) => a.due.localeCompare(b.due) || b.misses - a.misses).slice(0, n);
export const weakest = (cards: Card[], n: number) => [...cards].sort((a, b) => b.misses - a.misses || a.step - b.step).slice(0, n);
export const bossWon = (marks: Mark[]) => marks.length > 0 && marks.filter(m => m === 'right').length >= Math.ceil(marks.length * 0.8);

/** When the in-app call should ring. Quiet from 10 PM to 6 AM, and for at most an hour after the set time. */
export function shouldRing(p: Progress, now: Date): boolean {
  if (p.day.call || !p.goal || now.getHours() >= 22 || now.getHours() < 6) return false;
  if (p.callAt) return p.callAt > 0 && now.getTime() >= p.callAt;
  const [h, m] = p.callTime.split(':').map(Number);
  const late = now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
  return late >= 0 && late < 60;
}
/** callAt: 0 = use the daily time, -1 = no more calls today, otherwise the time to ring again. */
export const snooze = (p: Progress, now: number): Progress =>
  p.snoozes >= 2 ? { ...p, callAt: -1 } : { ...p, snoozes: p.snoozes + 1, callAt: now + 10 * 60_000 };
