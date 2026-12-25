# Nilai: working rules

Manhwa-style voice System for study and fitness. Read `PLAN.md` before building and `docs/design.md` before touching UI.

## Always
- Simplest thing that works. No new dependency if the browser, Node or existing code can do it.
- Stay inside PLAN.md section 2. Ask before adding a feature.
- Use tokens from `src/styles/tokens.css`. No raw colours, sizes or fonts elsewhere.
- Every language has to fit, right to left too. Test at 320 px and 1440 px wide.
- New fixed lines go in `scripts/make-phrases.ts`, for all 23 languages. Helpline numbers must survive translation.
- Logic that can break (XP, levels, review dates, limits, validation) gets a test in `test/`.

## Never
- Commit or print the Sarvam key. It lives in `.dev.vars` or a Wrangler secret.
- Commit `clips/` or anyone's voice.
- Let the copilot start a quest, or let the model word a crisis, health or refusal reply.
- Let the model award XP, write Bulbul tags or choose a voice.
- Call a phone number that is not in `CALL_NUMBERS`, or store one in the repo or database.
- Shame the user, comment on their body, or punish with extra exercise.
- Use names, art or voices from Solo Leveling, Slime or other series.
- Claim to be therapy or medical help.

## Commands
- `npm run dev`: app and Worker on http://localhost:5173
- `npm run db`: create the local database, once
- `npm test`: rules and Worker checks
- `npm run build`: type check and build
- `npm run spike`: live Sarvam check, uses credit
- `npm run mark-check`: how well answers are marked, uses a little credit. Run it after any change to marking
- `npm run chat-check`: attacks on the copilot, uses credit. Run it after any change to `chatPrompt`

Keep `@cloudflare/vite-plugin` on version 1. Version 2 ignores `wrangler.jsonc`.
