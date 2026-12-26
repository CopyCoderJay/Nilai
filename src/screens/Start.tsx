import { useEffect, useState } from 'react';
import { speaks } from '../../shared/langs.ts';
import { PHRASES } from '../../shared/phrases.ts';
import { questName } from '../../shared/quests.ts';
import type { Blocker, Goal, Lang } from '../../shared/types.ts';
import { Kolam } from '../components/Kolam.tsx';
import { LangSelect } from '../components/LangSelect.tsx';
import { hush, playFile } from '../lib/audio.ts';
import { begin, BLOCKERS, DETAILS, GOALS, type Answers } from '../lib/plans.ts';
import { items, MOST_SUBJECTS, setCards, today, type Minutes, type Progress } from '../lib/rules.ts';
import { t, tr } from '../lib/words.ts';

const MOST = 3;
/** What they want, one page for each thing they picked, then what stops them. Every answer changes the plan, and going back keeps them all. */
export function Ask({ lang, onDone, onBack }: { lang: Lang; onDone: (a: Answers) => void; onBack: () => void }) {
  const [at, setAt] = useState(0), [goals, setGoals] = useState<Goal[]>([]), [topics, setTopics] = useState<Partial<Record<Goal, string[]>>>({}), [exam, setExam] = useState('');
  const [picked, setPicked] = useState<string[]>([]), [own, setOwn] = useState('');
  const chosen = (Object.keys(GOALS) as Goal[]).filter(k => goals.includes(k)), goal = chosen[at - 1] as Goal | undefined, d = goal && DETAILS[goal], last = at > chosen.length && at > 0;
  const flip = <T,>(all: T[], x: T) => all.includes(x) ? all.filter(y => y !== x) : [...all, x];
  const typed = goal && topics[goal] || [''], type = (all: string[]) => setTopics({ ...topics, [goal!]: all.length ? all : [''] });
  const subjects = chosen.flatMap(k => (topics[k] ?? []).map(t => t.trim()).filter(t => t.length > 1).map(topic => ({ topic, exam: k === 'exam' ? exam : '' }))).filter((s, i, all) => all.findIndex(x => x.topic === s.topic) === i).slice(0, MOST_SUBJECTS);
  const quests = chosen.flatMap(k => { const x = DETAILS[k], mine = own.trim(); return !('picks' in x) ? [] : [...x.picks.filter(y => picked.includes(y.label)).map(y => y.quest), ...(x.own && mine ? [{ kind: 'do' as const, name: mine, move: 'squats' as const, amount: 0, daily: true }] : [])]; });
  const choice = (label: string, hint: string, on: boolean, tap: () => void) => <button type="button" className="choice" key={label} aria-pressed={on} onClick={tap}><span className="title">{label}</span><span className="quiet">{hint}</span></button>;
  const title = last ? chosen.length === 1 ? t(DETAILS[chosen[0]].blocker) : t('What usually stops you?') : d ? t(d.ask) : t('What do you want help with?');
  const why = last ? t('This decides what comes first each day.') : d ? t(d.why) : t('Pick everything that fits. You can change it any time.');
  const go = (e: { preventDefault: () => void }) => { e.preventDefault(); setAt(at + 1); };
  return <div className="screen">
    <div className="bar"><p className="quiet">{t('Question {n} of {of}', { n: at + 1, of: Math.max(chosen.length, 1) + 2 })}</p><button className="btn btn--text" onClick={() => at ? setAt(at - 1) : onBack()}>{t('Back')}</button></div>
    <div className="stack-3 push" key={at}>
      <Heading>{title}</Heading><p className="quiet">{why}</p>
      {last ? <div className="choices">{(Object.keys(BLOCKERS) as Blocker[]).filter(k => subjects.length || k !== 'forget').map(k => <button key={k} className="choice" onClick={() => onDone({ lang, goals: chosen, blocker: k, subjects, quests })}><span className="title">{t((!subjects.length && BLOCKERS[k].fit) || BLOCKERS[k].label)}</span></button>)}</div>
        : !d ? <form className="stack-3" onSubmit={go}><div className="choices">{(Object.keys(GOALS) as Goal[]).map(k => choice(t(GOALS[k].label), t(GOALS[k].hint), goals.includes(k), () => setGoals(all => flip(all, k))))}</div><button className="btn btn--main" disabled={!goals.length}>{t('Continue')}</button></form>
        : 'picks' in d ? <form className="stack-3" onSubmit={go}>
            <div className="choices">{d.picks.map(x => choice(t(x.label), x.quest.kind === 'body' ? questName(x.quest, tr) : tr(x.hint), picked.includes(x.label), () => setPicked(all => flip(all, x.label))))}</div>
            {d.own && <label className="field">{t('Something else')}<input maxLength={60} dir="auto" placeholder={t(d.own)} value={own} onChange={e => setOwn(e.target.value)} /></label>}
            <button className="btn btn--main" disabled={!d.picks.some(x => picked.includes(x.label)) && !(d.own && own.trim())}>{t('Continue')}</button></form>
        : <form className="stack-3" onSubmit={go}>
            {typed.map((topic, i) => <label className="field" key={i}>{i ? t('Another one') : t('Type it')}<input required={!i} minLength={2} maxLength={60} dir="auto" placeholder={t(d.hint)} value={topic} onChange={e => type(typed.map((x, k) => k === i ? e.target.value : x))} /></label>)}
            {typed.length < MOST && <button type="button" className="btn btn--text fit" onClick={() => type([...typed, ''])}>{t('Add another')}</button>}
            <div className="chips">{d.examples.map(x => <button type="button" key={x} className="chip" aria-pressed={typed.includes(x)} disabled={!typed.includes(x) && typed.length >= MOST && !typed.includes('')} onClick={() => type(typed.includes(x) ? typed.filter(t => t !== x) : typed.includes('') ? typed.with(typed.indexOf(''), x) : [...typed, x])}>{x}</button>)}</div>
            {goal === 'exam' && <label className="field">{t('Exam date (optional)')}<input type="date" min={today()} value={exam} onChange={e => setExam(e.target.value)} /></label>}
            <button className="btn btn--main">{t('Continue')}</button>
            <button type="button" className="btn btn--text" onClick={() => { type([]); setAt(at + 1); }}>{t("I'll add it later")}</button></form>}
    </div>
  </div>;
}
/** Takes focus when it appears, so screen readers and keyboards follow the change of question. */
const Heading = ({ children }: { children: string }) => <h1 className="head" tabIndex={-1} ref={e => { e?.focus({ preventScroll: true }); }}>{children}</h1>;

