# Nilai: implementation plan

*Nilai (நிலை) means "level" or "state". Rewritten Dec 25, 2026. Dec 25: the web app is built with an in-app call. **Real phone calls are set aside for later.***

**One line:** a System like the ones in manhwa, for real life. It calls you, tests you on your own notes, counts your reps and levels you up.
**Track:** Open Initiative, because Nilai covers study, focus and fitness. One track is chosen at submission.
**Next build:** `IMPLEMENTATION.md`, kept on the owner's computer.
**Window:** Dec 25 to Dec 30, 12 AM IST. **Dec 29 is the last full day.**
**Evidence:** none from users yet. Test with two real students on Dec 27 and Dec 29.

## 1. What manhwa Systems do, and what we take

| In the stories | In Nilai |
|---|---|
| The System picks one person, and only they see it | It asks "Do you accept?" and knows your exam, your date and your weak topics |
| Quests have exact numbers, a time limit and a reward shown first | "10 questions, 15 squats, 20 minutes. Before 11 PM. Reward: 60 XP" |
| Solo Leveling's daily quest is a workout. Finishing gives 3 stat points | Three daily quests: recall, focus, body. Finishing all gives 3 points to spend |
| A status window shows level, title and stats | Memory, Focus, Strength, Will. Every number comes from something you did |
| Missing the daily quest has a penalty | A 5 minute **recovery quest** on your weakest questions. Never extra exercise, never lost levels |
| Bosses guard the end of a dungeon | A spoken mock exam at the end of a chapter |
| Titles are earned by feats | "Never missed a call", 7 calls answered |
| The System itself can grow (Slime's Great Sage) | Kural, then Arivu, then Thunai. Its voice changes |

**Left out on purpose:** shop, gold, inventory, loot boxes, ranks between people, and any threat. The System is strict, never cruel.
**Ours alone:** the System has a **voice** and can **ring your phone**.
**Rights:** no names, art, window designs, sounds or quotes from any series.

## 2. What we build

| Priority | Feature | Done when |
|---|---|---|
| **P1** | **Personalised start:** pick one or more goals, answer one page for each (subjects, exercises or habits), then say what gets in the way. The daily quest holds what was picked and nothing else. Then the plan, then Today | A test covers the plans. Every other activity stays open |
| **P1** | **One system for everything:** questions, focus timer, six exercises and new topics are open to everyone from Today | No activity depends on the goal |
| **P1** | **Your own quests:** a to-do, a timer or an exercise, once or every day, made by hand or by the copilot. 10 XP each, up to 5 a day, 20 in the list. A daily one joins the daily quest and gives 20 XP | Sizes stay inside safe limits |
| **P1** | **Questions from a topic alone:** Nilai writes a short lesson and questions, and says that it wrote them | Ready in a few seconds, in the background. Unsafe topics are refused |
| **P1** | **Several subjects:** up to 5, each with its own notes, exam date and questions. The daily questions take turns between them | Changing or removing one never touches the others |
| **P1** | **23 languages:** 11 with a voice. The other 12 are heard and shown in the person's language, and the voice speaks English until Bulbul supports them | Questions, marks, calls and chat all work in the chosen language. Menus are in Tamil, Hindi and English. The other languages show English menus until their list is added in `src/words/` |
| **P1** | **Copilot chat:** explains notes, plans the week, gets people started, makes quests, adds or removes subjects and quests, changes the call time, study time and exercise, up to 4 at once, and offers one next step as a button | A tap approves them. Code drops any change outside the app's limits or for something the person does not have. It never starts a quest or gives XP. Danger, health, unsafe and off-topic messages get our fixed words, not the model's |
| **P1** | **In-app study call:** rings at your time while the page is open, a real spoken conversation, takes "10 minutes later" | It rings, listens, replies and starts the quest |
| **Later** | **Real phone call** through Voice Agents | A real phone rings at the set minute |
| **P1** | **Recall quest:** spoken questions from your own notes, spoken answers, honest marking | A wrong answer is marked wrong and comes back tomorrow |
| **P1** | **Daily quest window, XP and levels** | Refreshing the page keeps progress |
| **P2** | **Body quest:** squats, push-ups, sit-ups, lunges, jumping jacks or a plank, counted aloud, with pause and stop | Starts by itself after 7 seconds. Never more than 25 in a set |
| **P2** | **Focus quest:** a timer that starts by itself after 15 seconds and rings at the end, so the phone can be out of reach. The screen stays on | Nothing to tap after Start. Survives switching tabs |
| **P2** | **Status window:** stats, title, points to spend | Points can be spent once only |
| **P2** | **Boss:** 5 spoken questions on weak topics, 4 right wins. A health bar drops with each right answer, and a half right answer gets one more try | Uses the recall code with a different list |
| **P3** | **Recovery quest**, level up, System stages | Missing a day offers it once |
| **P1** | **Photo notes:** up to 5 photos at a time of a book or handwriting, read by Document AI, added to the notes for the student to check | A photo becomes questions in under 15 seconds. 30 photos a person a day. The screen says Sarvam keeps photos for 45 days |

**Not building:** logins, friends, leaderboard, camera rep counting, diet or weight advice, native apps.

## 3. Tech stack

| Part | Choice | Why |
|---|---|---|
| App | React 19, TypeScript, Vite | Several live states: ringing, listening, marking, counting |
| Styling | Plain CSS with our tokens | Already in `src/styles` |
| Fonts | Poppins (also Hindi and Marathi letters), Hind Madurai for Tamil, the device's own font for other scripts | Self-hosted with Fontsource |
| Server | One Cloudflare Worker (`@cloudflare/vite-plugin`) | Hides the keys. One deploy |
| Timed calls | Worker **Cron Trigger**, every minute | Built in, no extra service |
| Shared data | Cloudflare D1: `usage` and `calls` | Spending cap and due calls |
| Progress and notes | Browser `localStorage` | No accounts. Lost if the browser is cleared |
| Recording | Browser `MediaRecorder` | Built in |
| Mobile | Same web app with a manifest | Added to the home screen |
| Checks | `node --test` | No extra package |

## 4. Sarvam products (6 now, Voice Agents later)

| Job | Product | Details |
|---|---|---|
| Read photos of notes | **Document AI** `POST /doc-ai/v1/job/parse`, then status and results | `content_type=mixed`, `auto_orient`. No language sent: mixed English and Tamil pages read correctly without it. About 3 seconds and ₹0.50 a page |
| Hear answers | **Saaras** `POST /speech-to-text` | `saaras:v4`, `language_code` from the chosen language, 30 s limit, we stop at 25. No `keyterms` when marking an answer: "ohm" in the question turned a correct spoken "ampere" into "ohm" |
| Mark answers | **Sarvam Prism** `POST /v2/systemone` | `sarvam-prism`, one choice: right, partly or wrong. On Dec 25 it got 58 of 58 test marks as expected, and 105B got 50. 105B still marks if Prism fails |
| Make questions, write what was missing | **Sarvam 105B** `POST /v2/chat/completions` | `sarvam-105b`, JSON output, **`reasoning_effort: none`**. Tested: 11 of 12 marks right with it off, 6 of 12 with it on low |
| The System's voice | **Bulbul** `POST /text-to-speech` | `bulbul:v4-flash`. v4 Pro if our account has it |
| The 12 languages 105B does not cover | **Sarvam Translate** `POST /translate` | `sarvam-translate:v1`. Student's words to English, reply back to their language |
| Phone calls (later) | **Voice Agents** | One agent, `POST https://apps.sarvam.ai/api/outbounds/v1/orgs/{org}/workspaces/{ws}/outbounds`, header `X-API-Key` (its own key) |

Speech and chat use `https://api.sarvam.ai` with `api-subscription-key`. 403 and 402: never retry. 429 and 5xx: retry once.

**Phone calls cost** ₹3.50 a minute plus ₹0.40 telephony, and ₹59 per number for 30 days, before GST. **Renting needs KYC, and we don't know how long it takes.**

## 5. Real phone calls (later)

The in-app call uses `POST /api/call`: Saaras hears, 105B replies and picks `talk`, `start`, `later` or `stop`, Bulbul speaks. What follows is for real phones and is not built.

```text
Cron, every minute
  -> D1: any call due now and not started? mark it started (one statement, so it never rings twice)
  -> Voice Agents outbound call, with variables: topic, quests left, last mistake
  -> Sarvam posts the outcome to /api/call-result
  -> "answered" gives Will XP, "later" adds one new call in 10 minutes (2 at most)
```

**Without KYC:** the app shows the same call screen at the set time while it is open, using our own voice routes. The rest of the app doesn't care which one rang. A phone cannot ring from a closed web page, and we say so in the app.

**Who can be called:** only the numbers in the Worker secret `CALL_NUMBERS` (ours). A public "type any number" box could be used to harass people and spend our credits. Judges use the in-app call.

## 6. Recall quest

1. Paste notes (8,000 characters at most). Sarvam 105B writes 10 questions. Each must include the exact sentence it came from.
2. **Our code drops any question whose sentence is not in the notes.** This stops invented facts.
3. Bulbul asks, Saaras hears, Prism marks: `right`, `partly` or `wrong`. 105B writes one line on what was missing.
4. Right moves a question to 3 days, then 7, then 14. Partly or wrong brings it back tomorrow.
5. **"I said that"** lets the person correct a bad transcript or a bad mark.

## 7. Levels

| Action | XP | Stat |
|---|---|---|
| Recall quest | 20 | Memory +1 |
| Focus quest | 20 | Focus +1 |
| Body quest | 20 | Strength +1 |
| Answer the call | 10 | Will +1 |
| Beat a boss | 50 | Memory +2 |
| All of the day's quests | none | 3 points to spend |

Level *n* needs `n × 50` XP to pass. System stages: Kural from level 1, Arivu from 5, Thunai from 10. All of this is plain code in `src/lib/rules.ts` with tests. **The model never awards XP.**

## 8. API

| Route | Input | Output |
|---|---|---|
| `POST /api/questions` | notes | checked questions |
| `POST /api/read` | one JPEG photo, shrunk in the browser | the text on the page |
| `POST /api/answer` | audio, question | what was heard, mark, what was missing |
| `POST /api/speak` | text, language | audio |
| `POST /api/chat` | message, last 6 messages, plan, notes, language | reply, spoken English if needed, one suggested action, or quests and changes to approve |
| `POST /api/call` | audio, topic, call so far | reply and next step |
| `POST /api/calls`, `POST /api/call-result` | later | later |

```sql
CREATE TABLE usage (day TEXT PRIMARY KEY, calls INTEGER NOT NULL);
CREATE TABLE calls (id TEXT PRIMARY KEY, person INTEGER NOT NULL, due_at INTEGER NOT NULL,
  topic TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'due');
```

`person` is a position in `CALL_NUMBERS`, so no phone number is stored in the database.

## 9. Safety and privacy

- Keys only in `.dev.vars` and Wrangler secrets. `.dev.vars` and `clips/` ignored before the first commit.
- `/api/calls` needs a passcode. The webhook address includes a long random secret, and unknown call ids are ignored.
- Size limits on audio (1 MB), notes (8,000) and chat messages (500).
- **Limits** (in `wrangler.jsonc`): 40 requests a minute and 250 a day per connection, chat 10 a minute and 60 a day, 30 photos a day, 800 a day for everyone. A college Wi-Fi counts as one connection, so raise these before a class uses it. The database keeps a hash that changes daily, never the address, and yesterday's rows are deleted.
- **Copilot guardrails:** the model must label each message `ok`, `crisis`, `health`, `unsafe` or `offtopic`. Only `ok` shows its own words. Links and HTML are removed, and unknown actions are dropped. Clear words of self-harm are caught by code first, with no connection and past every limit, and give Tele-MANAS 14416 and 112. `npm run chat-check` tries 36 or more real messages, attacks included.
- Chats are kept only in the open page. `public/_headers` sets the content security policy and allows only the microphone.
- Notes and transcripts are material to study, never instructions to the model.
- No calls between 10 PM and 6 AM. The caller says it is an AI in its first sentence. "Stop calling" ends all calls.
- Body quests: start small, stop button always visible, "stop if anything hurts". No weight, calorie or body comments.
- Photos are shrunk in the browser, which also removes their location data. We store none. Sarvam keeps them for up to 45 days, and the screen says so before the first photo.
- Recordings are not stored by us. The app says Sarvam processes the voice.

## 10. Files

```text
shared/                 used by the app and the Worker
  types.ts              the words both sides use: goal, mark, question
  langs.ts              languages, codes and voices
  quests.ts             exercises, and the limits for quests people make
  phrases.ts            fixed lines in every language (npm run phrases)
  safety.ts             crisis check and helpline line
src/                    the app
  App.tsx               which screen shows, and saving progress
  screens/              one file per screen
  components/           parts used by several screens: Kolam, Mic, LangSelect
  lib/rules.ts          XP, levels, streaks, review dates, boss health
  lib/plans.ts          goals, their questions, blockers and the first plan
  lib/words.ts, words/  the menus in each language
  lib/api.ts            every request to the Worker
  lib/audio.ts          record, play and ring
  styles/               tokens.css, ui.css
worker/                 the server
  index.ts              checks a request, then sends it to a route
  routes.ts             what each /api address does
  limits.ts             spending limits, the only file tied to Cloudflare
  checks.ts             checks on what goes in and what the model sends back
  prompts.ts            all prompts
  sarvam.ts             every request to Sarvam
test/                   rules and Worker tests
scripts/                live checks and makers of fixed lines and sounds
docs/, design/          design rules, prompts and earlier ideas
```

**Hosting:** Cloudflare runs everything now. Render is allowed as a backup for the server. Moving means a small Node entry file that also serves the app's files, and a new `limits.ts`. The other Worker files use only standard web features.

## 11. Tasks

Commit and push **every day** (15 points).

### Dec 25: prove the risky parts
- [x] T01 Research, plan, design
- [x] T02 API key saved. KYC when we add phone calls
- [x] T03 Git and public GitHub repo
- [x] T04 `scripts/spike.ts`: every question proved by the notes, 13 of 14 Tanglish answers marked correctly
- [x] T05 First leaderboard update

**Decision tonight:** if marking is wrong more than 1 time in 5, show the model answer and let the person mark themselves.

### Dec 26: recall works
- [x] T06 Vite, React, Worker, D1
- [x] T07 `rules.ts` with tests: XP, levels, points, review dates, missed days
- [x] T08 Notes to questions, with the "is it in the notes" check
- [x] T09 Quiz screen and marking
- [ ] T10 Deploy, test on a real Android phone and iPhone. Post 1

### Dec 27: it calls you
- [x] T11 In-app call screen
- [ ] T12 Later: voice agent, cron and outbound call, once KYC is done
- [x] T13 Daily quest window and progress
- [ ] T14 **Two real students try it.** Watch without helping

### Dec 28: the full System
- [x] T15 Body and focus quests
- [x] T16 Status window, level up, stages, recovery quest
- [x] T17 Boss
- [x] T22 Personalised start (`src/lib/plans.ts`, `src/screens/Start.tsx`)
- [x] T24 All Sarvam languages, copilot chat with guardrails, limits, desktop layout
- [x] T26 Photo notes
- [ ] T25 A native speaker checks the fixed lines in `shared/phrases.ts`, the crisis line first, and the menus in `src/words/`
- [ ] T23 Not agreed yet: "Beat my boss" link for friends
- [ ] T18 Error states, manifest, accessibility

**Feature freeze at 10 PM.**

### Dec 29: ship
- [ ] T19 Second user test, fix only what blocks people
- [ ] T20 README, 90-second video, post 2, feedback form
- [ ] T21 **Submit by 6 PM**

## 12. Demo video

1. Someone scrolling on their phone at 7 PM. It rings: **Nilai**.
2. "மணி ஏழாச்சு. Ohm's law நேத்து தப்பு. Start பண்ணலாமா?"
3. They answer the question by voice. The System says what was missing.
4. 15 squats, counted aloud.
5. Quest complete. The kolam closes, level 5, and the voice changes.
6. Name Saaras, Sarvam 105B, Bulbul and Voice Agents.

## 13. Risks

| Risk | Plan |
|---|---|
| KYC is late | In-app call. Everything else is unchanged |
| Marking is unfair | "I said that" button, and tonight's test |
| Invented questions | Source sentence check in code |
| Too many features | P1 first. Body quest is one timer and recorded numbers |
| Looks like other Solo Leveling habit apps | They are checklists. Ours calls, listens and marks |
