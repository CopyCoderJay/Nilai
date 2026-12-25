import { useEffect, useRef, useState } from 'react';
import { isLang, LANGS, speaks } from '../worker/langs.ts';
import type { Blocker, Goal, Lang, Mark } from '../worker/prompts.ts';
import { Chat, type ChatState } from './Chat.tsx';
import { Kolam } from './Kolam.tsx';
import { BLOCKERS, GOALS, SAMPLE_TOPIC, sampleQuestions } from './plans.ts';
import * as r from './rules.ts';
import { Body, BossResult, Call, Focus, Quiz, type QuizMode } from './Talk.tsx';
import { Ask, PlanReady, type Answers } from './Start.tsx';
import { makeQuestions, readPhoto, wake } from './voice.ts';

type Screen = 'chat' | 'awaken' | 'ask' | 'plan' | 'try' | 'setup' | 'today' | 'call' | 'quiz' | 'bossResult' | 'body' | 'focus' | 'status' | 'level';
const KEY = 'nilai';
const today = () => r.dateOf(new Date());
const STAGES = ['Kural', 'Arivu', 'Thunai'], VOICE = ['Short and exact.', 'It remembers your mistakes.', 'Warm, and it teases you a little.'];
const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Starts in the browser's own Indian language when it has one. */
const guess = (): Lang => (navigator.languages ?? []).map(l => l.split('-')[0].replace(/^or$/, 'od')).find((l): l is Lang => isLang(l) && l !== 'en') ?? 'ta';

function load(): r.Progress {
  const blank = { ...r.fresh(today()), lang: guess() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved?.cards && saved?.day ? r.roll(r.adopt({ ...blank, ...saved }), today()) : blank;
  } catch { return blank; }
}

