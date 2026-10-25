# Hearing Voices — audit

Sources read: `app/[code]/page.js`, `app/[code]/play/page.js` (all 1,536 lines), live SQL (13 `hv_*` functions; key ones read in full), tables `hv_games`, `hv_players`, `hv_secrets`, `hv_high_scores`. Not read in detail: `lib/emojis.js` (an emoji list with categories), `public/voices/manifest.json` (character cards), `app/dev/page.js` (a dev tool), `app/api/hv-secret/route.js` (returns the secret card only to the clue-giver, or to everyone once time is up).

**This is the most carefully engineered game:** the secret is kept server-side, it uses `updated_at` freshness guards, roles are clear, and the comments are extensive. It's a good reference for the rebuild's patterns.

## What the game is
A ring of 8 character cards (voices) surrounds an emoji. The clue-giver is secretly told which character's voice to use, then says the emoji's name once in that voice. Their team taps to guess which character it was, and a designated **submitter** locks it in. A new emoji appears right away, with the same 8 cards, until the timer ends.

## Modes and settings (lobby cog; any visitor; direct client write)
1. **Mode: Teams** (Boys vs Girls; ≥2 per team) **or Collaborative** (one shared score; ≥3 players; one turn per player; fixed +2/−1).
2. **Turn length:** 15/30/45/60s (no Off).
3. **Wrong answer:** −3/−2/−1/0. **Correct answer:** +1/+2/+3. Teams mode only; Collaborative shows "Fixed scoring: +2 correct / -1 incorrect".
4. Switching to Collaborative clears everyone's team.
5. **Start sends the starting client's local draft settings** (`draftTurnSeconds` etc., synced from the DB only once on load) rather than the saved values. If someone else changed the settings after this client loaded, the start uses stale settings.

## Lobby (shared Lobby with team boxes)
1. How to Play is a custom component with mode-specific text (it mentions "the host", but there's no host concept).
2. Join: **Join Boys / Join Girls** (Teams) or **Join Game** (Collab). **Change Genders** button below the list.
3. Anyone can remove players. Removed-player self-heal (like Avalon).
4. Start shows for anyone once the minimum is met → confirm modal ("N rounds · Ns each. Are all players in?").
5. Rounds (Teams) = size of the larger team; each round = a Boys turn then a Girls turn (displayed as individual turns: "Round 1 of 4").

## Turn flow (`phase = playing`)
1. **Reveal interstitial** (each turn): "Get ready for Round r of N" and a team-coloured card showing the clue-giver ("Doing voices"), the submitter ("Submitting answers"), and "Rest of the team helping {submitter}". The viewer's own line is highlighted yellow. "Waiting on {clue-giver} to start". **Only the incoming clue-giver sees Start.** There's no auto-start.
2. **Live turn:**
   1. Team bar ("Boys' Turn" / "{name}'s Turn") and a green→red depleting timer bar.
   2. "Round r of N" plus score boxes.
   3. A role headline: "You're doing voices" / "You're submitting answers" / "Help {submitter} decide answers" / **"Don't guess"** (other team, in red).
   4. The 3×3 board: 8 cards plus the centre emoji, with a slot-reel animation on each change.
   5. **Anyone on the active team (Collab: anyone) except the clue-giver can tap a card.** It's a shared live selection with an initials badge.
   6. **Only the submitter gets Submit.**
   7. The clue-giver sees a pulsing green ring on the correct card. That information comes from `/api/hv-secret` (server-only), so nobody else can see it.
   8. Feedback strip "Correct" / "Incorrect" plus a "+N/−N" circle on the card for 700ms.
3. **Pause / Resume:** a footer button for **every player** during a live turn (no confirm). While paused the board is hidden ("Paused").
4. **Time's Up:** the board stays up with "Time's Up!", "+N points this round", and a recap list (emoji, correct card, the guess if wrong, who submitted, points, plus the unguessed card marked "Not guessed"). Net point badges appear on the cards. **Every player gets an End Round vote**, "End Round (x/⌈n/2⌉)"; at 50% the turn ends.
5. **Hamburger hidden while the turn is live** (`timerRunning`).
6. **Finished:**
   1. Teams: "Boys win!" / "Girls win!" / "It's a tie!" plus score boxes.
   2. Collaborative: "Final score: N" plus a **cross-game High Scores leaderboard** (top 5 per player count, stored in `hv_high_scores`).
   3. Both: a "Round results" history grouped by round ("Round # · NAME's voices").
   4. Play Again → `hv_create_replay`, which copies players and teams.

## Roles
1. Clue-giver: rotates through each team's shuffled order (Collab: through all players).
2. Submitter: picked by `hv_pick_submitter` (balancing `submitter_turns`), never the clue-giver.

## Shared mechanics
Menu: Players (team-grouped), **Settings (Turn length, staged "Starts next turn")**, Lobby. **No Rules tile** (How to Play is lobby-only). Notifications.

## Permissions
| Action | Who |
|---|---|
| Lobby settings | Anyone, including non-joined |
| Start game | Anyone once the minimum is met |
| Start each turn | **Incoming clue-giver only** |
| Select a card | Active team except the clue-giver (Collab: anyone but the clue-giver); server checks |
| Submit | **Designated submitter only** (server checks) |
| Pause / resume | **Anyone** (footer, during the live turn) |
| End round | 50% vote, only after time is up (the server re-checks the deadline with 2s slack) |
| Turn length mid-game | Anyone (staged) |

## Bugs and risks
1. Start uses this client's possibly stale draft settings instead of the saved row.
2. The card pool and the next emoji are chosen **client-side** (by the starting/voting client) and sent to the server. Fine for trust, but it's logic living on the client.
3. `hv_start_game` returns silently on a guard failure, and the client navigates to `/play` anyway (it bounces back via the phase redirect).
4. If the incoming clue-giver is gone, nobody can start their turn (no fallback).
5. How to Play mentions a "host" that doesn't exist.

## Questions
1. If the clue-giver disappears before tapping Start, should anyone be able to start or skip their turn?
2. Keep the Pause button on the footer (vs. the Menu tile used elsewhere)? It's visible to everyone during a turn.
3. The leaderboard exists only in Collaborative mode (and Nominations has a `HighScores` component too). Do you want a common "high scores" feature for cooperative games?
