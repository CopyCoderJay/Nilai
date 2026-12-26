import type { Change, Move, NewQuest } from './types.ts';

/** Says a fixed English line, perhaps in another language. Plain `fill` keeps the English, which is what the Worker and saved data use. */
export type Say = (line: string, values?: Record<string, string | number>) => string;
export const fill: Say = (line, values) => line.replace(/\{(\w+)\}/g, (all, k) => String(values?.[k] ?? all));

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
export const moveName = (move: Move, n: number, say: Say = fill) => move === 'plank' ? say('{n} second plank', { n }) : `${n} ${say(MOVES[move].label)}`;
export const questName = (q: NewQuest, say: Say = fill) => q.kind === 'body' ? moveName(q.move, q.amount, say) : q.kind === 'focus' && !q.name.includes(String(q.amount)) ? say('{name}, {n} minutes', { name: say(q.name || 'Focus'), n: q.amount }) : say(q.name);

/** One quest from the form or from the copilot. Sizes stay inside safe limits whoever wrote it. */
export function cleanQuest(v: unknown): NewQuest | null {
  const q = (v ?? {}) as Record<string, unknown>;
  const name = (typeof q.name === 'string' ? q.name : '').replace(/<[^>]*>|\b(?:https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const amount = (most: number, usual: number) => Math.min(Math.max(parseInt(String(q.amount), 10) || usual, 1), most), daily = q.daily === true;
  if (q.kind === 'body') return isMove(q.move) ? { kind: 'body', name: '', move: q.move, amount: amount(MOST, 10), daily } : null;
  if (q.kind === 'focus') return { kind: 'focus', name, move: 'squats', amount: amount(60, 10), daily };
  return q.kind === 'do' && name ? { kind: 'do', name, move: 'squats', amount: 0, daily } : null;
}

const CHANGES: Record<Change['what'], (v: string, say: Say) => string> = {
  remove: (name, say) => say('Remove "{name}"', { name }), subject: (name, say) => say('Study {name}', { name }), drop: (name, say) => say('Remove {name} and its questions', { name }),
  call: (time, say) => say('Daily call at {time}', { time }), minutes: (n, say) => say('{n} minutes of study a day', { n }), exercise: (v, say) => `${say('Daily exercise')}: ${isMove(v) ? say(MOVES[v].label) : v}`
};
/** What a prepared change says before the person approves it. Our words, not the model's. */
export const changeName = (c: Change, say: Say = fill) => CHANGES[c.what](c.value, say);
