import { speaks } from '../../shared/langs.ts';
import type { Lang } from '../../shared/types.ts';
import { speech } from './api.ts';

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

/** Sounds that are here or on their way, so asking early makes them start at once later. */
const cache = new Map<string, Promise<ArrayBuffer>>();
function get(key: string, load: () => Promise<ArrayBuffer>): Promise<ArrayBuffer> {
  let sound = cache.get(key);
  if (!sound) { sound = load(); cache.set(key, sound); sound.catch(() => cache.delete(key)); }
  return sound;
}
/** `english` is spoken instead when Sarvam has no voice for the language yet. */
export async function say(text: string, lang: Lang, signal: AbortSignal, english?: string): Promise<void> {
  const sound = await voice(text, lang, signal, english);
  if (sound && !signal.aborted) await play(sound);
}
/** Fetches a line before it is needed. */
export const warm = (...line: Parameters<typeof voice>) => { void voice(...line).catch(() => {}); };
async function voice(text: string, lang: Lang, signal: AbortSignal, english?: string): Promise<ArrayBuffer | null> {
  if (!speaks(lang)) { if (!english) return null; text = english; lang = 'en'; }
  return get(lang + text, async () => Uint8Array.from(atob((await speech(text, lang, signal)).audio), c => c.charCodeAt(0)).buffer);
}
/** Lines recorded ahead of time in public/audio. Silence is fine if one is missing. */
export async function playFile(name: string): Promise<void> {
  try { await play(await file(name)); } catch { /* the same words are on screen */ }
}
const file = (name: string) => get(name, async () => { const res = await fetch(`/audio/${name}.mp3`); if (!res.ok) throw new Error(name); return res.arrayBuffer(); });
export const warmFiles = (names: string[]) => names.forEach(n => void file(n).catch(() => {}));

const tone = (hz: number, at: number, long: number) => {
  const c = wake(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.03); g.gain.linearRampToValueAtTime(0, t + long);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + long + 0.02);
};
/** One beep counts down, two mean go. */
export const beep = (times = 1) => { for (let i = 0; i < times; i++) tone(times > 1 ? 880 : 523, i * 0.2, 0.16); };

/** Keeps the screen on, because a sleeping phone can't count or ring. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null, over = false;
  const ask = () => { if (!over && document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { if (over) void l.release(); else lock = l; }).catch(() => {}); };
  ask(); document.addEventListener('visibilitychange', ask);
  return () => { over = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
}

export function ring(): () => void {
  const once = () => { navigator.vibrate?.([300, 150, 300]); [0, 0.35].forEach(at => [523, 659].forEach(hz => tone(hz, at, 0.28))); };
  let left = 15; // about 30 seconds, like a phone
  once(); const id = setInterval(() => { if (--left > 0) once(); }, 2000);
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
          if ((quietSince && now - quietSince > 1400) || (!loud && now - start > 8000) || now - start > 25_000) finish();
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
