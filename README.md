# Nilai

**A manhwa-style System for real life. It calls you to study, tests you on your own notes, counts your reps and levels you up.**

Nilai (நிலை) means "level". You talk to it in your own language: it understands 22 Indian languages and English, and speaks 11 of them.

Built for the Sarvam Year-End Hackathon, Dec 25 to 30, 2026.

**Try it: https://nilai.jayson01.workers.dev**

> **Status:** live. Calls ring inside the app while it is open. Real phone calls come later.

## Sarvam products

| Product | Used for |
|---|---|
| Document AI | Reading photos of your textbook or handwritten notes |
| Saaras | Hearing your answers |
| Sarvam Prism | Marking your answers: right, partly right or not yet |
| Sarvam 105B | Making questions from your notes, saying what you missed, the call and the copilot chat |
| Bulbul | The System's voice |
| Sarvam Translate | The 12 languages the chat model does not cover |
| Voice Agents (later) | Study calls to your phone |

## Run it

Needs Node 24. Put `SARVAM_API_KEY=your_key` in `.dev.vars`, then:

```powershell
npm install
```
```powershell
npm run db
```
```powershell
npm run dev
```

Open http://localhost:5173. `npm test` checks the rules, `npm run spike` checks the live Sarvam calls and `npm run chat-check` tries to break the copilot. Both use a little credit.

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

## See the design

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173/design/index.html. Everything in it is sample content, not live AI.

## Documents

- [PLAN.md](PLAN.md): what we build, how, and when
- [docs/design.md](docs/design.md): design system
- [docs/prompts.md](docs/prompts.md): the System's voice and prompts

Sarvam keys go in `.dev.vars`, which is never committed.
