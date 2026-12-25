# Nilai design system

**Source of truth:** `src/styles/tokens.css` (values) and `src/styles/ui.css` (components).
**See it:** `design/index.html`.

## Idea

In manhwa, the System is a window only the hero can see: exact, a little cold, always counting. Nilai keeps that feeling in its own form.

**The System's window** is black, sharp-cornered, with a thin amber frame inside. It opens from a line. It appears **only when the System speaks**: a quest, a mark, a reward, your status. Everything soft and white belongs to the person. If everything becomes a window, none of them matters.

**The kolam is the System's face.** In Tamil homes a kolam is drawn at the doorstep each morning, a line looping around dots. In Nilai every dot is a task for the day and finishing it draws its loop. It is progress, not decoration: never show loops the person has not earned.

| Stage | Dots |
|---|---|
| Kural, from level 1 | 5: the call, three quests, one boss |
| Arivu, from level 5 | 13 |
| Thunai, from level 10 | 25 |

## Colour

Sampled from the Sarvam dashboard screenshot. We use its colours, not its logo or name.

| Token | Value | Use |
|---|---|---|
| `--ink` | #141414 | Text, main button, System windows, the call screen |
| `--paper` | #FFFFFF | Page |
| `--mist` | #F0F0F0 | Quiet surfaces, secondary buttons |
| `--line` | #E6E6E6 | Dividers only |
| `--muted` | #525252 | Secondary text |
| `--ember` | #D5650F | Kolam line and listening. Never for text |
| `--amber` | #EFA551 | Window frame, rewards, ring while listening |
| `--sage`, `--peach` | #A1B89F, #FED9B4 | The dawn background |
| `--leaf` | #E3F1D8 | Subjects, answer the call |
| `--rose` | #FCEAF0 | Bosses, problems |
| `--violet` | #7B1FA2 | Keyboard focus only. On ink, focus is `--amber` |

**Derived by us** for contrast: `--leaf-text`, `--rose-text`, `--sand` (a paler peach for timers and workouts), `--edge`, `--fog` (quiet text on ink), and the pale middle of `--dawn`.

- **Dawn** appears only on awakening and level up, the first and best moments.
- On dawn, the kolam line is `--ink`, because `--ember` is too faint there.
- Colour never works alone. A mark always says "Right", "Partly right" or "Not yet".

## Type

Poppins for everything, 400, 500 and 600. **Poppins has no Tamil letters**, so Tamil uses Hind Madurai automatically. Mark spoken text with `lang` and `dir="auto"`, because Urdu and Kashmiri run right to left.

| Token | Size | Use |
|---|---|---|
| `--t-voice` | 26 to 34 px | The spoken question or line |
| `--t-count` | 96 to 144 px | Rep counter only |
| `--t-head` | 28 px | One per screen |
| `--t-title` | 20 px | Sections |
| `--t-body` | 16 px | Reading |
| `--t-label` | 15 px | Buttons, rows, secondary text |
| `--t-small` | 13 px | Smallest text |

## Layout

- One main action per screen, at the bottom, within thumb reach.
- Text is left aligned. Only the call, the counter and the microphone are centred.
- 24 px side margins. Works from 320 px wide.
- Lists are rows with a divider. Rounded panels are for things to open: subjects, timers, workouts and the boss.
- Today shows the next quest large with the only filled button. The rest of the list stays quiet.

**Phone:** four tabs at the bottom, Today, Ask Nilai, Level and My plan, each an icon with its word. **Computer, from 1000 px:** menu on the left, the page in the middle, the copilot always open on the right. Quests, calls and the first questions use the whole window with the content 720 px wide in the centre, so nothing distracts from them.

## Components

| Component | Class | Rule |
|---|---|---|
| Main button | `.btn .btn--main` | One per screen |
| Secondary | `.btn--soft`, `.btn--text` | "Stop" is always visible in a quest |
| Microphone | `.mic[data-state]` | ready, listening, thinking. Words beside it say which |
| System window | `.window` | One idea each. Reward in `.gain` |
| Quest row | `.quest[data-done]` | Exact number in the name, then Start or Done |
| Call | `.call` | Answer first, "Call me in 10 minutes" second |
| Stats | `.stat`, `.add` | Plus buttons disappear when no points are left |
| Counter | `.count` | Follows the voice, can always be paused |
| Chips | `.chip[aria-pressed]` | Short choices in a form. The chosen one is ink |
| Next quest | `.next` | One, inside the daily quest window |
| Subject | `.subject` | Name, what is due, Practise and Change. Rose when its questions failed |
| Icon | `.icon` | Always beside a word, never alone |
| Tiles | `.tiles` | Focus timer and workout, on Today |
| Choice | `.choice` | One tap answers, or picks several with a Continue button below. Two columns on a computer |
| Tabs | `.nav`, `.tab` | Hidden during quests and calls |
| Chat | `.msg--you`, `.msg--nilai` | Nilai's messages use the window colours. One action button at most, on the newest message |
| Notice | `.notice`, `.notice--problem` | What happened, then what to do |
| Loading | `.skeleton` | For text. The microphone's thinking state covers voice |

## Motion

140 ms for presses, 280 ms for moves, 400 ms for drawing a loop. A window opens in 280 ms. The dots beat only while the System speaks. With reduced motion on, loops appear at once and the dots stay still.

## Words

- Plain and short. Buttons say what happens: "Face the boss", not "Continue".
- The same name everywhere: quest, boss, status, kolam, level, recovery quest.
- A wrong answer is "Not yet" and says when it comes back. A missed day gets a recovery quest.
- Problems say how to fix them and never blame the person.

## Checks

Text 4.5:1, controls 3:1, touch targets 44 px or more, visible focus, no sideways scroll at 320 px, Tamil and English both fit.
