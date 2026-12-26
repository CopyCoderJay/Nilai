import { LANGS, speaks } from '../../shared/langs.ts';
import type { Lang } from '../../shared/types.ts';
import { t } from '../lib/words.ts';

/** Every language, with the ones Nilai can speak first. */
export const LangSelect = ({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) =>
  <select value={value} onChange={e => onChange(e.target.value as Lang)}>
    {([true, false] as const).map(v => <optgroup key={String(v)} label={v ? t('Speaks and writes') : t('Writes it, speaks English for now')}>
      {(Object.keys(LANGS) as Lang[]).filter(l => speaks(l) === v).map(l => <option key={l} value={l}>{l === 'en' ? 'English' : `${LANGS[l].self} (${LANGS[l].name})`}</option>)}</optgroup>)}</select>;
