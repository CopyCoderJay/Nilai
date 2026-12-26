import { useState } from 'react';
import { MOVES } from '../../shared/quests.ts';
import type { Blocker, Goal, Move } from '../../shared/types.ts';
import { LangSelect } from '../components/LangSelect.tsx';
import { BLOCKERS, GOALS } from '../lib/plans.ts';
import * as r from '../lib/rules.ts';
import { t, tr } from '../lib/words.ts';

/** Everything about the day. Subjects have their own page. */
export function Setup({ p, onSave, onCancel }: { p: r.Progress; onSave: (p: r.Progress) => void; onCancel: () => void }) {
  const [f, setF] = useState({ lang: p.lang, goals: p.goals, blocker: p.blocker, minutes: p.minutes, move: p.move, callTime: p.callTime });
  const newLang = f.lang !== p.lang && p.subjects.length > 0;
  const save = () => onSave({ ...p, ...f, subjects: newLang ? p.subjects.map(s => ({ ...s, remake: true })) : p.subjects, callAt: f.callTime === p.callTime ? p.callAt : r.firstCall(f.callTime, new Date()) });
  return <form className="screen" onSubmit={e => { e.preventDefault(); save(); }}>
    <div className="bar"><h1 className="title">{t('My plan')}</h1><button type="button" className="btn btn--text" onClick={onCancel}>{t('Cancel')}</button></div>
    <div className="stack-3">
      <fieldset className="chips"><legend className="label">{t('What Nilai helps you with')}</legend>{(Object.keys(GOALS) as Goal[]).map(k => { const on = f.goals.includes(k); return <button type="button" key={k} className="chip" aria-pressed={on} disabled={on && f.goals.length === 1} onClick={() => setF({ ...f, goals: on ? f.goals.filter(g => g !== k) : [...f.goals, k] })}>{t(GOALS[k].label)}</button>; })}</fieldset>
      <p className="quiet">{t('Studying adds questions and focus time to your daily quest. Fitness adds an exercise. Your own daily quests always stay.')}</p>
      <div className="two">
        <label className="field">{t('Study time each day')}<select value={f.minutes} onChange={e => setF({ ...f, minutes: Number(e.target.value) as r.Minutes })}>{[10, 25, 45].map(m => <option key={m} value={m}>{t('{n} minutes', { n: m })}</option>)}</select></label>
        <label className="field">{t('Daily exercise')}<select value={f.move} onChange={e => setF({ ...f, move: e.target.value as Move })}>{(Object.keys(MOVES) as Move[]).map(m => <option key={m} value={m}>{tr(MOVES[m].trains)}: {tr(MOVES[m].label)}</option>)}</select></label>
        <label className="field">{t('Daily call')}<input type="time" required min="06:00" max="21:59" value={f.callTime} onChange={e => setF({ ...f, callTime: e.target.value })} /></label>
        <label className="field">{t('What usually stops you?')}<select required value={f.blocker} onChange={e => setF({ ...f, blocker: e.target.value as Blocker })}>{!f.blocker && <option value="">{t('Choose one')}</option>}{(Object.keys(BLOCKERS) as Blocker[]).map(k => <option key={k} value={k}>{t(BLOCKERS[k].label)}</option>)}</select></label>
      </div>
      <label className="field">{t('How should Nilai speak?')}<LangSelect value={f.lang} onChange={lang => setF({ ...f, lang })} /></label>
      {newLang && <p className="quiet">{t('Nilai writes your questions again in the new language.')}</p>}
    </div>
    <div className="screen__foot"><button className="btn btn--main">{t('Save')}</button></div>
  </form>;
}
