import { useState } from 'react';
import { readPhoto } from '../lib/api.ts';
import * as r from '../lib/rules.ts';
import { t } from '../lib/words.ts';

/** Adds or changes one subject. It closes at once, and the questions are written in the background. */
export function Subject({ p, id, onSave, onCancel }: { p: r.Progress; id: string; onSave: (p: r.Progress) => void; onCancel: () => void }) {
  const old = p.subjects.find(s => s.id === id), full = !old && p.subjects.length >= r.MOST_SUBJECTS;
  const [f, setF] = useState(() => old ?? r.newSubject('')), [problem, setProblem] = useState(''), [reading, setReading] = useState(''), [sure, setSure] = useState(false);
  const photos = async (files: File[]) => {
    setProblem('');
    try {
      for (const [i, file] of files.slice(0, 5).entries()) {
        setReading(files.length > 1 ? t('Reading page {n} of {of}', { n: i + 1, of: Math.min(files.length, 5) }) : t('Reading the page'));
        const page = await readPhoto(file);
        setF(x => { const had = x.notes.trim(); return { ...x, notes: `${had}${had && '\n\n'}${page}`.slice(0, 8000) }; });
      }
      if (files.length > 5) setProblem(t('Nilai read the first 5 photos. Add the rest now.'));
    } catch (e) { setProblem(e instanceof Error ? e.message : t('Try again.')); }
    setReading('');
  };
  const notes = f.notes.trim(), length = notes.length, byAi = f.ai && notes === old?.notes;
  const next = r.saveSubject(p, { ...f, topic: f.topic.trim(), notes, ai: byAi }), remakes = next.subjects.find(s => s.id === f.id)?.remake;
  return <form className="screen" onSubmit={e => { e.preventDefault(); onSave(next); }}>
    <div className="bar"><h1 className="title">{old ? t('Change subject') : t('Add a subject')}</h1><button type="button" className="btn btn--text" onClick={onCancel}>{t('Cancel')}</button></div>
    {full ? <p className="quiet">{t('You have {n} subjects, and that is the most Nilai can hold. Remove one to add another.', { n: r.MOST_SUBJECTS })}</p> : <><div className="stack-3">
      <label className="field">{t('What do you want to study?')}<input required minLength={2} maxLength={60} dir="auto" placeholder={t('Class 12 physics, electricity')} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })} /></label>
      <label className="field">{t('Exam date (optional)')}<input type="date" value={f.exam} onChange={e => setF({ ...f, exam: e.target.value })} /></label>
      <label className="btn btn--soft photo" data-busy={!!reading}><input type="file" accept="image/*" multiple disabled={!!reading} onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; if (files.length) void photos(files); }} /><span role="status">{reading || t('Add photos of your book or notes')}</span></label>
      <p className="quiet">{t('Sarvam reads the photos and keeps them for up to 45 days. Leave out anything private.')}</p>
      <label className="field">{byAi ? t('Notes Nilai wrote for you. Check them') : t('Your notes (optional)')}<textarea name="notes" rows={7} minLength={120} maxLength={8000} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} aria-describedby="count" /></label>
      <p className="quiet" id="count">{!length ? t('No notes? Nilai writes a short lesson and questions on the topic.') : length < 120 ? t('Add at least a paragraph in full sentences.') : t('{n} of {of} characters.', { n: length, of: 8000 })}{old && remakes && ` ${t('New questions replace the old ones.')}`}</p>
    </div>
    <div className="screen__foot">{problem && <div className="notice notice--problem wide" role="alert"><p>{problem}</p></div>}
      <button className="btn btn--main" disabled={!!reading}>{remakes ? t('Save and make questions') : t('Save')}</button>
      {old && (sure ? <div className="notice notice--problem wide" role="alert"><p>{t("This deletes the notes and questions on {topic}. You can't undo it.", { topic: old.topic })}</p><button type="button" className="btn btn--soft" onClick={() => onSave(r.removeSubject(p, id))}>{t('Yes, remove it')}</button><button type="button" className="btn btn--text" onClick={() => setSure(false)}>{t('Keep it')}</button></div>
        : <button type="button" className="btn btn--text" onClick={() => setSure(true)}>{t('Remove this subject')}</button>)}</div></>}
  </form>;
}
