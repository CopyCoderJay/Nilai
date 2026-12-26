import { questName } from '../../shared/quests.ts';
import type { NewQuest } from '../../shared/types.ts';
import type { Screen } from '../App.tsx';
import { Icon } from '../components/Icon.tsx';
import { Kolam } from '../components/Kolam.tsx';
import * as r from '../lib/rules.ts';
import type { QuizMode } from './Quiz.tsx';
import { t, tr } from '../lib/words.ts';

/** For each subject: 'busy' while its questions are written, or what went wrong. */
export type Making = Record<string, string>;
interface Props {
  p: r.Progress; now: Date; saved: boolean; making: Making; onMake: (s: r.Subject) => void; onQuiz: (m: QuizMode, subject?: string) => void; onScreen: (s: Screen) => void;
  onSubject: (id: string) => void; onRun: (x: r.Run) => void; onNew: (kind: NewQuest['kind']) => void; onTick: (id: string) => void; onRemove: (id: string) => void;
}
export function Today({ p, now, saved, making, onMake, onQuiz, onScreen, onSubject, onRun, onNew, onTick, onRemove }: Props) {
  const { call, boss, recovery, date } = p.day, list = r.items(p), next = r.nextItem(p), all = r.allDone(p), undone = list.filter(x => !x.done).length, once = p.tasks.filter(x => !x.daily);
  const total = list.length + 1 + +(p.cards.length > 0), loops = Math.min(5, +call + list.length - undone + +boss), full = r.need(p.level);
  const xp = list.reduce((n, x) => n + (x.task ? 0 : 20), 0) + Math.min(5, list.filter(x => x.task).length) * 20;
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
  const left = Math.floor((midnight.getTime() - now.getTime()) / 3_600_000), streak = r.many(p.streak, 'day');
  const act = (x: r.Item) => x.kind === 'do' ? onTick(x.id) : x.kind === 'recall' ? onQuiz('recall') : onRun(r.runFor(p, x));
  const verb = (x: r.Item) => x.kind === 'do' ? t('Mark done') : x.kind === 'focus' && p.timer?.id === r.runFor(p, x).id ? t('Open') : t('Start');
  const remove = (id: string, name: string) => <button className="remove" aria-label={`${t('Remove')}: ${name}`} onClick={() => onRemove(id)}>×</button>;
  const about = (s: r.Subject) => {
    if (s.remake) return making[s.id] === 'busy' ? t('Writing your questions. You can start something else.') : making[s.id] || t("The questions aren't ready yet.");
    const cards = p.cards.filter(c => c.of === s.id), due = cards.filter(c => c.due <= date).length;
    const days = s.exam ? Math.round((new Date(`${s.exam}T12:00`).getTime() - new Date(`${date}T12:00`).getTime()) / 86_400_000) : -1;
    return [due ? t('{questions} due', { questions: r.many(due, 'question') }) : t('Nothing due today'), ...(days < 0 ? [] : [days ? t('exam in {days}', { days: r.many(days, 'day') }) : t('exam today')])].join(', ');
  };
  return <div className="screen today">
    <div className="bar"><h1 className="title">{t('Today')}</h1><button className="level" onClick={() => onScreen('status')}><span className="label">{t('Level {n}', { n: p.level })}</span>
      <span className="bar-track"><span className="bar-fill" style={{ transform: `scaleX(${p.xp / full})` }} /></span><span className="quiet small">{t('{n} of {of} XP', { n: p.xp, of: full })}</span></button></div>
    {!saved && <div className="notice notice--problem gap" role="alert"><p>{t("This browser isn't saving your progress. Private windows often block it.")}</p></div>}
    {p.timer && <div className="notice gap"><p>{tr(p.timer.name || 'Focus')}: {t('the timer is running. It rings when time is up.')}</p><button className="btn btn--text fit" onClick={() => onScreen('focus')}>{t('Open the timer')}</button></div>}
    {recovery === 'due' && !p.cards.length && <div className="notice gap"><p>{t('A day was missed. Finish anything in your daily quest today and your {days} streak stays.', { days: streak })}</p></div>}
    {recovery === 'due' && p.cards.length > 0 && <div className="window gap"><h2 className="title">{t('Recovery quest')}</h2><p>{t('A day was missed. Answer your weakest questions today and your {days} streak stays.', { days: streak })}</p><button className="btn btn--window" onClick={() => onQuiz('recovery')}>{t('Start recovery')}</button></div>}
    <div className="face face--small"><Kolam done={loops} size={280} label={t('{n} of {of} done today', { n: loops, of: total })} /></div>
    <div className="window"><div className="bar"><h2 className="title">{all ? t('Daily quest complete') : t('Daily quest')}</h2><span className="quiet">{t('{n} of {of} done', { n: list.length - undone, of: list.length })}</span></div>
      {next && <div className="next"><div className="next__name"><p className="head" dir="auto">{next.name}</p>{next.task && remove(next.id, next.name)}</div>
        <button className="btn btn--window" aria-label={`${verb(next)}: ${next.name}`} onClick={() => act(next)}>{verb(next)}</button></div>}
      {list.length > +!!next && <ol className="quests">{list.filter(x => x.id !== next?.id).map(x => <li key={x.id} className={`quest ${x.task ? 'quest--mine' : ''}`} data-done={x.done}><span className="label" dir="auto">{x.name}</span>
        {x.done ? <span className="gain with-icon"><Icon name="done" />{t('Done')}</span> : <button className="btn btn--text" aria-label={`${verb(x)}: ${x.name}`} onClick={() => act(x)}>{verb(x)}</button>}
        {x.task && remove(x.id, x.name)}</li>)}</ol>}
      <div className="window__foot"><span className="gain">{t('{n} XP, 3 stat points', { n: xp })}</span><span className="quiet">{all ? t('{days} in a row', { days: streak }) : left ? t('{n} h left', { n: left }) : t('Under 1 h left')}</span></div></div>
    <section className="push"><div className="bar"><h2 className="title">{t('Subjects')}</h2>{p.subjects.length > 0 && p.subjects.length < r.MOST_SUBJECTS && <button className="btn btn--text" onClick={() => onSubject('')}>{t('Add a subject')}</button>}</div>
      {p.subjects.length ? <ul className="subjects">{p.subjects.map(s => { const ready = p.cards.some(c => c.of === s.id), stuck = s.remake && making[s.id] !== 'busy'; return <li key={s.id} className="subject" data-problem={stuck}>
        <div><h3 className="label" dir="auto">{s.topic}</h3><p className="quiet" role={s.remake ? 'status' : undefined}>{about(s)}</p></div>
        <div className="row">{stuck && <button className="btn btn--tint" aria-label={`${t('Try again')}: ${s.topic}`} onClick={() => onMake(s)}>{t('Try again')}</button>}
          {ready && !stuck && <button className="btn btn--tint" aria-label={`${t('Practise')}: ${s.topic}`} onClick={() => onQuiz('extra', s.id)}>{t('Practise')}</button>}
          <button className="btn btn--text" aria-label={`${t('Change')}: ${s.topic}`} onClick={() => onSubject(s.id)}>{t('Change')}</button></div></li>; })}</ul>
        : <button className="choice choice--icon choice--study" onClick={() => onSubject('')}><Icon name="book" /><span className="label">{t('Add a subject')}</span><span className="quiet">{t('Type a topic or add photos of your notes. Nilai asks you questions on it.')}</span></button>}</section>
    <section className="push"><div className="bar"><h2 className="title">{t('Extra quests')}</h2><button className="btn btn--text" onClick={() => onNew('do')}>{t('Add a quest')}</button></div>
      {once.length > 0 && <ul className="quests gap">{once.map(x => { const name = questName(x, tr), done = x.done === date; return <li key={x.id} className="quest quest--mine" data-done={done}><span className="label" dir="auto">{name}</span>
        {done ? <span className="label with-icon"><Icon name="done" />{t('Done')}</span> : x.kind === 'do' ? <button className="btn btn--soft" aria-label={`${t('Mark done')}: ${name}`} onClick={() => onTick(x.id)}>{t('Mark done')}</button> : <button className="btn btn--soft" aria-label={`${t('Start')}: ${name}`} onClick={() => onRun(r.taskRun(x))}>{p.timer?.id === x.id ? t('Open') : t('Start')}</button>}
        {remove(x.id, name)}</li>; })}</ul>}
      <div className="tiles"><button className="choice choice--icon choice--move" onClick={() => onNew('focus')}><Icon name="timer" /><span className="label">{t('Focus timer')}</span><span className="quiet">{t('Any length, for any work')}</span></button>
        <button className="choice choice--icon choice--move" onClick={() => onNew('body')}><Icon name="workout" /><span className="label">{t('Workout')}</span><span className="quiet">{t('Six exercises, counted aloud')}</span></button></div></section>
    {p.cards.length > 0 && <div className="boss push"><div><h2 className="title">{t('Boss')}</h2><p className="quiet">{t('Your 5 weakest questions, out loud. Get 4 right to win.')}</p></div>
      <button className="btn btn--main" disabled={!all || boss} onClick={() => onQuiz('boss')}>{boss ? t('Beaten today') : all ? t('Face the boss') : t('{quests} to go', { quests: r.many(undone, 'daily quest') })}</button></div>}
  </div>;
}
