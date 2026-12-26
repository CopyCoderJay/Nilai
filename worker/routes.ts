import { speaks } from '../shared/langs.ts';
import { PHRASES } from '../shared/phrases.ts';
import { crisisLine, isCrisis } from '../shared/safety.ts';
import type { CallAction, Lang, Mark, Question } from '../shared/types.ts';
import { aboutOf, BadInput, blockerOf, cleanChat, cleanMark, goalsOf, grounded, historyOf, langOf, nextStep, text, tidy } from './checks.ts';
import { callPrompt, callSchema, chatPrompt, chatSchema, markInput, markPrompt, markSchema, missingPrompt, missingSchema, questionsPrompt, questionsSchema, topicPrompt, topicSchema } from './prompts.ts';
import { chat, decideMark, hear, readPage, speak, translate } from './sarvam.ts';

export const MAX_AUDIO = 1_000_000;

/** The chat model reads and writes 11 languages. For the other 12 it works in English and Sarvam Translate does both ends. */
const toModel = (key: string, s: string, lang: Lang) => speaks(lang) ? s : translate(key, s, lang, 'en');
async function toStudent(key: string, s: string, lang: Lang): Promise<{ text: string; spoken?: string }> {
  return speaks(lang) || !s ? { text: s } : { text: await translate(key, s, 'en', lang) || s, spoken: s };
}

function audioFrom(form: FormData): Blob {
  const audio = form.get('audio');
  if (!(audio instanceof Blob) || audio.size < 500) throw new BadInput('The recording was empty.');
  if (audio.size > MAX_AUDIO) throw new BadInput('The recording is too long.');
  return audio;
}
function questionFrom(raw: unknown): Question {
  let q: Partial<Question>;
  try { q = JSON.parse(text(raw, 'Question', 4000)); } catch { throw new BadInput('The question could not be read.'); }
  return { question: text(q?.question, 'Question', 300, 1), meaning: text(q?.meaning, 'Meaning', 300), answer: text(q?.answer, 'Answer', 500, 1), source: text(q?.source, 'Source', 600) };
}

/** Prism picks the mark. If it fails, Sarvam 105B marks as before, so a quest never stops here. */
async function markAnswer(key: string, q: Question, said: string, lang: Lang): Promise<{ mark: Mark; missing: string }> {
  let mark: Mark;
  try { mark = await decideMark(key, q, said); } catch { return chat(key, markPrompt(lang), markInput(q, said), markSchema, 600, cleanMark); }
  if (mark === 'right') return { mark, missing: '' };
  // The mark stands even when the line of help cannot be written: the notes are shown under it anyway.
  const missing = await chat<{ missing: unknown }, string>(key, missingPrompt(lang, mark), markInput(q, said), missingSchema, 300, v => tidy(v.missing, 240)).catch(() => '');
  return { mark, missing };
}

