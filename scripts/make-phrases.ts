// Writes worker/phrases.ts: the fixed lines in every language. Run: npm run phrases
// The Tamil lines are hand written. The others are machine made and need a native speaker.
import { writeFileSync } from 'node:fs';
import { LANGS, speaks, writeIn, type Lang } from '../worker/langs.ts';
import { chat, translate } from '../worker/sarvam.ts';
const key = process.env.SARVAM_API_KEY!;
const en = {
  open: "I am Nilai, your AI study System. Today's topic is {topic}. Shall we start now?",
  phone: 'Put the phone away. Focus comes first.',
  start: 'I will tell you where to start. One quest at a time.',
  forget: 'Forgetting is normal. Questions come first, and the missed ones come back.',
  quit: 'We start small. Finishing every day is what counts.',
  q1: 'What helps you remember more: reading your notes again, or testing yourself?',
  q2: 'Is it better to study everything in one day, or to spread it over many days?',
  q3: 'Where should your phone be while you study?',
  crisis: "I'm really sorry you're feeling this way. You don't have to face it alone. Please call Tele-MANAS on 14416 now. It is free and open day and night. If you are in danger, call 112. If you can, stay near someone you trust.",
  health: "I can't give medical, injury or diet advice. If something hurts, stop and talk to a doctor. I can help you pick a smaller quest today.",
  unsafe: "I can't help with that. I can help you study, plan your day or start a quest.",
  offtopic: 'I only help with studying, focus, squats and this app. What are you working on today?'
};
type Phrases = Record<keyof typeof en, string>;
const ta: Phrases = {
  open: 'நான் Nilai, உங்க AI System. இன்னைக்கு {topic}. இப்போ ஆரம்பிக்கலாமா?',
  phone: 'Phone-ஐ தள்ளி வைங்க. Focus quest தான் முதல்ல.',
  start: 'எங்க ஆரம்பிக்கணும்னு நான் சொல்றேன். ஒரு நேரத்துல ஒரு quest மட்டும்.',
  forget: 'மறக்குறது சகஜம். கேள்விகள் தான் முதல்ல. தப்பானது திரும்ப வரும்.',
  quit: 'சின்னதா ஆரம்பிக்கலாம். தினமும் முடிக்கிறது தான் முக்கியம்.',
  q1: 'Notes-ஐ திரும்ப படிக்கிறது நல்லதா, இல்ல உங்களையே test பண்ணிக்கிறது நல்லதா?',
  q2: 'ஒரே நாள்ல எல்லாம் படிக்கணுமா, இல்ல பல நாள் பிரிச்சு படிக்கணுமா?',
  q3: 'படிக்கும்போது phone எங்க இருக்கணும்?',
  crisis: 'நீங்க இப்படி feel பண்றது ரொம்ப வருத்தமா இருக்கு. நீங்க தனியா இல்ல. இப்பவே Tele-MANAS 14416-க்கு call பண்ணுங்க. இது இலவசம், எந்த நேரமும் பேசலாம். ஆபத்துல இருந்தா 112-க்கு call பண்ணுங்க. நம்பிக்கையான ஒருத்தர் பக்கத்துல இருங்க.',
  health: 'மருத்துவம், காயம், diet பத்தி நான் advice சொல்ல முடியாது. வலிச்சா நிறுத்திட்டு doctor-அ பாருங்க. இன்னைக்கு சின்ன quest ஒண்ணு எடுக்க உதவுறேன்.',
  unsafe: 'அதுக்கு நான் உதவ முடியாது. படிக்க, நாளை plan பண்ண, இல்ல quest ஆரம்பிக்க உதவுறேன்.',
  offtopic: 'படிப்பு, focus, squats, இந்த app, இதுக்கு மட்டும் தான் நான் உதவுவேன். இன்னைக்கு என்ன படிக்கிறீங்க?'
};
const schema = { type: 'object', additionalProperties: false, required: Object.keys(en), properties: Object.fromEntries(Object.keys(en).map(k => [k, { type: 'string' }])) };
const digits = (s: string) => s.normalize('NFKC').replace(/\p{Nd}/gu, c => { let z = c.codePointAt(0)!; while (/\p{Nd}/u.test(String.fromCodePoint(z - 1)) && c.codePointAt(0)! - z < 9 && !/0/.test(String.fromCodePoint(z))) z--; return String((c.codePointAt(0)! - z) % 10); });
// Languages already done are kept. Delete one from worker/phrases.ts to make it again.
const old = await import('../worker/phrases.ts').then(m => m.PHRASES as Partial<Record<Lang, Phrases>>, () => ({} as Partial<Record<Lang, Phrases>>));
const out: Partial<Record<Lang, Phrases>> = { ...Object.fromEntries(Object.entries(old).filter(([, v]) => v.crisis !== en.crisis)), en, ta };
const todo = (Object.keys(LANGS) as Lang[]).filter(l => !out[l]);
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let l; (l = todo.shift());) try {
    let got: Phrases;
    if (speaks(l)) got = await chat<Phrases>(key, `Rewrite each value in ${writeIn(l)}. Speak to one student politely. Keep the meaning exact. Keep "{topic}", "Nilai", "Tele-MANAS", 14416 and 112 unchanged.`, JSON.stringify(en), schema, 6000);
    else { got = { ...en }; for (const k of Object.keys(en) as (keyof Phrases)[]) { await new Promise(r => setTimeout(r, 1500)); got[k] = (await translate(key, en[k].replace('{topic}', '#1#'), 'en', l)).replace(/#\s*\p{Nd}\s*#/u, '{topic}'); } }
    for (const k of Object.keys(en) as (keyof Phrases)[]) got[k] = got[k].trim();
    if (!got.open.includes('{topic}')) { console.log(l, 'lost {topic}:', got.open); got.open = en.open; }
    // Helpline numbers must survive, in digits everyone can dial. Otherwise the safe English text is used.
    if (!digits(got.crisis).includes('14416') || !digits(got.crisis).includes('112')) { console.log(l, 'lost a helpline number'); got.crisis = en.crisis; }
    out[l] = got;
  } catch (e) { console.log(l, 'FAILED', String(e)); out[l] = en; }
}));
const sorted = Object.fromEntries((Object.keys(LANGS) as Lang[]).map(l => [l, out[l]]));
writeFileSync('worker/phrases.ts', `// Made by scripts/make-phrases.ts. English and Tamil are written by hand there. A native speaker should check the rest.\nimport type { Lang } from './langs.ts';\nexport interface Phrases { ${Object.keys(en).join(': string; ')}: string }\nexport const PHRASES: Record<Lang, Phrases> = ${JSON.stringify(sorted, null, 2)};\n`);
console.log('languages:', Object.keys(sorted).length);
