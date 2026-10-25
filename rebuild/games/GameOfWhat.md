# Game of What — audit

Sources read: `app/page.js`, `app/[code]/page.js`, `app/[code]/play/page.js` (all 1,177 lines), live SQL (14 functions), tables `gow_games`, `gow_players`, `gow_questions`, `gow_answers`, `gow_votes`, `gow_likes`.

## What the game is
"Like Quiplash but with DIY questions." Everyone writes one open question. Then each question is played in turn: everyone except its author answers, the eligible players vote for a favourite (or "None of the above"), and the votes become points.

## Players and setup
1. Minimum 4 (lobby only; `gow_start_game` doesn't check).
2. **Rounds:** created with `rounds_total = 1` (tasks.md: "All games are just one round"). The table default is still 3 and the multi-round code paths still exist. The StatusBar says "Round 1 of 1".
3. Each round = one question per player, played in random order.

## Lobby (shared Lobby)
1. Game name, code, How to Play (DB).
2. **Settings (cog, visible to everyone, including non-joined):** **Answer timer** Off/30s/45s/1/1.5/2/3/4/5 min. Direct client write.
3. **Start shows for anyone once there are ≥4 players** (no joined check) → confirm modal.
4. Anyone can remove players.
5. **Dummy:** the home page creates games with `is_dummy=true`, but the lobby's auto-join is disabled, with a stale comment saying "gow_games has no is_dummy signal". The play page does prefill questions and answers in dummy games. So dummy here = prefill only, no auto-join.

## Phases
`lobby → between_rounds (write questions) → play[answering → voting → results] × each question → finished`

| Phase | Details |
|---|---|
| `between_rounds` | "Round N of M" (+ "Round N−1 complete" and a scores list after round 1). "Round N Questions" WaitingList (typing, away, pokes). Input "Write a question for everyone…" (max 200) + RandomIdeas (picked ideas are added to `used_prompts` by a **direct client write**, so they aren't offered again). Footer **Submit Question**. "Your question is in. Waiting for others…" → "All questions in. Starting round…". **The question is saved by a direct client update** to `gow_players.question` (no RPC). When all are in, **any client** calls `gow_start_next_round`. |
| `answering` | "{author}'s question" + the question text. The author sees "This is your question — sit back while others answer." Others: "Your answer…" (max 300) + RandomIdeas; footer **Submit Answer** (nudge); then "Your answer: …" and the toast "Same answer as X · +1 bonus". Optional timer: blank "skipped" answers are auto-submitted after the deadline, **but only once at least 2 others have real answers**; a fallback RPC handles closed tabs. |
| `voting` | "Vote for your favorite:" Selections (identical answers grouped, own answer disabled, thumbs-up likes) + **"None of the above"**. Footer **Vote** (locks; there's a `gow_retract_vote` RPC but no UI for it). "Votes in" WaitingList. **Eligible voters = the question's author + everyone who answered (not skipped).** Skipped players can't vote. |
| `results` | Shared `Results` (question + author, grouped answers with authors, voters, bonus tag, likes, NOTA count, skipped names, scores with game-wide like totals). **Each client freezes its own results snapshot.** The footer **Next Question** (any single player) advances the game for everyone; others keep seeing their frozen snapshot until they tap **Continue**. On the last question: **Show Winner**. |
| `finished` | Shared EndGame with game-wide like totals per player. Play Again → `gow_create_replay` (with `rounds_total = 1`). |

## Scoring (server, when the last eligible vote arrives)
1. Each answer's author gets **+1 per vote**. Identical answers share their vote count, so **each co-author gets the full count**.
2. Identical-answer bonus: +1 per author whose answer matches another's.
3. The question's author doesn't answer, so they can only gain through votes on other questions.

## Shared mechanics
Menu: Scores (with points), Rules (DB), **Settings (Answer timer, staged "Starts next round")**, **Pause (anyone)**, Lobby. Notifications. Typing and online presence. Likes. Sound on phase change.

## Permissions
| Action | Who |
|---|---|
| Lobby settings | Anyone, including non-joined |
| Start | Anyone once ≥4 players |
| Write a question | Each player for themselves (direct table write) |
| Advance from results | **Any single player** |
| Vote | Author + non-skipped answerers (the server doesn't check eligibility; it counts votes against the voter count) |
| Pause / resume / timer | Anyone |

## Bugs and risks
1. **tasks.md says GoW results advance at 50%+ ready.** There's a `gow_mark_question_ready` RPC (50%), but the client calls `gow_advance_question` directly, so **one tap advances everyone**. The per-client frozen snapshot softens this (people can keep reading). Which is intended?
2. `gow_answers`, `gow_votes` and `gow_likes` subscriptions still have **no server-side filter** (they fire for every GoW game in the database), filtered client-side by question ID. This was a documented egress incident; it's only half-fixed because those tables have no `game_code` column.
3. `gow_submit_vote` doesn't check voter eligibility (anyone could vote, which would also distort the "all votes in" count). It doesn't stop self-votes either (UI only), and upserts let you change your vote through the API.
4. Questions and `used_prompts` are direct client writes.
5. A stale comment claims `is_dummy` doesn't exist (it does). Dead bot-automation code remains.
6. A `rounds_total = 3` table default conflicts with the "always 1 round" decision.

## Questions
1. Results: should one tap advance everyone (current), or 50%+ ready (tasks.md)?
2. Confirm: one round only, so remove all multi-round code?
3. Should skipped players be allowed to vote?
4. Should co-authors of an identical answer each get the full vote count (current), or split it?
