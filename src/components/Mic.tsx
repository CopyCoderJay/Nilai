import { useEffect, useRef, useState } from 'react';
import { hush, listen, type Take } from '../lib/audio.ts';
import { t } from '../lib/words.ts';

type Mic = 'ready' | 'listening' | 'thinking';
export const errorText = (e: unknown) => e instanceof Error ? e.message : t('Something went wrong. Try again.');

/** One microphone per screen. Everything stops when the screen closes. */
export function useMic() {
  const [mic, setMic] = useState<Mic>('ready'), [problem, setProblem] = useState('');
  const take = useRef<Take | null>(null), life = useRef<AbortController>(null!);
  life.current ??= new AbortController();
  useEffect(() => () => { life.current.abort(); take.current?.cancel(); hush(); }, []);
  const signal = life.current.signal;
  const work = async (job: () => Promise<void>) => {
    setProblem(''); setMic('thinking');
    try { await job(); } catch (e) { if (!signal.aborted) setProblem(errorText(e)); }
    if (!signal.aborted) setMic('ready');
  };
  const record = async (use: (audio: Blob) => Promise<void>) => {
    if (take.current) return take.current.stop();
    hush(); setProblem(''); setMic('listening');
    try {
      take.current = listen();
      const audio = await take.current.done;
      take.current = null;
      if (signal.aborted) return;
      if (!audio) { setMic('ready'); return setProblem(t("I can't hear you. Move closer to your phone and tap to try again.")); }
      await work(() => use(audio));
    } catch (e) { take.current = null; if (!signal.aborted) { setMic('ready'); setProblem(errorText(e)); } }
  };
  return { mic, problem, setProblem, signal, work, record };
}

export function MicButton({ mic, ready, onClick }: { mic: Mic; ready: string; onClick: () => void }) {
  const words = { ready, listening: t('Listening. Tap when you finish'), thinking: t('Thinking') }[mic];
  return <>
    <button className="mic" data-state={mic} aria-label={words} disabled={mic === 'thinking'} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {mic === 'ready' && <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>}
        {mic === 'listening' && <rect x="6" y="6" width="12" height="12" rx="2" />}
        {mic === 'thinking' && [5, 12, 19].map(x => <circle key={x} cx={x} cy="12" r="2.5" />)}
      </svg>
    </button>
    <p className="label" aria-live="polite">{words}</p>
  </>;
}
export const Problem = ({ text }: { text: string }) => text ? <div className="notice notice--problem" role="alert"><p>{text}</p></div> : null;
