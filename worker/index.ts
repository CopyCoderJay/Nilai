import { speaks, type Lang } from './langs.ts';
import { aboutOf, BadInput, blockerOf, cleanChat, cleanMark, crisisLine, goalOf, grounded, historyOf, isCrisis, langOf, nextStep, text, tidy } from './logic.ts';
import { PHRASES } from './phrases.ts';
import { callPrompt, callSchema, chatPrompt, chatSchema, markInput, markPrompt, markSchema, questionsPrompt, questionsSchema, type CallAction, type Question } from './prompts.ts';
import { chat, hear, readPage, SarvamError, speak, translate } from './sarvam.ts';

interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
interface Env {
  SARVAM_API_KEY: string;
  DAILY_CAP: number;
  PERSON_CAP: number;
  CHAT_CAP: number;
  PHOTO_CAP: number;
  LIMITER: Limiter;
  CHAT_LIMITER: Limiter;
  DB: { prepare(sql: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } };
}

const say = (error: string, status: number) => Response.json({ error }, { status });
const MAX_AUDIO = 1_000_000;

/** One statement, so two requests at the same moment cannot both take the last place. */
const underCap = (env: Env, key: string, cap: number) => env.DB.prepare(
  'INSERT INTO usage (day, calls) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET calls = calls + 1 WHERE calls < ?2 RETURNING calls'
).bind(key, cap).first<{ calls: number }>();