export function App() {
  const [p, setP] = useState(load), [now, setNow] = useState(() => new Date()), [saved, setSaved] = useState(true);
  const [screen, setScreen] = useState<Screen>(() => p.goal ? 'today' : 'awaken');
  const [mode, setMode] = useState<QuizMode>('recall'), [marks, setMarks] = useState<Mark[]>([]), [test, setTest] = useState(false);
  const [lang, setLang] = useState<Lang>(p.lang), [answers, setAnswers] = useState<Answers | null>(null);
  const [chat, setChat] = useState<ChatState>({ log: [], draft: '' });
  const level = useRef(p.level);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); setSaved(true); } catch { setSaved(false); } }, [p]);
  useEffect(() => { const id = setInterval(() => { setNow(new Date()); setP(x => r.roll(x, today())); }, 5000); return () => clearInterval(id); }, []);
  useEffect(() => { document.addEventListener('pointerdown', wake); return () => document.removeEventListener('pointerdown', wake); }, []);
  const free = screen === 'today' || screen === 'status' || screen === 'chat';
  useEffect(() => { if (free && r.shouldRing(p, now)) { setTest(false); setScreen('call'); } }, [free, p, now]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  const home = () => setScreen('today');
  /** Applies a reward, then shows the level up screen if a level was passed. */
  const reward = (change: (x: r.Progress) => r.Progress) => {
    const next = change(p); setP(next);
    if (next.level > level.current) setScreen('level'); else home();
    level.current = next.level;
  };
  const quiz = (m: QuizMode) => { setMode(m); setScreen('quiz'); };
  const start = (q: r.Quest | undefined) => q === 'recall' ? quiz('recall') : setScreen(q ?? 'today');

  const page = () => { switch (screen) {
    case 'awaken': return <div className="screen screen--dawn split">
      <div className="face"><Kolam done={1} size={360} speaking label="The System is awake" /></div>
      <div className="window"><h1 className="head">The System has found you.</h1><p>It will call you to study, test you on your own notes and count every rep.</p><p>It will not let you skip quietly.</p><p className="gain">Do you accept?</p></div>
      <label className="field push">How should Nilai speak?<LangSelect value={lang} onChange={setLang} /></label>
      <div className="screen__foot"><button className="btn btn--main" onClick={() => setScreen('ask')}>I accept</button><p className="center">Nilai is an AI. Sarvam processes your voice, notes and photos.</p></div></div>;
    case 'ask': return <Ask lang={lang} onBack={() => setScreen('awaken')} onDone={a => { setAnswers(a); setScreen('plan'); }} />;
    case 'plan': return <PlanReady a={answers!} onTry={() => setScreen('try')} onSkip={() => setScreen('setup')} />;
    case 'try': { const next = () => setScreen('setup'); return answers!.goal === 'fitness'
      ? <Body target={5} lang={lang} onStop={next} onDone={next} trial />
      : <Quiz mode="try" p={{ lang }} cards={r.toCards(sampleQuestions(lang).slice(0, 1), today())} onMark={() => {}} onStop={next} onDone={next} />; }
    case 'setup': return <Setup p={p.goal ? p : { ...p, ...answers }} first={!p.goal} onSave={x => { setP(x); home(); }} onCancel={p.goal ? () => setScreen('status') : undefined} />;
    case 'call': return <Call p={p} test={test} onEnd={(how, answered) => {
      // The reward comes once the call is settled, so "later" cannot earn it again.
      if (!test) setP(x => how === 'later' ? r.snooze(x, Date.now()) : { ...(answered ? r.answerCall(x) : x), callAt: -1 });
      start(how === 'start' ? r.nextQuest(p) : undefined);
    }} />;
    case 'quiz': return <Quiz mode={mode} p={p} cards={mode === 'boss' ? r.weakest(p.cards, 5) : mode === 'recovery' ? r.weakest(p.cards, 3) : r.daily(p.cards, r.size(p).questions)}
      onMark={(card, mark) => setP(x => ({ ...x, cards: x.cards.map(c => c.id === card.id ? r.review(card, mark, today()) : c) }))}
      onStop={home} onDone={m => { if (mode === 'boss') { setMarks(m); setScreen('bossResult'); } else if (mode === 'recovery') { setP(r.finishRecovery); home(); } else reward(x => r.finishQuest(x, 'recall')); }} />;
    case 'bossResult': return <BossResult marks={marks} onDone={() => r.bossWon(marks) ? reward(r.beatBoss) : home()} />;
    case 'body': return <Body target={r.reps(p.level)} lang={p.lang} onStop={home} onDone={() => reward(x => r.finishQuest(x, 'body'))} />;
    case 'focus': return <Focus p={p} onStart={() => setP({ ...p, focusEnds: Date.now() + r.size(p).focus * 60_000 })} onStop={() => { setP({ ...p, focusEnds: 0 }); home(); }} onDone={() => reward(x => ({ ...r.finishQuest(x, 'focus'), focusEnds: 0 }))} />;
    case 'status': return <Status p={p} onSpend={s => setP(r.spend(p, s))} onClose={home} onSetup={() => setScreen('setup')} onTest={() => { setTest(true); setScreen('call'); }}
      onErase={() => { const x = { ...r.fresh(today()), lang: p.lang }; level.current = 1; setP(x); setLang(p.lang); setAnswers(null); setMarks([]); setChat({ log: [], draft: '' }); setScreen('awaken'); }} />;
    case 'level': { const s = r.stage(p.level), grew = p.level === 5 || p.level === 10; return <div className="screen screen--dawn split">
      <div className="face"><Kolam radius={s + 1} done={[5, 13, 25][s]} size={360} speaking label={`Your kolam has ${[5, 13, 25][s]} loops`} /></div>
      <div className="window"><h1 className="head">Level {p.level}</h1>{grew ? <><p className="gain">Your System is now {STAGES[s]}</p><p>{VOICE[s]}</p></> : <p>You earned this one.</p>}{p.points > 0 && <p className="gain">{many(p.points, 'point')} to spend</p>}</div>
      <div className="screen__foot"><button className="btn btn--main" onClick={() => setScreen('status')}>See your status</button><button className="btn btn--text" onClick={home}>Back to today</button></div></div>; }
    default: return <Today p={p} now={now} saved={saved} onQuiz={quiz} onStart={start} onScreen={setScreen} />;
  } };
  if (!p.goal || !['today', 'chat', 'status', 'setup'].includes(screen)) return page();
  const tabs = [['today', 'Today'], ['chat', 'Ask Nilai'], ['status', 'Level'], ['setup', 'My plan']] as const;
  return <div className="app" data-screen={screen}>
    <nav className="nav" aria-label="Main"><p className="head nav__name">Nilai</p>
      {tabs.map(([to, name]) => <button key={to} className={`tab tab--${to}`} aria-current={screen === to ? 'page' : undefined} onClick={() => setScreen(to)}>{name}</button>)}
      <p className="quiet nav__note">Calls you at {p.callTime} while this page is open</p></nav>
    <main className="app__main">{page()}</main>
    <aside className="app__side"><Chat p={p} chat={chat} onChat={setChat} onAction={a => a === 'notes' || a === 'plan' ? setScreen('setup') : a !== 'none' && start(a)} /></aside>
  </div>;
}

