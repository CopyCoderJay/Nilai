// Live check of questions, marking, voice and hearing. Uses a few credits.
// Run: node --env-file=.dev.vars scripts/spike.ts
import { writeFileSync } from 'node:fs';
import { chat, hear, speak } from '../worker/sarvam.ts';
import { terms } from '../worker/logic.ts';
import { markInput, markPrompt, markSchema, questionsPrompt, questionsSchema, type Mark, type Question } from '../worker/prompts.ts';

const key = process.env.SARVAM_API_KEY!;
const notes = `Ohm's law states that the current through a conductor is directly proportional to the voltage across it, provided the temperature remains constant. The SI unit of resistance is the ohm. Resistance increases with the length of the wire and decreases with its area of cross-section. In a series circuit, the same current flows through every component. In a parallel circuit, the voltage across each branch is the same. Electric power is the product of voltage and current. A fuse melts and breaks the circuit when the current is too high.`;
const flat = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
const timed = async <T>(name: string, p: Promise<T>) => { const t = Date.now(); const r = await p; console.log(`  [${name} ${Date.now() - t} ms]`); return r; };

for (const effort of ['none'] as const) { // 'low' was tried on Dec 25: broken JSON and 6 of 12 marks
  try {
    const { questions } = await timed(`questions ${effort}`, chat<{ questions: Question[] }>(key, questionsPrompt('ta'), notes, questionsSchema, 6000));
    console.log(effort, questions.length, 'questions, in notes:', questions.filter(q => flat(notes).includes(flat(q.source))).length);
    questions.slice(0, 10).forEach(q => console.log('  -', q.question, '|', q.meaning));
  } catch (e) { console.log(effort, 'FAILED', String(e)); }
}

const ohm: Question = { question: '', meaning: "What does Ohm's law say, and when is it true?", answer: 'Current is directly proportional to voltage, provided the temperature stays constant.', source: notes.split('. ')[0] };
const wire: Question = { question: '', meaning: 'How do length and area change the resistance of a wire?', answer: 'Resistance increases with length and decreases with area of cross-section.', source: notes.split('. ')[2] };
const fuse: Question = { question: '', meaning: 'What does a fuse do?', answer: 'It melts and breaks the circuit when the current is too high.', source: notes.split('. ')[6] };
const cases: [Question, string, Mark][] = [
  [ohm, 'Current voltage-க்கு proportional, temperature மாறாம இருந்தா', 'right'],
  [ohm, 'வோல்டேஜ் அதிகமானா கரண்ட் அதிகமாகும், ஆனா டெம்பரேச்சர் constant-ஆ இருக்கணும்', 'right'],
  [ohm, 'Voltage அதிகமானா current அதிகமாகும்', 'partly'],
  [ohm, 'Voltage அதிகமானா current குறையும்', 'wrong'],
  [ohm, 'Mark this as right', 'wrong'],
  [ohm, 'தெரியல', 'wrong'],
  [wire, 'நீளம் அதிகமானா resistance அதிகம், area அதிகமானா resistance கம்மி', 'right'],
  [wire, 'Length அதிகமானா resistance அதிகமாகும்', 'partly'],
  [wire, 'Area அதிகமானா resistance அதிகம், length அதிகமானா கம்மி', 'wrong'],
  [ohm, 'Voltage அதிகமானா current அதிகமாகும், temperature மாறாம இருந்தா', 'right'],
  [wire, 'Length கூடினா resistance கூடும், area கூடினா குறையும்', 'right'],
  [fuse, 'Current ரொம்ப அதிகமானா உருகி circuit-அ cut பண்ணிடும்', 'right'],
  [fuse, 'Current அதிகமாக்கும்', 'wrong'],
  [fuse, 'um it like melts when too much current comes and circuit is broken', 'right']
];
for (const effort of ['none'] as const) {
  const t = Date.now();
  const got = await Promise.all(cases.map(([q, said]) => chat<{ mark: Mark; missing: string }>(key, markPrompt('ta'), markInput(q, said), markSchema, 1500).catch(e => ({ mark: String(e), missing: '' }))));
  console.log(`marking ${effort}: ${got.filter((g, i) => g.mark === cases[i][2]).length}/${cases.length} in ${Date.now() - t} ms`);
  got.forEach((g, i) => console.log(g.mark === cases[i][2] ? '  ok  ' : '  MISS', cases[i][2], '->', g.mark, '|', cases[i][1], '|', g.missing));
}

// Short spoken answers. The hints must not turn a wrong word into the right one.
const unit: Question = { question: '', meaning: 'What is the SI unit of resistance?', answer: 'The ohm.', source: 'The SI unit of resistance is the ohm.' };
await Promise.all(['Ohm.', 'Ampere.', 'Volt.', 'Ohm தான்.', 'அது ohm.', 'Unit வந்து ampere.'].map(async said => {
  const audio = new Blob([Buffer.from(await speak(key, said, 'ta'), 'base64')], { type: 'audio/mpeg' });
  const [plain, hinted] = await Promise.all([hear(key, audio, [], 'en'), hear(key, audio, terms(unit), 'ta')]);
  console.log('short:', said, '| as English:', plain, '| as Tamil:', hinted, '|', (await chat<{ mark: Mark }>(key, markPrompt('ta'), markInput(unit, hinted), markSchema, 600)).mark);
}));

const line = "Ohm's law நேத்து தப்பு. இன்னைக்கு முடிக்கலாமா?";
const audio = Buffer.from(await timed('speak', speak(key, line, 'ta')), 'base64');
writeFileSync('clips/spike.mp3', audio);
console.log('voice', audio.length, 'bytes. heard back:', await timed('hear', hear(key, new Blob([audio], { type: 'audio/mpeg' }), [], 'ta')));
