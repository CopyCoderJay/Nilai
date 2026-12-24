import { useEffect, useState } from 'react';
import type { Blocker, Goal, Lang } from '../worker/prompts.ts';
import { speaks } from '../worker/langs.ts';
import { PHRASES } from '../worker/phrases.ts';
import { BLOCKERS, GOALS } from './plans.ts';
import { questsFor, reps, size, type Minutes, type Quest } from './rules.ts';
import { hush, playFile } from './voice.ts';

export interface Answers { lang: Lang; goal: Goal; blocker: Blocker; minutes: Minutes }
const TIMES: Minutes[] = [10, 25, 45];

/** Three taps. Each question says why it is asked, and each answer changes the plan. */
export function Ask({ lang, onDone, onBack }: { lang: Lang; onDone: (a: Answers) => void; onBack: () => void }) {
  const [goal, setGoal] = useState<Goal | null>(null), [blocker, setBlocker] = useState<Blocker | null>(null);
  const step = !goal ? 1 : !blocker ? 2 : 3;
  const back = () => step === 3 ? setBlocker(null) : step === 2 ? setGoal(null) : onBack();
  const [question, why] = [
    ['What do you want to level up?', 'This decides which quests you get.'],
    ['What usually stops you?', 'This decides what comes first.'],
    ['How much time do you have on a normal day?', 'This decides how big your quests are. Pick a bad day, not your best one.']
  ][step - 1];
  const choices: { key: string; label: string; hint?: string; pick: () => void }[] =
    !goal ? (Object.keys(GOALS) as Goal[]).map(k => ({ key: k, ...GOALS[k], pick: () => setGoal(k) }))
    : !blocker ? (Object.keys(BLOCKERS) as Blocker[]).filter(k => goal !== 'fitness' || k !== 'forget').map(k => ({ key: k, label: BLOCKERS[k].label, pick: () => setBlocker(k) }))
    : TIMES.map(m => ({ key: String(m), label: `${m} minutes`, pick: () => onDone({ lang, goal, blocker, minutes: m }) }));
  return <div className="screen">
    <div className="bar"><p className="quiet">Question {step} of 3</p><button className="btn btn--text" onClick={back}>Back</button></div>
    <div className="stack-3 push" key={step}>
      <Heading>{question}</Heading><p className="quiet">{why}</p>
      <div className="choices">{choices.map(c => <button className="choice" key={c.key} onClick={c.pick}><span className="title">{c.label}</span>{c.hint && <span className="quiet">{c.hint}</span>}</button>)}</div>
    </div>
  </div>;
}
/** Takes focus when it appears, so screen readers and keyboards follow the change of question. */
const Heading = ({ children }: { children: string }) => <h1 className="head" tabIndex={-1} ref={e => { e?.focus({ preventScroll: true }); }}>{children}</h1>;

export function PlanReady({ a, onTry, onSkip }: { a: Answers; onTry: () => void; onSkip: () => void }) {
  const { questions, focus } = size(a), b = BLOCKERS[a.blocker];
  const names: Record<Quest, string> = { recall: `${questions} questions, out loud`, focus: `${focus} minutes of focus`, body: `${reps(1)} squats, counted for you` };
  useEffect(() => { void playFile(`${speaks(a.lang) ? a.lang : 'en'}-plan-${a.blocker}`); return hush; }, []);
  return <div className="screen screen--dawn">
    <div className="window push"><h1 className="head">Your daily plan</h1><p className="gain" lang={a.lang} dir="auto">{PHRASES[a.lang][a.blocker]}</p>
      <ol className="quests">{questsFor({ ...a, cards: a.goal === 'fitness' ? [] : [1] }).map(q => <li key={q} className="quest"><span className="label">{names[q]}</span></li>)}</ol>
      <p className="quiet">{b.change} It fits in {a.minutes} minutes.</p></div>
    <div className="screen__foot"><button className="btn btn--main" onClick={onTry}>{a.goal === 'fitness' ? 'Try 5 squats now' : 'Try one question now'}</button><button className="btn btn--text" onClick={onSkip}>Skip the try</button></div>
  </div>;
}
