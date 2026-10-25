# First to Worst — audit

Sources read: `app/[code]/page.js`, `app/[code]/play/page.js` (all 1,871 lines), live SQL (15 functions), tables `ftw_games`, `ftw_players`, `ftw_words`. `ui-text.md` exists (176 lines) and still needs comparing against the code.

## What the game is
Everyone writes 5 "things". Each player privately ranks the 5 things they were dealt, first to worst. Then, round by round, the group works together on one shared list to reconstruct a player's ranking. **The score is cooperative: Right vs Wrong.**

## Players and setup
1. 3–12 players.
2. **Settings (lobby cog; any visitor can open it, it writes directly to the games row):**
   1. **Mode:** Classic / Would You Rather ("a.k.a. Justin Mode"). In WYR, players write 5 would-you-rathers and the ranker only picks a favourite.
   2. **Theme** (Classic only): random / good / bad. It only changes the wording ("Name five good things…", placeholders "Good thing 1", etc.).
   3. **Word Distribution:** **Random** (your 5 go round-robin to other players) or **Personal** (you're told who each word is for: "For {name} · n things"). **The DB default is `personal`** while the lobby UI starts on whatever the row says.
3. A replay copies theme, distribution and words-per-writer, **but not mode**.

## Lobby (shared Lobby)
1. Start: joined players, 3–12, with a confirm modal. Anyone can remove players.
2. The dummy flag here is called `is_demo` (every other game uses `is_dummy`). A demo prefills 5 random ideas.
3. Non-joined visitors during a game: "A game is in progress." + "Join Lobby".

## Phases
`lobby → submitting → ranking → guessing (intro → dragging → reveal) × N → finished`

| Phase | Details |
|---|---|
| `submitting` | "Your 5 Things" / "Your 5 Would You Rathers" + a theme-aware instruction. 5 inputs (60 characters; WYR 140 and multiline). Validation: all filled ("Fill in all 5 before submitting."), no duplicates within your own list ("No duplicates allowed."), **no word already submitted by anyone else** ("X was already submitted. Try something else."), and **no exact copy of a shown random idea** ("Come up with something original!"). RandomIdeas (not in WYR). Footer **Submit** (with nudge). Waiting: "Waiting for everyone…" + a "Submitted" WaitingList (typing, away, pokes). |
| `ranking` | Classic: "Rank these" / "Drag to put them in order, first to worst. Only you can see this." A drag list with a spectrum bar. WYR: "Pick your favorite". Footer **Lock It In**. Waiting: "No peeking at anyone else's phone!" |
| `guessing / intro` | Subjects are played in random order. The subject sees "Your words are up!" / "Shh! Everyone is guessing your ranking. No talking." plus an **I'll Watch** button (it only shows "Thanks"). Others see "{name}'s words" / "Work together to figure out the order…" / "Starting…". **Auto-advances after 2s** (any non-subject client calls `ftw_start_dragging`). |
| `guessing / dragging` | **One shared list.** Classic uses ▲/▼ buttons per item (`ButtonList`) with a cross-player move highlight via the `last_move` column. WYR has tap-to-pick, with a frozen display order. **Any change by anyone clears everyone's Ready.** Footer **Ready** → "x / n ready…". The subject (and opt-out watchers) see "Stay quiet!" plus the live group order. **Advances when every non-subject is ready** (100%, not 50%). |
| `guessing / reveal` | Classic: the true ranking with ✓/✗ per position, authors shown; **"Hold to see group's guess"** peek button; a Right/Wrong scoreboard. WYR: "Correct!" or "{name}'s Favorite / The group guessed differently.", with "{name}'s pick" / "Group's guess" tags. Footer **Next Round / See Final Score** → "x / n ready…". **Advances at 50%+** of participants (subject included). |
| `finished` | "Game Over", "Final Score" (Right/Wrong) + a verdict ("Exactly even — …" / "You got more right than wrong. You know each other well." / "More wrong than right. The words had you stumped.") + "Everyone's words" list + Play Again / Play Another Game. Not the shared EndGame. |

## Scoring
Classic: per round, Right += words in the correct position and Wrong += 5 − that. WYR: Right +1 if the favourite matches, else Wrong +1. It's cooperative; nobody has an individual score.

## Shared mechanics
Menu: Players, Rules (DB), Lobby. **No Pause, no timer.** Notifications. Typing and online presence. Sound on phase change.

## Bugs and risks
1. **Back to Lobby is broken.** `ftw_reset_to_lobby` sets `current_round`, `subject_index` and `ready_player_ids` on `ftw_games`, and **none of those columns exist** (verified against the live schema). Every call errors, and the Menu silently swallows the error, so nothing happens. A correct reset exists as `ftw_new_game`, but nothing calls it.
2. **The opt-out feature is half-built and dead.** `opt_out_write/rank/guess` columns, RPCs (`ftw_skip_*`), screen states ("Sitting out", "Watching") and start validation (`sole_writer_also_ranker` …) all exist, but **no UI sets the flags**. Its auto-skip effects also call `supabase.rpc(...)` bare, so they'd never fire anyway (the BUGS.md "lazy thenable" class). The bot automation has the same bare calls and is also dead (no bots are created).
3. `last_move` is written by a direct client `update` to the games row on every move. `ftw_update_guess_order` has no phase check, so anyone could rewrite the order at any time.
4. `ftw_submit_ready`, `ftw_lock_ranking` and `ftw_vote_advance` have no phase checks. Concurrent ready taps could double-run scoring (`round_phase='reveal'` is set without a guard and scores are incremented: the counter-advance class).
5. Classic scoring loops `1..5` regardless of `words_per_writer` (currently always 5 because opt-outs are dead, so it's latent).
6. Replay drops the `mode` setting.
7. Lots of debug `console.log` in `handleSubmitWords`.

## Questions
1. Is opt-out (sit out of writing, ranking or guessing) a feature you want finished, or should it be removed?
2. Dragging needs **100%** ready but reveal needs **50%+**. Is that intentional? (It seems sensible: everyone should agree on the group's guess.)
3. Should a replay keep the Mode (Classic/WYR) too?
4. Should the "I'll Watch" button do anything, or is it just a friendly acknowledgement?
