# Sound Board — audit

Sources read: `ui-text.md` (spec plus copy; **partly superseded by the code**, see below), structure scans of the lobby and play pages, the play page's timer and board sections, live SQL (`sb_submit_team_guess`, `sb_maybe_finish_turn`, `sb_dismiss_results` in full; 14 functions total), tables `sb_*`.

## What the game is
Boys vs Girls. Everyone writes 5 words. Words sit on a shared board, each with a value of 1–9. On your turn ("It") you secretly pick 1–3 board words, then after a synced 3‑2‑1 countdown you get **4 seconds of "Sounds!"** to make noises for them (no talking or miming). Your team then guesses which words you meant. Correctly guessed words leave the board and get replaced; **every surviving word gains +1 value per turn (max 9)**. First team to the win score (default 16) wins.

## How the code differs from `ui-text.md`
1. **Guessing is a shared team selection**, not each teammate picking individually: one live `team_guess_selection` that any non-It teammate can edit, submitted once for the team (`sb_submit_team_guess`).
2. **Scoring uses word values**, not ±1: the team score changes by `+value` for each correct word, `−value` for each missed word (It picked it, team didn't), and `−value` for each wrong word (team picked it, It didn't).
3. The spec says "host-configurable" settings; there's no host.

## Settings (lobby cog; direct write)
Who goes first (Girls/Boys, default Girls); Points to win (default 16). Mid-game: Menu → Settings "Adjust Scores" (Boys/Girls).

## Phases
`lobby → submit → board → countdown → sounds → guessing → results → (board …) → gameover`
1. **submit:** "Your 5 sounds" + 5 fields + RandomIdeas (inspiration only). "Fill in all 5 before submitting." / "No duplicates allowed." Waiting list.
2. **board:** "[Team]' Turn" + scores. It: "Pick 1 to 3 words. Only you can see your picks." → **Lock In**. Others: "Waiting on {name} to choose…".
3. **countdown** (3s, synced via `phase_deadline_at`, with tick sounds) → **sounds** (4s, an inverted "Sounds!" screen with a drain bar). Transitions are fired by any client when the deadline passes.
4. **guessing:** eligible guessers (the It's teammates) see "Select up to 3 words you think they meant."; a shared live selection; **Submit Guess** (any one of them).
5. **results:** per player, a "Your Results" modal (✓ / ✗ rows with values, Total). **Got It.** **Everyone must dismiss before play continues** (100%).
6. **Top-up:** if fewer than 3 words remain in the pool, "More words needed" → everyone writes 3 more (100%).
7. **gameover:** "[Team] Win!", final scores, "Every word this game" history (written by / scored by), Play Again.

## Permissions
| Action | Who |
|---|---|
| Settings / adjust scores | Anyone |
| Lock in picks | It only |
| Edit team guess / submit it | Any non-It member of the active team (server checks) |
| Dismiss results | Each player; **all** required to continue |
| Pause | Not available |

## Bugs and risks
1. **Double-score / double-advance race:** `sb_submit_team_guess` reads the game without a row lock and doesn't guard the final update by phase. Two teammates tapping Submit Guess together can both score and both advance the turn order.
2. **One absent player stalls the game:** results dismissal and top-up both need **every** player (`bool_and`). Most games use 50%+ to avoid this.
3. **The It's secret picks are visible to all clients** (`it_selection` on the games row). Teammates could read the answer.
4. `ui-text.md` is out of date on guessing and scoring.

## Questions
1. Results dismissal and top-up need 100% of players. Keep that, or move to 50%+ (or let the game continue once the active team has dismissed)?
2. Confirm the current rules (team guess, value-based scoring) are the intended ones, so the spec can be updated.
