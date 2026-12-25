import { questName } from '../../shared/quests.ts';
import type { NewQuest } from '../../shared/types.ts';
import type { Screen } from '../App.tsx';
import { Icon } from '../components/Icon.tsx';
import { Kolam } from '../components/Kolam.tsx';
import * as r from '../lib/rules.ts';
import type { QuizMode } from './Quiz.tsx';

/** For each subject: 'busy' while its questions are written, or what went wrong. */
export type Making = Record<string, string>;
interface Props {
  p: r.Progress; now: Date; saved: boolean; making: Making; onMake: (s: r.Subject) => void; onQuiz: (m: QuizMode, subject?: string) => void; onScreen: (s: Screen) => void;
  onSubject: (id: string) => void; onRun: (x: r.Run) => void; onNew: (kind: NewQuest['kind']) => void; onTick: (id: string) => void; onRemove: (id: string) => void;
}
export function Today({ p, now, saved, making, onMake, onQuiz, onScreen, onSubject, onRun, onNew, onTick, onRemove }: Props) {
  const { call, boss, recovery, date } = p.day, list = r.items(p), next = r.nextItem(p), all = r.allDone(p), undone = list.filter(x => !x.done).length, once = p.tasks.filter(t => !t.daily);
  const total = list.length + 1 + +(p.cards.length > 0), loops = Math.min(5, +call + list.length - undone + +boss), full = r.need(p.level);
  const xp = list.reduce((n, x) => n + (x.task ? 0 : 20), 0) + Math.min(5, list.filter(x => x.task).length) * 20;
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
  const left = Math.floor((midnight.getTime() - now.getTime()) / 3_600_000), streak = r.many(p.streak, 'day');
  const act = (x: r.Item) => x.kind === 'do' ? onTick(x.id) : x.kind === 'recall' ? onQuiz('recall') : onRun(r.runFor(p, x));
  const verb = (x: r.Item) => x.kind === 'do' ? 'Mark done' : x.kind === 'focus' && p.timer?.id === r.runFor(p, x).id ? 'Open' : 'Start';
  const remove = (id: string, name: string) => <button className="remove" aria-label={`Remove: ${name}`} onClick={() => onRemove(id)}>×</button>;
  const about = (s: r.Subject) => {
    if (s.remake) return making[s.id] === 'busy' ? 'Writing your questions. You can start something else.' : making[s.id] || "The questions aren't ready yet.";
    const cards = p.cards.filter(c => c.of === s.id), due = cards.filter(c => c.due <= date).length;
    const days = s.exam ? Math.round((new Date(`${s.exam}T12:00`).getTime() - new Date(`${date}T12:00`).getTime()) / 86_400_000) : -1;
    return `${due ? `${r.many(due, 'question')} due` : 'Nothing due today'}${days < 0 ? '' : days ? `, exam in ${r.many(days, 'day')}` : ', exam today'}`;
  };
  return <div className="screen today">
    <div className="bar"><h1 className="title">Today</h1><button className="level" onClick={() => onScreen('status')}><span className="label">Level {p.level}</span>
      <span className="bar-track"><span className="bar-fill" style={{ transform: `scaleX(${p.xp / full})` }} /></span><span className="quiet small">{p.xp} of {full} XP</span></button></div>
    {!saved && <div className="notice notice--problem gap" role="alert"><p>This browser isn't saving your progress. Private windows often block it.</p></div>}
    {p.timer && <div className="notice gap"><p>{p.timer.name || 'Focus'}: the timer is running. It rings when time is up.</p><button className="btn btn--text fit" onClick={() => onScreen('focus')}>Open the timer</button></div>}
    {recovery === 'due' && !p.cards.length && <div className="notice gap"><p>A day was missed. Finish anything in your daily quest today and your {streak} streak stays.</p></div>}
    {recovery === 'due' && p.cards.length > 0 && <div className="window gap"><h2 className="title">Recovery quest</h2><p>A day was missed. Answer your weakest questions today and your {streak} streak stays.</p><button className="btn btn--window" onClick={() => onQuiz('recovery')}>Start recovery</button></div>}
    <div className="face face--small"><Kolam done={loops} size={280} label={`${loops} of ${total} done today`} /></div>
    <div className="window"><div className="bar"><h2 className="title">{all ? 'Daily quest complete' : 'Daily quest'}</h2><span className="quiet">{list.length - undone} of {list.length} done</span></div>
      {next && <div className="next"><div className="next__name"><p className="head" dir="auto">{next.name}</p>{next.task && remove(next.id, next.name)}</div>
        <button className="btn btn--window" aria-label={`${verb(next)}: ${next.name}`} onClick={() => act(next)}>{verb(next)}</button></div>}
      {list.length > +!!next && <ol className="quests">{list.filter(x => x.id !== next?.id).map(x => <li key={x.id} className={`quest ${x.task ? 'quest--mine' : ''}`} data-done={x.done}><span className="label" dir="auto">{x.name}</span>
        {x.done ? <span className="gain with-icon"><Icon name="done" />Done</span> : <button className="btn btn--text" aria-label={`${verb(x)}: ${x.name}`} onClick={() => act(x)}>{verb(x)}</button>}
        {x.task && remove(x.id, x.name)}</li>)}</ol>}
      <div className="window__foot"><span className="gain">{xp} XP, 3 stat points</span><span className="quiet">{all ? `${streak} in a row` : left ? `${left} h left` : 'Under 1 h left'}</span></div></div>
    <section className="push"><div className="bar"><h2 className="title">Subjects</h2>{p.subjects.length > 0 && p.subjects.length < r.MOST_SUBJECTS && <button className="btn btn--text" onClick={() => onSubject('')}>Add a subject</button>}</div>
      {p.subjects.length ? <ul className="subjects">{p.subjects.map(s => { const ready = p.cards.some(c => c.of === s.id), stuck = s.remake && making[s.id] !== 'busy'; return <li key={s.id} className="subject" data-problem={stuck}>
        <div><h3 className="label" dir="auto">{s.topic}</h3><p className="quiet" role={s.remake ? 'status' : undefined}>{about(s)}</p></div>
        <div className="row">{stuck && <button className="btn btn--tint" aria-label={`Try again: ${s.topic}`} onClick={() => onMake(s)}>Try again</button>}
          {ready && !stuck && <button className="btn btn--tint" aria-label={`Practise: ${s.topic}`} onClick={() => onQuiz('extra', s.id)}>Practise</button>}
          <button className="btn btn--text" aria-label={`Change: ${s.topic}`} onClick={() => onSubject(s.id)}>Change</button></div></li>; })}</ul>
        : <button className="choice choice--icon choice--study" onClick={() => onSubject('')}><Icon name="book" /><span className="label">Add a subject</span><span className="quiet">Type a topic or add photos of your notes. Nilai asks you questions on it.</span></button>}</section>
    <section className="push"><div className="bar"><h2 className="title">Extra quests</h2><button className="btn btn--text" onClick={() => onNew('do')}>Add a quest</button></div>
      {once.length > 0 && <ul className="quests gap">{once.map(t => { const name = questName(t), done = t.done === date; return <li key={t.id} className="quest quest--mine" data-done={done}><span className="label" dir="auto">{name}</span>
        {done ? <span className="label with-icon"><Icon name="done" />Done</span> : t.kind === 'do' ? <button className="btn btn--soft" aria-label={`Done: ${name}`} onClick={() => onTick(t.id)}>Mark done</button> : <button className="btn btn--soft" aria-label={`Start: ${name}`} onClick={() => onRun(r.taskRun(t))}>{p.timer?.id === t.id ? 'Open' : 'Start'}</button>}
        {remove(t.id, name)}</li>; })}</ul>}
      <div className="tiles"><button className="choice choice--icon choice--move" onClick={() => onNew('focus')}><Icon name="timer" /><span className="label">Focus timer</span><span className="quiet">Any length, for any work</span></button>
        <button className="choice choice--icon choice--move" onClick={() => onNew('body')}><Icon name="workout" /><span className="label">Workout</span><span className="quiet">Six exercises, counted aloud</span></button></div></section>
    {p.cards.length > 0 && <div className="boss push"><div><h2 className="title">Boss</h2><p className="quiet">Your 5 weakest questions, out loud. Get 4 right to win.</p></div>
      <button className="btn btn--main" disabled={!all || boss} onClick={() => onQuiz('boss')}>{boss ? 'Beaten today' : all ? 'Face the boss' : `${r.many(undone, 'daily quest')} to go`}</button></div>}
  </div>;
}
