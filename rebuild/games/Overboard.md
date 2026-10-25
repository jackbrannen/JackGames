# Overboard — audit

Sources read: `ui-text.md` (detailed and current; see that file for all copy), live SQL for `ob_start_game`, `ob_submit_question`, `ob_set_board`, `ob_set_ready` and `ob_end_game` (9 functions total), tables `ob_*`, and spot checks of `app/[code]/play/page.js`. The UI was checked against the spec only where it affects rules.

**Like Nominations, `ui-text.md` here is a complete, authoritative spec**, including realtime and egress design notes. It's one of the newest games and is built cleanly: server-side validation, a queued board RPC, reaction batching.

## What the game is
A conversation game with **no scoring and no winner**. Everyone writes one question with a short "hint" and a depth (Splash pad / Shallow end / Diving team / Fishing trip / Ocean floor). The group drags the anonymous hints onto players on one shared board (nobody gets their own). Then everyone answers out loud, shallow to deep, while others send emoji reactions.

## Rules (from the spec, verified in SQL)
1. Min 4, no max. One question per player (server checks phase, non-empty fields, depth 1–5).
2. **You can never get your own question.** The server rejects the whole board write if any slot holds its owner's question; the client shows "That's their own question." and springs the chip back.
3. **Authors are never revealed**, in the UI.
4. Assignment: a shared drag board, Typecast-style (swaps on an occupied slot, animated for everyone). **Ready needs a full board; any board change un-readies everyone** ("The board changed — take another look."). **Advances when 100% are ready.** Answer order is fixed as shallow→deep, random within a tier.
5. Answering: a scrollable reference list (big type), grouped by depth headers. Six emoji buttons per card (👍 ❤️ 💀 😵‍💫 🤦‍♂️ 🤮), unlimited presses, floating animations via **broadcast only**, tallies via a debounced atomic RPC (`ob_add_reactions`, about every 3s).
6. **End Game:** a button at the bottom of the list, for **anyone**, with a two-step confirm ("End the game?" → "Are you sure? / Has everyone answered?…" → **Yes, end game**).
7. Game over: shared EndGame with no scores; one card per player with their question and reaction tallies (biggest first). Play Again / Play Another Game.

## Permissions
| Action | Who |
|---|---|
| Start | ≥4 players (server checks) |
| Move chips on the board | Anyone (shared board) |
| Ready | Each player; full board required (server checks) |
| End game | Anyone (double confirm) |

## Bugs and risks
1. **"Authors are never revealed" is only visual.** The client loads `ob_players` with `select *` (question, hint and depth per author), and `board` and `answer_order` contain `author_id`. Anyone curious can see who wrote what in dev tools. If deniability is the point, the server must never send author IDs.
2. Several RPC guards return silently (`ob_submit_question` on empty fields, `ob_set_board` on an own-question placement). The client pre-validates, so this mostly doesn't matter, but there's no error path.

## Questions
None beyond the general ones; the spec is clear.
