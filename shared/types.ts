/** The words the app and the Worker both use. */
export type { Lang } from './langs.ts';
export type Goal = 'exam' | 'skill' | 'fitness' | 'unsure';
export type Blocker = 'phone' | 'start' | 'forget' | 'quit';
export type Mark = 'right' | 'partly' | 'wrong';
export interface Question { question: string; meaning: string; answer: string; source: string }
export type Move = 'squats' | 'pushups' | 'situps' | 'jacks' | 'lunges' | 'plank';
/** A quest someone made: a thing to do, a timer (amount in minutes) or an exercise (amount in counts). */
export interface NewQuest { kind: 'do' | 'focus' | 'body'; name: string; move: Move; amount: number; daily: boolean }
/** Something the assistant prepared for the person to approve. `value` is a quest or subject name, a time, minutes or an exercise. */
export interface Change { what: 'remove' | 'subject' | 'drop' | 'call' | 'minutes' | 'exercise'; value: string }
export type CallAction = 'talk' | 'start' | 'later' | 'stop';
export type ChatKind = 'ok' | 'crisis' | 'health' | 'unsafe' | 'offtopic';
export type ChatAction = 'none' | 'recall' | 'focus' | 'body' | 'notes' | 'plan';
export interface About { goals: Goal[]; blocker: Blocker | ''; topic: string; subjects: string[]; level: number; exam: string; today: string; left: string; sizes: string; missed: string[]; mine: string[] }
export const ACTIONS: ChatAction[] = ['none', 'recall', 'focus', 'body', 'notes', 'plan'];
