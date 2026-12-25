// Records the counting voice and the four plan lines, in every language with a voice, into public/audio. Skips files that exist.
// Run: npm run audio
import { existsSync, writeFileSync } from 'node:fs';
import { LANGS, speaks, type Lang } from '../shared/langs.ts';
import { PHRASES } from '../shared/phrases.ts';
import { speak } from '../worker/sarvam.ts';
const ta = 'ஒண்ணு ரெண்டு மூணு நாலு அஞ்சு ஆறு ஏழு எட்டு ஒம்பது பத்து பதினொண்ணு பன்னெண்டு பதிமூணு பதினாலு பதினஞ்சு பதினாறு பதினேழு பதினெட்டு பத்தொம்பது இருபது இருபத்தொண்ணு இருபத்திரெண்டு இருபத்திமூணு இருபத்திநாலு இருபத்தஞ்சு'.split(' ');
const en = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five'.split(' ');
const spoken = (Object.keys(LANGS) as Lang[]).filter(speaks), own: Partial<Record<Lang, string[]>> = { ta, en };
// Other languages get the digits, which Bulbul reads out in the language of the voice.
const count = (l: Lang, n: number) => `${own[l]?.[n - 1] ?? n}.`;
const jobs = spoken.flatMap(l => [
  ...Array.from({ length: 25 }, (_, i) => [l, String(i + 1), count(l, i + 1)] as const),
  ...(['phone', 'start', 'forget', 'quit'] as const).map(k => [l, `plan-${k}`, PHRASES[l][k]] as const)
]).filter(([l, n]) => !existsSync(`public/audio/${l}-${n}.mp3`));
let failed = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let j; (j = jobs.shift());) try { writeFileSync(`public/audio/${j[0]}-${j[1]}.mp3`, Buffer.from(await speak(process.env.SARVAM_API_KEY!, j[2], j[0]), 'base64')); } catch (e) { failed++; console.log(j[0], j[1], String(e)); }
}));
console.log('done, failed:', failed);
