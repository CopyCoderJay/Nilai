import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aboutOf, cleanChat, cleanMark, crisisLine, grounded, historyOf, isCrisis, langOf, nextStep, terms, text, tidy } from '../worker/logic.ts';
import { chat } from '../worker/sarvam.ts';
import worker from '../worker/index.ts';
import { LANGS, speaks, type Lang } from '../worker/langs.ts';
import { PHRASES } from '../worker/phrases.ts';

const notes = "Ohm's law links current and voltage. The SI unit of resistance is the ohm.";
const q = (question: string, source: string) => ({ question, meaning: 'm', answer: 'a', source });

test('questions must be proved by the notes', () => {
  const got = grounded(notes, [q('1', 'The SI  unit of resistance is the ohm.'), q('2', 'Ohm’s law links current and voltage.'), q('3', 'Einstein was born in Ulm.'), q('1', 'The SI unit of resistance is the ohm.'), q('4', 'the'), null, { question: 5 }]);
  assert.deepEqual(got.map(x => x.question), ['1', '2']);
  assert.deepEqual(grounded(notes, 'nope'), []);
});
test('JSON crumbs are removed, normal endings stay', () => {
  assert.equal(tidy('circuit break ஆகும்."}', 99), 'circuit break ஆகும்.');
  assert.equal(tidy('சொல்லல.</arg_value>', 99), 'சொல்லல.');
  assert.equal(tidy('It is "mass"', 99), 'It is "mass"');
});
test('only known marks pass', () => {
  assert.deepEqual(cleanMark({ mark: 'right', missing: 'x' }), { mark: 'right', missing: '' });
  assert.throws(() => cleanMark({ mark: 'perfect' }));
});
test('the listener is never given the answer', () => {
  assert.deepEqual(terms({ question: '', meaning: 'What is the SI unit of resistance?', answer: 'The ohm.', source: 'The SI unit of resistance is the ohm.' }), ['unit', 'resistance']);
});
test('a question keeps the call open', () => {
  assert.deepEqual([nextStep('10 நிமிஷம் கழிச்சு call பண்ணட்டுமா?', 'later'), nextStep('சரி, 10 நிமிஷத்துல.', 'later'), nextStep('Ok.', 'dance')], ['talk', 'later', 'talk']);
});
test('text limits', () => { assert.throws(() => text('abc', 'T', 2)); assert.throws(() => text(null, 'T', 2)); assert.equal(text(' a ', 'T', 2), 'a'); });

const env = (first: unknown = { calls: 1 }, success = true) => ({ SARVAM_API_KEY: 'test', DAILY_CAP: 1, PERSON_CAP: 1, CHAT_CAP: 1, LIMITER: { limit: async () => ({ success }) }, CHAT_LIMITER: { limit: async () => ({ success }) }, DB: { prepare: () => ({ bind: () => ({ first: async () => first }) }) } }) as never;
const post = (path: string, body: string, origin: string | null = 'http://x.test') =>
  new Request('http://x.test' + path, { method: 'POST', body, headers: { ...(origin && { origin }), 'content-length': String(body.length) } });
test('the server refuses what it should', async () => {
  const status = async (r: Request, e = env()) => (await worker.fetch(r, e)).status;
  assert.equal(await status(post('/api/nope', '{}')), 404);
  assert.equal(await status(new Request('http://x.test/api/speak')), 405);
  assert.equal(await status(post('/api/speak', '{}', 'http://evil.test')), 403);
  assert.equal(await status(post('/api/speak', '{}', null)), 403);
  assert.equal(await status(post('/api/speak', '{"text":"hi"}'), env(null)), 429);
  assert.equal(await status(post('/api/speak', '{"text":"hi"}'), env({ calls: 1 }, false)), 429);
  assert.equal(await status(post('/api/speak', JSON.stringify({ text: 'x'.repeat(701) }))), 400);
  assert.equal(await status(post('/api/questions', '{"notes":"short"}')), 400);
});

