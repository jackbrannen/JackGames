# Reverse Charades — audit

Sources read: `app/[code]/page.js` (settings, join, start and team code), `app/[code]/play/page.js` (lines 555–1131 in full: all role views; the top part is the standard connection code), live SQL (`rc_start_game`, `rc_start_turn`, `rc_correct`, `rc_end_turn`, `rc_pause_turn` in full; 10 functions total), tables `reversecharades_*`.

## What the game is
Fishbowl's sibling. Players write clues in the lobby. On each turn **one guesser** faces their own team, which acts the clue out in the chosen **Game Style**, while **one teammate (the "controller")** holds the clue and taps Correct/Skip. Teams alternate. **There's one pass through the clue bowl: the game ends when it's empty.** It's not round-based like Fishbowl.

## Lobby (custom, Fishbowl-like)
1. Boys/Girls teams (stored as `A`/`B`). **Join Boys / Join Girls**, **Change Genders**.
2. **Settings:**
   1. **Game Style**: Catchphrase ("Teammates can say anything except the clue."), Body Cues ("Teammates tell the guesser what to do with their body until they figure it out."), Chain Reaction ("Teammates alternate saying one word at a time to build entire sentences.").
   2. Turn length 30–90s (default 45).
   3. Skip limit Unlimited/1–5 (default 1; **the DB default is 3**).
   4. Skip penalty 0/−1.
   5. Min clues 1–8 (default 4).
   6. Max clues Unlimited/1–10 (default 6).
   7. Direct client write, with no edit-lock (unlike Fishbowl).
3. Clue entry in the lobby, exactly like Fishbowl (inline editing writes on every keystroke; banned list "hitler"/"taylor swift"; RandomIdeas).
4. Ready requires the minimum clues; ready locks your clues. **Start: everyone ready, ≥2 per team, and you must be joined.**
5. **The first player to join becomes `host_id`. It's never used** (`isHost` is computed and ignored).
6. Idle gate is 2 minutes (same as Fishbowl).
7. The player list (team boxes) only shows once you've joined (same as Fishbowl).

## Play
Phases: `turn_start → playing → (turn_start …) → finished`.

1. **turn_start:** score bar + "{Team}' Turn". "Your turn" / "{guesser} is guessing" plus "You control clues" / "{controller} controls clues". **Only the guesser gets Start.**
2. **playing:** a timer top bar. **Four views:**
   1. **Guesser:** "Guess the word!" (no clue shown), correct count. Footer: **Pause/Resume** and **End Early** (confirm).
   2. **Controller:** "Act it out!" + the clue + "N left". Footer: **✓ Correct** (big), **Skip** (shows "Skip (−1)" and "· x/y used"), **Pause/Resume**, **End Early**.
   3. **Teammates:** "Act it out for {guesser}!" + the clue + "{controller} has the controls". Footer: **Pause/Resume**, **End Early**.
   4. **Other team:** "Guessing {guesser}" + "Don't give it away — your turn is coming." **No buttons, no hamburger.**
3. **Timer expiry: every client calls `rc_end_turn`** (not just the active player's, unlike Fishbowl).
4. The guesser rotates through each team in join order. **The controller is a random teammate each turn.**
5. **Finished** (bowl empty): shared EndGame with team rows (score, names, turns, Winner/Tied) plus "Note: {Team} had one more turn than {Other}." when the turn counts are uneven. Play Again → `rc_create_replay`.
6. Menu: Players (team-grouped), Rules (DB), **Settings (edit team scores, turn length staged)**, Lobby.

## Permissions
| Action | Who |
|---|---|
| Settings | Any joined player, I believe (direct write) |
| Start game | Joined player, everyone ready |
| Start turn | **Guesser only** (server checks) |
| Correct / Skip | **Controller only** (server checks) |
| Pause / Resume / End Early | **Anyone on the playing team** (UI). **`rc_pause_turn` has no permission or phase check.** |
| Edit scores mid-game | Anyone (Menu → Settings, direct write) |

## Bugs and risks
1. `rc_end_turn` has no row lock and every client calls it at time-out. Concurrent calls can clobber `last_turn_*` stats (mostly harmless; turn advance itself is close to idempotent).
2. `rc_pause_turn` and `rc_resume_turn` don't check who's calling or the phase.
3. Dead `host_id`. Debug `console.log`s around pause/resume and turn start.
4. Lobby realtime has no reconnect/backoff.

## Questions
1. Who should be able to Pause: the playing team only (current), or anyone (like most games)?
2. Should the controller be random each turn (current) or rotate?
3. One pass through the bowl (current) vs Fishbowl-style multiple rounds?
