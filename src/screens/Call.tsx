import { useEffect, useRef, useState } from 'react';
import { PHRASES } from '../../shared/phrases.ts';
import type { Lang } from '../../shared/types.ts';
import { Kolam } from '../components/Kolam.tsx';
import { errorText, MicButton, Problem, useMic } from '../components/Mic.tsx';
import { callTurn } from '../lib/api.ts';
import { ring, say } from '../lib/audio.ts';
import { subject, type Progress } from '../lib/rules.ts';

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
    const r = await callTurn({ audio, topic: subject(p).slice(0, 80), goals: p.goals.join(','), blocker: p.blocker, mistake: mistake?.misses ? mistake.meaning || mistake.question : '', level: String(p.level), soFar: log.current.join('\n').slice(-2400), lang: p.lang }, signal);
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
