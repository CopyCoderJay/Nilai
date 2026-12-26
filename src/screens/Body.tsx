import { useEffect, useState } from 'react';
import { speaks } from '../../shared/langs.ts';
import { MOVES, moveName } from '../../shared/quests.ts';
import type { Lang, Move } from '../../shared/types.ts';
import { beep, hush, keepAwake, playFile, warmFiles } from '../lib/audio.ts';
import { t, tr } from '../lib/words.ts';

const LEAD = 7;

/** Counts by itself after a short countdown, so both hands are free. */
export function Body({ move, target, lang, onDone, onStop }: { move: Move; target: number; lang: Lang; onDone: () => void; onStop: () => void }) {
  const [n, setN] = useState(-LEAD), [going, setGoing] = useState(true); // below zero is the countdown
  const voice = speaks(lang) ? lang : 'en', plank = move === 'plank', ready = n < 0, end = n >= target;
  useEffect(() => { warmFiles(Array.from({ length: target }, (_, i) => `${voice}-${i + 1}`)); return hush; }, []);
  useEffect(keepAwake, []);
  useEffect(() => {
    if (!going || end) return;
    const id = setTimeout(() => {
      const next = n + 1;
      setN(next);
      if (next <= 0) { if (next > -4) beep(next ? 1 : 2); }
      else if (!plank || next % 5 === 0 || next === target) void playFile(`${voice}-${next}`);
    }, ready ? 1000 : MOVES[move].pace);
    return () => clearTimeout(id);
  }, [going, n, end]);
  return <div className="screen">
    <div className="bar"><h1 className="title">{moveName(move, target, tr)}</h1><button className="btn btn--text" onClick={onStop}>{t('Stop')}</button></div>
    <div className="middle stack-3">{ready && <h2 className="head">{t('Put your phone down and get ready')}</h2>}
      <p className="count" role="timer" aria-label={ready ? t('Starts in {n}', { n: -n }) : t('{n} of {of}', { n, of: target })}>{Math.abs(n)}</p>
      <p className="title">{end ? (plank ? t('{n} seconds held', { n: target }) : t('All {n} done', { n: target })) : ready ? t('Starts by itself') : t(plank ? 'of {n} seconds' : 'of {n}', { n: target })}</p></div>
    <p className="quiet center">{end ? t('Sit down and breathe for a minute.') : plank ? t('Keep breathing. Stop if anything hurts.') : t('Go at the pace of the voice. Stop if anything hurts.')}</p>
    <div className="screen__foot">{end ? <button className="btn btn--main" onClick={onDone}>{t('Finish quest')}</button> : <button className="btn btn--soft wide" onClick={() => setGoing(!going)}>{going ? t('Pause') : t('Carry on')}</button>}</div>
  </div>;
}
