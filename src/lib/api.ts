import { t, tr } from './words.ts';
import type { About, CallAction, Change, ChatAction, Lang, Mark, NewQuest, Question } from '../../shared/types.ts';

async function post<T>(path: string, body: BodyInit, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try { res = await fetch(path, { method: 'POST', body, signal, headers: typeof body === 'string' ? { 'content-type': 'application/json' } : undefined }); }
  catch (e) { if (signal?.aborted) throw e; throw new Error(t("You're offline. Check your connection and try again.")); }
  const data = await res.json().catch(() => ({})) as T & { error?: string };
  if (!res.ok) throw new Error(tr(data.error ?? 'The System did not answer. Try again.'));
  return data;
}
const form = (o: Record<string, string | Blob>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

/** From their notes, or from a topic when they have none. Then the answer holds the short notes it wrote. */
export const makeQuestions = (from: { notes: string } | { topic: string }, lang: Lang) => post<{ questions: Question[]; notes?: string }>('/api/questions', JSON.stringify({ ...from, lang }));
export const answer = (o: { audio?: Blob; text?: string; question?: Question; lang: Lang }, signal?: AbortSignal) => post<{ heard: string; mark?: Mark; missing?: string }>('/api/answer', form({
  lang: o.lang, ...(o.audio && { audio: o.audio }), ...(o.text && { text: o.text }),
  ...(o.question && { question: JSON.stringify({ question: o.question.question, meaning: o.question.meaning, answer: o.question.answer, source: o.question.source }) })
}), signal);
export const callTurn = (o: { audio: Blob; topic: string; mistake: string; level: string; soFar: string; goals: string; blocker: string; lang: Lang }, signal?: AbortSignal) =>
  post<{ heard: string; reply?: string; spoken?: string; action?: CallAction }>('/api/call', form(o), signal);
export const chatTurn = (o: { message: string; lang: Lang; notes: string; history: { from: string; text: string }[]; about: About }, signal?: AbortSignal) =>
  post<{ reply: string; spoken?: string; action: ChatAction; quests: NewQuest[]; changes: Change[] }>('/api/chat', JSON.stringify(o), signal);

/** Shrinks the photo first, so it uploads fast on mobile data and its location data is left behind. */
export async function readPhoto(file: File): Promise<string> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error(t("This photo can't be opened. Use a JPG or PNG.")); }
  const by = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * by); c.height = Math.round(bmp.height * by);
  const g = c.getContext('2d')!;
  g.fillStyle = 'white'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const jpeg = (q: number) => new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', q));
  let photo = await jpeg(0.8);
  if (photo && photo.size > 950_000) photo = await jpeg(0.5);
  if (!photo) throw new Error(t("This photo can't be opened. Use a JPG or PNG."));
  return (await post<{ text: string }>('/api/read', form({ photo }))).text;
}


export const speech = (text: string, lang: Lang, signal: AbortSignal) => post<{ audio: string }>('/api/speak', JSON.stringify({ text: text.slice(0, 700), lang }), signal);