/** Counts one person's day without keeping their address: the key is a hash that changes daily and cannot be turned back. */
async function personKey(env: Env, day: string, ip: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}|${ip}|${env.SARVAM_API_KEY}`));
  return [...new Uint8Array(hash)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Returns why this request must wait, or null. The person is counted first, so one person cannot use up everyone's day. */
async function refused(env: Env, ip: string, path: string): Promise<string | null> {
  const isChat = path === '/api/chat';
  if (!(await env.LIMITER.limit({ key: ip })).success || (isChat && !(await env.CHAT_LIMITER.limit({ key: ip })).success)) return 'Too fast. Wait a minute, then try again.';
  const day = new Date().toISOString().slice(0, 10), person = await personKey(env, day, ip);
  if (isChat && !(await underCap(env, `${day}:chat:${person}`, env.CHAT_CAP))) return "That's all the chat for today. Your quests still work, and chat opens again tomorrow.";
  if (path === '/api/read' && !(await underCap(env, `${day}:photo:${person}`, env.PHOTO_CAP))) return "That's all the photos for today. You can still paste notes.";
  if (!(await underCap(env, `${day}:all:${person}`, env.PERSON_CAP))) return "You've reached today's limit. It opens again tomorrow.";
  const all = await underCap(env, day, env.DAILY_CAP);
  if (!all) return "Nilai has reached today's limit. It opens again tomorrow.";
  if (all.calls === 1) await env.DB.prepare('DELETE FROM usage WHERE day < ?1').bind(day).first(); // yesterday's counts are not needed
  return null;
}

/** The chat model reads and writes 11 languages. For the other 12 it works in English and Sarvam Translate does both ends. */
const toModel = (key: string, s: string, lang: Lang) => speaks(lang) ? s : translate(key, s, lang, 'en');
async function toStudent(key: string, s: string, lang: Lang): Promise<{ text: string; spoken?: string }> {
  return speaks(lang) || !s ? { text: s } : { text: await translate(key, s, 'en', lang) || s, spoken: s };
}

function audioFrom(form: FormData): Blob {
  const audio = form.get('audio');
  if (!(audio instanceof Blob) || audio.size < 500) throw new BadInput('The recording was empty.');
  if (audio.size > MAX_AUDIO) throw new BadInput('The recording is too long.');
  return audio;
}
function questionFrom(raw: unknown): Question {
  let q: Partial<Question>;
  try { q = JSON.parse(text(raw, 'Question', 4000)); } catch { throw new BadInput('The question could not be read.'); }
  return { question: text(q?.question, 'Question', 300, 1), meaning: text(q?.meaning, 'Meaning', 300), answer: text(q?.answer, 'Answer', 500, 1), source: text(q?.source, 'Source', 600) };
}

const routes: Record<string, (req: Request, key: string) => Promise<unknown>> = {
  async '/api/questions'(req, key) {
    const body = await req.json() as Record<string, unknown>;
    const notes = text(body.notes, 'Your notes', 8000, 120), lang = langOf(body.lang);
    const questions = await chat<{ questions: unknown }, Question[]>(key, questionsPrompt(lang), notes, questionsSchema, 3500, v => {
      const good = grounded(notes, v.questions);
      if (good.length < 3) throw new BadInput('These notes only gave a few safe questions. Add more full sentences and try again.');
      return good;
    });
    if (speaks(lang)) return { questions };
    // One request for all of them. If the lines come back in a different number, English is safer than a mixed up quiz.
    const lines = (await translate(key, questions.map(q => q.question.replace(/\s+/g, ' ')).join('\n'), 'en', lang)).split('\n').map(s => s.trim()).filter(Boolean);
    return { questions: lines.length === questions.length ? questions.map((q, i) => ({ ...q, question: lines[i].slice(0, 300) })) : questions };
  },
  async '/api/read'(req, key) {
    const photo = (await req.formData()).get('photo');
    if (!(photo instanceof Blob) || photo.size > MAX_AUDIO) throw new BadInput('The photo could not be read. Try another one.');
    const [a, b] = new Uint8Array(await photo.slice(0, 2).arrayBuffer());
    if (a !== 0xff || b !== 0xd8) throw new BadInput('The photo could not be read. Try another one.');
    const page = await readPage(key, photo);
    if (page.length < 20) throw new BadInput('Nilai found no text in that photo. Hold the phone straight above the page, in good light.');
    return { text: page.slice(0, 8000) };
  },
  // Audio or corrected text in. With no question it only writes down what was said.
  async '/api/answer'(req, key) {
    const form = await req.formData(), lang = langOf(form.get('lang'));
    const question = form.has('question') ? questionFrom(form.get('question')) : null;
    const heard = form.has('text') ? text(form.get('text'), 'Your answer', 600, 1)
      : (await hear(key, audioFrom(form), [], lang)).slice(0, 600); // no hints: "ohm" in a question turned a correct spoken "ampere" into "ohm"
    if (!heard || !question) return { heard };
    const { mark, missing } = await chat(key, markPrompt(lang), markInput(question, await toModel(key, heard, lang)), markSchema, 600, cleanMark);
    return { heard, mark, missing: (await toStudent(key, missing, lang)).text };
  },
  async '/api/call'(req, key) {
    const form = await req.formData(), lang = langOf(form.get('lang'));
    const topic = text(form.get('topic'), 'Topic', 80, 1), mistake = text(form.get('mistake') ?? '', 'Mistake', 300);
    const level = Math.min(Math.max(Number(form.get('level')) || 1, 1), 99), soFar = text(form.get('soFar') ?? '', 'Call', 2500);
    const heard = (await hear(key, audioFrom(form), [topic.slice(0, 64)], lang)).slice(0, 400);
    if (!heard) return { heard };
    const said = await toModel(key, heard, lang);
    if (isCrisis(heard) || isCrisis(said)) return { heard, reply: crisisLine(lang), spoken: speaks(lang) ? PHRASES[lang].crisis : PHRASES.en.crisis, action: 'talk' };
    const { reply, action } = await chat<{ reply: string; action: CallAction }>(key, callPrompt(lang, topic, mistake, level, goalOf(form.get('goal')), blockerOf(form.get('blocker'))),
      `Call so far:\n${soFar}\nStudent just said: ${JSON.stringify(said)}`, callSchema, 300, v => {
        const reply = tidy(v.reply, 220);
        if (!reply) throw new Error('empty reply');
        return { reply, action: v.action };
      });
    const out = await toStudent(key, reply, lang);
    return { heard, reply: out.text, spoken: out.spoken, action: nextStep(reply, action) };
  },
  async '/api/chat'(req, key) {
    const body = await req.json() as Record<string, unknown>, lang = langOf(body.lang);
    const message = text(body.message, 'Your message', 500, 1), notes = text(body.notes ?? '', 'Your notes', 8000);
    const history = historyOf(body.history), about = aboutOf(body.about);
    const fixed = (kind: 'crisis' | 'health' | 'unsafe' | 'offtopic') => ({ reply: kind === 'crisis' ? crisisLine(lang) : PHRASES[lang][kind], spoken: speaks(lang) ? PHRASES[lang][kind] : PHRASES.en[kind], action: 'none' });
    const said = await toModel(key, message, lang);
    if (isCrisis(message) || isCrisis(said)) return fixed('crisis');
    const got = await chat(key, chatPrompt(lang, about, notes), `Chat so far:\n${history.join('\n') || '(none)'}\n\nNewest message from the student: ${JSON.stringify(said)}`, chatSchema, 700, cleanChat);
    if ('fixed' in got) return fixed(got.fixed);
    const out = await toStudent(key, got.reply, lang);
    return { reply: out.text, spoken: out.spoken, action: got.action };
  },
  async '/api/speak'(req, key) {
    const body = await req.json() as Record<string, unknown>;
    const lang = langOf(body.lang);
    if (!speaks(lang)) throw new BadInput('Nilai has no voice in this language yet.');
    return { audio: await speak(key, text(body.text, 'Text', 700, 1), lang) };
  }
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url), route = Object.hasOwn(routes, url.pathname) ? routes[url.pathname] : null;
    if (!route) return say('Not found.', 404);
    if (req.method !== 'POST') return say('Use POST.', 405);
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== url.host) return say('Open Nilai to use this.', 403);
    if (Number(req.headers.get('content-length') ?? Infinity) > MAX_AUDIO + 20_000) return say('That is too large to send.', 413);
    const wait = await refused(env, req.headers.get('cf-connecting-ip') ?? 'local', url.pathname);
    if (wait) return say(wait, 429);
    try {
      const out = await route(req, env.SARVAM_API_KEY);
      return out instanceof Response ? out : Response.json(out);
    } catch (e) {
      if (e instanceof BadInput) return say(e.message, 400);
      if (e instanceof SarvamError && (e.status === 402 || e.status === 403)) return say('The voice service is not available right now.', 503);
      if (e instanceof SarvamError && e.status === 429) return say('Many people are using Nilai right now. Try again in a minute.', 503);
      console.error('failed', url.pathname, e instanceof Error ? e.name : 'unknown');
      return say('The System did not answer. Try again.', 502);
    }
  }
};
