import { useState } from 'react';
import { Kolam } from '../components/Kolam.tsx';
import * as r from '../lib/rules.ts';

export function Status({ p, onSpend, onClose, onSetup, onTest, onErase }: { p: r.Progress; onSpend: (s: r.Stat) => void; onClose: () => void; onSetup: () => void; onTest: () => void; onErase: () => void }) {
  const full = r.need(p.level), [sure, setSure] = useState(false);
  return <div className="screen">
    <div className="bar"><h1 className="title">Status</h1><button className="btn btn--text" onClick={onClose}>Close</button></div>
    <div className="window">
      <div><h2 className="head">Level {p.level}</h2><p className="gain">{p.titles[0] ?? `System stage: ${r.STAGES[r.stage(p.level)]}`}</p></div>
      <div><div className="bar-track" role="progressbar" aria-label="Experience" aria-valuemin={0} aria-valuemax={full} aria-valuenow={p.xp}><div className="bar-fill" style={{ transform: `scaleX(${p.xp / full})` }} /></div><p className="quiet">{p.xp} of {full} XP</p></div>
      <div className="stats">{(Object.keys(p.stats) as r.Stat[]).map(k => <div className="stat" key={k}><span className="label">{k}</span><b>{p.stats[k]}</b><button className="add" hidden={!p.points} aria-label={`Add a point to ${k}`} onClick={() => onSpend(k)}>+</button></div>)}</div>
      <div className="window__foot"><span className="label" aria-live="polite">{p.points ? `${r.many(p.points, 'point')} to spend` : 'No points to spend'}</span><span className="quiet">{r.many(p.streak, 'day')} in a row</span></div>
    </div>
    <p className="quiet push">Nilai calls at {p.callTime} if this page is open. A closed web page can't ring.</p>
    <div className="screen__foot"><button className="btn btn--soft wide" onClick={onTest}>Try a test call</button><button className="btn btn--text" onClick={onSetup}>Change my plan</button>
      {sure ? <div className="notice notice--problem wide" role="alert"><p>This erases your level, streak, plan and notes. You can't undo it.</p><button className="btn btn--soft" onClick={onErase}>Yes, start over</button><button className="btn btn--text" onClick={() => setSure(false)}>Keep my progress</button></div>
        : <button className="btn btn--text" onClick={() => setSure(true)}>Start over</button>}</div>
  </div>;
}

const VOICE = ['Short and exact.', 'It remembers your mistakes.', 'Warm, and it teases you a little.'];
export function LevelUp({ p, onStatus, onClose }: { p: r.Progress; onStatus: () => void; onClose: () => void }) {
  const s = r.stage(p.level), grew = p.level === 5 || p.level === 10;
  return <div className="screen screen--dawn split">
  <div className="face"><Kolam radius={s + 1} done={[5, 13, 25][s]} size={360} speaking label={`Your kolam has ${[5, 13, 25][s]} loops`} /></div>
  <div className="window"><h1 className="head">Level {p.level}</h1>{grew ? <><p className="gain">Your System is now {r.STAGES[s]}</p><p>{VOICE[s]}</p></> : <p>You earned this one.</p>}{p.points > 0 && <p className="gain">{r.many(p.points, 'point')} to spend</p>}</div>
  <div className="screen__foot"><button className="btn btn--main" onClick={onStatus}>See your status</button><button className="btn btn--text" onClick={onClose}>Back to today</button></div></div>;
}