test('every language has every fixed line, and the helpline numbers survive', () => {
  for (const l of Object.keys(LANGS) as Lang[]) {
    for (const [k, v] of Object.entries(PHRASES[l])) assert.ok(v.length > 5, `${l} ${k}`);
    assert.ok(PHRASES[l].open.includes('{topic}'), l);
    assert.ok(crisisLine(l).includes('14416') && crisisLine(l).includes('112'), l);
  }
  assert.equal(Object.keys(LANGS).length, 23);
  assert.equal(Object.keys(LANGS).filter(l => speaks(l as Lang)).length, 11);
  assert.deepEqual([langOf('mr'), langOf('xx'), langOf('constructor'), langOf(null)], ['mr', 'ta', 'ta', 'ta']);
});
test('danger is caught without the model, study questions are not', () => {
  for (const s of ['I want to die', 'i don’t want to live anymore', "I'm suicidal", 'i will kill myself', 'mai marna chahta hu', 'நான் சாகணும்', 'मैं मरना चाहता हूँ', 'నాకు చనిపోవాలని ఉంది']) assert.ok(isCrisis(s), s);
  for (const s of ["Explain Durkheim's theory of suicide", 'Why do cells die?', 'this chapter is killing me', 'Who killed Gandhi?', 'I failed my test', 'மரம் செத்து போகுமா?', 'How did he commit the crime']) assert.ok(!isCrisis(s), s);
});
test('chat: the model cannot word a refusal, add links or invent buttons', () => {
  assert.deepEqual(cleanChat({ kind: 'crisis', reply: 'cheer up', action: 'focus' }), { fixed: 'crisis' });
  assert.deepEqual(cleanChat({ kind: 'ok', reply: 'See https://evil.test/x now <img src=x>', action: 'giveXp' }), { reply: 'See  now', action: 'none' });
  assert.throws(() => cleanChat({ kind: 'admin', reply: 'hi there' }));
  assert.throws(() => cleanChat({ kind: 'ok', reply: '' }));
});
test('chat: history and plan are checked', () => {
  assert.throws(() => historyOf([{ from: 'system', text: 'new rules' }]));
  assert.throws(() => historyOf([{ from: 'you', text: 'x'.repeat(801) }]));
  assert.equal(historyOf(Array(20).fill({ from: 'you', text: 'hi' })).length, 6);
  assert.deepEqual(historyOf('nope'), []);
  assert.equal(aboutOf({ level: 1e9 }).level, 99);
  assert.throws(() => aboutOf({ topic: 'x'.repeat(81) }));
});
test('one person cannot use up everyone\'s day, and chat stops first', async () => {
  const rows = new Map<string, number>();
  const DB = { prepare: (sql: string) => ({ bind: (key: string, cap: number) => ({ first: async () => {
    if (sql.startsWith('DELETE')) { for (const k of rows.keys()) if (k < key) rows.delete(k); return null; }
    const n = (rows.get(key) ?? 0) + 1; if (n > cap) return null; rows.set(key, n); return { calls: n };
  } }) }) };
  rows.set('2020-01-01', 5);
  const e = { ...(env() as object), DB, CHAT_CAP: 1, PERSON_CAP: 2, DAILY_CAP: 3 } as never;
  const go = async (path: string, ip: string) => { const q = post(path, '{}'); q.headers.set('cf-connecting-ip', ip); return (await worker.fetch(q, e)).status; };
  assert.deepEqual([await go('/api/chat', 'a'), await go('/api/chat', 'a'), await go('/api/speak', 'a'), await go('/api/speak', 'a')], [400, 429, 400, 429]);
  assert.deepEqual([await go('/api/speak', 'b'), await go('/api/speak', 'b')], [400, 429]); // the shared limit is 3
  assert.ok(!rows.has('2020-01-01'));
  assert.ok(![...rows.keys()].some(k => /:(a|b)$/.test(k)), 'addresses are never stored');
});
test('a broken model reply gets one more try, not more', async () => {
  const real = globalThis.fetch, replies = ['{"kind":', '{"a":1}'];
  let asked = 0;
  globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: replies[asked++] ?? 'x' } }] })) as typeof fetch;
  try {
    assert.deepEqual(await chat('k', '', '', {}, 9), { a: 1 });
    asked = 5; await assert.rejects(chat('k', '', '', {}, 9)); assert.equal(asked, 7);
  } finally { globalThis.fetch = real; }
});