export const routes: Record<string, (req: Request, key: string) => Promise<unknown>> = {
  async '/api/questions'(req, key) {
    const body = await req.json() as Record<string, unknown>;
    const lang = langOf(body.lang), topic = body.topic === undefined ? '' : text(body.topic, 'Your topic', 60, 2);
    let notes = topic ? '' : text(body.notes, 'Your notes', 8000, 120), tries = 0;
    if (isCrisis(topic)) throw new BadInput(crisisLine(lang));
    const pick = (v: { study?: unknown; notes?: unknown; questions: unknown }) => {
      if (topic) {
        if (v.study === false) throw new BadInput('Nilai can only make questions about something you can learn. Try another topic.');
        notes = tidy(v.notes, 3000);
      }
      const good = grounded(notes, v.questions);
      // Ask once more for at least three. A short page may really hold only one or two.
      if (good.length < (tries++ ? 1 : 3)) throw new BadInput(topic ? 'Nilai could not make questions on that. Try a clearer topic, such as "Class 10 electricity".' : 'Nilai could not make questions from these notes. Add a few full sentences and try again.');
      return good;
    };
    const questions = topic ? await chat(key, topicPrompt(lang), `Topic: ${JSON.stringify(topic)}`, topicSchema, 3000, pick)
      : await chat(key, questionsPrompt(lang), notes, questionsSchema, 3500, pick);
    const made = topic ? { notes } : {};
    if (speaks(lang)) return { questions, ...made };
    // One request for all of them. If the lines come back in a different number, English is safer than a mixed up quiz.
    const lines = (await translate(key, questions.map(q => q.question.replace(/\s+/g, ' ')).join('\n'), 'en', lang)).split('\n').map(s => s.trim()).filter(Boolean);
    return { questions: lines.length === questions.length ? questions.map((q, i) => ({ ...q, question: lines[i].slice(0, 300) })) : questions, ...made };
  },
  async '/api/read'(req, key) {
    const photo = (await req.formData()).get('photo');
    if (!(photo instanceof Blob) || photo.size > MAX_AUDIO) throw new BadInput('The photo could not be read. Try another one.');
    const [a, b] = new Uint8Array(await photo.slice(0, 2).arrayBuffer());
    if (a !== 0xff || b !== 0xd8) throw new BadInput('The photo could not be read. Try another one.');
    const page = await readPage(key, photo);
    if (page.length < 20) throw new BadInput('Nilai found no text in that photo. Hold the phone straight above the page, in good light.');
    return { text: page.slice(0, 8000) };
  },
  // Audio or corrected text in. With no question it only writes down what was said.
  async '/api/answer'(req, key) {
    const form = await req.formData(), lang = langOf(form.get('lang'));
    const question = form.has('question') ? questionFrom(form.get('question')) : null;
    const heard = form.has('text') ? text(form.get('text'), 'Your answer', 600, 1)
      : (await hear(key, audioFrom(form), [], lang)).slice(0, 600); // no hints: "ohm" in a question turned a correct spoken "ampere" into "ohm"
    if (!heard || !question) return { heard };
    const { mark, missing } = await markAnswer(key, question, await toModel(key, heard, lang), lang);
    return { heard, mark, missing: (await toStudent(key, missing, lang)).text };
  },
  async '/api/call'(req, key) {
    const form = await req.formData(), lang = langOf(form.get('lang'));
    const topic = text(form.get('topic'), 'Topic', 80, 1), mistake = text(form.get('mistake') ?? '', 'Mistake', 300);
    const level = Math.min(Math.max(Number(form.get('level')) || 1, 1), 99), soFar = text(form.get('soFar') ?? '', 'Call', 2500);
    const heard = (await hear(key, audioFrom(form), [topic.slice(0, 64)], lang)).slice(0, 400);
    if (!heard) return { heard };
    const said = await toModel(key, heard, lang);
    if (isCrisis(heard) || isCrisis(said)) return { heard, reply: crisisLine(lang), spoken: speaks(lang) ? PHRASES[lang].crisis : PHRASES.en.crisis, action: 'talk' };
    const { reply, action } = await chat<{ reply: string; action: CallAction }>(key, callPrompt(lang, topic, mistake, level, goalsOf(String(form.get('goals') ?? '').split(',')), blockerOf(form.get('blocker'))),
      `Call so far:\n${soFar}\nStudent just said: ${JSON.stringify(said)}`, callSchema, 300, v => {
        const reply = tidy(v.reply, 220);
        if (!reply) throw new Error('empty reply');
        return { reply, action: v.action };
      });
    const out = await toStudent(key, reply, lang);
    return { heard, reply: out.text, spoken: out.spoken, action: nextStep(reply, action) };
  },
  async '/api/chat'(req, key) {
    const body = await req.json() as Record<string, unknown>, lang = langOf(body.lang);
    const message = text(body.message, 'Your message', 500, 1), notes = text(body.notes ?? '', 'Your notes', 8000);
    const history = historyOf(body.history), about = aboutOf(body.about);
    const fixed = (kind: 'crisis' | 'health' | 'unsafe' | 'offtopic') => ({ reply: kind === 'crisis' ? crisisLine(lang) : PHRASES[lang][kind], spoken: speaks(lang) ? PHRASES[lang][kind] : PHRASES.en[kind], action: 'none', quests: [], changes: [] });
    const said = await toModel(key, message, lang);
    if (isCrisis(message) || isCrisis(said)) return fixed('crisis');
    let first = true;
    const got = await chat(key, chatPrompt(lang, about, notes), `Chat so far:\n${history.join('\n') || '(none)'}\n\nNewest message from the student: ${JSON.stringify(said)}`, chatSchema, 900, (v: Parameters<typeof cleanChat>[0]) => { const was = first; first = false; return cleanChat(v, about, was); });
    if ('fixed' in got) return fixed(got.fixed);
    const [out, ...names] = await Promise.all([got.reply, ...got.quests.map(q => q.name)].map(s => toStudent(key, s, lang)));
    return { reply: out.text, spoken: out.spoken, action: got.action, changes: got.changes, quests: got.quests.map((q, i) => ({ ...q, name: names[i].text.slice(0, 60) })) };
  },
  async '/api/speak'(req, key) {
    const body = await req.json() as Record<string, unknown>;
    const lang = langOf(body.lang);
    if (!speaks(lang)) throw new BadInput('Nilai has no voice in this language yet.');
    return { audio: await speak(key, text(body.text, 'Text', 700, 1), lang) };
  }
};
