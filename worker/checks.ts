import { isLang } from '../shared/langs.ts';
import { cleanQuest, MOVES } from '../shared/quests.ts';
import { ACTIONS, type About, type Blocker, type CallAction, type Change, type ChatAction, type ChatKind, type Goal, type Lang, type Mark, type NewQuest, type Question } from '../shared/types.ts';

export class BadInput extends Error {}
export const flat = (s: string) => s.normalize('NFKC').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

/** Untrusted text: must be a string, within the limit. */
export function text(v: unknown, name: string, max: number, min = 0): string {
  if (typeof v !== 'string') throw new BadInput(`${name} is missing.`);
  const s = v.trim();
  if (s.length < min) throw new BadInput(`${name} is too short.`);
  if (s.length > max) throw new BadInput(`${name} is too long. The limit is ${max} characters.`);
  return s;
}
export const goalOf = (v: unknown): Goal => v === 'exam' || v === 'skill' || v === 'fitness' ? v : 'unsure';
export const goalsOf = (v: unknown): Goal[] => [...new Set(list(v).slice(0, 4).map(goalOf))];
export const blockerOf = (v: unknown): Blocker | '' => v === 'phone' || v === 'start' || v === 'forget' || v === 'quit' ? v : '';
export const langOf = (v: unknown): Lang => isLang(v) ? v : 'ta';

