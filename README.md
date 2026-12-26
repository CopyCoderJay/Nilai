# Nilai

**A voice System for real life. It calls you, tests you out loud, counts your reps and levels you up, in your own language.**

In manhwa, the hero gets a System: daily quests, levels, and a voice that won't let them skip. Nilai (நிலை, "level") is that System for studying, fitness and daily habits.

**Try it: https://nilai.jayson01.workers.dev** (no sign-up, works on a phone or a computer)

![Today: the next quest, two subjects, a timer, workouts and the assistant](docs/screens/today.png)

| It calls you | You answer out loud | You tell it what to change |
|---|---|---|
| ![An incoming call from Nilai](docs/screens/call.png) | ![A Tamil answer marked partly right, with what was missing](docs/screens/answer.png) | ![The assistant adding a subject and moving the call, waiting for a tap](docs/screens/assistant.png) |

## What it does

- **A plan that is yours.** Pick any mix of exam, skill, fitness and habits. Your daily quest holds only what you picked.
- **Up to 5 subjects.** Type a topic, paste notes or take a photo of your book. Nilai writes the questions, and each one is backed by a sentence in the notes.
- **Spoken answers, honestly marked.** Right, partly right or not yet, and what you left out. Mixing languages is fine. Missed questions come back tomorrow.
- **A daily call.** It asks you to start, and you can talk back or ask for 10 more minutes.
- **Hands-free focus and workouts.** Timers and six exercises start by themselves, so you can put the phone down first.
- **An assistant that acts.** "Add chemistry and call me at 7" becomes one button. Nothing changes until you tap it.
- **Levels, streaks and a boss.** A missed day gets a short recovery quest, never a punishment.

## Two minute tour

1. Open the link, choose a language and tap **I accept**.
2. Pick **Study for an exam** and **Build good habits**, then choose a subject and a habit.
3. Tap **Start**. Your first questions are ready in a few seconds.
4. Answer one out loud.
5. Open **Ask Nilai** and say: "I also want to study biology."
6. Open **Level** and tap **Try a test call**.

## How it uses Sarvam

| Product | Used for |
|---|---|
| **Saaras** | Hearing answers, calls and chat, with languages mixed in one sentence |
| **Sarvam Prism** | Deciding each mark. It matched the expected mark on all 58 of our test answers |
| **Sarvam 105B** | Writing lessons and questions, saying what was missing, the call and the assistant |
| **Bulbul** | The System's voice, in 11 languages |
| **Sarvam Translate** | The 12 languages the chat model doesn't cover |
| **Document AI** | Reading photos of textbooks and handwritten notes |

**23 languages:** 22 Indian languages and English. Nilai understands all of them and speaks 11. For the rest it shows your language and speaks English. Menus are in Tamil, Hindi and English, and more are coming.

```
Your voice -> Saaras -> Prism picks the mark -> 105B says what was missing -> Bulbul reads the next question
```

## Safe by design

- Our code drops any question whose proof sentence isn't in the notes.
- The assistant can only prepare changes. Code checks each one, and you approve it.
- Messages about self-harm get fixed helpline details, never words from the model.
- No account. Your progress stays in your browser. Sarvam processes your voice, notes and photos.
- Each person has daily limits, and the API key stays on the server.

## Limits today

- The daily call rings only while the page is open. Calls to a real phone come later.
- It is not medical advice or therapy.

## Run it

Needs [Node 24](https://nodejs.org) and a [Sarvam API key](https://docs.sarvam.ai).

1. Get the code:

   ```powershell
   git clone https://github.com/CopyCoderJay/Nilai.git
   ```
   ```powershell
   cd Nilai
   ```
   ```powershell
   npm install
   ```
2. Make a file named `.dev.vars` with one line. It is never committed.

   ```
   SARVAM_API_KEY=your_key
   ```
3. Create the local database, once, then start the app:

   ```powershell
   npm run db
   ```
   ```powershell
   npm run dev
   ```
4. Open http://localhost:5173.

| Check | What it does |
|---|---|
| `npm test` | Rules and server checks. Free |
| `npm run mark-check` | How well answers are marked. Uses a little credit |
| `npm run chat-check` | Tries to break the assistant with 59 test requests. Uses a little credit |

## Deploy

Needs a free Cloudflare account. For your own copy, run `npx wrangler d1 create nilai` first and put its id in `wrangler.jsonc`.

```powershell
npx wrangler login
```
```powershell
npx wrangler d1 migrations apply nilai --remote
```
```powershell
npm run build
```
```powershell
npx wrangler deploy
```
```powershell
npx wrangler secret bulk .dev.vars
```

## Built with

React, TypeScript and Vite, with one Cloudflare Worker that talks to Sarvam and one small database for the limits.

- [PLAN.md](PLAN.md): the whole product
- [docs/design.md](docs/design.md): the design system
- [docs/prompts.md](docs/prompts.md): the System's voice

Made by Team Nilai for the Sarvam Year-End Hackathon, December 2026.
