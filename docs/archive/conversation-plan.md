# Nilai: implementation plan

*Nilai (நிலை) means "level" or "state". Written Dec 25, 2026. No app code exists yet; the design preview does.*

**One line:** a voice System that gives you small speaking quests, then a boss fight: the real conversation you are avoiding.
**Track:** Learn a New Skill (the skill is speaking up). Beta Testers is the alternative if v4 Pro access arrives. One track is chosen at submission.
**Window:** Dec 25 to Dec 30, 12 AM IST. **Dec 29 is the last full day.**
**Evidence:** none from users yet. Test with two real people on Dec 27 and Dec 29.

## 1. What we build

| Priority | Feature | Done when |
|---|---|---|
| **P1** | **Boss fight:** up to 4 spoken turns with a character who reacts | Appa shouts, then softens because you said it better |
| **P1** | **Tip and retry:** one tip, then first and best attempt side by side | Both attempts can be replayed |
| **P2** | **Awakening:** say what you want to change, get 3 quests | Quests match what was said |
| **P2** | **Quests:** report by voice; a vague answer gets one follow-up question | "I did it" is asked about, a real answer passes |
| **P2** | **Level up:** the System's voice grows from Kural to Arivu to Thunai | The same line sounds clearly different at stage 1 and 3 |
| **P3** | Second boss (ask your boss for a raise) | Works from the same code, new scene text only |
| **P4** | Paatti cheers after a win | Cut first |

**Not building:** logins, live calls, custom characters, voice cloning, leaderboard, shop, guilds, push notifications, native apps, therapy or medical claims.

## 2. Tech stack

| Part | Choice | Why |
|---|---|---|
| App | React 19, TypeScript, Vite | The boss fight has many states (listening, thinking, speaking, failed). React keeps them manageable |
| Styling | Plain CSS with our tokens | Already written in `src/styles`. No CSS framework |
| Fonts | Poppins, plus Hind Madurai for Tamil | Poppins has no Tamil letters. Both self-hosted with Fontsource |
| Server | One Cloudflare Worker, same project (`@cloudflare/vite-plugin`) | Hides the Sarvam key. One deploy for app and API |
| Progress | Browser `localStorage` | No accounts needed. Lost if the browser is cleared |
| Attempt audio | Browser memory only | Private by default. Gone when the page closes |
| Spending cap | Cloudflare D1, one table | Must be shared by all visitors |
| Recording | Browser `MediaRecorder` | Built in |
| Mobile | Same web app with a manifest | Added to the home screen from the browser |
| Checks | `node --test` | Node 24 runs TypeScript tests without another package |

**Skipped, and when to add:** router (5 screens, use state), state library, UI kit, Sarvam SDK (`fetch` is enough), service worker (when offline matters), accounts (when people want progress on two devices).

## 3. Sarvam products (3 products, 30 points)

Base URL `https://api.sarvam.ai`, header `api-subscription-key`.

| Step | Endpoint | Settings |
|---|---|---|
| Hear (**Saaras**) | `POST /speech-to-text` | `saaras:v4`, `mode=transcribe`, `language_code=unknown`. 30 s limit, we stop at 20 |
| Think (**Sarvam 105B**) | `POST /v2/chat/completions` | `sarvam-105b-conversations`, tuned for live dialogue. JSON output. Falls back to `sarvam-105b` if JSON is unreliable |
| Speak (**Bulbul**) | `POST /text-to-speech` | `bulbul:v4-pro`, `mp3`, 500 characters at most, 90 s timeout. Falls back to `bulbul:v4-flash` with tags removed |

**Watch out for**
- **v4 Pro is limited access.** 422 means it is not enabled for our account: switch to Flash.
- Only some voices work on Pro. Test `aravind_ta_suspense`, `aravind_ta_ads` and `gokul_ta_narration` for Appa.
- Pro has 12 tags only. The model never writes tags: it picks an emotion from a list and **our code** adds the tag.
- Emotion fades after one sentence, so replies stay at one or two short sentences.
- The speech reply is base64. The Worker passes it straight through and the browser decodes it, to stay inside the free plan's 10 ms CPU limit.
- 403 bad key and 402 no credits: never retry. 429, 500, 502, 503, 504: retry once.
- The model may reason by default and use up its tokens. Turn it off and confirm in the spike.

## 4. One boss turn

```text
Browser: record up to 20 s
  -> POST /api/turn   (audio, scene id, conversation so far, attempt settings)
Worker:  check size and limits -> Saaras -> 105B -> validate
  <- { heard, reply, emotion, sound, mood, concern }
Browser: show the reply text and mood at once
  -> POST /api/speak  (reply, emotion, sound, scene id)
  <- audio, played when it arrives
```

Text appears before the voice, so waiting for Pro feels shorter. If the voice fails, the text stays and the fight continues.

