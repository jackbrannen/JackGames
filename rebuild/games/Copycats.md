# Copycats — audit

Sources read: `app/[code]/page.js`, `app/[code]/play/page.js`, live SQL (15 functions), tables `cc_games`, `cc_players`, `cc_answers`, `cc_votes`, `cc_likes`. Local `supabase/*.sql` files are stale copies and were ignored.

## What the game is
Each player writes one personal question for an assigned target. Then there's one round per player: the target answers truthfully, everyone else writes a fake in the target's voice, and the non-targets vote for which answer is real.

## Players and setup
1. Minimum 4 (lobby). The server doesn't check a minimum.
2. At start: players are shuffled into `player_order`, and each player's `target_id` is the next player in that order (a ring). So everyone asks one question and is asked one.
3. Rounds = number of players. Round r's target is `player_order[r]`, and their questioner is whoever has `target_id` = that target.

## Lobby (shared Lobby)
1. Game name "Copycats", yellow first word. How to Play comes from the `game_instructions` table.
2. **Settings (cog, visible to everyone, even non-joined):** **Writing timer** Off/30s/45s/1/1.5/2/3/4/5 min ("Applies to both writing your question and writing your fake answer.") and **Anonymous mode** On/Off ("Never reveals who wrote each answer, even in results."). Save writes directly to the row.
3. **Anyone** can remove players.
4. Join form in the body (Display Name max 40). "That username is already taken in this game. Please choose another."
5. **Start: the footer button appears when there are ≥4 players, for anyone, even non-joined.** Confirm modal "Start the game? This will begin for everyone. Are all players in?"
6. A dummy game auto-joins a saved profile.
7. Non-joined during a game: "A game is in progress." + "Join Lobby" (only reloads).

## Phases
`lobby → question_writing → [answering → voting → results] × N → finished`

| Phase | Who | Details |
|---|---|---|
| `question_writing` | Everyone | StatusBar "Write Your Questions". "You're asking {target}." + "Write a personal question for them — something with a specific answer. Everyone else will try to fake their response." Textarea, RandomIdeas, WaitingList with typing dots and pokes. Footer **Submit Question**. After submitting: "Question submitted! / Waiting for everyone else…". Advances when all have submitted. |
| `answering` (target) | Target | "{questioner} asked you…" + the big quote. "You must answer truthfully. Everyone else will try to fool the group…" Footer **Submit Answer** (with nudge). After submitting, the target **watches fakes come in live** ("Watch the answers come in. Stay quiet for now!" / "Answers so far (n)"). **The target is exempt from the timer.** |
| `answering` (others) | Non-targets | "{questioner} asked {target}…" / "Write something that sounds like {target} wrote it." Placeholder "Fake {target}'s answer…". After submitting: "Answers hidden until everyone is done." plus a toast "Same answer as {X}! +1 bonus" if it matches someone. |
| `voting` | Non-targets | "Which answer is {target}'s?" plus the question. Selections list: deduped by text, blanks removed, your own marked "Your answer — can't vote for it". **Thumbs-up likes** on any non-own answer. Footer **Vote** (locks; no changing). WaitingList of voters. |
| `voting` (target) | Target | "Stay quiet!" / "Everyone is deciding which answer is really yours." Sees all answers **with live vote counts** and like counts; can like others. |
| `results` | Everyone | StatusBar "Round r of N · Results". "{Q} asked {T}: "…"". The real answer in green with "+2" and "Chosen by …". Then the shared `Results` (grouped fakes, authors hidden in anonymous mode, voters, bonus tag, likes) and a scoreboard with like counts. Footer **Next Round / See Final Scores** → "x / N ready…". **Advances at 50%+ ready.** |
| `finished` | — | Shared `EndGame` with like counts per player. Play Again → `cc_create_replay`. |

## Scoring (server, `cc_submit_vote` when the last vote arrives)
1. Voter picks the real answer (or a fake whose text equals the real one): **+2** to the voter.
2. A fake gets a vote: **+1 per vote** to its author, and to any co-author with identical text (target excluded).
3. Identical-answer bonus: **+1** to every player whose answer exactly matches someone else's this round, including the target.
4. The client recomputes deltas for display (a duplicate of the server logic).
5. Docs disagree on points: GAMES_SUMMARY says "earn points", GAME_INSTRUCTIONS says "earn a point" for guessing right. The code says 2.

## Timer (optional)
1. Applies to question writing and to fake-answer writing. The target is never timed.
2. On expiry, each device submits its own blank (`"(no question given)"` or `""`), **but only once at least 2 other players have real submissions**. A fallback RPC (`cc_force_advance_*`), called by any client, fills blanks for closed tabs and advances (also needs ≥2 submitted, and for answering it also needs the target's answer).
3. Blank answers are excluded from voting and results.
4. Mid-game change: Menu → Settings "Writing timer" → "Starts next round: …".
5. Pause/Resume: anyone; it shifts the active start timestamp.

## Shared mechanics
Menu: Players, Rules (DB), Settings (timer), Pause, Lobby. Notifications. Typing presence (channel presence). Likes. Dummy prefill via `get_random_ideas`. Gossip/payload-patch/backoff (best-practice shape).

## Permissions
| Action | Who |
|---|---|
| Change lobby settings | Anyone, including non-joined |
| Start | Anyone once ≥4 players, including non-joined |
| Remove player | Anyone |
| Vote | Non-targets (the server only blocks voting for yourself) |
| Advance from results | 50%+ |
| Pause / resume / change timer | Anyone |
| Back to lobby | Anyone |

## Bugs and risks
1. **The client calls the wrong `cc_start_game` overload.** The lobby sends only `p_code`, so PostgREST runs the *old* 1-argument version. That version **doesn't set `question_writing_started_at`, doesn't apply `next_timer_seconds`, and doesn't reset `ready_player_ids`.** Effects: the question-writing timer never runs on a fresh game (no bar, no auto-submit). After **Back to lobby**, a stale `question_writing_started_at` from the previous game stays in place (`cc_reset_to_lobby` doesn't clear it), so the timer could fire immediately on the restart. (BUGS.md says the 1-arg version is dead; it's the live one.)
2. **Blank answers earn match bonuses.** The server's twin-bonus query matches `''` to `''`, so two timed-out players each get +1. The client display skips blanks, so the scoreboard and the "+" deltas disagree.
3. `cc_submit_answer` has no phase check and upserts, so answers can be changed after submission or submitted in the wrong phase (the UI prevents it, the server doesn't).
4. `cc_submit_vote` upserts (votes can be changed via the API); there's no phase check before insert; and the server doesn't block the target from voting.
5. Debug `console.log` lines are left in `submitAnswer`.
6. Unused columns: `host_id` (set by the dead overload only), `next_game*`.

## Questions
1. Should the target really see live vote counts while voting is in progress? (Looks deliberate: they're told to stay quiet.)
2. Should the target get the identical-answer bonus if a faker matches them exactly? (Right now both get +1, *and* voters who picked that fake get +2.)
3. 2 points for a correct guess, or 1 as GAME_INSTRUCTIONS says?
4. Should anonymous mode also hide authors on the final screen? (Currently only the results authors are hidden.)
