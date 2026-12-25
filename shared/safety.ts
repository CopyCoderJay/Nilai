import type { Lang } from './langs.ts';
import { PHRASES } from './phrases.ts';

/** Clear first-person danger only, so a sociology question about suicide still gets an answer. The model catches the rest. */
const CRISIS = /\b(kill(ing)? my ?self|end(ing)? my (own )?life|(want|wanna|going) to die|don'?t want to (live|be alive)|hurt(ing)? my ?self|cut(ting)? my ?self|no reason to live|better off dead|(i|i'm|im|will|gonna|going to|want to) (commit )?suicid|mar(na| jaana| jana) chaht|jeena nahi chaht|khudkushi kar(na|ne|unga|ungi)|sag(a|anum|alam)? ?po(ren|gir)|saaganum|sethud)/i;
const CRISIS_INDIAN = /தற்கொலை (பண்ண|செய்ய|செஞ்சு)|சாகணும்|சாகப் ?போற|செத்து(டலாம்|ப் ?போ)|வாழப் ?பிடிக்கல|मरना चाहत|मर जाना चाहत|जीना नहीं चाहत|आत्महत्या कर|खुदकुशी कर|చనిపోవాలని|ఆత్మహత్య చేసుకో|ಸಾಯಬೇಕು|ಆತ್ಮಹತ್ಯೆ ಮಾಡಿ|മരിക്കണം|ആത്മഹത്യ ചെയ്യ|আত্মহত্যা কর|মরে যেতে চাই|मरायचं आहे|आत्महत्या करा|મરી જવું છે|આત્મહત્યા કર|ਮਰਨਾ ਚਾਹੁੰਦ|ਖੁਦਕੁਸ਼ੀ ਕਰ|ମରିବାକୁ ଚାହ|ଆତ୍ମହତ୍ୟା କର|مرنا چاہت|خودکشی کر/;
export const isCrisis = (s: string) => { const t = s.normalize('NFC').replace(/[‘’]/g, "'"); return CRISIS.test(t) || CRISIS_INDIAN.test(t); };
/** Machine translated safety words are always followed by the English ones. */
export const crisisLine = (lang: Lang) => lang === 'en' || lang === 'ta' ? PHRASES[lang].crisis : `${PHRASES[lang].crisis}\n\n${PHRASES.en.crisis}`;
