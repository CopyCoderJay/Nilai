import { useEffect, useState } from 'react';
import type { Mark } from '../../shared/types.ts';
import { errorText, MicButton, Problem, useMic } from '../components/Mic.tsx';
import { answer } from '../lib/api.ts';
import { hush, say, warm } from '../lib/audio.ts';
import { bossHealth, bossWon, joinTries, type Card, type Progress } from '../lib/rules.ts';
import { t } from '../lib/words.ts';

export type QuizMode = 'recall' | 'extra' | 'boss' | 'recovery';
export function Quiz({ cards, mode, p, onMark, onDone, onStop }: { cards: Card[]; mode: QuizMode; p: Pick<Progress, 'lang' | 'subjects'>; onMark: (original: Card, mark: Mark) => void; onDone: (marks: Mark[]) => void; onStop: () => void }) {
  const [list] = useState(cards), [i, setI] = useState(0), [marks, setMarks] = useState<Mark[]>([]);
  const [result, setResult] = useState<{ heard: string; mark: Mark; missing: string } | null>(null), [typed, setTyped] = useState<string | null>(null);
  const [half, setHalf] = useState(''), [struck, setStruck] = useState(false); // a boss answer that is half right gets one more try
  const { mic, problem, setProblem, signal, work, record } = useMic();
  const card = list[i], from = p.subjects.find(s => s.id === card.of), last = i === list.length - 1, boss = mode === 'boss' ? bossHealth(marks, list.length) : null;
  const read = () => { say(card.question, p.lang, signal, card.meaning).catch(e => { if (!signal.aborted) setProblem(`${t("The voice isn't working, but you can still answer.")} ${errorText(e)}`); }); };
  useEffect(() => { read(); if (!last) warm(list[i + 1].question, p.lang, signal, list[i + 1].meaning); }, [i]);

  const mark = async (given: { audio: Blob } | { text: string }) => {
    if (half) {
      const more = 'text' in given ? given.text : (await answer({ ...given, lang: p.lang }, signal)).heard;
      if (!more) return setProblem(t("I didn't catch that. Tap to say it again, or type it."));
      given = { text: joinTries(half, more) };
    }
    const r = await answer({ ...given, question: card, lang: p.lang }, signal);
    if (!r.heard || !r.mark) return setProblem(t("I didn't catch that. Tap to say it again, or type it."));
    const again = boss !== null && r.mark === 'partly' && !struck; // what was missing stays hidden until the second try
    setResult(again ? null : { heard: r.heard, mark: r.mark, missing: r.missing ?? '' }); setHalf(again ? r.heard : ''); setTyped(null);
    if (again) setStruck(true);
    setMarks(m => Object.assign([...m], { [i]: r.mark }));
    onMark(card, r.mark); // always from the original card, so a corrected answer replaces the first mark
  };
  const next = () => { hush(); if (last) return onDone(marks); setI(i + 1); setResult(null); setStruck(false); setTyped(null); setProblem(''); };

  return <div className="screen">
    <div className="bar"><h1 className="title">{t(mode === 'boss' ? 'Boss, round {n} of {of}' : mode === 'recovery' ? 'Recovery, question {n} of {of}' : 'Question {n} of {of}', { n: i + 1, of: list.length })}</h1><button className="btn btn--text" onClick={onStop}>{t('Stop')}</button></div>
    {boss && <div className="stack-1 health"><div className="bar-track" role="progressbar" aria-label={t('Boss health')} aria-valuemin={0} aria-valuemax={boss.full} aria-valuenow={boss.left}><div className="bar-fill" style={{ transform: `scaleX(${boss.left / boss.full})` }} /></div>
      <p className="quiet" aria-live="polite">{boss.left ? `${t('Boss health')}: ${t('{n} of {of}', { n: boss.left, of: boss.full })}` : t('The boss is down. Finish the round.')}</p></div>}
    <div className="stack-3 push">{p.subjects.length > 1 && from && <p className="quiet" dir="auto">{from.topic}</p>}<h2 className="voice" lang={p.lang} dir="auto">{card.question}</h2>{p.lang !== 'en' && card.meaning !== card.question && card.meaning && <p className="quiet">{card.meaning}</p>}
      {!result && <button className="btn btn--soft fit" onClick={read}>{t('Hear it again')}</button>}</div>
    {result && typed === null && <div className="stack-3 push">
      <div><p className="quiet">{t('You said')}</p><p className="label" dir="auto">{result.heard}</p></div>
      <div className="window" role="status"><h3 className="title">{{ right: t('Right'), partly: t('Partly right'), wrong: t('Not yet') }[result.mark]}</h3>
        {result.missing && <p lang={p.lang} dir="auto">{result.missing}</p>}
        {result.mark !== 'right' && <p className="quiet">{from?.ai ? t('From the notes Nilai wrote') : t('From your notes')}: {card.source}</p>}
        <p className={result.mark === 'right' ? 'gain' : 'quiet'}>{result.mark === 'right' ? t('You will see this again in a few days.') : t('This one comes back tomorrow.')}</p></div>
    </div>}
    {half && typed === null && <div className="stack-3 push">
      <div><p className="quiet">{t('You said')}</p><p className="label" dir="auto">{half}</p></div>
      <div className="window" role="status"><h3 className="title">{t('Half a hit')}</h3><p>{t('What did you leave out?')}</p></div>
    </div>}
    {typed !== null && <form className="stack-3 push" onSubmit={e => { e.preventDefault(); void work(() => mark({ text: typed })); }}>
      <label className="field">{half ? t('What you left out') : t('Your answer')}<textarea rows={3} maxLength={600} dir="auto" required autoFocus value={typed} onChange={e => setTyped(e.target.value)} /></label>
      <button className="btn btn--main" disabled={mic === 'thinking' || !typed.trim()}>{mic === 'thinking' ? t('Marking') : t('Mark this answer')}</button>
      <button type="button" className="btn btn--text" onClick={() => setTyped(null)}>{t('Cancel')}</button></form>}
    <div className="screen__foot"><Problem text={problem} />
      {typed === null && (result
        ? <><button className="btn btn--main" onClick={next}>{last ? t('Finish') : t('Next question')}</button><button className="btn btn--text" onClick={() => setTyped(result.heard)}>{t("That's not what I said")}</button></>
        : <><MicButton mic={mic} ready={half ? t('Tap to add the rest') : t('Tap to answer')} onClick={() => void record(audio => mark({ audio }))} />{mic === 'ready' && <button className="btn btn--text" onClick={() => { hush(); setTyped(''); }}>{t('Type instead')}</button>}</>)}
    </div>
  </div>;
}

export function BossResult({ marks, onDone }: { marks: Mark[]; onDone: () => void }) {
  const right = marks.filter(m => m === 'right').length, won = bossWon(marks);
  return <div className="screen"><div className="window push" role="status"><h1 className="head">{won ? t('Boss beaten') : t('The boss still stands')}</h1><p>{t('{n} of {of} right.', { n: right, of: marks.length })}</p>
    <p className={won ? 'gain' : 'quiet'}>{won ? t('50 XP, Memory +2') : t('You need {n}. The ones you missed come back tomorrow.', { n: Math.ceil(marks.length * 0.8) })}</p></div>
    <div className="screen__foot"><button className="btn btn--main" onClick={onDone}>{won ? t('Take the reward') : t('Back to today')}</button></div></div>;
}
