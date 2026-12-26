import { useEffect, useRef } from 'react';
import { changeName, fill, moveName, questName } from '../../shared/quests.ts';
import type { Change, ChatAction, NewQuest } from '../../shared/types.ts';
import { crisisLine, isCrisis } from '../../shared/safety.ts';
import { goalFor, items, nextItem, subject, tasksFull, weakest, type Progress } from '../lib/rules.ts';
import { errorText, Problem, useMic } from '../components/Mic.tsx';
import { answer, chatTurn } from '../lib/api.ts';
import { hush, say } from '../lib/audio.ts';
import { t, tr } from '../lib/words.ts';

export interface Message { from: 'you' | 'nilai'; text: string; spoken?: string; action?: ChatAction; quests?: NewQuest[]; changes?: Change[]; added?: boolean }
export interface ChatState { log: Message[]; draft: string }
const LIMIT = 500;

/** The copilot. It can offer one next step, new quests or changes to the plan as a button, but only a tap ever does them. */
export function Chat({ p, chat, onChat, onAction, onApply }: { p: Progress; chat: ChatState; onChat: (change: (c: ChatState) => ChatState) => void; onAction: (a: ChatAction) => void; onApply: (quests: NewQuest[], changes: Change[]) => void }) {
  const { mic, problem, setProblem, signal, record } = useMic();
  const { log, draft } = chat, asking = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null);
  const noted = p.subjects.filter(s => s.notes);
  const waiting = log.at(-1)?.from === 'you';
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [log.length]);
  // Leaving the page drops a question that has no answer yet, so it goes back into the box.
  const undo = () => onChat(c => c.log.at(-1)?.from === 'you' ? { log: c.log.slice(0, -1), draft: c.draft || c.log.at(-1)!.text } : c);
  useEffect(() => () => { asking.current?.abort(); undo(); }, []);

  const hear = (m: Message) => { say(m.text, p.lang, signal, m.spoken).catch(e => { if (!signal.aborted) setProblem(errorText(e)); }); };
  const send = async (raw: string, aloud = false) => {
    const message = raw.trim();
    if (!message || waiting) return;
    hush(); setProblem('');
    const add = (m: Message) => onChat(c => ({ ...c, log: [...c.log, m] }));
    onChat(c => ({ draft: '', log: [...c.log, { from: 'you', text: message }] }));
    // Answered here, so it works with no connection and past every limit.
    if (isCrisis(message)) return add({ from: 'nilai', text: crisisLine(p.lang) });
    const stop = asking.current = new AbortController(), left = items(p, fill).filter(x => !x.done).map(x => x.name);
    try {
      const r = await chatTurn({
        message, lang: p.lang, notes: noted.map(s => `${s.topic}:\n${s.notes}`.slice(0, Math.floor(7900 / noted.length))).join('\n\n'),
        history: log.slice(-6).map(({ from, text }) => ({ from, text: text.slice(0, 800) })),
        about: { goals: p.goals, blocker: p.blocker, topic: subject(p).slice(0, 80), subjects: p.subjects.map(s => s.topic), level: p.level, exam: p.subjects.map(s => s.exam).filter(x => x >= p.day.date).sort()[0] ?? '', today: p.day.date, left: left.join(', ').slice(0, 300) || 'nothing, all done', sizes: `${goalFor(p, 'recall')} questions, ${goalFor(p, 'focus')} focus minutes, ${moveName(p.move, goalFor(p, 'body'))}`, mine: p.tasks.map(t => `${questName(t)}${t.done === p.day.date ? ' (done)' : ''}`), missed: weakest(p.cards, 3).filter(c => c.misses).map(c => c.meaning || c.question) }
      }, stop.signal);
      const m: Message = { from: 'nilai', text: r.reply, spoken: r.spoken, action: r.action, quests: r.quests, changes: r.changes };
      add(m); if (aloud) hear(m);
    } catch (e) { undo(); if (!stop.signal.aborted) setProblem(errorText(e)); }
  };
  const next = nextItem(p), label: Partial<Record<ChatAction, string>> = {
    ...(p.cards.length && !p.day.quests.recall && { recall: t('Start the questions') }),
    ...(!p.day.quests.focus && { focus: t('Start {what}', { what: t('{n} minutes of focus', { n: goalFor(p, 'focus') }) }) }),
    ...(!p.day.quests.body && { body: t('Start {what}', { what: moveName(p.move, goalFor(p, 'body'), tr) }) }),
    notes: t('Add a subject'), plan: t('Change my plan')
  };
  const ideas = [next ? t("I don't feel like starting. Help me.") : t('What should I do tomorrow?'), p.subjects.length ? t('Explain the hardest part of {topic} simply.', { topic: p.subjects[0].topic }) : t('Make me a short workout for today.'), t('Add a daily quest to read for 10 minutes.'), t('Move my daily call to 7 in the evening.')];

  /** A quest is named the way the list shows it. The saved change keeps the English name, which is how it finds the quest. */
  const shown = (c: Change) => { const x = c.what === 'remove' && p.tasks.find(q => questName(q) === c.value); return x ? { ...c, value: questName(x, tr) } : c; };
  const tap = (m: Message) => (m.quests?.length ?? 0) + (m.changes?.length ?? 0), blocked = (m: Message) => tasksFull(p) && !m.changes?.length;
  const button = (m: Message) => blocked(m) ? t('Your list is full') : m.changes?.length ? tap(m) > 1 ? t('Make these {n} changes', { n: tap(m) }) : t('Make this change') : tap(m) > 1 ? t('Add these {n} quests', { n: tap(m) }) : t('Add this quest');

  return <section className="chat" aria-label={t('Ask Nilai')}>
    <div className="bar"><h2 className="title">{t('Ask Nilai')}</h2>{log.length > 0 && !waiting && <button className="btn btn--text" onClick={() => { hush(); setProblem(''); onChat(() => ({ log: [], draft: '' })); }}>{t('Clear')}</button>}</div>
    <div className="chat__log" aria-live="polite">
      {!log.length && <div className="stack-3"><p className="quiet">{t('Ask anything about study, focus or fitness, or tell it what you want to do. It makes quests, adds subjects and changes your plan, and you approve each change. It is an AI and can be wrong.')}</p>
        <div className="choices choices--one">{ideas.map(t => <button key={t} className="choice label" onClick={() => void send(t)}>{t}</button>)}</div></div>}
      {log.map((m, i) => <div key={i} className={`msg msg--${m.from}`}><p dir="auto" lang={m.from === 'nilai' ? p.lang : undefined}>{m.text}</p>
        {tap(m) > 0 && <ul className="quests">{m.changes?.map((c, k) => <li key={`c${k}`} className="label" dir="auto">{changeName(shown(c), tr)}</li>)}{m.quests?.map((q, k) => <li key={k} className="label" dir="auto">{questName(q, tr)}{q.daily && <span className="quiet"> {t('Every day')}</span>}</li>)}</ul>}
        {m.from === 'nilai' && <div className="msg__do">{tap(m) > 0 && (m.added ? <span className="gain">{m.changes?.length ? t('Done') : t('Added to your quests')}</span> : <button className="btn btn--window" disabled={blocked(m)} onClick={() => { onApply(m.quests ?? [], m.changes ?? []); onChat(c => ({ ...c, log: c.log.map((x, k) => k === i ? { ...x, added: true } : x) })); }}>{button(m)}</button>)}{m.action && label[m.action] && i === log.length - 1 && <button className="btn btn--window" onClick={() => onAction(m.action!)}>{label[m.action]}</button>}
          <button className="btn btn--text" onClick={() => hear(m)}>{t('Hear it')}</button></div>}</div>)}
      {waiting && <p className="quiet">{t('Thinking')}</p>}
      <div ref={end} />
    </div>
    <Problem text={problem} />
    <form className="chat__box" onSubmit={e => { e.preventDefault(); void send(draft); }}>
      <label className="field"><span className="sr">{t('Your message')}</span><textarea rows={2} maxLength={LIMIT} dir="auto" placeholder={t('Type, or tap the microphone')} value={draft} onChange={e => onChat(c => ({ ...c, draft: e.target.value }))}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); } }} /></label>
      <div className="chat__do">
        <button type="button" className="btn btn--soft" disabled={mic === 'thinking' || waiting} onClick={() => void record(async audio => { const r = await answer({ audio, lang: p.lang }, signal); if (r.heard) void send(`${draft} ${r.heard}`.slice(0, LIMIT), true); else setProblem(t("I didn't catch that. Tap to say it again.")); })}>{{ ready: t('Speak'), listening: t('Finish'), thinking: t('Hearing you') }[mic]}</button>
        {draft.length > LIMIT - 100 && <span className="quiet">{t('{n} left', { n: LIMIT - draft.length })}</span>}
        {waiting ? <button type="button" className="btn btn--main" onClick={() => asking.current?.abort()}>{t('Stop')}</button> : <button className="btn btn--main" disabled={!draft.trim()}>{t('Send')}</button>}
      </div>
      <p className="quiet small">{t("Chats aren't saved. Leave out private details.")}</p>
    </form>
  </section>;
}