**Mood** runs from 0 (furious) to 100 (with you). It starts at 20. The model suggests a change, our code limits it to 25 per turn. **70 or more after the last turn is a win.** Losing gives a tip and a retry, never a penalty.

## 5. API

| Route | Input | Output |
|---|---|---|
| `POST /api/awaken` | audio | goal and 3 quests |
| `POST /api/quest` | audio, quest | done, or one follow-up question |
| `POST /api/turn` | audio, scene, history | what was heard, reply, emotion, mood |
| `POST /api/coach` | scene, history | one tip and a better first line |
| `POST /api/speak` | text, emotion, sound, voice role | Bulbul response |

**D1:** `CREATE TABLE usage (day TEXT PRIMARY KEY, calls INTEGER NOT NULL);` One statement adds a call only while under the cap.

## 6. Security and privacy

- Key lives in `.dev.vars` locally and `wrangler secret put SARVAM_API_KEY` in production. Never in the repo, the browser or a chat.
- `clips/` and `.dev.vars` are in `.gitignore` **before the first commit**. The repo is public.
- Audio 1 MB at most, text 300 characters, history 8 messages. Scene and voice are chosen from our own list, never sent as free text.
- Per-visitor rate limit (Cloudflare binding) and a daily cap for everyone.
- Prompts and replies are shown with React text, never raw HTML.
- We store no recordings. Sarvam keeps workspace data until we set a retention period, and the app says voice is processed by Sarvam.
- The app says the voices are AI.

## 7. Cost

Bulbul v4 Pro's price was not in the docs we read, so there is **no reliable estimate yet**. The spike records credits before and after ten turns, and the daily cap is set from that. Save sample audio and reuse it while building screens.

## 8. Files

```text
CLAUDE.md  README.md  PLAN.md
docs/design.md          tokens, components, rules
docs/prompts.md         characters, prompts, voices
docs/archive/           old family app plan
design/index.html       clickable design preview
src/styles/tokens.css   colours, type, spacing (single source)
src/styles/ui.css       components
src/App.tsx             screens and state
src/Kolam.tsx           the System's face
src/voice.ts            record and play
worker/index.ts         routes, limits, Sarvam calls
worker/scenes.ts        characters and prompts
worker/logic.ts         mood, tags, validation
test/logic.test.ts
scripts/spike.mjs       first voice test
public/audio/           fixed System lines, made ahead of time
```

## 9. Tasks

Commit and push **every day** (15 points).

### Dec 25: does it sound real?
- [x] T01 Plan, docs, design system
- [ ] T02 Git, `.gitignore`, public GitHub repo
- [ ] T03 `scripts/spike.mjs`: Appa's angry and soft lines with three voices, on Pro and Flash. Time and credits for each
- [ ] T04 Listen with a Tamil speaker and pick the voice
- [ ] T05 First leaderboard update

**Decision tonight:** if neither model sounds convincing in Tamil, use English or Hindi voices for the boss, or go back to the archived plan.

### Dec 26: boss fight
- [ ] T06 Vite, React, Worker, D1
- [ ] T07 `worker/logic.ts` with tests: mood limits, tag building, stripped tags, bad JSON, daily cap
- [ ] T08 `/api/turn` and `/api/speak`
- [ ] T09 Boss screen: record, silent-microphone warning, text first, then voice
- [ ] T10 Deploy. Test on a real Android phone and iPhone. Post 1

### Dec 27: the loop
- [ ] T11 Coach tip, retry, first and best attempt
- [ ] T12 Awakening and quests
- [ ] T13 **Two real people try it.** Watch without helping

### Dec 28: the System grows
- [ ] T14 Kolam, level up, three voice stages
- [ ] T15 Second boss
- [ ] T16 Error states, manifest, accessibility pass
- [ ] T17 Paatti, only if everything above works

**Feature freeze at 10 PM.**

### Dec 29: ship
- [ ] T18 Second user test, fix only what blocks people
- [ ] T19 README, 90-second video, post 2, feedback form
- [ ] T20 **Submit by 6 PM** using the steps from Discord

## 10. Demo video

1. Black screen. Appa shouts in Tamil: "What? You're quitting? Who will pay the EMI?"
2. Show the phone. The user freezes.
3. The tip: he is worried about money, not angry at the dream.
4. Second try. Appa pauses, then: "Eight months? Okay. Tell me more."
5. The kolam closes, the System's voice changes from flat to warm.
6. Name Saaras, Sarvam 105B and Bulbul.

## 11. Risks

| Risk | Plan |
|---|---|
| No v4 Pro access | Flash, with emotion carried by the words |
| Tamil acting sounds fake | Found tonight by the spike, before anything is built |
| Slow replies | Text first, short lines, System lines made ahead of time |
| Boss gives in too easily | Mood change limited in code. Test with weak answers |
| User is upset by a scene | Leave button always visible, no insults or threats in prompts |
| Similar apps exist | Ours is Tamil, family scenes, and the boss's voice changes |
