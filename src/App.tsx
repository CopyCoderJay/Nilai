import { useEffect, useRef, useState } from 'react';
import { isLang } from '../shared/langs.ts';
import type { Lang, Mark, NewQuest as Quest } from '../shared/types.ts';
import { makeQuestions } from './lib/api.ts';
import { wake } from './lib/audio.ts';
import type { Answers } from './lib/plans.ts';
import * as r from './lib/rules.ts';
import { menus, t } from './lib/words.ts';
import { Body } from './screens/Body.tsx';
import { Call } from './screens/Call.tsx';
import { Chat, type ChatState } from './screens/Chat.tsx';
import { Focus } from './screens/Focus.tsx';
import { NewQuest } from './screens/NewQuest.tsx';
import { BossResult, Quiz, type QuizMode } from './screens/Quiz.tsx';
import { Setup } from './screens/Setup.tsx';
import { Subject } from './screens/Subject.tsx';
import { Icon } from './components/Icon.tsx';
import { Ask, Awaken, PlanReady } from './screens/Start.tsx';
import { LevelUp, Status } from './screens/Status.tsx';
import { Today, type Making } from './screens/Today.tsx';

export type Screen = 'chat' | 'awaken' | 'ask' | 'plan' | 'new' | 'setup' | 'subject' | 'today' | 'call' | 'quiz' | 'bossResult' | 'body' | 'focus' | 'status' | 'level';
const KEY = 'nilai';

/** Starts in the browser's own Indian language when it has one. */
const guess = (): Lang => (navigator.languages ?? []).map(l => l.split('-')[0].replace(/^or$/, 'od')).find((l): l is Lang => isLang(l) && l !== 'en') ?? 'ta';

function load(): r.Progress {
  const blank = { ...r.fresh(r.today()), lang: guess() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved?.cards && saved?.day ? r.roll(r.adopt({ ...blank, ...saved }), r.today()) : blank;
  } catch { return blank; }
}

