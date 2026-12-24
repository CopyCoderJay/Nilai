import type { Blocker, Goal, Lang, Question } from '../worker/prompts.ts';
import { PHRASES } from '../worker/phrases.ts';

/** The words behind the first three questions. The rules that use the answers are in rules.ts. */
export const GOALS: Record<Goal, { label: string; hint: string }> = {
  exam: { label: 'An exam', hint: 'Countdown, questions, boss' },
  skill: { label: 'A new skill', hint: 'Questions from your own notes' },
  fitness: { label: 'Fitness and discipline', hint: 'Squats and focus. No notes needed' },
  unsure: { label: "I'm not sure yet", hint: 'Try a small quest of each kind' }
};
/** What the System says back is in worker/phrases.ts, in every language. */
export const BLOCKERS: Record<Blocker, { label: string; change: string }> = {
  phone: { label: 'My phone', change: 'Focus comes first, with the phone out of reach.' },
  start: { label: "I don't know where to start", change: 'You see one quest at a time. The System picks it.' },
  forget: { label: 'I forget what I study', change: 'Questions come first. The ones you miss come back.' },
  quit: { label: 'I start, then I stop', change: 'Your quests are smaller than you asked for, so you finish them.' }
};

/** Questions for people without notes. They teach why Nilai works the way it does. */
export const SAMPLE_TOPIC = 'How to study';
const sample = [
  ['q1', 'Testing yourself.', 'Testing yourself helps you remember more than reading your notes again.'],
  ['q2', 'Spread it over many days.', 'Study spread over many days stays longer than the same study done in one day.'],
  ['q3', 'Out of reach, for example in another room.', 'Keep your phone out of reach, because it is easier to start when the distraction is far away.']
] as const;
export const sampleQuestions = (lang: Lang): Question[] =>
  sample.map(([k, answer, source]) => ({ question: PHRASES[lang][k], meaning: PHRASES.en[k], answer, source }));
