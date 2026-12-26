import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { MOVES, questName } from '../shared/quests.ts';
import { DETAILS } from '../src/lib/plans.ts';
import * as r from '../src/lib/rules.ts';
import { menus, tr, WORDS } from '../src/lib/words.ts';

afterEach(() => menus('en'));
const gaps = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const read = (dir: string): string => readdirSync(dir, { withFileTypes: true }).map(f => f.isDirectory() ? f.name === 'words' ? '' : read(`${dir}/${f.name}`) : /\.tsx?$/.test(f.name) ? readFileSync(`${dir}/${f.name}`, 'utf8') : '').join('\n');

test('every translated line is filled in and keeps its numbers and names', () => {
  for (const [lang, list] of Object.entries(WORDS)) for (const [en, line] of Object.entries(list)) {
    assert.ok(line.trim(), `${lang}: ${en}`);
    assert.equal(gaps(line), gaps(en), `${lang}: ${en}`);
  }
});
test('lines that are only known while running are in the lists', () => {
  const dynamic = [...Object.values(MOVES).flatMap(m => [m.label, m.trains]), ...Object.values(DETAILS).flatMap(d => 'picks' in d ? d.picks.flatMap(x => x.quest.kind === 'body' ? [] : [x.hint, x.quest.name]) : []), 'Never missed a call', 'Chapter breaker', 'Focus', 'your daily quest'];
  const server = [...['routes', 'index', 'limits'].map(f => readFileSync(`worker/${f}.ts`, 'utf8')).join('\n').matchAll(/(?:BadInput\(|say\(|return |\? |: )(?:'([^'\n]*)'|"([^"\n]*)")/g)].map(m => m[1] ?? m[2]).filter(s => /^[A-Z].*\.$/.test(s) && !/^(Not found|Use POST|Open Nilai|That is too large|The question could|The chat could|Nilai has no voice)/.test(s));
  assert.ok(server.length >= 14, `found only ${server.length} server messages`);
  for (const [lang, list] of Object.entries(WORDS)) for (const s of [...dynamic, ...server]) assert.ok(Object.hasOwn(list, s), `${lang} is missing: ${s}`);
});
test('no line is left over from a screen that changed', () => {
  const code = read('src') + read('shared') + read('worker');
  for (const en of Object.keys(WORDS.ta!)) if (!/^\{n\} (question|subject|day|point|daily quest)s?$/.test(en)) assert.ok(code.includes(en), `not used: ${en}`);
});
test('names change with the menus, and what the person wrote never does', () => {
  const quest = { kind: 'focus' as const, name: 'Read a book', move: 'squats' as const, amount: 10, daily: true }, own = { ...quest, kind: 'do' as const, name: 'Call {n} constructor' };
  const p = r.addTasks({ ...r.fresh('2026-12-26'), goals: ['unsure' as const], lang: 'ta' as const }, [quest]);
  menus('ta');
  assert.equal(r.items(p)[0].name, 'புத்தகம் வாசிக்க, 10 நிமிடம்');
  assert.equal(questName(quest), 'Read a book, 10 minutes'); // saved data and the assistant keep the English name
  assert.equal(questName(own, tr), own.name);
  assert.equal(tr('constructor'), 'constructor');
  assert.equal(r.applyChange(p, { what: 'remove', value: questName(quest) }, new Date()).tasks.length, 0);
  menus('bn'); // no list yet, so English
  assert.equal(r.items(p)[0].name, 'Read a book, 10 minutes');
});
