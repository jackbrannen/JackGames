# Fishbowl — audit

Sources read: `app/[code]/page.js` (all 1,357 lines), `app/[code]/play/page.js` (all 1,175 lines), live SQL (18 functions, mostly unprefixed: `start_turn`, `score_correct` …), tables `games`, `players`, `clues` (legacy unprefixed names). `GAMEPLAY_NOTES.md` not yet read.

## What the game is
Classic Fishbowl, with **Boys vs Girls** teams (team 1 = Boys, orange; team 2 = Girls, fuchsia). Players write clues in the lobby, then take timed turns giving clues from the shared bowl over 3 rounds (describe / one word / act it out; a 4th "under a blanket" round is in the rules text).

## Players and setup
1. At least 2 per team. **Every player must be marked ready.**
2. Turn order: per team, by join order, alternating teams. `first_turn_team` picks who starts.

## Lobby (custom; the most elaborate of all games)
1. Header: "Fishbowl" + code, Invite, How to Play (DB text; a hard-coded `INSTRUCTIONS` constant also exists but is unused).
2. **The player list is hidden until you join.**
3. Join: First/Last/Display Name, then **Boys** / **Girls** buttons (the choice is remembered in the profile as `team`). After joining: a team strip and **Change Genders** (disabled once ready).
4. **Settings (cog; joined players only) are protected by a single-editor lock:** opening the panel claims `settings_editor_player_id` with a 30-second lease, kept alive every 10s and released on Save/Cancel. Others see "Being edited by {name}" / "Settings are currently being edited by another player." **This lock is unique to Fishbowl.**
   1. Rounds 1–4 (default 3).
   2. Turn length 30/45/60/75/90s (default 45).
   3. Skip limit Unlimited/1–5 (default 1).
   4. Skip penalty 0/−1 (default 0).
   5. Min clues per player 1–8 (default 3).
   6. Max clues per player Unlimited/1–10 (default 6).
   7. First turn Girls/Boys (default Girls).
   8. A summary strip shows "3 rounds · 45s turns".
5. **Clue entry happens in the lobby:**
   1. "My Clues" list of inline-editable inputs (**every keystroke writes to the DB**, with no debounce) plus a × delete.
   2. AddClueForm: "Type a clue…" (max 150) → **Add Clue**, with RandomIdeas below.
   3. A cross-game duplicate check: "Someone already submitted this clue!".
   4. A tiny banned-word list ("hitler", "taylor swift") → "Good clues only, please".
   5. "N more needed" counter. "Maximum of N clues reached."
6. **Ready rules:** "I'm Ready" requires at least the minimum number of clues ("Enter your clues before marking yourself ready."). Being ready locks your clues ("Your clues are locked. Un-ready to edit them." / "Marked ready — clues locked").
7. **Start:** at least 2 per team **and everyone ready**. The footer Start shows for anyone (no joined check) → confirm modal. **Starting is 4 separate client calls:** a direct `games.locked=true` update, then `start_game_if_locked`, `start_round` and `set_first_turn_team`. That isn't atomic.
8. After start: "Bowl locked — game started" / "Game already started. New players cannot join."
9. **Idle gate is 2 minutes** (5 in most games, 3 in Decrypto).
10. Demo game (`is_demo`): auto-joins onto the smaller team and auto-inserts random-idea clues.

## Play
Phases: `between_rounds → play → … → finished`.