export function App() {
  const [p, setP] = useState(load), [now, setNow] = useState(() => new Date()), [saved, setSaved] = useState(true);
  const [screen, setScreen] = useState<Screen>(() => p.goals.length ? 'today' : 'awaken');
  const [mode, setMode] = useState<QuizMode>('recall'), [marks, setMarks] = useState<Mark[]>([]), [test, setTest] = useState(false);
  const [lang, setLang] = useState<Lang>(p.lang), [answers, setAnswers] = useState<Answers | null>(null);
  const [chat, setChat] = useState<ChatState>({ log: [], draft: '' });
  const [run, setRun] = useState<r.Run | null>(null), [kind, setKind] = useState<Quest['kind']>('do');
  const [making, setMaking] = useState<Making>({}), turns = useRef<Record<string, number>>({}), [studied, setStudied] = useState('');
  const level = useRef(p.level), shown = p.goals.length ? p.lang : lang;
  menus(shown); // before any screen is drawn, so every word below is in this language

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); setSaved(true); } catch { setSaved(false); } }, [p]);
  useEffect(() => { const id = setInterval(() => { setNow(new Date()); setP(x => r.roll(x, r.today())); }, 5000); return () => clearInterval(id); }, []);
  useEffect(() => { document.addEventListener('pointerdown', wake); return () => document.removeEventListener('pointerdown', wake); }, []);
  const free = screen === 'today' || screen === 'status' || screen === 'chat';
  useEffect(() => { if (free && p.timer && now.getTime() >= p.timer.ends) setScreen('focus'); }, [free, p.timer, now]);
  useEffect(() => { if (free && !p.timer && r.shouldRing(p, now)) { setTest(false); setScreen('call'); } }, [free, p, now]);
  useEffect(() => { document.documentElement.lang = shown; }, [shown]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  const home = () => setScreen('today');
  /** Applies a reward, then shows the level up screen if a level was passed. */
  const reward = (change: (x: r.Progress) => r.Progress) => {
    const next = change(p); setP(next);
    if (next.level > level.current) setScreen('level'); else home();
    level.current = next.level;
  };
  const quiz = (m: QuizMode, subject = '') => { setMode(m); setStudied(subject); setScreen('quiz'); };
  const go = (x: r.Run) => { if (x.kind === 'focus' && p.timer) return setScreen('focus'); setRun(x); setScreen(x.kind === 'body' ? 'body' : 'focus'); };
  const start = (x: r.Item | undefined) => !x || x.kind === 'do' ? home() : x.kind === 'recall' ? quiz('recall') : go(r.runFor(p, x));
  const create = (k: Quest['kind']) => { setKind(k); setScreen('new'); };
  /** Writes a subject's questions while the person does something else. A newer request for the same subject replaces an older one. */
  const make = async (s: r.Subject, l: Lang) => {
    const mine = turns.current[s.id] = (turns.current[s.id] ?? 0) + 1, now = () => mine === turns.current[s.id], set = (v: string) => setMaking(m => ({ ...m, [s.id]: v }));
    set('busy');
    try {
      const got = await makeQuestions(s.notes ? { notes: s.notes } : { topic: s.topic }, l);
      if (!now()) return;
      setP(c => r.setCards(c, s.id, got.questions, got.notes)); set('');
    } catch (e) { if (now()) set(e instanceof Error ? e.message : t('Try again.')); }
  };
  /** Keeps a changed plan and writes the questions it still needs. */
  const keep = (x: r.Progress) => { setP(x); for (const s of x.subjects) if (s.remake && (making[s.id] !== 'busy' || !p.subjects.includes(s))) void make(s, x.lang); };
  const save = (x: r.Progress) => { keep(x); home(); };
  const study = (id: string) => { setStudied(id); setScreen('subject'); };

  const page = () => { switch (screen) {
    case 'awaken': return <Awaken lang={lang} onLang={setLang} onAccept={() => setScreen('ask')} />;
    case 'ask': return <Ask lang={lang} onBack={() => setScreen('awaken')} onDone={a => { setAnswers(a); setScreen('plan'); }} />;
    case 'plan': return <PlanReady a={answers!} onStart={save} />;
    case 'setup': return <Setup p={p} onSave={save} onCancel={home} />;
    case 'subject': return <Subject p={p} id={studied} onSave={save} onCancel={home} />;
    case 'new': return <NewQuest first={kind} move={p.move} full={r.tasksFull(p)} onStart={go} onAdd={q => { setP(r.addTasks(p, [q])); home(); }} onCancel={home} />;
    case 'call': return <Call p={p} test={test} onEnd={(how, answered) => {
      // The reward comes once the call is settled, so "later" cannot earn it again.
      if (!test) setP(x => how === 'later' ? r.snooze(x, Date.now()) : { ...(answered ? r.answerCall(x) : x), callAt: -1 });
      start(how === 'start' ? r.nextItem(p) : undefined);
    }} />;
    case 'quiz': return <Quiz mode={mode} p={p} cards={mode === 'boss' ? r.weakest(p.cards, 5) : mode === 'recovery' ? r.weakest(p.cards, 3) : r.daily(studied ? p.cards.filter(c => c.of === studied) : p.cards, r.size(p).questions, p.day.date)}
      onMark={(card, mark) => setP(x => ({ ...x, cards: x.cards.map(c => c.id === card.id ? r.review(card, mark, r.today()) : c) }))}
      onStop={home} onDone={m => { if (mode === 'boss') { setMarks(m); setScreen('bossResult'); } else if (mode === 'recovery') { setP(r.finishRecovery); home(); } else reward(x => r.finishRun(x, { ...r.dailyRun(x, 'recall'), id: mode === 'extra' ? 'extra' : 'daily' })); }} />;
    case 'bossResult': return <BossResult marks={marks} onDone={() => r.bossWon(marks) ? reward(r.beatBoss) : home()} />;
    case 'body': return <Body move={run!.move} target={run!.amount} lang={p.lang} onStop={home} onDone={() => reward(x => r.finishRun(x, run!))} />;
    case 'focus': { const x = p.timer ?? run!; return <Focus p={p} run={x} onStart={() => setP(c => ({ ...c, timer: { ...x, ends: Date.now() + x.amount * 60_000 } }))}
      onStop={() => { setP(c => ({ ...c, timer: null })); home(); }} onLeave={home} onDone={() => reward(c => ({ ...r.finishRun(c, x), timer: null }))} />; }
    case 'status': return <Status p={p} onSpend={s => setP(r.spend(p, s))} onClose={home} onSetup={() => setScreen('setup')} onTest={() => { setTest(true); setScreen('call'); }}
      onErase={() => { const x = { ...r.fresh(r.today()), lang: p.lang }; level.current = 1; setP(x); setLang(p.lang); setAnswers(null); setRun(null); setMaking({}); setMarks([]); setChat({ log: [], draft: '' }); setScreen('awaken'); }} />;
    case 'level': return <LevelUp p={p} onStatus={() => setScreen('status')} onClose={home} />;
    default: return <Today p={p} now={now} saved={saved} making={making} onMake={s => void make(s, p.lang)} onSubject={study} onQuiz={quiz} onScreen={setScreen} onRun={go} onNew={create}
      onTick={id => reward(x => r.finishTask(x, id))} onRemove={id => setP(x => r.removeTask(x, id))} />;
  } };
  if (!p.goals.length || !['today', 'chat', 'status', 'setup', 'subject', 'new'].includes(screen)) return page();
  const tabs = [['today', t('Today'), 'today'], ['chat', t('Ask Nilai'), 'chat'], ['status', t('Level'), 'level'], ['setup', t('My plan'), 'plan']] as const;
  return <div className="app" data-screen={screen}>
    <nav className="nav" aria-label={t('Main')}><p className="head nav__name">Nilai</p>
      {tabs.map(([to, name, icon]) => <button key={to} className={`tab tab--${to}`} aria-current={screen === to ? 'page' : undefined} onClick={() => setScreen(to)}><Icon name={icon} />{name}</button>)}
      <p className="quiet nav__note">{t('Calls you at {time} while this page is open', { time: p.callTime })}</p></nav>
    <main className="app__main">{page()}</main>
    <aside className="app__side"><Chat p={p} chat={chat} onChat={setChat} onAction={a => a === 'notes' ? study('') : a === 'plan' ? setScreen('setup') : a === 'recall' ? quiz('recall') : a !== 'none' && go(r.dailyRun(p, a))} onApply={(quests, changes) => keep(r.addTasks(changes.reduce((x, c) => r.applyChange(x, c, new Date()), p), quests))} /></aside>
  </div>;
}
