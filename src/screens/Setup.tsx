import { useState } from 'react';
import { MOVES } from '../../shared/quests.ts';
import type { Blocker, Goal, Move } from '../../shared/types.ts';
import { LangSelect } from '../components/LangSelect.tsx';
import { BLOCKERS, GOALS } from '../lib/plans.ts';
import * as r from '../lib/rules.ts';

/** Everything about the day. Subjects have their own page. */
export function Setup({ p, onSave, onCancel }: { p: r.Progress; onSave: (p: r.Progress) => void; onCancel: () => void }) {
  const [f, setF] = useState({ lang: p.lang, goals: p.goals, blocker: p.blocker, minutes: p.minutes, move: p.move, callTime: p.callTime });
  const newLang = f.lang !== p.lang && p.subjects.length > 0;
  const save = () => onSave({ ...p, ...f, subjects: newLang ? p.subjects.map(s => ({ ...s, remake: true })) : p.subjects, callAt: f.callTime === p.callTime ? p.callAt : r.firstCall(f.callTime, new Date()) });
  return <form className="screen" onSubmit={e => { e.preventDefault(); save(); }}>
    <div className="bar"><h1 className="title">My plan</h1><button type="button" className="btn btn--text" onClick={onCancel}>Cancel</button></div>
    <div className="stack-3">
      <fieldset className="chips"><legend className="label">What Nilai helps you with</legend>{(Object.keys(GOALS) as Goal[]).map(k => { const on = f.goals.includes(k); return <button type="button" key={k} className="chip" aria-pressed={on} disabled={on && f.goals.length === 1} onClick={() => setF({ ...f, goals: on ? f.goals.filter(g => g !== k) : [...f.goals, k] })}>{GOALS[k].label}</button>; })}</fieldset>
      <p className="quiet">Studying adds questions and focus time to your daily quest. Fitness adds an exercise. Your own daily quests always stay.</p>
      <div className="two">
        <label className="field">Study time each day<select value={f.minutes} onChange={e => setF({ ...f, minutes: Number(e.target.value) as r.Minutes })}>{[10, 25, 45].map(m => <option key={m} value={m}>{m} minutes</option>)}</select></label>
        <label className="field">Daily exercise<select value={f.move} onChange={e => setF({ ...f, move: e.target.value as Move })}>{(Object.keys(MOVES) as Move[]).map(m => <option key={m} value={m}>{MOVES[m].trains}: {MOVES[m].label}</option>)}</select></label>
        <label className="field">Daily call<input type="time" required min="06:00" max="21:59" value={f.callTime} onChange={e => setF({ ...f, callTime: e.target.value })} /></label>
        <label className="field">What usually stops you?<select required value={f.blocker} onChange={e => setF({ ...f, blocker: e.target.value as Blocker })}>{!f.blocker && <option value="">Choose one</option>}{(Object.keys(BLOCKERS) as Blocker[]).map(k => <option key={k} value={k}>{BLOCKERS[k].label}</option>)}</select></label>
      </div>
      <label className="field">How should Nilai speak?<LangSelect value={f.lang} onChange={lang => setF({ ...f, lang })} /></label>
      {newLang && <p className="quiet">Nilai writes your questions again in the new language.</p>}
    </div>
    <div className="screen__foot"><button className="btn btn--main">Save</button></div>
  </form>;
}