1. **Top bar:** Round r/N, "Clues Left" (during play), and Boys–Girls score (the active team's score in yellow).
2. **Turn banner:** "Boys' Turn" / "Girls' Turn", plus "— Guess!" (your team) or "— Don't Guess!" (other team). A timer bar animated with CSS keyframes.
3. **between_rounds:** "New Round / Round r of N". The player whose turn it is taps **Begin My Turn**, or **Continue Turn** if their time carried over ("Your turn continues! Ns left on your clock"). Others: "Waiting for {name}…" / "Turn continues {name} Ns left on their clock".
4. **Your turn, not running:** "Your Turn / Ready?" + "← Swipe left for Skip / Swipe right for Correct →". Footer **Start Turn**, plus **"Pass turn to another player"** (to the next teammate) if your team has more than one player. While paused: **Resume Turn**.
5. **Your turn, running:**
   1. A big swipeable clue card (right = ✓ Correct, left = Skip ✕, with fly animations). "Last clue left!".
   2. A fixed action bar replaces the footer: **Correct** (big), **Skip** (or "Skip (−1)"), **Pause/Resume**, and **End Early**.
   3. Skipping is disabled at the skip limit or when only one clue is left.
   4. **The hamburger is hidden for everyone while a turn runs** (`timerRunning`).
6. **Watching:** "Playing Now {name}" (or "⏸ Paused") plus an "Up Next" on-deck list of the next 3.
7. **Timer expiry:** **only the active player's client** calls `end_turn('time')`.
8. **The bowl empties mid-turn:** with ≥3s left the turn carries over into the next round with a time bank (`pause_for_new_round`); otherwise the turn ends and the round advances. After the last round → finished.
9. **Finished:** shared EndGame (`players={[]}`) with Boys/Girls rows (score, names, Winner) plus "All Clues" grouped by author. Play Again → `create_fishbowl_replay` (copies settings and players/teams; returning players re-claim their row by name). **The replay code is 6 hex characters**, like Codenames.
10. **Menu:** Players (team-grouped), Rules, **Settings tile (mid-game): edit the Boys score, Girls score, Rounds total (free text) and Turn length (staged "Starts next turn: Ns")**, and Lobby. **No Menu Pause.** Pause exists only in the active player's action bar.

## Scoring
Correct +1 to the clue-giver's team. Skip adds `skip_penalty` (0 or −1). Manual score edits through the Menu → Settings tile.

## Permissions (Fishbowl is the strictest about timers)
| Action | Who |
|---|---|
| Edit lobby settings | One joined player at a time (lease lock) |
| Start | Anyone once everyone is ready and teams have ≥2 |
| Start / pause / resume a turn | **Only the current turn's player** (server checks for start, pause, resume and pass) |
| Correct / Skip / End Early | Turn player in the UI. **The server doesn't check** `score_correct`, `skip_clue` or `end_turn`. |
| Pass turn | Turn player, to the next teammate |
| Edit scores, rounds, turn length mid-game | Anyone (Menu → Settings; scores and rounds are direct client writes) |
| Back to lobby | Anyone |

## Bugs and risks
1. **If the turn player's phone dies or closes mid-turn, the game stalls.** Only their client ends the turn on time-out, and only they can resume or pass.
2. **Every client fetches the active clue's text** (`loadState` loads `active_clue_id`'s text for everyone), so the guessing team can see it in dev tools.
3. `score_correct`, `skip_clue` and `end_turn` don't verify the caller. Scores are also directly writable from the Menu settings.
4. The start sequence is 4 non-atomic client calls; a failure midway leaves a locked lobby.
5. Clue edits write to the DB on every keystroke.
6. Replay codes are 6 hex characters instead of word codes. Leftover columns: `admin_pin`, `skip_mode`, `next_game`.
7. The lobby subscription calls `refreshPlayers()` on every player change (fine), but there's no reconnect/backoff in the lobby.
8. The gossip `syncKey` uses `gameData.round` and `current_player_id`, **which aren't Fishbowl columns** (they're `round_index` / `turn_player_id`). So the key only changes on phase changes and turn changes don't trigger gossip. That's a minor drift.
9. The round rules (Describe / One word / Act it out) are never shown during play. They're only in How to Play.

## Questions
1. Pause is only for the clue-giver here; other games let anyone pause from the Menu. Keep Fishbowl's rule? (I believe it's deliberate.)
2. Should anyone be able to end or skip a stalled turn if the clue-giver disappears (e.g. after N seconds)?
3. Show the current round's rule ("Round 2 — One word") on the between-rounds and turn screens?
4. Keep the settings edit-lock, or simplify to "last save wins" like the other games? (The lock is the more careful behaviour; the rebuild can make it universal cheaply.)
5. The 2-minute idle gate: intentional for Fishbowl?
