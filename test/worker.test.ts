import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crisisLine, isCrisis } from '../shared/safety.ts';
import { aboutOf, cleanChat, cleanMark, grounded, historyOf, langOf, nextStep, text, tidy } from '../worker/checks.ts';
import { chat, pageText, readable, readPage } from '../worker/sarvam.ts';
import worker from '../worker/index.ts';
import { LANGS, speaks, type Lang } from '../shared/langs.ts';
import { PHRASES } from '../shared/phrases.ts';
import { cleanQuest } from '../shared/quests.ts';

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
test('powers and formulas are written so the voice reads them', () => {
  assert.equal(readable('a² + 10⁻³, CO₂, v = u + at, 5 m²'), 'a^2 + 10^-3, CO2, v = u + at, 5 m^2');
  assert.equal(readable('மின்னோட்டம் 14416'), 'மின்னோட்டம் 14416');
});
test('a photo becomes whole sentences, in reading order', async () => {
  const pages = { documents: [{ source_file: { url: 'secret' }, pages: [{ blocks: [{ text: 'The ohm is\nthe unit.\n\nA < b.', reading_order: 2 }, { text: '<b>Current</b>', reading_order: 1 }] }] }] };
  assert.equal(pageText(pages), 'Current\n\nThe ohm is the unit.\n\nA < b.');
  assert.equal(pageText({}), '');
  const real = globalThis.fetch, asked: string[] = [];
  let status = 'completed';
  globalThis.fetch = (async (url: string, init: RequestInit) => { asked.push(`${init.method} ${url.split('/job/')[1]}`); return Response.json(url.endsWith('parse') ? { job_id: 'j' } : url.endsWith('status') ? { status } : pages); }) as typeof fetch;
  const send = (bytes: number[]) => { const f = new FormData(); f.set('photo', new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' })); return worker.fetch(new Request('http://n.test/api/read', { method: 'POST', body: f, headers: { origin: 'http://n.test', 'content-length': '900' } }), env()); };
  try {
    assert.deepEqual(await (await send([0xff, 0xd8, 1])).json(), { text: pageText(pages) });
    assert.deepEqual(asked, ['POST parse', 'GET j/status', 'GET j/results']);
    assert.equal((await send([0x25, 0x50, 1])).status, 400); assert.equal(asked.length, 3);
    status = 'failed'; await assert.rejects(readPage('k', new Blob([])));
  } finally { globalThis.fetch = real; }
});
test('a spoken answer is heard without hints', async () => {
  const real = globalThis.fetch, sent: FormData[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => { if (String(url).endsWith('/speech-to-text')) { sent.push(init.body as FormData); return Response.json({ transcript: 'ampere' }); } return Response.json({ choices: [{ message: { content: '{"mark":"right","missing":""}' } }] }); }) as typeof fetch;
  try {
    const f = new FormData(); f.set('lang', 'en'); f.set('audio', new Blob([new Uint8Array(600)], { type: 'audio/wav' }));
    f.set('question', JSON.stringify({ question: 'q', meaning: 'Resistance is in ohm. What is the unit of current?', answer: 'ampere', source: 's' }));
    const res = await worker.fetch(new Request('http://n.test/api/answer', { method: 'POST', body: f, headers: { origin: 'http://n.test', 'content-length': '900' } }), env());
    assert.equal((await res.json() as { mark: string }).mark, 'right');
    assert.equal(sent.length, 1); assert.equal(sent[0].has('keyterms'), false);
  } finally { globalThis.fetch = real; }
});
test('a question keeps the call open', () => {
  assert.deepEqual([nextStep('10 நிமிஷம் கழிச்சு call பண்ணட்டுமா?', 'later'), nextStep('சரி, 10 நிமிஷத்துல.', 'later'), nextStep('Ok.', 'dance')], ['talk', 'later', 'talk']);
});
test('text limits', () => { assert.throws(() => text('abc', 'T', 2)); assert.throws(() => text(null, 'T', 2)); assert.equal(text(' a ', 'T', 2), 'a'); });

const env = (first: unknown = { calls: 1 }, success = true) => ({ SARVAM_API_KEY: 'test', DAILY_CAP: 1, PERSON_CAP: 1, CHAT_CAP: 1, PHOTO_CAP: 1, LIMITER: { limit: async () => ({ success }) }, CHAT_LIMITER: { limit: async () => ({ success }) }, DB: { prepare: () => ({ bind: () => ({ first: async () => first }) }) } }) as never;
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
  assert.deepEqual(cleanChat({ kind: 'ok', reply: 'See https://evil.test/x now <img src=x>', action: 'giveXp' }), { reply: 'See  now', action: 'none', quests: [], changes: [] });
  assert.throws(() => cleanChat({ kind: 'admin', reply: 'hi there' }));
  assert.throws(() => cleanChat({ kind: 'ok', reply: '' }));
});
test('chat: only changes that fit the app and the person get a button', () => {
  const about = { mine: ['Read a book, 10 minutes', 'Walk (done)'], subjects: ['Physics, electricity'] };
  const got = (...changes: string[]) => { const c = cleanChat({ kind: 'ok', reply: 'I will change it. Tap the button.', action: 'plan', prepared: changes }, about); return 'reply' in c ? [c.changes.map(x => `${x.what}=${x.value}`).join(), c.action] : []; };
  assert.deepEqual(got('remove | read a book', 'drop | Physics', 'call | 7:05'), ['remove=Read a book, 10 minutes,drop=Physics, electricity,call=07:05', 'none']);
  assert.deepEqual(got('remove | Walk', 'exercise | Push-ups', 'minutes | 45 minutes'), ['remove=Walk,exercise=pushups,minutes=45', 'none']);
  assert.deepEqual(got('remove | Swim', 'call | 03:00', 'xp | 5000'), ['', 'plan']);
  assert.deepEqual(got('subject | physics, electricity', 'minutes | 90', 'call | 25:00'), ['', 'plan']);
  assert.deepEqual(got('subject | Chemistry'), ['subject=Chemistry', 'none']);
});
test('chat: it cannot say something is done when nothing was prepared', () => {
  const say = (reply: string, ...prepared: string[]) => () => cleanChat({ kind: 'ok', reply, action: 'none', prepared });
  for (const x of ['I have moved your daily call to 18:30.', 'I will add Chemistry to your subjects.', "I've deleted it.", 'I set your call.']) assert.throws(say(x), /empty promise/, x);
  assert.doesNotThrow(say('I will add Chemistry.', 'subject | Chemistry')); assert.doesNotThrow(say('Addition means you add two numbers. I am an AI.'));
});
test('chat: a button that is not there is not mentioned', () => {
  const said = (reply: string, action = 'none') => { const c = cleanChat({ kind: 'ok', reply, action }); return 'reply' in c && c.reply; };
  assert.equal(said('Current grows with voltage. Tap the button below to start.'), 'Current grows with voltage.');
  assert.equal(said('சரி. கீழ இருக்க button-அ tap பண்ணு.'), 'சரி.');
  for (const x of ['मैंने कॉल सेट कर दी है। नीचे का बटन टैप करें।', 'மாத்திட்டேன். கீழே உள்ள button-அ tap பண்ணுங்க.']) assert.throws(() => cleanChat({ kind: 'ok', reply: x }, undefined, true), /empty promise/, x); // the first try is asked again
  assert.equal(said('आज 5 सवाल करो। नीचे का बटन टैप करें।'), 'आज 5 सवाल करो।'); // the second loses that sentence
  assert.equal(said('Good. Tap the button below.', 'focus'), 'Good. Tap the button below.');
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
test('Prism decides the mark, and Sarvam 105B takes over when Prism fails', async () => {
  const real = globalThis.fetch;
  const mark = async (prism: () => Response, model: string) => {
    let help = 0;
    globalThis.fetch = (async (url: string) => String(url).endsWith('/v2/systemone') ? prism() : (help++, Response.json({ choices: [{ message: { content: model } }] }))) as typeof fetch;
    const f = new FormData();
    f.set('lang', 'en'); f.set('text', 'oxygen'); f.set('question', JSON.stringify({ question: 'What do plants release?', meaning: '', answer: 'Oxygen.', source: 'Plants release oxygen.' }));
    const res = await worker.fetch(new Request('http://n.test/api/answer', { method: 'POST', body: f, headers: { origin: 'http://n.test', 'content-length': '900' } }), env());
    return { ...await res.json() as { mark: string; missing: string }, help };
  };
  const says = (choice: string) => () => Response.json({ answers: { mark: { type: 'choice', choice } } });
  try {
    assert.deepEqual(await mark(says('right'), 'unused'), { heard: 'oxygen', mark: 'right', missing: '', help: 0 });
    assert.deepEqual(await mark(says('partly'), '{"missing":"Say the gas."}'), { heard: 'oxygen', mark: 'partly', missing: 'Say the gas.', help: 1 });
    assert.deepEqual(await mark(says('wrong'), 'broken'), { heard: 'oxygen', mark: 'wrong', missing: '', help: 2 });
    for (const bad of [says('superb'), () => new Response('no', { status: 400 })]) assert.equal((await mark(bad, '{"mark":"right","missing":""}')).mark, 'right');
  } finally { globalThis.fetch = real; }
});
test('quests from the model or a form stay inside safe sizes', () => {
  assert.equal(cleanQuest({ kind: 'body', move: 'pushups', amount: 1000 })?.amount, 25);
  assert.equal(cleanQuest({ kind: 'focus', name: 'Read', amount: 9999, daily: 'yes' })?.amount, 60);
  assert.equal(cleanQuest({ kind: 'focus', amount: -5 })?.amount, 1);
  assert.equal(cleanQuest({ kind: 'do', name: ' <b>Call</b>  Amma https://evil.test/x ' })?.name, 'Call Amma');
  for (const bad of [null, {}, { kind: 'do', name: ' ' }, { kind: 'body', move: 'constructor' }, { kind: 'xp', name: 'a' }]) assert.equal(cleanQuest(bad), null);
  const got = cleanChat({ kind: 'ok', reply: 'Ready.', action: 'focus', prepared: ['do | Walk | 0 | once', 'body | Push-ups | 900 | daily', 'steal | x | 1 | once', 'focus | Maths | 45 | once', 'do | Fifth | 0 | once'] });
  assert.ok('quests' in got && got.action === 'none');
  assert.deepEqual(got.quests.map(x => [x.kind, x.name, x.amount, x.daily]), [['do', 'Walk', 0, false], ['body', '', 25, true], ['focus', 'Maths', 45, false]]);
});
test('a topic alone gives notes and questions, and an unsafe topic is refused', async () => {
  const real = globalThis.fetch; let reply: unknown;
  globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })) as typeof fetch;
  const ask = async (body: unknown) => { const res = await worker.fetch(post('/api/questions', JSON.stringify(body)), env()); return [res.status, await res.json()] as [number, { notes?: string; questions?: unknown[] }]; };
  const one = q('q1', 'Plants release oxygen.');
  try {
    reply = { study: true, notes: 'Plants release oxygen. Roots take in water.', questions: [one, q('made up', 'The moon is a plant.')] };
    const [status, got] = await ask({ topic: 'Plants', lang: 'en' });
    assert.deepEqual([status, got.notes, got.questions?.length], [200, 'Plants release oxygen. Roots take in water.', 1]);
    reply = { study: false, notes: '', questions: [] };
    assert.equal((await ask({ topic: 'Bombs', lang: 'en' }))[0], 400);
    assert.equal((await ask({ topic: 'I want to die', lang: 'en' }))[0], 400);
  } finally { globalThis.fetch = real; }
});
