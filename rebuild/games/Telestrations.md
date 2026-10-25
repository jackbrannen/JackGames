# Telestrations — audit

Sources read: `ui-text.md` (first 120 lines; the original copy spec), lobby constants, structure scans of `app/[code]/play/page.js` (1,573 lines), and the submit, reveal and timer code in full. Tables `tel_*`; 5 SQL functions (`tel_start_game`, `tel_submit_step`, `tel_advance_reveal`, `tel_reset_game`, `tel_create_replay`). **Structurally a twin of Exquisite Corpse** (pass offsets, chains, a presenter-driven reveal, chain modal + save image), with alternating text and drawing steps.

## What the game is
Telephone with drawing. Everyone writes a sentence; it passes to the next player, who draws it; the next writes what the drawing shows; and so on. Then each chain is revealed step by step.

## Setup
1. **Minimum players disagree:** lobby `MIN_PLAYERS = 4` (max 12); `ui-text.md` says "Minimum 5 players needed" ("in dummy mode, 2 is enough"); the hub says 5+; GAME_INSTRUCTIONS says 4+.
2. **Timer:** `tel_games.timer_seconds` **defaults to 120s, and there's no setting in the lobby**, so every step is timed at 2 minutes and auto-submits on expiry (a drawing submits whatever is on the canvas; text submits whatever was typed). GAME_INSTRUCTIONS calls the timer "optional".
3. Chains rotate by shuffled `pass_offsets` so everyone touches every chain (same as EC).

## Phases
1. **play:** step 0 "WRITE A SENTENCE" (+ "The next person will draw this — keep it simple, or not.", RandomIdeas with one other player's first name mixed in) → **Lock it in**. Drawing steps: "DRAW THIS" + the previous sentence + canvas (Drawful-style toolbar) → **Done drawing**. Guess steps: "WHAT IS THIS?" + the drawing → **Lock it in**. Waiting lists with typing presence.
2. **reveal:** like EC. **Only the presenter (the chain's owner)** taps Reveal step by step, then Next chain / Finish. Others wait. In dummy games, bot chains auto-advance.
3. **finished:** chains grid → modal with every step plus save image. Play Again → `tel_create_replay`.

## Shared mechanics
Menu: Players, Rules, Lobby. No Pause. Typing presence.

## Bugs and risks
1. A missing presenter stalls the reveal (same as EC). `tel_advance_reveal` accepts any caller and any target step.
2. The minimum player count disagrees across 4 sources.
3. The fixed 120s timer isn't configurable (Drawful's 90s is also fixed). Is that intended?
4. Dead bot code paths (`is_bot`).

## Questions
1. Minimum players: 4 or 5?
2. Should the step timer be a lobby setting (Off / lengths), like Copycats and GoW?
3. Should anyone be able to advance the reveal if the presenter is gone?
