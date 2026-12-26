import { useEffect, useState } from 'react';
import { speaks } from '../../shared/langs.ts';
import { MicButton, Problem, useMic } from '../components/Mic.tsx';
import { answer } from '../lib/api.ts';
import { beep, hush, keepAwake, playFile, ring } from '../lib/audio.ts';
import type { Progress, Run } from '../lib/rules.ts';
import { t, tr } from '../lib/words.ts';

const LEAD = 15; // seconds to put the phone down

/** One tap opens this screen. After that nothing has to be touched: it starts by itself, and it rings at the end. */
export function Focus({ p, run, onStart, onDone, onStop, onLeave }: { p: Progress; run: Run; onStart: () => void; onDone: () => void; onStop: () => void; onLeave: () => void }) {
  const [now, setNow] = useState(Date.now()), [startAt] = useState(() => Date.now() + LEAD * 1000), [heard, setHeard] = useState(''), [typed, setTyped] = useState('');
  const { mic, problem, setProblem, signal, record } = useMic();
  const ends = p.timer?.ends ?? 0, running = ends > 0;
  const lead = Math.max(0, Math.ceil((startAt - now) / 1000)), left = Math.max(0, Math.ceil((ends - now) / 1000)), over = running && left === 0;
  const calling = over && mic === 'ready' && !heard && !typed && !problem;
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  useEffect(keepAwake, []);
  useEffect(() => { if (!running) void playFile(`${speaks(p.lang) ? p.lang : 'en'}-plan-phone`); return hush; }, []);
  useEffect(() => { if (running) return; if (lead === 0) { beep(2); onStart(); } else if (lead <= 3) beep(); }, [lead, running]);
  useEffect(() => calling ? ring() : undefined, [calling]);
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return <div className="screen">
    <div className="bar"><h1 className="title">{tr(run.name || 'Focus')}</h1>{!over && <button className="btn btn--text" onClick={onStop}>{running ? t('Give up') : t('Cancel')}</button>}</div>
    {over ? <div className="stack-3 push"><h2 className="head">{t('Time. {n} minutes done.', { n: run.amount })}</h2><p className="quiet">{t('What did you do or learn? Saying it helps you remember, but you can skip it.')}</p>
      {heard ? <div className="window" role="status"><h3 className="title">{t('Noted')}</h3><p dir="auto">{heard}</p></div>
        : <label className="field">{t('One sentence (optional)')}<textarea rows={2} maxLength={600} dir="auto" value={typed} onChange={e => setTyped(e.target.value)} /></label>}</div>
      : running ? <div className="middle"><p className="count count--time" role="timer">{clock}</p><p className="title">{t('Focus until it rings')}</p></div>
      : <div className="middle stack-3"><h2 className="head">{t('Put your phone down, out of reach')}</h2><p className="count" role="timer">{lead}</p><p className="title">{t('{n} minutes will start by itself', { n: run.amount })}</p></div>}
    <div className="screen__foot"><Problem text={problem} />
      {!running && <button className="btn btn--soft wide" onClick={onStart}>{t("I'm ready, start now")}</button>}
      {running && !over && <><p className="quiet center">{t("You don't have to touch anything. Keep this page open and it rings when time is up.")}</p><button className="btn btn--text" onClick={onLeave}>{t('Leave it running')}</button></>}
      {over && <>{!heard && !typed.trim() && <MicButton mic={mic} ready={t('Tap to say it')} onClick={() => void record(async audio => { const r = await answer({ audio, lang: p.lang }, signal); if (r.heard) setHeard(r.heard); else setProblem(t("I didn't catch that. Tap to say it again.")); })} />}
        <button className="btn btn--main" onClick={onDone}>{t('Finish quest')}</button></>}
    </div>
  </div>;
}