export function PlanReady({ a, onStart }: { a: Answers; onStart: (p: Progress) => void }) {
  const [minutes, setMinutes] = useState<Minutes>(25), [callTime, setCallTime] = useState('19:00');
  const p = begin(a, minutes, callTime), studies = a.goals.includes('exam') || a.goals.includes('skill');
  // The real questions are written after this screen, so blank ones stand in for them here.
  const blank = Array(10).fill({ question: '', meaning: '', answer: '', source: '' }), list = items(p.subjects.reduce((x, s) => setCards(x, s.id, blank), p));
  useEffect(() => { void playFile(`${speaks(a.lang) ? a.lang : 'en'}-plan-${a.blocker}`); return hush; }, []);
  return <form className="screen screen--dawn" onSubmit={e => { e.preventDefault(); onStart(p); }}>
    <div className="window push"><h1 className="head">{t('Your daily plan')}</h1><p className="gain" lang={a.lang} dir="auto">{PHRASES[a.lang][a.blocker]}</p>
      <ol className="quests">{list.map(x => <li key={x.id} className="quest"><span className="label" dir="auto">{x.name}</span></li>)}</ol>
      <p className="quiet">{a.blocker === 'start' && list.length < 2 ? t('Just this one.') : t(BLOCKERS[a.blocker].change)} {t('You can change all of this later.')}</p></div>
    <div className="two push">{studies && <label className="field">{t('Study time each day')}<select value={minutes} onChange={e => setMinutes(Number(e.target.value) as Minutes)}>{[10, 25, 45].map(m => <option key={m} value={m}>{t('{n} minutes', { n: m })}</option>)}</select></label>}
      <label className="field">{t('Nilai calls you at')}<input type="time" required min="06:00" max="21:59" value={callTime} onChange={e => setCallTime(e.target.value)} /></label></div>
    <div className="screen__foot"><button className="btn btn--main">{t('Start')}</button></div>
  </form>;
}

export function Awaken({ lang, onLang, onAccept }: { lang: Lang; onLang: (l: Lang) => void; onAccept: () => void }) {
  return <div className="screen screen--dawn split">
  <div className="face"><Kolam done={1} size={360} speaking label={t('The System is awake')} /></div>
  <div className="window"><h1 className="head">{t('The System has found you.')}</h1><p>{t('It will call you, test you on what you study and count every rep.')}</p><p>{t('It will not let you skip quietly.')}</p><p className="gain">{t('Do you accept?')}</p></div>
  <label className="field push">{t('How should Nilai speak?')}<LangSelect value={lang} onChange={onLang} /></label>
  <div className="screen__foot"><button className="btn btn--main" onClick={onAccept}>{t('I accept')}</button><p className="center">{t('Nilai is an AI. Sarvam processes your voice, notes and photos.')}</p></div></div>;
}
