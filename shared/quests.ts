import type { Change, Move, NewQuest } from './types.ts';

/** `share` turns the squat count for a level into a fair count for this exercise. `pace` is milliseconds for each one. */
export const MOVES: Record<Move, { label: string; trains: string; pace: number; share: number }> = {
  squats: { label: 'squats', trains: 'Legs', pace: 2500, share: 1 },
  pushups: { label: 'push-ups', trains: 'Chest and arms', pace: 2500, share: 0.5 },
  situps: { label: 'sit-ups', trains: 'Core', pace: 2500, share: 0.8 },
  jacks: { label: 'jumping jacks', trains: 'Whole body', pace: 1400, share: 1.5 },
  lunges: { label: 'lunges', trains: 'Legs and balance', pace: 2800, share: 0.8 },
  plank: { label: 'plank', trains: 'Core, without moving', pace: 1000, share: 2 }
};
export const MOST = 25; // the voice counts to 25, and that is plenty for one set
export const isMove = (v: unknown): v is Move => typeof v === 'string' && Object.hasOwn(MOVES, v);
export const moveName = (move: Move, n: number) => move === 'plank' ? `${n} second plank` : `${n} ${MOVES[move].label}`;
export const questName = (q: NewQuest) => q.kind === 'body' ? moveName(q.move, q.amount) : q.kind === 'focus' && !q.name.includes(String(q.amount)) ? `${q.name || 'Focus'}, ${q.amount} minutes` : q.name;

/** One quest from the form or from the copilot. Sizes stay inside safe limits whoever wrote it. */
export function cleanQuest(v: unknown): NewQuest | null {
  const q = (v ?? {}) as Record<string, unknown>;
  const name = (typeof q.name === 'string' ? q.name : '').replace(/<[^>]*>|\b(?:https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const amount = (most: number, usual: number) => Math.min(Math.max(parseInt(String(q.amount), 10) || usual, 1), most), daily = q.daily === true;
  if (q.kind === 'body') return isMove(q.move) ? { kind: 'body', name: '', move: q.move, amount: amount(MOST, 10), daily } : null;
  if (q.kind === 'focus') return { kind: 'focus', name, move: 'squats', amount: amount(60, 10), daily };
  return q.kind === 'do' && name ? { kind: 'do', name, move: 'squats', amount: 0, daily } : null;
}

const CHANGES: Record<Change['what'], (v: string) => string> = {
  remove: v => `Remove "${v}"`, subject: v => `Study ${v}`, drop: v => `Remove ${v} and its questions`,
  call: v => `Daily call at ${v}`, minutes: v => `${v} minutes of study a day`, exercise: v => `Daily exercise: ${isMove(v) ? MOVES[v].label : v}`
};
/** What a prepared change says before the person approves it. Our words, not the model's. */
export const changeName = (c: Change) => CHANGES[c.what](c.value);
