import { useState } from 'react';
import { Kolam } from '../components/Kolam.tsx';
import * as r from '../lib/rules.ts';
import { t, tr } from '../lib/words.ts';

export function Status({ p, onSpend, onClose, onSetup, onTest, onErase }: { p: r.Progress; onSpend: (s: r.Stat) => void; onClose: () => void; onSetup: () => void; onTest: () => void; onErase: () => void }) {
  const full = r.need(p.level), [sure, setSure] = useState(false);
  return <div className="screen">
    <div className="bar"><h1 className="title">{t('Status')}</h1><button className="btn btn--text" onClick={onClose}>{t('Close')}</button></div>
    <div className="window">
      <div><h2 className="head">{t('Level {n}', { n: p.level })}</h2><p className="gain">{p.titles[0] ? tr(p.titles[0]) : t('System stage: {name}', { name: r.STAGES[r.stage(p.level)] })}</p></div>
      <div><div className="bar-track" role="progressbar" aria-label={t('Experience')} aria-valuemin={0} aria-valuemax={full} aria-valuenow={p.xp}><div className="bar-fill" style={{ transform: `scaleX(${p.xp / full})` }} /></div><p className="quiet">{t('{n} of {of} XP', { n: p.xp, of: full })}</p></div>
      <div className="stats">{(Object.keys(p.stats) as r.Stat[]).map(k => <div className="stat" key={k}><span className="label">{t(k)}</span><b>{p.stats[k]}</b><button className="add" hidden={!p.points} aria-label={t('Add a point to {name}', { name: t(k) })} onClick={() => onSpend(k)}>+</button></div>)}</div>
      <div className="window__foot"><span className="label" aria-live="polite">{p.points ? t('{points} to spend', { points: r.many(p.points, 'point') }) : t('No points to spend')}</span><span className="quiet">{t('{days} in a row', { days: r.many(p.streak, 'day') })}</span></div>
    </div>
    <p className="quiet push">{t("Nilai calls at {time} if this page is open. A closed web page can't ring.", { time: p.callTime })}</p>
    <div className="screen__foot"><button className="btn btn--soft wide" onClick={onTest}>{t('Try a test call')}</button><button className="btn btn--text" onClick={onSetup}>{t('Change my plan')}</button>
      {sure ? <div className="notice notice--problem wide" role="alert"><p>{t("This erases your level, streak, plan and notes. You can't undo it.")}</p><button className="btn btn--soft" onClick={onErase}>{t('Yes, start over')}</button><button className="btn btn--text" onClick={() => setSure(false)}>{t('Keep my progress')}</button></div>
        : <button className="btn btn--text" onClick={() => setSure(true)}>{t('Start over')}</button>}</div>
  </div>;
}

const VOICE = ['Short and exact.', 'It remembers your mistakes.', 'Warm, and it teases you a little.'] as const;
export function LevelUp({ p, onStatus, onClose }: { p: r.Progress; onStatus: () => void; onClose: () => void }) {
  const s = r.stage(p.level), grew = p.level === 5 || p.level === 10;
  return <div className="screen screen--dawn split">
  <div className="face"><Kolam radius={s + 1} done={[5, 13, 25][s]} size={360} speaking label={t('Your kolam has {n} loops', { n: [5, 13, 25][s] })} /></div>
  <div className="window"><h1 className="head">{t('Level {n}', { n: p.level })}</h1>{grew ? <><p className="gain">{t('Your System is now {name}', { name: r.STAGES[s] })}</p><p>{t(VOICE[s])}</p></> : <p>{t('You earned this one.')}</p>}{p.points > 0 && <p className="gain">{t('{points} to spend', { points: r.many(p.points, 'point') })}</p>}</div>
  <div className="screen__foot"><button className="btn btn--main" onClick={onStatus}>{t('See your status')}</button><button className="btn btn--text" onClick={onClose}>{t('Back to today')}</button></div></div>;
}
