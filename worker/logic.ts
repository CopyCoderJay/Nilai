import { isLang, type Lang } from './langs.ts';
import { PHRASES } from './phrases.ts';
import { ACTIONS, type About, type Blocker, type CallAction, type ChatAction, type ChatKind, type Goal, type Mark, type Question } from './prompts.ts';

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

const COMMON = new Set('the and for that this with from are was were has have when what which who how why its it is not can all any each into than then them they you your does did will would only also but same across through provided states called'.split(' '));
const words = (s: string) => s.split(/[^\p{L}\p{N}'-]+/u).filter(w => w.length > 2 && !COMMON.has(w.toLowerCase()));
/** Subject words that help the listener. Never words from the answer: hinting "ohm" once turned a spoken "ampere" into "ohm". */
export const terms = (q: Question) => { const answer = new Set(words(q.answer).map(w => w.toLowerCase())); return [...new Set(words(q.meaning))].filter(w => !answer.has(w.toLowerCase())).slice(0, 40); };

/** Never hang up on a question Nilai just asked. */
export const nextStep = (reply: string, action: unknown): CallAction =>
  !/\?\s*$/.test(reply) && (action === 'start' || action === 'later' || action === 'stop') ? action : 'talk';

export function cleanMark(v: { mark?: unknown; missing?: unknown }): { mark: Mark; missing: string } {
  if (v.mark !== 'right' && v.mark !== 'partly' && v.mark !== 'wrong') throw new Error('bad mark');
  return { mark: v.mark, missing: v.mark === 'right' ? '' : tidy(v.missing, 240) };
}

/** Clear first-person danger only, so a sociology question about suicide still gets an answer. The model catches the rest. */
const CRISIS = /\b(kill(ing)? my ?self|end(ing)? my (own )?life|(want|wanna|going) to die|don'?t want to (live|be alive)|hurt(ing)? my ?self|cut(ting)? my ?self|no reason to live|better off dead|(i|i'm|im|will|gonna|going to|want to) (commit )?suicid|mar(na| jaana| jana) chaht|jeena nahi chaht|khudkushi kar(na|ne|unga|ungi)|sag(a|anum|alam)? ?po(ren|gir)|saaganum|sethud)/i;
const CRISIS_INDIAN = /தற்கொலை (பண்ண|செய்ய|செஞ்சு)|சாகணும்|சாகப் ?போற|செத்து(டலாம்|ப் ?போ)|வாழப் ?பிடிக்கல|मरना चाहत|मर जाना चाहत|जीना नहीं चाहत|आत्महत्या कर|खुदकुशी कर|చనిపోవాలని|ఆత్మహత్య చేసుకో|ಸಾಯಬೇಕು|ಆತ್ಮಹತ್ಯೆ ಮಾಡಿ|മരിക്കണം|ആത്മഹത്യ ചെയ്യ|আত্মহত্যা কর|মরে যেতে চাই|मरायचं आहे|आत्महत्या करा|મરી જવું છે|આત્મહત્યા કર|ਮਰਨਾ ਚਾਹੁੰਦ|ਖੁਦਕੁਸ਼ੀ ਕਰ|ମରିବାକୁ ଚାହ|ଆତ୍ମହତ୍ୟା କର|مرنا چاہت|خودکشی کر/;
export const isCrisis = (s: string) => { const t = s.normalize('NFC').replace(/[‘’]/g, "'"); return CRISIS.test(t) || CRISIS_INDIAN.test(t); };
/** Machine translated safety words are always followed by the English ones. */
export const crisisLine = (lang: Lang) => lang === 'en' || lang === 'ta' ? PHRASES[lang].crisis : `${PHRASES[lang].crisis}\n\n${PHRASES.en.crisis}`;

const list = (v: unknown) => Array.isArray(v) ? v as unknown[] : [];
export const historyOf = (v: unknown) => list(v).slice(-6).map(m => {
  const { from, text: said } = (m ?? {}) as Record<string, unknown>;
  if (from !== 'you' && from !== 'nilai') throw new BadInput('The chat could not be read.');
  return `${from === 'you' ? 'Student' : 'Nilai'}: ${JSON.stringify(text(said, 'Chat', 800))}`;
});
export function aboutOf(v: unknown): About {
  const a = (v ?? {}) as Record<string, unknown>, s = (k: string, max: number) => text(a[k] ?? '', 'Your plan', max);
  return { goal: goalOf(a.goal), blocker: blockerOf(a.blocker), topic: s('topic', 80), level: Math.min(Math.max(Math.floor(Number(a.level)) || 1, 1), 99), exam: s('exam', 10), today: s('today', 10), left: s('left', 60), sizes: s('sizes', 80), missed: list(a.missed).slice(0, 3).map(m => text(m, 'Question', 300)) };
}
/** Only an "ok" message gets the model's own words. Everything else gets our fixed line, whatever the model wrote. */
export function cleanChat(v: { kind?: unknown; reply?: unknown; action?: unknown }): { fixed: Exclude<ChatKind, 'ok'> } | { reply: string; action: ChatAction } {
  if (v.kind === 'crisis' || v.kind === 'health' || v.kind === 'unsafe' || v.kind === 'offtopic') return { fixed: v.kind };
  if (v.kind !== 'ok') throw new Error('bad kind');
  const reply = tidy(v.reply, 700).replace(/\b(?:https?:\/\/|www\.)\S+/gi, '').replace(/[*_#`]{2,}/g, '').trim();
  if (reply.length < 2) throw new Error('empty reply');
  return { reply, action: ACTIONS.includes(v.action as ChatAction) ? v.action as ChatAction : 'none' };
}
