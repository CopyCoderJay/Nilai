import { useState } from 'react';
import { cleanQuest, MOVES, moveName } from '../../shared/quests.ts';
import type { Move, NewQuest as Quest } from '../../shared/types.ts';
import type { Run } from '../lib/rules.ts';
import { t, tr } from '../lib/words.ts';

const KINDS = { focus: 'Timer', body: 'Exercise', do: 'To do' } as const;
const AMOUNTS = { focus: [5, 10, 15, 25, 45, 60], body: [5, 10, 15, 20, 25], do: [] };

/** Makes any quest, or starts a timer or an exercise straight away. */
export function NewQuest({ first, move: usual, full, onStart, onAdd, onCancel }: { first: Quest['kind']; move: Move; full: boolean; onStart: (r: Run) => void; onAdd: (q: Quest) => void; onCancel: () => void }) {
  const [kind, setKind] = useState(first), [name, setName] = useState(''), [move, setMove] = useState(usual), [amount, setAmount] = useState(10), [daily, setDaily] = useState(false);
  const chips = <T extends string | number>(label: string, all: readonly T[], value: T, pick: (v: T) => void, show: (v: T) => string) =>
    <fieldset className="chips"><legend className="label">{label}</legend>{all.map(v => <button type="button" key={v} className="chip" aria-pressed={v === value} onClick={() => pick(v)}>{show(v)}</button>)}</fieldset>;
  return <form className="screen" onSubmit={e => { e.preventDefault(); const q = cleanQuest({ kind, name, move, amount, daily }); if (q) onAdd(q); }}>
    <div className="bar"><h1 className="title">{t('New quest')}</h1><button type="button" className="btn btn--text" onClick={onCancel}>{t('Cancel')}</button></div>
    <div className="stack-3">
      {chips(t('What kind?'), Object.keys(KINDS) as Quest['kind'][], kind, k => { setKind(k); if (k !== 'do' && !AMOUNTS[k].includes(amount)) setAmount(10); }, k => t(KINDS[k]))}
      {kind === 'body' ? chips(t('Which exercise?'), Object.keys(MOVES) as Move[], move, setMove, m => tr(MOVES[m].label))
        : <label className="field">{kind === 'do' ? t('What will you do?') : t('What will you work on? (optional)')}<input maxLength={60} required={kind === 'do'} dir="auto" placeholder={kind === 'do' ? t('Drink water, clean my desk, call Amma') : t('Read, code, practise guitar')} value={name} onChange={e => setName(e.target.value)} /></label>}
      {kind !== 'do' && chips(kind === 'focus' ? t('How many minutes?') : move === 'plank' ? t('How many seconds?') : t('How many?'), AMOUNTS[kind], amount, setAmount, String)}
      <label className="check"><input type="checkbox" checked={daily} onChange={e => setDaily(e.target.checked)} />{t('Repeat every day')}</label>
      <p className="quiet">{daily ? t('It joins your daily quest and gives 20 XP.') : t('It gives 10 XP.')} {t('Five a day count.')}</p>
    </div>
    <div className="screen__foot">{full && <p className="quiet">{t('Your list is full. Remove a quest to add another.')}</p>}
      {kind !== 'do' && <button type="button" className="btn btn--main" onClick={() => onStart({ id: 'extra', kind, amount, move, name: name.trim() })}>{kind === 'body' ? t('Start {what}', { what: moveName(move, amount, tr) }) : t('Start {n} minutes', { n: amount })}</button>}
      <button className={`btn wide ${kind === 'do' ? 'btn--main' : 'btn--soft'}`} disabled={full}>{t('Add to my quests')}</button></div>
  </form>;
}
