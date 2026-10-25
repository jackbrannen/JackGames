# Drawful — audit

Sources read: `app/[code]/page.js`, `app/[code]/play/page.js` (all 1,455 lines), `app/api/generate-prompts/route.js`, live SQL (9 functions), tables `drawful_*`. `ui-text.md` exists (208 lines) and still needs comparing against the code. A live data check was run on `drawful_answers` (see bug 1).

## What the game is
Everyone draws a secret prompt at once. Then, one drawing at a time, the others write fake titles and everyone votes for the real one. Teal palette with a warm cream (`#F5E8D8`) accent instead of yellow (a documented exception).

## Players and setup
1. Minimum 4 human players (bots are excluded from the count).
2. Seats follow join order. Prompts are drawn from the shared `drawful_prompts` pool (`used_at IS NULL`, random, then marked used). A `[Player]` placeholder is replaced with a random player's **first name**. **If the pool is empty the player gets no prompt**; nothing handles that.
3. The pool is refilled manually through `/api/generate-prompts` (Claude Haiku, 50 at a time, seeded from `random_ideas`). Nothing in the app calls it. 197 of 233 prompts are currently unused.

## Lobby (shared Lobby)
1. Game name "Drawful", accent first word. How to Play comes from the `game_instructions` table.
2. **Anyone** can remove players. No settings.
3. Join form in the body. Start appears only for **joined** players with ≥4 humans → confirm modal.
4. **Unique:** if a joined player opens the lobby while the game is `finished`, the lobby **auto-creates the replay** and redirects. Non-joined visitors see "Game over. / The lobby will open shortly." or "A game is in progress. / This page will update when the game ends." plus a Refresh button.
5. Dummy game: inserts the game with `is_dummy`; auto-joins a saved profile. The play page has **client-side bot automation** for `is_bot` players (blank drawings, random fakes from a hard-coded list, random votes, auto-ready), but nothing creates bot players any more, so it's dead code.

## Phases
`lobby → drawing → [guessing → voting → results] × each drawing → finished`

| Phase | Details |
|---|---|
| `drawing` | **Fixed 90-second timer (hard-coded, no setting)**, shown as a thin progress bar plus "Ns" (orange at ≤15s). Prompt at the top plus "No letters or numbers". Fabric.js canvas: Draw/Erase/Fill tools, undo/redo/clear, 7 brush sizes, a 30-colour palette, pinch-zoom. Footer **Done Drawing**. On expiry it auto-submits whatever is drawn ("Time's up! Submitting…"). Waiting screen: "Waiting for everyone to finish drawing…" with WaitingList (typing and **away** presence dots, pokes). When every player has a drawing, the real-prompt answers are inserted → `guessing` at the first seat with a drawing. |
| `guessing` | Header "DRAWING n OF m" + "{artist}'s drawing" and the image. Non-artists: "Write a fake answer — something that sounds like the real prompt." (max 120; first letter auto-capitalised); footer **Submit**; then "You answered: …" + "Waiting for answers" and a "Same answer as X! +1 bonus" toast. The artist sees "Waiting for fake answers". When all non-artists have submitted → `voting`. RandomIdeas shows only in dummy games. |
| `voting` | "Pick what you think is the real answer." Selections: fakes deduped by text, the real one included, your own marked "Your answer — can't vote for it", thumbs-up likes. Footer **Vote** (one shot). The artist sees "Waiting for votes". When all non-artists have voted → scoring → `results`. |
| `results` | "The Real Answer" (+ "X guessed right +1 each" / "Nobody got it!"), "The Fakes" grouped by text ("by A & B", "+1 bonus", "fooled X +n" / "nobody fooled"), like counts, a running **Scores** list (ranked "#1…", **ties not shared**; the leader is highlighted by position, not score). Footer **Next Drawing → / See Final Scores →** → "x / N ready…". **Advances at 50%+**, skipping seats without drawings. |
| `finished` | Shared EndGame with like counts. Play Again → `drawful_create_replay`. |

## Scoring
1. Voting for the real prompt: +1 to the voter.
2. Each vote on a fake: +1 to every author of that exact text.
3. Identical-fake bonus: +1 to each author whose fake matches another player's.
4. **The artist scores nothing**, not even when people guess their drawing. (In Jackbox Drawful the artist earns points when people find the real title.)

## Shared mechanics
Menu: Players, Rules (DB), Lobby. **No Pause.** Notifications. Typing presence + online presence ("away"). Likes. Chirp sound on phases where you need to act.

## Bugs and risks
1. **The real answer usually appears first in the voting list.** `display_order` has never been set since about June (live data: 0 of 198 answers since 2026-06-07 have it). So the order is whatever the DB returns, and the real answer is inserted before any fake. In 37 of 64 recorded rounds the real answer was physically first; for 4–5 options chance would be about 20–25%. Players can learn "pick the top one". **High priority.**
2. **Every player's prompt is sent to every client** (`drawful_players.prompt`), so the real answer can be read in dev tools.
3. An empty prompt pool silently starts a player with no prompt (and no real answer for their drawing).
4. `drawful_submit_answer`, `drawful_submit_vote` and `drawful_submit_drawing` have **no phase checks**. The vote RPC doesn't check that the voter isn't the artist or isn't voting for their own fake (the UI only greys it out). Scoring runs when the vote count reaches the non-artist count, so a stray artist vote could trigger scoring early.
5. `drawful_mark_ready` has no phase check and no lock, so concurrent ready taps could call `drawful_next_drawing` twice and skip a drawing (the same counter-advance class as SoClover in BUGS.md).
6. `drawful_start_game` has no phase check and no minimum-player check.
7. Lots of debug `console.log`; dead bot-automation code; unused `host_id` and `next_game*` columns.
8. The results ranking isn't tie-aware (tasks.md asks that every score display handle ties).

## Questions
1. Should the artist earn points when people find the real title (as in the original Drawful)?
2. Is the 90-second drawing timer fixed on purpose, or should it be a lobby setting like the other games' timers?
3. Add Pause (anyone)? (Drawful has none; drawing has a timer.)
4. Is auto-creating the replay from the lobby intentional? It's unique to Drawful.
