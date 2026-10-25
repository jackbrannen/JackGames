# So Clover — audit

Sources read: `so_clover_spec.md` (original spec, now partly outdated), `ui-text.md` (UI copy), structure scans of `app/[code]/page.js` and `app/[code]/play/page.js` (1,753 lines; phases, roles and RPC calls located and key screens read), live SQL (`soclover_start_game`, `soclover_next_board`, `soclover_mark_ready`, `soclover_submit_guess` in full; 12 functions total), tables `soclover_*`. BUGS.md has several So Clover incidents (counter-advance race, blank boards, JSONB key mismatch), all reportedly fixed.

## What the game is
A cooperative take on So Clover. Each player is dealt 4 keyword cards, **arranges and rotates them on their clover board** (which words face each leaf), and writes one clue per leaf (4 clues). Then each board is solved in turn by **one designated guesser** (the next player in order), who places the 4 real cards plus a decoy (5 total) with the right rotation. Two attempts; points are summed into one team score.

## Setup
1. Minimum 2 players (lobby and server).
2. Server-side dealing: 4 cards + 1 decoy per player from 500 cards, no repeats in a game. Player order is shuffled.
3. Settings (lobby cog; direct write): **clue-writing timer** Off/various. The `fifth_card_enabled` column still exists but **the "Fifth card" setting is gone**; there's always a decoy. tasks.md still mentions the setting.
4. **The spec describes a host** (host-only Start, host-only Play Again, a "host" label). The code has no host; anyone can start.

## Phases
1. **clue_writing:** "ARRANGE YOUR BOARD". Drag cards onto the board and rotate (↻); write 4 clues (single word; can't be one of your keywords). **Submit My Board** ("Fill all 4 slots" / "Write all 4 clues"). Waiting: "{n} / {total} ready". With the timer on: self-submit on expiry (unplaced cards auto-placed, blanks become "(no clue)"), and a fallback force-advance for closed tabs. **Boards with all "(no clue)" are skipped automatically** and scored 0.
2. **guessing (per board):** "BOARD n / total — {owner}". **Only the guesser can act:** drag cards from the pool into slots, rotate cards, rotate the whole board (the board rotation syncs live to spectators). The owner sees "Your board — watch {guesser} guess"; others see "{guesser} is guessing…". **Submit Guess.**
3. **scoring1:** "{n} / 4 correct — attempt 2 coming up". Correct slots lock. **Only the guesser** sees **Continue to Attempt 2 →**.
4. **complete:** 🎉 (5) / ✨ (3–4) / 💪 (0–2), "{n} points", "Perfect round! +1 bonus", the correct board, "{n} / {total} ready to continue". **Next Board →** advances at **50%+**.
5. **finished:** "FINAL SCORE", "{total} out of {max} possible points", "Board Results" ("Guessed by {name} · {n} pts"), Play Again (`soclover_create_replay`).

## Scoring (server)
1 point per correctly placed and rotated card across both attempts; +1 bonus for 4/4 on the first attempt (max 5 per board).

## Shared mechanics
Menu: Players, Rules, Settings (timer), **Pause (anyone)**, Lobby. PauseModal (anyone resumes).

## Permissions
| Action | Who |
|---|---|
| Start | Joined player, ≥2 |
| Place / rotate / submit guess | **Designated guesser only** (server checks `not_guesser` on submit) |
| Continue to attempt 2 | Guesser only (UI) |
| Next board | 50%+ |
| Pause | Anyone |

## Bugs and risks
1. **The answer key is sent to every client.** `soclover_boards` (including each board's real `slots`) is loaded by everyone, so the guesser can read the correct layout in dev tools.
2. `soclover_submit_guess` has no row lock and no status check (a double-tap could score attempt 2 twice in a race).
3. Two "play again" functions: `soclover_play_again` (same-code reset, called from a code path that looks dead) and `soclover_create_replay` (new code, used on the finished screen).
4. The spec and tasks.md mention a host and a Fifth-card setting; neither exists now. The spec should be updated, or retired in favour of the audit.
5. History: this game has had the most counter-advance and race bugs (BUGS.md). The rebuild must make "advance to next board" idempotent by design.

## Questions
1. Should only the designated guesser handle the cards (current), or should anyone on the team be able to drag (like Decrypto, FTW and Typecast's shared boards)?
2. Keep the decoy as always-on (current)?