/** Keeps only questions whose proof sentence is really in the notes, without repeats. */
export function grounded(notes: string, questions: unknown): Question[] {
  const all = flat(notes), seen = new Set<string>();
  return (Array.isArray(questions) ? questions as Question[] : []).filter(q => {
    if (![q?.question, q?.answer, q?.source, q?.meaning].every(v => typeof v === 'string') || !q.question.trim() || !q.answer.trim()) return false;
    const source = flat(q.source), key = flat(q.question);
    if (source.length < 8 || !all.includes(source) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 10).map(({ question, meaning, answer, source }) => ({
    question: question.slice(0, 300), meaning: meaning.slice(0, 300), answer: answer.slice(0, 500), source: source.slice(0, 600)
  }));
}

/** The model sometimes leaves JSON crumbs at the end of a sentence. */
export const tidy = (s: unknown, max: number) => (typeof s === 'string' ? s : '').replace(/<[^>]*>/g, '').replace(/["'}\]\s]+$/, m => m.includes('}') || m.includes(']') ? '' : m).trim().slice(0, max);

/** Never hang up on a question Nilai just asked. */
export const nextStep = (reply: string, action: unknown): CallAction =>
  !/\?\s*$/.test(reply) && (action === 'start' || action === 'later' || action === 'stop') ? action : 'talk';

export function cleanMark(v: { mark?: unknown; missing?: unknown }): { mark: Mark; missing: string } {
  if (v.mark !== 'right' && v.mark !== 'partly' && v.mark !== 'wrong') throw new Error('bad mark');
  return { mark: v.mark, missing: v.mark === 'right' ? '' : tidy(v.missing, 240) };
}

const list = (v: unknown) => Array.isArray(v) ? v as unknown[] : [];
export const historyOf = (v: unknown) => list(v).slice(-6).map(m => {
  const { from, text: said } = (m ?? {}) as Record<string, unknown>;
  if (from !== 'you' && from !== 'nilai') throw new BadInput('The chat could not be read.');
  return `${from === 'you' ? 'Student' : 'Nilai'}: ${JSON.stringify(text(said, 'Chat', 800))}`;
});
export function aboutOf(v: unknown): About {
  const a = (v ?? {}) as Record<string, unknown>, s = (k: string, max: number) => text(a[k] ?? '', 'Your plan', max);
  return { goals: goalsOf(a.goals), subjects: list(a.subjects).slice(0, 5).map(m => text(m, 'Subject', 60)), blocker: blockerOf(a.blocker), topic: s('topic', 80), level: Math.min(Math.max(Math.floor(Number(a.level)) || 1, 1), 99), exam: s('exam', 10), today: s('today', 10), left: s('left', 300), sizes: s('sizes', 80), missed: list(a.missed).slice(0, 3).map(m => text(m, 'Question', 300)), mine: list(a.mine).slice(0, 20).map(m => text(m, 'Quest', 90)) };
}
/** One quest as the model writes it: "focus | Maths | 45 | daily". */
export function questLine(v: unknown): NewQuest | null {
  const [kind, what = '', amount, often] = String(v).split('|').map(s => s.trim());
  return cleanQuest({ kind: kind.toLowerCase(), name: what, move: what.toLowerCase().replace(/[^a-z]/g, ''), amount, daily: often?.toLowerCase() === 'daily' });
}
/** One change to the plan as the model writes it: "call | 18:30". Names must be ones the person really has, and nothing outside the app's own limits gets through. */
export function changeLine(v: unknown, about: Pick<About, 'mine' | 'subjects'>): Change | null {
  const [kind, ...rest] = String(v).split('|').map(s => s.trim()), what = kind.toLowerCase(), value = tidy(rest.join(' '), 60), low = flat(value);
  const known = (all: string[]) => all.find(x => flat(x) === low) ?? (low.length > 2 ? all.find(x => flat(x).includes(low) || low.includes(flat(x))) : undefined);
  const found = what === 'remove' ? known(about.mine.map(x => x.replace(/ \(done\)$/, ''))) : what === 'drop' ? known(about.subjects)
    : what === 'subject' ? value.length > 1 && !about.subjects.some(s => flat(s) === low) ? value : undefined
    : what === 'call' ? /^\d:/.test(value) ? `0${value}` : value : what === 'minutes' ? ['10', '25', '45'].find(m => parseInt(value, 10) === +m)
    : what === 'exercise' ? Object.keys(MOVES).find(m => m === low.replace(/[^a-z]/g, '')) : undefined;
  if (!found || (what === 'call' && !/^(0[6-9]|1\d|2[01]):[0-5]\d$/.test(found))) return null;
  return { what: what as Change['what'], value: found };
}
const BUTTON = /\bbutton|बटन|பட்டன|பொத்தான|బటన|ಬಟನ|ബട്ട|বাটন|বোতাম|બટન|ਬਟਨ|ବଟନ/i, INDIAN = /[\u0900-\u0d7f]/;
/** Only an "ok" message gets the model's own words. Everything else gets our fixed line, whatever the model wrote. */
export function cleanChat(v: { kind?: unknown; reply?: unknown; action?: unknown; prepared?: unknown }, about: Pick<About, 'mine' | 'subjects'> = { mine: [], subjects: [] }, first = false): { fixed: Exclude<ChatKind, 'ok'> } | { reply: string; action: ChatAction; quests: NewQuest[]; changes: Change[] } {
  if (v.kind === 'crisis' || v.kind === 'health' || v.kind === 'unsafe' || v.kind === 'offtopic') return { fixed: v.kind };
  if (v.kind !== 'ok') throw new Error('bad kind');
  const reply = tidy(v.reply, 700).replace(/\b(?:https?:\/\/|www\.)\S+/gi, '').replace(/[*_#`]{2,}/g, '').trim();
  if (reply.length < 2) throw new Error('empty reply');
  const lines = list(v.prepared).slice(0, 4), quests = lines.map(questLine).filter(q => q !== null);
  const changes = lines.map(c => changeLine(c, about)).filter(c => c !== null), tap = quests.length + changes.length;
  const action = !tap && ACTIONS.includes(v.action as ChatAction) ? v.action as ChatAction : 'none';
  // Saying it is done when nothing was prepared would be a lie, so it is asked again.
  if (!tap && action === 'none' && /\bI(?:'ve| have| will|'ll)? (?:just )?(?:mov|remov|delet|add|chang|switch|set)(?:e|ed|d|ted)?\b/i.test(reply)) throw new Error('empty promise');
  // In an Indian language, pointing at a button is how it claims a change, so the first time that is asked again too.
  if (first && !tap && action === 'none' && BUTTON.test(reply) && INDIAN.test(reply)) throw new Error('empty promise');
  // It sometimes points at a button that isn't there. That sentence goes, unless it is all there is.
  const rest = tap || action !== 'none' ? '' : (reply.match(/[^.!?।]+[.!?।]*/g) ?? []).filter(s => !BUTTON.test(s)).join('').trim();
  return { reply: rest || reply, action, quests, changes };
}
