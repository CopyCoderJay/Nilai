import { LANGS, type Lang } from '../shared/langs.ts';
import type { Mark, Question } from '../shared/types.ts';

const BASE = 'https://api.sarvam.ai';

/** Carries a safe status for the browser. Sarvam's own message is never passed on. */
export class SarvamError extends Error {
  status: number;
  constructor(status: number) { super(`Sarvam ${status}`); this.status = status; }
}

async function call(key: string, path: string, init: { body?: BodyInit; headers?: Record<string, string> }): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, {
      method: init.body ? 'POST' : 'GET', body: init.body, signal: AbortSignal.timeout(60_000),
      headers: { ...init.headers, 'api-subscription-key': key }
    });
    if (res.ok) return res;
    if (attempt === 0 && (res.status === 429 || res.status >= 500)) { await new Promise(r => setTimeout(r, 800)); continue; }
    console.error('sarvam', path, res.status, (await res.text()).slice(0, 300));
    throw new SarvamError(res.status);
  }
}
const json = (body: unknown) => ({ body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

/** The model now and then sends broken JSON or too little. `read` checks the reply and throws, and then it gets one more try. */
export async function chat<T, R = T>(key: string, system: string, user: string, schema: unknown, maxTokens: number, read: (v: T) => R = v => v as unknown as R): Promise<R> {
  const once = async () => read(await ask<T>(key, system, user, schema, maxTokens));
  try { return await once(); } catch (e) { if (e instanceof SarvamError) throw e; return once(); }
}
async function ask<T>(key: string, system: string, user: string, schema: unknown, maxTokens: number): Promise<T> {
  const res = await call(key, '/v2/chat/completions', json({
    model: 'sarvam-105b', temperature: 0.2, max_tokens: maxTokens, reasoning_effort: 'none',
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema } }
  }));
  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  return JSON.parse(data.choices?.[0]?.message?.content ?? '') as T;
}

/** Prism picks one mark from fixed options and never writes text, so there is nothing to parse. */
export async function decideMark(key: string, q: Question, heard: string): Promise<Mark> {
  const res = await call(key, '/v2/systemone', json({
    model: 'sarvam-prism', state: { question: q.meaning || q.question, notes: q.answer, student_said: heard },
    questions: { mark: { type: 'choice',
      instructions: 'A student answered the question aloud, in any language or a mix, and a machine wrote it down, so ignore spelling and grammar. The notes often hold more than the question asks. Judge only what the question asks for.',
      criteria: {
        right: 'student_said gives everything the question asks for, even in one word or in everyday words',
        partly: 'student_said gives a correct part of what the question asks for, and another part the question asks for is missing',
        wrong: 'student_said is incorrect, contradicts the notes, answers something else, or says they do not know'
      } } }
  }));
  const mark = (await res.json() as { answers?: { mark?: { choice?: unknown } } }).answers?.mark?.choice;
  if (mark !== 'right' && mark !== 'partly' && mark !== 'wrong') throw new Error('bad mark');
  return mark;
}

export async function hear(key: string, audio: Blob, terms: string[], lang: Lang): Promise<string> {
  const form = new FormData();
  form.set('file', audio, audio.type.includes('mp4') ? 'a.mp4' : audio.type.includes('wav') ? 'a.wav' : 'a.webm');
  form.set('model', 'saaras:v4');
  form.set('mode', 'codemix');
  form.set('language_code', LANGS[lang].code);
  const hints = terms.flatMap(t => t.split(/[,;]/)).map(t => t.trim().slice(0, 64)).filter(Boolean).slice(0, 50); // Sarvam rejects commas inside a term
  if (hints.length) form.set('keyterms', JSON.stringify(hints));
  const data = await (await call(key, '/speech-to-text', { body: form })).json() as { transcript?: string };
  return (data.transcript ?? '').trim();
}

/** Covers all 22 scheduled languages, which the chat model does not. */
export async function translate(key: string, text: string, from: Lang, to: Lang): Promise<string> {
  if (from === to || !text.trim()) return text;
  const res = await call(key, '/translate', json({ input: text.slice(0, 2000), source_language_code: LANGS[from].code, target_language_code: LANGS[to].code, model: 'sarvam-translate:v1' }));
  return ((await res.json() as { translated_text?: string }).translated_text ?? '').trim();
}

interface Pages { documents?: { pages?: { blocks?: { text?: string; reading_order?: number }[] }[] }[] }
/** Printed lines are joined back into sentences, because questions are proved by whole sentences. */
export const pageText = (r: Pages) => (r.documents ?? []).flatMap(d => d.pages ?? [])
  .flatMap(p => [...(p.blocks ?? [])].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)).map(b => b.text ?? ''))
  .join('\n\n').replace(/<\/?[a-z][^>]*>/gi, ' ').split(/\n\s*\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');

/** Reads a photo of a page. No language is sent: a Tamil speaker's textbook is often in English, and it reads both. */
export async function readPage(key: string, photo: Blob): Promise<string> {
  const form = new FormData();
  form.set('file', photo, 'page.jpg'); form.set('content_type', 'mixed'); form.set('auto_orient', 'true');
  const { job_id } = await (await call(key, '/doc-ai/v1/job/parse', { body: form })).json() as { job_id: string };
  const job = `/doc-ai/v1/job/${encodeURIComponent(job_id)}`;
  for (let i = 0; i < 40; i++) { // usually 3 seconds
    await new Promise(r => setTimeout(r, 1000));
    const { status } = await (await call(key, `${job}/status`, {})).json() as { status: string };
    if (status === 'completed' || status === 'partially_completed') return pageText(await (await call(key, `${job}/results`, {})).json() as Pages);
    if (status === 'failed' || status === 'rejected') break;
  }
  throw new SarvamError(504);
}

/** Bulbul v4 Flash skips small raised and lowered characters: x² was read as "x". It does read x^2 and CO2. */
export const readable = (s: string) => s.replace(/[⁰¹²³⁴-⁹⁺⁻ⁿ]+/g, m => '^' + m.normalize('NFKC').replace('\u2212', '-')).replace(/[₀-₉]+/g, m => m.normalize('NFKC'));

export async function speak(key: string, text: string, lang: Lang): Promise<string> {
  const { code, voice } = LANGS[lang];
  if (!voice) throw new Error(`no voice for ${lang}`);
  const res = await call(key, '/text-to-speech', json({
    model: 'bulbul:v4-flash', text: readable(text), language_code: code, speaker: voice, output_audio_codec: 'mp3'
  }));
  const data = await res.json() as { audios?: string[] };
  if (!data.audios?.[0]) throw new SarvamError(502);
  return data.audios[0];
}
