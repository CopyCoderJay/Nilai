import { useEffect, useRef, useState } from 'react';
import type { Mark } from '../worker/prompts.ts';
import { speaks, type Lang } from '../worker/langs.ts';
import { PHRASES } from '../worker/phrases.ts';
import { Kolam } from './Kolam.tsx';
import { bossWon, size, subject, type Card, type Progress } from './rules.ts';
import { answer, callTurn, hush, listen, playFile, ring, say, type Take } from './voice.ts';

type Mic = 'ready' | 'listening' | 'thinking';
export const errorText = (e: unknown) => e instanceof Error ? e.message : 'Something went wrong. Try again.';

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
      if (!audio) { setMic('ready'); return setProblem("I can't hear you. Move closer to your phone and tap to try again."); }
      await work(() => use(audio));
    } catch (e) { take.current = null; if (!signal.aborted) { setMic('ready'); setProblem(errorText(e)); } }
  };
  return { mic, problem, setProblem, signal, work, record };
}

function MicButton({ mic, ready, onClick }: { mic: Mic; ready: string; onClick: () => void }) {
  const words = { ready, listening: 'Listening. Tap when you finish', thinking: 'Thinking' }[mic];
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

export function Call({ p, test, onEnd }: { p: Progress; test: boolean; onEnd: (how: 'start' | 'later' | 'stop', answered: boolean) => void }) {
  const { mic, problem, setProblem, signal, record } = useMic();
  const [live, setLive] = useState(false), [line, setLine] = useState(''), [heard, setHeard] = useState(''), [speaking, setSpeaking] = useState(false);
  const log = useRef<string[]>([]);
  const mistake = [...p.cards].sort((a, b) => b.misses - a.misses)[0];
  useEffect(() => live ? undefined : ring(), [live]);

  const speakLine = async (text: string, english?: string) => {
    setLine(text); log.current.push(`Nilai: ${text}`); setSpeaking(true);
    try { await say(text, p.lang, signal, english); } catch (e) { if (!signal.aborted) setProblem(errorText(e)); }
    if (!signal.aborted) setSpeaking(false);
  };
  const turn = (): Promise<void> => record(async audio => {
    const r = await callTurn({ audio, topic: subject(p), goal: p.goal, blocker: p.blocker, mistake: mistake?.misses ? mistake.meaning || mistake.question : '', level: String(p.level), soFar: log.current.join('\n').slice(-2400), lang: p.lang }, signal);
    if (!r.heard || !r.reply) return setProblem("I didn't catch that. Tap to say it again.");
    setHeard(r.heard); log.current.push(`Student: ${r.heard}`);
    await speakLine(r.reply, r.spoken);
    if (signal.aborted) return;
    if (r.action && r.action !== 'talk') return onEnd(r.action, true);
    if (log.current.length < 10) setTimeout(() => { if (!signal.aborted) void turn(); });
  });
  const pickUp = async () => {
    setLive(true);
    const open = (l: Lang) => PHRASES[l].open.replace('{topic}', () => subject(p));
    await speakLine(open(p.lang), open('en'));
    if (!signal.aborted) void turn();
  };

  return <div className="screen call">
    <p className="quiet">{test ? 'Test call' : live ? 'On the call' : 'Incoming call'}</p>
    <h1 className="head">Nilai</h1>
    <div className="call__face"><Kolam done={1} size={live ? 112 : 180} speaking={!live || speaking} label={speaking ? 'The System is speaking' : live ? 'The System is on the call' : 'Ringing'} /></div>
    {live ? <div className="stack-3" aria-live="polite"><p className="title line" lang={p.lang} dir="auto">{line}</p>{heard && <p className="quiet" dir="auto">You said: {heard}</p>}</div> : <p>{subject(p)}</p>}
    <div className="screen__foot">
      <Problem text={problem} />
      {live && !speaking && <MicButton mic={mic} ready="Tap to speak" onClick={() => void turn()} />}
      {live ? <button className="btn btn--answer" onClick={() => onEnd('start', true)}>Start now</button> : <button className="btn btn--answer" onClick={() => void pickUp()}>Answer</button>}
      <button className="btn btn--ghost" onClick={() => onEnd('later', live)}>{test ? 'End test call' : p.snoozes < 2 ? 'Call me in 10 minutes' : 'Not today'}</button>
    </div>
  </div>;
}

export type QuizMode = 'recall' | 'boss' | 'recovery' | 'try';
export function Quiz({ cards, mode, p, onMark, onDone, onStop }: { cards: Card[]; mode: QuizMode; p: Pick<Progress, 'lang'>; onMark: (original: Card, mark: Mark) => void; onDone: (marks: Mark[]) => void; onStop: () => void }) {
  const [list] = useState(cards), [i, setI] = useState(0), [marks, setMarks] = useState<Mark[]>([]);
  const [result, setResult] = useState<{ heard: string; mark: Mark; missing: string } | null>(null), [typed, setTyped] = useState<string | null>(null);
  const { mic, problem, setProblem, signal, work, record } = useMic();
  const card = list[i], last = i === list.length - 1;
  const read = () => { say(card.question, p.lang, signal, card.meaning).catch(e => { if (!signal.aborted) setProblem(`The voice isn't working, but you can still answer. ${errorText(e)}`); }); };
  useEffect(read, [i]);

  const mark = async (given: { audio: Blob } | { text: string }) => {
    const r = await answer({ ...given, question: card, lang: p.lang }, signal);
    if (!r.heard || !r.mark) return setProblem("I didn't catch that. Tap to say it again, or type it.");
    setResult({ heard: r.heard, mark: r.mark, missing: r.missing ?? '' }); setTyped(null);
    setMarks(m => Object.assign([...m], { [i]: r.mark }));
    onMark(card, r.mark); // always from the original card, so a corrected answer replaces the first mark
  };
  const next = () => { hush(); if (last) return onDone(marks); setI(i + 1); setResult(null); setTyped(null); setProblem(''); };

  return <div className="screen">
    <div className="bar"><h1 className="title">{mode === 'try' ? 'Say your answer' : `${mode === 'boss' ? 'Boss, question' : mode === 'recovery' ? 'Recovery, question' : 'Question'} ${i + 1} of ${list.length}`}</h1><button className="btn btn--text" onClick={onStop}>{mode === 'try' ? 'Skip' : 'Stop'}</button></div>
    <div className="stack-3 push"><h2 className="voice" lang={p.lang} dir="auto">{card.question}</h2>{p.lang !== 'en' && card.meaning !== card.question && card.meaning && <p className="quiet">{card.meaning}</p>}
      {!result && <button className="btn btn--soft fit" onClick={read}>Hear it again</button>}</div>
    {result && typed === null && <div className="stack-3 push">
      <div><p className="quiet">You said</p><p className="label" dir="auto">{result.heard}</p></div>
      <div className="window" role="status"><h3 className="title">{{ right: 'Right', partly: 'Partly right', wrong: 'Not yet' }[result.mark]}</h3>
        {result.missing && <p lang={p.lang} dir="auto">{result.missing}</p>}
        {result.mark !== 'right' && <p className="quiet">{mode === 'try' ? 'The full answer' : 'From your notes'}: {card.source}</p>}
        <p className={result.mark === 'right' ? 'gain' : 'quiet'}>{mode === 'try' ? 'This is how every question works.' : result.mark === 'right' ? 'You will see this again in a few days.' : 'This one comes back tomorrow.'}</p></div>
    </div>}
    {typed !== null && <form className="stack-3 push" onSubmit={e => { e.preventDefault(); void work(() => mark({ text: typed })); }}>
      <label className="field">Your answer<textarea rows={3} maxLength={600} dir="auto" required autoFocus value={typed} onChange={e => setTyped(e.target.value)} /></label>
      <button className="btn btn--main" disabled={mic === 'thinking' || !typed.trim()}>{mic === 'thinking' ? 'Marking' : 'Mark this answer'}</button>
      <button type="button" className="btn btn--text" onClick={() => setTyped(null)}>Cancel</button></form>}
    <div className="screen__foot"><Problem text={problem} />
      {typed === null && (result
        ? <><button className="btn btn--main" onClick={next}>{mode === 'try' ? 'Continue' : last ? 'Finish' : 'Next question'}</button><button className="btn btn--text" onClick={() => setTyped(result.heard)}>That's not what I said</button></>
        : <><MicButton mic={mic} ready="Tap to answer" onClick={() => void record(audio => mark({ audio }))} />{mic === 'ready' && <button className="btn btn--text" onClick={() => { hush(); setTyped(''); }}>Type instead</button>}</>)}
    </div>
  </div>;
}

export function BossResult({ marks, onDone }: { marks: Mark[]; onDone: () => void }) {
  const right = marks.filter(m => m === 'right').length, won = bossWon(marks);
  return <div className="screen"><div className="window push" role="status"><h1 className="head">{won ? 'Boss beaten' : 'The boss still stands'}</h1><p>{right} of {marks.length} right.</p>
    <p className={won ? 'gain' : 'quiet'}>{won ? '50 XP, Memory +2' : `You need ${Math.ceil(marks.length * 0.8)}. The ones you missed come back tomorrow.`}</p></div>
    <div className="screen__foot"><button className="btn btn--main" onClick={onDone}>{won ? 'Take the reward' : 'Back to today'}</button></div></div>;
}

export function Body({ target, lang, trial, onDone, onStop }: { target: number; lang: Lang; trial?: boolean; onDone: () => void; onStop: () => void }) {
  const [n, setN] = useState(0), [going, setGoing] = useState(false);
  const end = n >= target;
  useEffect(() => { if (!going || end) return; const id = setTimeout(() => { setN(n + 1); void playFile(`${speaks(lang) ? lang : 'en'}-${n + 1}`); }, 2500); return () => clearTimeout(id); }, [going, n, end]);
  useEffect(() => hush, []);
  return <div className="screen">
    <div className="bar"><h1 className="title">Squats</h1><button className="btn btn--text" onClick={onStop}>{trial ? 'Skip' : 'Stop'}</button></div>
    <div className="middle"><p className="count" role="timer" aria-label={`${n} of ${target}`}>{n}</p><p className="title">{end ? `All ${target} done` : `of ${target}`}</p></div>
    <p className="quiet center">{end ? 'Sit down and breathe for a minute.' : 'Go at the pace of the voice. Stop if anything hurts.'}</p>
    <div className="screen__foot"><button className="btn btn--main" onClick={() => end ? onDone() : setGoing(!going)}>{end ? (trial ? 'Continue' : 'Finish quest') : going ? 'Pause' : n ? 'Carry on' : 'Start counting'}</button></div>
  </div>;
}

export function Focus({ p, onStart, onDone, onStop }: { p: Progress; onStart: () => void; onDone: () => void; onStop: () => void }) {
  const [now, setNow] = useState(Date.now()), [heard, setHeard] = useState(''), [typed, setTyped] = useState('');
  const { mic, problem, setProblem, signal, record } = useMic();
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, []);
  const left = Math.max(0, Math.ceil((p.focusEnds - now) / 1000)), running = p.focusEnds > 0, over = running && left === 0;
  const calling = over && mic === 'ready' && !heard && !typed && !problem;
  useEffect(() => calling ? ring() : undefined, [calling]);
  const clock = running ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${size(p).focus}:00`;
  const learned = heard || typed.trim();
  return <div className="screen">
    <div className="bar"><h1 className="title">Focus</h1><button className="btn btn--text" onClick={onStop}>{running ? 'Give up' : 'Back'}</button></div>
    {over ? <div className="stack-3 push"><h2 className="head">Time. What did you learn?</h2><p className="quiet">One sentence is enough.</p>
      {heard && <div className="window" role="status"><h3 className="title">Noted</h3><p>{heard}</p></div>}
      {!heard && <label className="field">Or type it<textarea rows={2} maxLength={600} dir="auto" value={typed} onChange={e => setTyped(e.target.value)} /></label>}</div>
      : <div className="middle"><p className="count count--time" role="timer">{clock}</p><p className="title">{p.blocker === 'phone' ? 'Put your phone out of reach' : p.topic}</p></div>}
    <div className="screen__foot"><Problem text={problem} />
      {!running && <button className="btn btn--main" onClick={onStart}>Start {size(p).focus} minutes</button>}
      {running && !over && <p className="quiet center">You can leave this page. The time keeps running.</p>}
      {over && (learned ? <button className="btn btn--main" onClick={onDone}>Finish quest</button>
        : <MicButton mic={mic} ready="Tap to answer" onClick={() => void record(async audio => { const r = await answer({ audio, lang: p.lang }, signal); if (r.heard) setHeard(r.heard); else setProblem("I didn't catch that. Tap to say it again."); })} />)}
    </div>
  </div>;
}