function Today({ p, now, saved, onQuiz, onStart, onScreen }: { p: r.Progress; now: Date; saved: boolean; onQuiz: (m: QuizMode) => void; onStart: (q: r.Quest) => void; onScreen: (s: Screen) => void }) {
  const { quests, call, boss, recovery } = p.day, list = r.questsFor(p), next = r.nextQuest(p), all = r.allDone(p), left3 = list.filter(q => !quests[q]).length;
  const { questions, focus } = r.size(p), total = list.length + 1 + +(p.cards.length > 0), loops = +call + list.length - left3 + +boss;
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
  const left = Math.floor((midnight.getTime() - now.getTime()) / 3_600_000);
  const days = p.exam ? Math.round((new Date(`${p.exam}T12:00`).getTime() - new Date(`${p.day.date}T12:00`).getTime()) / 86_400_000) : -1;
  const names: Record<r.Quest, string> = { recall: `${many(r.daily(p.cards, questions).length, 'question')} on ${p.notes ? p.topic : SAMPLE_TOPIC.toLowerCase()}`, focus: `${focus} minutes of focus`, body: `${r.reps(p.level)} squats` };
  const locked = (q: r.Quest) => p.blocker === 'start' && q !== next; // one thing at a time for people who don't know where to start
  return <div className="screen today">
    <div className="bar"><h1 className="title">Today</h1><button className="btn btn--text" onClick={() => onScreen('status')}>Level {p.level}</button></div>
    {days >= 0 && <p className="quiet">{days === 0 ? 'Your exam is today.' : `${many(days, 'day')} to your exam`}</p>}
    <div className="face face--small"><Kolam done={loops} size={280} label={`${loops} of ${total} done today`} /></div>
    {!saved && <div className="notice notice--problem" role="alert"><p>This browser isn't saving your progress. Private windows often block it.</p></div>}
    {recovery === 'due' && !p.cards.length && <div className="notice gap"><p>A day was missed. Finish any quest today and your {many(p.streak, 'day')} streak stays.</p></div>}
    {recovery === 'due' && p.cards.length > 0 && <div className="window gap"><h2 className="title">Recovery quest</h2><p>A day was missed. Answer your weakest questions today and your {many(p.streak, 'day')} streak stays.</p><button className="btn btn--window" onClick={() => onQuiz('recovery')}>Start recovery</button></div>}
    <div className="window"><h2 className="title">{all ? 'Daily quest complete' : 'Daily quest'}</h2>
      <ol className="quests">{list.map(q => <li key={q} className="quest" data-done={quests[q]}><span className="label">{names[q]}</span>
        {quests[q] ? <span className="gain">Done</span> : locked(q) ? <span className="quiet">Later</span> : <button className="btn btn--window" aria-label={`Start: ${names[q]}`} onClick={() => onStart(q)}>{q === 'focus' && p.focusEnds ? 'Open' : 'Start'}</button>}</li>)}</ol>
      <div className="window__foot"><span className="gain">{list.length * 20} XP, 3 stat points</span><span className="quiet">{all ? many(p.streak, 'day') + ' in a row' : left ? `${left} h left` : 'Under 1 h left'}</span></div></div>
    <div className="screen__foot">
      {!p.notes && <div className="notice wide"><p>{p.topic ? `Take a photo of your ${p.topic} notes and Nilai tests you on them.` : 'Studying something? Take a photo of the page and Nilai tests you on it.'}</p><button className="btn btn--text fit" onClick={() => onScreen('setup')}>Add notes</button></div>}
      {p.cards.length > 0 && <div className="boss wide"><h2 className="title">Boss: {p.notes ? p.topic : SAMPLE_TOPIC}, out loud</h2>
        <button className="btn btn--main" disabled={!all || boss} onClick={() => onQuiz('boss')}>{boss ? 'Beaten today' : all ? 'Face the boss' : `${many(left3, 'quest')} to go`}</button></div>}</div>
  </div>;
}

function Status({ p, onSpend, onClose, onSetup, onTest, onErase }: { p: r.Progress; onSpend: (s: r.Stat) => void; onClose: () => void; onSetup: () => void; onTest: () => void; onErase: () => void }) {
  const full = r.need(p.level), [sure, setSure] = useState(false);
  return <div className="screen">
    <div className="bar"><h1 className="title">Status</h1><button className="btn btn--text" onClick={onClose}>Close</button></div>
    <div className="window">
      <div><h2 className="head">Level {p.level}</h2><p className="gain">{p.titles[0] ?? `System stage: ${STAGES[r.stage(p.level)]}`}</p></div>
      <div><div className="bar-track" role="progressbar" aria-label="Experience" aria-valuemin={0} aria-valuemax={full} aria-valuenow={p.xp}><div className="bar-fill" style={{ transform: `scaleX(${p.xp / full})` }} /></div><p className="quiet">{p.xp} of {full} XP</p></div>
      <div className="stats">{(Object.keys(p.stats) as r.Stat[]).map(k => <div className="stat" key={k}><span className="label">{k}</span><b>{p.stats[k]}</b><button className="add" hidden={!p.points} aria-label={`Add a point to ${k}`} onClick={() => onSpend(k)}>+</button></div>)}</div>
      <div className="window__foot"><span className="label" aria-live="polite">{p.points ? `${many(p.points, 'point')} to spend` : 'No points to spend'}</span><span className="quiet">{many(p.streak, 'day')} in a row</span></div>
    </div>
    <p className="quiet push">Nilai calls at {p.callTime} if this page is open. A closed web page can't ring.</p>
    <div className="screen__foot"><button className="btn btn--soft wide" onClick={onTest}>Try a test call</button><button className="btn btn--text" onClick={onSetup}>Change my plan</button>
      {sure ? <div className="notice notice--problem wide" role="alert"><p>This erases your level, streak, plan and notes. You can't undo it.</p><button className="btn btn--soft" onClick={onErase}>Yes, start over</button><button className="btn btn--text" onClick={() => setSure(false)}>Keep my progress</button></div>
        : <button className="btn btn--text" onClick={() => setSure(true)}>Start over</button>}</div>
  </div>;
}

const LangSelect = ({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) =>
  <select value={value} onChange={e => onChange(e.target.value as Lang)}>
    {([true, false] as const).map(v => <optgroup key={String(v)} label={v ? 'Speaks and writes' : 'Writes it, speaks English for now'}>
      {(Object.keys(LANGS) as Lang[]).filter(l => speaks(l) === v).map(l => <option key={l} value={l}>{l === 'en' ? 'English' : `${LANGS[l].self} (${LANGS[l].name})`}</option>)}</optgroup>)}</select>;

/** The first time it only asks what the chosen goal needs. Later it can change everything. */
function Setup({ p, first, onSave, onCancel }: { p: r.Progress; first: boolean; onSave: (p: r.Progress) => void; onCancel?: () => void }) {
  const [f, setF] = useState({ lang: p.lang, goal: p.goal as Goal, blocker: p.blocker, minutes: p.minutes, topic: p.topic, exam: p.exam, callTime: p.callTime, notes: p.notes });
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const form = useRef<HTMLFormElement>(null), [reading, setReading] = useState('');
  const photos = async (files: File[]) => {
    setProblem('');
    try {
      for (const [i, file] of files.slice(0, 5).entries()) {
        setReading(files.length > 1 ? `Reading page ${i + 1} of ${Math.min(files.length, 5)}` : 'Reading the page');
        const page = await readPhoto(file);
        setF(x => { const old = x.notes.trim(); return { ...x, notes: `${old}${old && '\n\n'}${page}`.slice(0, 8000) }; });
      }
      if (files.length > 5) setProblem('Nilai read the first 5 photos. Add the rest now.');
    } catch (e) { setProblem(e instanceof Error ? e.message : 'Try again.'); }
    setReading('');
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const studies = f.goal === 'exam' || f.goal === 'skill', length = f.notes.trim().length;
  const remakes = length > 0 && (f.notes.trim() !== p.notes || f.lang !== p.lang);
  const save = async (later = false) => {
    // "Add notes later" may skip the notes, but not the other answers.
    if (later && ![...form.current!.elements].every(e => (e as HTMLInputElement).name === 'notes' || (e as HTMLInputElement).reportValidity())) return;
    setBusy(true); setProblem('');
    try {
      const notes = later ? '' : f.notes.trim(), hadSample = p.cards.length > 0 && !p.notes;
      const cards = remakes && notes ? r.toCards((await makeQuestions(notes, f.lang)).questions, today())
        : notes ? p.cards
        : f.goal === 'fitness' ? []
        : hadSample && f.lang === p.lang ? p.cards : r.toCards(sampleQuestions(f.lang), today());
      onSave({ ...p, ...f, notes, topic: f.topic.trim(), exam: f.goal === 'exam' ? f.exam : '', cards, callAt: f.callTime === p.callTime ? p.callAt : 0 });
    } catch (e) { setProblem(e instanceof Error ? e.message : 'Try again.'); setBusy(false); }
  };
  return <form className="screen" ref={form} onSubmit={e => { e.preventDefault(); void save(); }}>
    <div className="bar"><h1 className="title">{!first ? 'Your plan' : studies ? 'Last step' : 'When should Nilai call?'}</h1>{onCancel && <button type="button" className="btn btn--text" onClick={onCancel}>Cancel</button>}</div>
    <div className="stack-3">
      {!first && <>
        <label className="field">What do you want to level up?<select value={f.goal} onChange={set('goal')}>{(Object.keys(GOALS) as Goal[]).map(k => <option key={k} value={k}>{GOALS[k].label}</option>)}</select></label>
        <label className="field">What usually stops you?<select required value={f.blocker} onChange={set('blocker')}>{!f.blocker && <option value="">Choose one</option>}{(Object.keys(BLOCKERS) as Blocker[]).map(k => <option key={k} value={k}>{BLOCKERS[k].label}</option>)}</select></label>
        <label className="field">Time on a normal day<select value={f.minutes} onChange={e => setF({ ...f, minutes: Number(e.target.value) as r.Minutes })}>{[10, 25, 45].map(m => <option key={m} value={m}>{m} minutes</option>)}</select></label>
        <label className="field">How should Nilai speak?<LangSelect value={f.lang} onChange={lang => setF({ ...f, lang })} /></label></>}
      {(studies || !first) && <label className="field">What are you studying?<input required={studies || length > 0} maxLength={60} placeholder="Physics, chapter 3" value={f.topic} onChange={set('topic')} /></label>}
      <div className="two"><label className="field">Daily call<input type="time" required min="06:00" max="21:59" value={f.callTime} onChange={set('callTime')} /></label>
        {f.goal === 'exam' && <label className="field">Exam date (optional)<input type="date" value={f.exam} onChange={set('exam')} /></label>}</div>
      {first && <p className="quiet">Pick a time you are usually free. Nilai rings while this page is open.</p>}
      {(studies || !first) && <><label className="btn btn--soft photo" data-busy={!!reading}><input type="file" accept="image/*" multiple disabled={!!reading || busy} onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; if (files.length) void photos(files); }} /><span role="status">{reading || 'Add photos of your book or notes'}</span></label>
          <p className="quiet">Sarvam reads the photos and keeps them for up to 45 days. Leave out anything private.</p>
        <label className="field">Your notes<textarea name="notes" required={first} rows={first ? 7 : 9} minLength={120} maxLength={8000} value={f.notes} onChange={set('notes')} aria-describedby="count" /></label>
        <p className="quiet" id="count">{length < 120 ? 'Add a photo, or paste at least a paragraph in full sentences.' : `${length} of 8000 characters. Fix anything the photo got wrong.`}{p.notes && remakes && ' New notes replace your old questions.'}</p></>}
    </div>
    <div className="screen__foot">{problem && <div className="notice notice--problem wide" role="alert"><p>{problem}</p></div>}
      <button className="btn btn--main" disabled={busy || !!reading}>{busy ? (remakes ? 'Reading your notes' : 'Saving') : remakes || (first && studies) ? 'Make my quests' : first ? 'Start my quests' : 'Save'}</button>
      {first && studies && <button type="button" className="btn btn--text" disabled={busy || !!reading} onClick={() => void save(true)}>Add notes later</button>}</div>
  </form>;
}
