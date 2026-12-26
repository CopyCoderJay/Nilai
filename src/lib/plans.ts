import type { Blocker, Goal, Lang, Move, NewQuest } from '../../shared/types.ts';
import { MOVES, moveName } from '../../shared/quests.ts';
import * as r from './rules.ts';
import type { Word } from './words.ts';

/** Any number of these. They only decide what the daily quest holds. Every activity stays open to everyone. */
export const GOALS: Record<Goal, { label: Word; hint: Word }> = {
  exam: { label: 'Study for an exam', hint: 'Questions on your subjects, out loud' },
  skill: { label: 'Learn a skill', hint: 'A language, coding, anything' },
  fitness: { label: 'Get fitter', hint: 'Exercises, counted aloud' },
  unsure: { label: 'Build good habits', hint: 'Less phone, reading, sleep, a tidy room' }
};
const focus = (name: string, amount: number): NewQuest => ({ kind: 'focus', name, amount, move: 'squats', daily: true });
const todo = (name: string): NewQuest => ({ kind: 'do', name, amount: 0, move: 'squats', daily: true });
const move = (m: Move): NewQuest => ({ kind: 'body', name: '', amount: Math.round(10 * MOVES[m].share), move: m, daily: true });
/** The second question is different for each goal. The picks become the daily quest, and nothing else is added to them. */
export const DETAILS: Record<Goal, { ask: Word; why: Word; blocker: Word } & ({ hint: Word; examples: string[] } | { own?: Word; picks: { label: Word; hint: string; quest: NewQuest }[] })> = {
  exam: { ask: 'What are you studying?', why: 'Add up to 3 subjects. Nilai writes your first questions right away.', blocker: 'What makes studying hard?',
    hint: 'Class 12 physics, electricity', examples: ['Class 10 science', 'NEET biology', 'JEE physics', 'UPSC Indian polity'] },
  skill: { ask: 'What do you want to learn?', why: 'Add up to 3. Nilai writes your first questions right away.', blocker: 'What gets in the way of learning?',
    hint: 'Python for beginners', examples: ['Spoken English', 'Python basics', 'Public speaking', 'Excel basics'] },
  fitness: { ask: 'What do you want to train?', why: 'Pick one or more. These become your daily quest.', blocker: 'What stops you from moving?', picks: [
    { label: 'Legs', hint: moveName('squats', 10), quest: move('squats') }, { label: 'Chest and arms', hint: moveName('pushups', 5), quest: move('pushups') },
    { label: 'Core', hint: moveName('plank', 20), quest: move('plank') }, { label: 'Whole body', hint: moveName('jacks', 15), quest: move('jacks') }] },
  unsure: { ask: 'Which habits do you want?', why: 'Pick one or more. These become your daily quest. Two is a good start.', blocker: 'What usually stops you?', own: 'Drink water after waking up', picks: [
    { label: 'Less time on my phone', hint: '20 minutes with it away', quest: focus('No phone', 20) }, { label: 'Read every day', hint: '10 minutes', quest: focus('Read a book', 10) },
    { label: 'Move more', hint: 'A 10 minute walk', quest: todo('Take a 10 minute walk') }, { label: 'Keep my space tidy', hint: '5 minutes', quest: focus('Tidy my room', 5) },
    { label: 'Sleep on time', hint: 'Phone away before bed', quest: todo('Put my phone away before bed') }, { label: 'Calm my mind', hint: '5 quiet minutes', quest: focus('Sit quietly and breathe', 5) }] }
};
/** What the System says back is in shared/phrases.ts, in every language. */
export const BLOCKERS: Record<Blocker, { label: Word; fit?: Word; change: Word }> = {
  phone: { label: 'My phone', change: 'The timer comes first, with the phone out of reach.' },
  start: { label: "I don't know where to start", fit: "I don't know what to do", change: 'Do only the first one now. The rest can wait.' },
  forget: { label: 'I forget what I study', change: 'Questions come first. The ones you miss come back.' },
  quit: { label: 'I start, then I stop', change: 'Your quests are smaller, so you finish them.' }
};

export interface Answers { lang: Lang; goals: Goal[]; blocker: Blocker; subjects: { topic: string; exam: string }[]; quests: NewQuest[] }

/** The plan on screen and the plan that is saved come from here, so they can't differ. */
export function begin({ lang, goals, blocker, subjects, quests }: Answers, minutes: r.Minutes, callTime: string): r.Progress {
  // The first exercise is the built-in one, because it grows with the level.
  const main = quests.find(q => q.kind === 'body'), smaller = (q: NewQuest) => blocker === 'quit' && q.amount ? { ...q, amount: Math.ceil(q.amount / 2) } : q;
  const p: r.Progress = { ...r.fresh(r.today()), lang, goals, blocker, minutes, callTime, move: main?.move ?? 'squats', callAt: r.firstCall(callTime, new Date()) };
  return r.addTasks(subjects.reduce((x, s) => r.saveSubject(x, r.newSubject(s.topic, s.exam)), p), quests.filter(q => q !== main).map(smaller));
}
