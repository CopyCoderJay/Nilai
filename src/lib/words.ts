import type { Lang } from '../../shared/langs.ts';
import { fill, type Say } from '../../shared/quests.ts';
import { hi } from '../words/hi.ts';
import { ta } from '../words/ta.ts';

/** Every fixed line of the menus, in English. English is the key, so a language without a list simply shows English. */
export type Word = keyof typeof ta;
// ponytail: both lists ship with the app, about 10 KB each when packed. Load them on demand once there are many.
export const WORDS: Partial<Record<Lang, Record<Word, string>>> = { ta, hi };
let list: Record<string, string> = {};
/** Sets the language of the menus. App calls it before it draws anything. */
export const menus = (lang: Lang) => { list = WORDS[lang] ?? {}; };
/** For a line that is only known while running, such as a quest's name. Anything not in the list stays as it is. */
export const tr: Say = (line, values) => fill(Object.hasOwn(list, line) ? list[line] : line, values);
/** For a fixed line. The build fails if a language is missing it. */
export const t: (line: Word, values?: Record<string, string | number>) => string = tr;
