# Nominations — audit

Sources read: `ui-text.md` (a detailed, current-looking spec, quoted below), `app/[code]/page.js` (key parts), `app/[code]/play/page.js` (structure plus the writing phase in full, other phases scanned against the spec), and live SQL (`nom_start_game`, `nom_submit_vote`, `nom_ready_next_round` read in full; 8 functions total), tables `nom_*`.

**`ui-text.md` is the best per-game spec in the repo:** scoring rationale, every screen's copy, and the reasons behind design changes. The rebuild should treat it as authoritative and use it as the template for other games' specs.

## What the game is
Everyone writes a superlative ("Most likely to…"). Each round, two players argue who a superlative fits best: one truth-teller and one bluffer (who argues for a target the game picked). Everyone else votes on which speaker is bluffing. **Individual scores, no teams.**

## Setup and assignment
1. Minimum 6 players (server-enforced). Rounds = number of players (one per superlative).
2. Writing: "Write your superlative", with the hint "Don't pick one with an obvious answer…" and RandomIdeas.
3. **Assignment happens all up front, in one sitting, so nobody gets called back** (getting called back would itself be a tell). Each player is dealt someone else's superlative and chooses **Truth-teller** ("You get to pick who you argue for.") or **Bluffer** ("The game picks who you argue for, but you get double points for each person you fool."). Truth-tellers pick their target, then everyone makes a speculative pick for their second superlative (the partner slot). Round 1 starts automatically when everything is chosen ("You're all set").
4. Everyone speaks exactly twice. Roles aren't guaranteed to be one of each.

## Rounds
1. **Voting opens immediately** (no "ready to speak" gate). The superlative is shown in a dark well, with "Giving speeches" plus the two speakers in a random order.
2. Speakers see a white **"You're up"** banner, "You're the bluffer." / "You're the truth teller.", a **Tap to reveal** for their target, and tips.
3. Voters: "Who's the bluffer?" / "Vote after they've given their speeches." → tap a name → **Lock it in** → "Vote locked in" plus a WaitingList.
4. **Advances when every eligible voter has voted.**
5. **Reveal:** "{bluffer} was the bluffer"; speaker rows with points; "Got it right (+1 each)" ✓ / "Got it wrong" ✗ / "Nobody". **Next round → / See final score →** advances at **50%+ ready**.
6. **Finished:** shared EndGame leaderboard, round-by-round cards, and Play Again (**resets the same game code back to its lobby**, unlike every other game, which creates a new replay code) / Play Another Game.

## Scoring (server)
Voter +1 for picking the bluffer. Truth-teller +1 per voter who spotted the bluffer. **Bluffer +2 per voter fooled.**

## Shared mechanics
Menu: Scores, Rules (DB), Lobby. Notifications. **The footer is keyed per screen** (the fix for the "Loading… stuck across a phase change" bug in BUGS.md). The light green palette needed a dark "chrome" palette for the footer and menu.

## Permissions
| Action | Who |
|---|---|
| Start | Anyone once ≥6 players (server checks) |
| Vote | Non-speakers only; the target must be one of the two speakers (server checks, raises clear errors) |
| Next round | 50%+ |
| Back to lobby | Anyone |

## Bugs and risks
1. **Who's bluffing is sent to every client.** `nom_rounds` is loaded with `select *` (including `bluffer_id`, targets and picks), so a voter can read the answer in dev tools.
2. Play Again differs from every other game (same code reset vs new replay code).
3. Leftover columns from an old team version: `boys_score`, `girls_score`, queues, `current_*`, `truthteller_locked`, etc. A `HighScores` component exists but isn't used.

## Questions
1. Play Again: keep "same code, back to lobby" here, or standardise on a fresh replay code like everyone else (or standardise everyone on the same code)?
