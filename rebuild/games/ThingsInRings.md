# Things in Rings — audit

Sources read: `components/rulesText.js` (the How to Play rules shown in the lobby and Menu), lobby scans (roles, knower setup, auto-start), play page scans (all phases, copy and RPCs located), live tables and the function list (18 `tir_*` functions). Components `VennDiagram.js` and `RingHelpers.js` (the ring board) weren't read in detail.

## What the game is now (from the code)
**A team game: Boys vs Girls, plus one Knower.** The Knower secretly writes a rule for each of three rings (Red / Green / Blue) **plus a public hint for each**, and pre-places some starter words. Each team writes 5 words, which are dealt into **team hands**. Teams take turns choosing one of their words and a zone (single ring, overlap, Outside) → **Confirm** → the Knower taps where it really belongs → **Confirm**.
1. Correct → "Correct!", and the team may **"Keep going?"**, but **a miss after continuing costs 2 words instead of 1** (push your luck).
2. Wrong → "Incorrect" / "But the Knower moved it:", plus a penalty word.
3. N/A zone → "Stumped the Knower!", a new word with no penalty, and the team goes again.
4. The first team to empty its hand triggers "🎉 {Team} emptied their hand! {Other} get one more turn to tie…".
5. The pool runs dry → **replenish** phase ("The word pool ran out — submit 3 more.").
6. Finished: winners (can be both), "The secret rules", Play Again.

The Knower has mid-game tools (Menu → Settings): **Words per team** (hand size) and **Move a placed word**.

## Lobby
1. Teams (Boys/Girls) plus a **Knower** role picked in the lobby (with a "take over as Knower" confirm).
2. The Knower writes 3 rules + 3 hints, prefills starter words into zones, then marks **Ready**.
3. **Auto-start** as soon as the Knower is ready and both teams have the minimum players. No Start button.
4. A dummy game auto-fills the Knower's rules and hints.

## The rules text is out of date (significant)
`components/rulesText.js` (shown in the lobby's How to Play **and** the Menu → Rules) and GAMES_SUMMARY still describe the **old individual version**: "everyone else is a Finder", "Finders each submit **7** words", "The first **Finder** to place every word in their hand wins", "the Finder… keeps their turn". **Players currently read rules that don't match the game**: no teams, no keep-going, no 2-word penalty.

## Permissions
| Action | Who |
|---|---|
| Become Knower | Any player (takeover with confirm) |
| Rules, hints, prefill, ready | Knower only (server checks `p_knower_id`) |
| Select word and zone / confirm guess | Active team (shared live selection via `tir_set_active_selection`) |
| Keep going / stop | Active team member |
| Resolve placement / move words / hand size | Knower only |

## Bugs and risks
1. **The secret ring rules are sent to every client.** The lobby selects `ring_rules` and the play page loads the games row, so Finders can read the answers in dev tools. Hints are meant to be public; rules are not.
2. The rules text is stale (above).
3. The live selection writes (`tir_set_active_selection`) are a documented egress incident (fixed by payload patching).

## Questions
1. Confirm the team version is the current design, so the rules text can be rewritten (I'll draft it from the code).
2. Words per team: 5 (code) vs 7 (old rules)?
