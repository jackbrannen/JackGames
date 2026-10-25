# What On Earth — audit

Sources read: `ui-text.md` (**older design**: primary/backup Earthling), play page scans plus the playing-phase controls in full, live tables and function list (15 `woe_*` functions; BUGS.md documents the word-pool race and swap-word fixes), and GAMES_SUMMARY. `UI_BUGS.md` and `FIXES_COMPLETED.md` weren't read.

## What the game is now (from the code and GAMES_SUMMARY)
3+ players. Each round **two co-Earthlings** see a secret word plus a "translator card" of scrambled letters with blanks (wildcards), and must convey the word using only those letters. **Aliens guess out loud.** When an Alien gets it, **an Earthling taps "Got it!"**, picks which Alien guessed ("Who figured it out?" / "No one"), and confirms. Three attempts per word, each easier than the last (1 → 2 → 4 blanks). Points: **3 / 2 / 1 by attempt, to both Earthlings and the guessing Alien**. Everyone is an Earthling twice, with different partners. **With exactly 3 players it becomes cooperative** (a shared group score; aiming for a perfect 9).

## Doc drift
1. `ui-text.md` describes a **primary + backup Earthling** taking turns, a 30s timer, and Aliens tapping "Got it!". The code uses **co-Earthlings** together, and **only Earthlings** have Got it!.
2. GAMES_SUMMARY says Aliens "type a guess". **They guess verbally; there's no typing.**

## Phases
`lobby → ready → countdown → playing → (intermediate → playing …) → ready (next round) … → finished`
1. **ready:** the previous result ("{Earthling} and {Alien} got it!" / "No one got it!" + "Last word"), roles, a scoreboard. **The Earthlings tap Ready** ("Waiting on the earthlings to hit Ready").
2. **countdown → playing:** status "Attempt a of 3 — {E1} & {E2}". Earthlings see the word, the letters, the timer, and a **"New word"** link (attempt 1 only, **once per round**; "Get a new word?" confirm; pauses then swaps; the swapped word is retired from the pool). Aliens see "Alien / Guess the word or phrase" plus the letters. **Earthlings' footer: Got it! / End early / Pause.** Aliens have no buttons.
3. **intermediate:** "No correct guesses yet!" → auto-advances to the next attempt.
4. **finished:** shared EndGame / scores. Play Again.

## Settings
Turn (attempt) length, default 30s; mid-game staged "Starts next attempt". Menu → adjust scores (`woe_adjust_score`, anyone).

## Permissions
| Action | Who |
|---|---|
| Ready to start a round | Earthlings |
| Got it! / award points | Earthlings (one of them) |
| End early / Pause | Earthlings (UI) |
| Resume | Anyone? (PauseModal) |
| New word | Earthlings, attempt 1, once per round |
| Adjust scores | Anyone (Menu) |

## Bugs and risks
0. **The 3-player cooperative mode can't be reached.** The lobby (`MIN_PLAYERS = 4`) and `woe_start_game` ("Need at least 4 players") both require 4, so `cooperative = (v_n = 3)` is never true (0 of 22 started games were co-op). A commit says "restore minimum players to 4", so the minimum looks deliberate. But GAMES_SUMMARY, `ui-text.md` ("Need at least 3 players") and the hub (3+? check) still advertise 3-player co-op.
1. **The secret word is sent to every client** (`woe_games.current_word`), so Aliens can read it in dev tools.
2. Leftover `woe_award_points_debug` function in production.
3. `ui-text.md` and GAMES_SUMMARY are both out of date.

## Questions
0. Bring back 3-player co-op (the code for it exists), or remove it and fix the docs?
1. Should Aliens also be able to pause (currently Earthlings only)?
2. Confirm the co-Earthling design is current, so the spec can be rewritten from the code.
