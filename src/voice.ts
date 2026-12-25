import { speaks } from '../worker/langs.ts';
import type { About, CallAction, ChatAction, Lang, Mark, Question } from '../worker/prompts.ts';

async function post<T>(path: string, body: BodyInit, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try { res = await fetch(path, { method: 'POST', body, signal, headers: typeof body === 'string' ? { 'content-type': 'application/json' } : undefined }); }
  catch (e) { if (signal?.aborted) throw e; throw new Error("You're offline. Check your connection and try again."); }
  const data = await res.json().catch(() => ({})) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? 'The System did not answer. Try again.');
  return data;
}
const form = (o: Record<string, string | Blob>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

export const makeQuestions = (notes: string, lang: Lang) => post<{ questions: Question[] }>('/api/questions', JSON.stringify({ notes, lang }));
export const answer = (o: { audio?: Blob; text?: string; question?: Question; lang: Lang }, signal?: AbortSignal) => post<{ heard: string; mark?: Mark; missing?: string }>('/api/answer', form({
  lang: o.lang, ...(o.audio && { audio: o.audio }), ...(o.text && { text: o.text }),
  ...(o.question && { question: JSON.stringify({ question: o.question.question, meaning: o.question.meaning, answer: o.question.answer, source: o.question.source }) })
}), signal);
export const callTurn = (o: { audio: Blob; topic: string; mistake: string; level: string; soFar: string; goal: string; blocker: string; lang: Lang }, signal?: AbortSignal) =>
  post<{ heard: string; reply?: string; spoken?: string; action?: CallAction }>('/api/call', form(o), signal);
export const chatTurn = (o: { message: string; lang: Lang; notes: string; history: { from: string; text: string }[]; about: Omit<About, 'goal'> & { goal: string } }, signal?: AbortSignal) =>
  post<{ reply: string; spoken?: string; action: ChatAction }>('/api/chat', JSON.stringify(o), signal);

/** Shrinks the photo first, so it uploads fast on mobile data and its location data is left behind. */
export async function readPhoto(file: File): Promise<string> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error("This photo can't be opened. Use a JPG or PNG."); }
  const by = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * by); c.height = Math.round(bmp.height * by);
  const g = c.getContext('2d')!;
  g.fillStyle = 'white'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const jpeg = (q: number) => new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', q));
  let photo = await jpeg(0.8);
  if (photo && photo.size > 950_000) photo = await jpeg(0.5);
  if (!photo) throw new Error("This photo can't be opened. Use a JPG or PNG.");
  return (await post<{ text: string }>('/api/read', form({ photo }))).text;
}

let ctx: AudioContext | null = null;
/** Browsers only allow sound after a tap, so this runs on the first one. */
export const wake = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; };

let playing: { stop(): void } | null = null;
export const hush = () => { playing?.stop(); playing = null; };
async function play(bytes: ArrayBuffer): Promise<void> {
  const c = wake(), buffer = await c.decodeAudioData(bytes.slice(0));
  hush();
  if (c.state !== 'running') return;
  await new Promise<void>(done => {
    const node = c.createBufferSource();
    node.buffer = buffer; node.connect(c.destination); node.onended = () => done(); node.start();
    playing = { stop() { try { node.stop(); } catch { /* already over */ } done(); } };
  });
}

const cache = new Map<string, ArrayBuffer>();
/** `english` is spoken instead when Sarvam has no voice for the language yet. */
export async function say(text: string, lang: Lang, signal: AbortSignal, english?: string): Promise<void> {
  if (!speaks(lang)) { if (!english) return; text = english; lang = 'en'; }
  const key = lang + text;
  if (!cache.has(key)) {
    const { audio } = await post<{ audio: string }>('/api/speak', JSON.stringify({ text: text.slice(0, 700), lang }), signal);
    cache.set(key, Uint8Array.from(atob(audio), c => c.charCodeAt(0)).buffer);
  }
  if (!signal.aborted) await play(cache.get(key)!);
}
/** Lines recorded ahead of time in public/audio. Silence is fine if one is missing. */
export async function playFile(name: string): Promise<void> {
  try {
    if (!cache.has(name)) { const res = await fetch(`/audio/${name}.mp3`); if (!res.ok) return; cache.set(name, await res.arrayBuffer()); }
    await play(cache.get(name)!);
  } catch { /* the same words are on screen */ }
}

export function ring(): () => void {
  const c = wake();
  const beep = () => {
    navigator.vibrate?.([300, 150, 300]);
    [0, 0.35].forEach(at => [523, 659].forEach(hz => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
      o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.03); g.gain.linearRampToValueAtTime(0, t + 0.28);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.3);
    }));
  };
  let left = 15; // about 30 seconds, like a phone
  beep(); const id = setInterval(() => { if (--left > 0) beep(); }, 2000);
  return () => { clearInterval(id); navigator.vibrate?.(0); };
}

export interface Take { stop(): void; cancel(): void; done: Promise<Blob | null> }
/** Records until the speaker goes quiet, stop() is called, or 25 seconds pass. Gives null when nobody spoke. */
export function listen(): Take {
  let ended = false, cancelled = false, finish = () => {};
  const done = (async () => {
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
    catch { throw new Error("Nilai can't use your microphone. Allow it in your browser's site settings, or type your answer."); }
    const c = wake(), source = c.createMediaStreamSource(stream), meter = c.createAnalyser(), wave = new Float32Array(1024);
    meter.fftSize = 1024; source.connect(meter);
    const type = ['audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32_000 }), parts: Blob[] = [];
    let loud = 0, quietSince = 0;
    try {
      await new Promise<void>((ok, bad) => {
        const start = Date.now();
        const id = setInterval(() => {
          meter.getFloatTimeDomainData(wave);
          const level = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length), now = Date.now();
          // ponytail: fixed loudness level; measure the room first if noisy places cut people off
          if (level > 0.015) { loud++; quietSince = 0; } else if (loud > 2) quietSince ||= now;
          if ((quietSince && now - quietSince > 1800) || (!loud && now - start > 8000) || now - start > 25_000) finish();
        }, 100);
        finish = () => { clearInterval(id); if (rec.state !== 'inactive') rec.stop(); };
        rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
        rec.onstop = () => ok(); rec.onerror = () => { clearInterval(id); bad(new Error('Recording stopped. Try again.')); };
        rec.start();
        if (ended) finish();
      });
    } finally { stream.getTracks().forEach(t => t.stop()); source.disconnect(); }
    return cancelled || loud < 2 ? null : new Blob(parts, { type: rec.mimeType.split(';')[0] });
  })();
  return { stop() { ended = true; finish(); }, cancel() { ended = cancelled = true; finish(); }, done };
}
