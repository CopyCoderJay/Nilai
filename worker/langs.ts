/** Every language Sarvam's speech recognition takes. `voice` is null where Bulbul cannot speak it yet (checked Dec 25, 2026). */
const table = {
  ta: ['Tamil', 'தமிழ்', 'ta-IN', 'nila_ta_customer'],
  hi: ['Hindi', 'हिन्दी', 'hi-IN', 'aarti_hi_customer'],
  te: ['Telugu', 'తెలుగు', 'te-IN', 'bindu_te_customer'],
  kn: ['Kannada', 'ಕನ್ನಡ', 'kn-IN', 'sahana_kn_customer'],
  ml: ['Malayalam', 'മലയാളം', 'ml-IN', 'anagha_ml_companion'],
  mr: ['Marathi', 'मराठी', 'mr-IN', 'ishita_mr_conversational'],
  bn: ['Bengali', 'বাংলা', 'bn-IN', 'roopa_bn_conversational'],
  gu: ['Gujarati', 'ગુજરાતી', 'gu-IN', 'pooja_gu_customer'],
  pa: ['Punjabi', 'ਪੰਜਾਬੀ', 'pa-IN', 'anand_pa_customer'],
  od: ['Odia', 'ଓଡ଼ିଆ', 'od-IN', 'snigdha_or_customer'],
  en: ['English', 'English', 'en-IN', 'simran_en_customer'],
  as: ['Assamese', 'অসমীয়া', 'as-IN', null],
  ur: ['Urdu', 'اردو', 'ur-IN', null],
  ne: ['Nepali', 'नेपाली', 'ne-IN', null],
  kok: ['Konkani', 'कोंकणी', 'kok-IN', null],
  ks: ['Kashmiri', 'کٲشُر', 'ks-IN', null],
  sd: ['Sindhi', 'سنڌي', 'sd-IN', null],
  sa: ['Sanskrit', 'संस्कृतम्', 'sa-IN', null],
  sat: ['Santali', 'ᱥᱟᱱᱛᱟᱲᱤ', 'sat-IN', null],
  mni: ['Manipuri', 'ꯃꯤꯇꯩꯂꯣꯟ', 'mni-IN', null],
  brx: ['Bodo', 'बर’', 'brx-IN', null],
  mai: ['Maithili', 'मैथिली', 'mai-IN', null],
  doi: ['Dogri', 'डोगरी', 'doi-IN', null]
} as const;

export type Lang = keyof typeof table;
export interface Language { name: string; self: string; code: string; voice: string | null }
export const LANGS = Object.fromEntries(Object.entries(table).map(([k, [name, self, code, voice]]) => [k, { name, self, code, voice }])) as Record<Lang, Language>;
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && Object.hasOwn(LANGS, v);
export const speaks = (l: Lang) => LANGS[l].voice !== null;

/** How the model should write. Languages it does not cover are written in English and then translated. */
export const writeIn = (l: Lang) => l === 'en' || !speaks(l) ? 'simple English'
  : `everyday spoken ${LANGS[l].name}, the way students really talk, in ${LANGS[l].name} script, keeping technical words in English letters`;
