# Word Birds — audit

Sources read: `components/rulesText.js` and `worker/src/GameRoom.js` (the Cloudflare pilot: a faithful port of the live `wb_*` SQL, and the clearest statement of the rules), plus the Supabase-version file list. The full 4-player flow was tested end to end on the Cloudflare pilot earlier in this session (it passed).

## What the game is
Boys vs Girls. Each round pits one boy against one girl. Cards show letters you must use (and red letters you must avoid, or with a reverse card only the red letters count). The two competitors race to **shout** a valid word; the room judges. One winner per round scores +1 for their team.

## Rules (from the code)
1. Start: ≥2 per team, ≥4 total, every player on a team.
2. **Matchups:** the larger team's players each compete once (**twice each if there are ≤6 players**); the smaller team cycles through its players to fill the slots. Shuffled.
3. **Cards:** 3–**6** cards per round, weighted toward more cards as rounds progress (fully weighted by round 8). Rare letters (Q Z X J K) are limited. The reverse card's chance starts at **10%** and rises **+5% per round, up to 30%**.
4. **Ready:** both competitors tap Ready → a synced 3-second countdown → cards appear.
5. **New Letters:** one competitor asks, **the other competitor must accept** → redeal plus countdown. (Spectators can't.)
6. **Round Done:** anyone proposes a winner (one of the two competitors) → **another player must confirm** (Yes/No). On confirm: +1 to the winner's team, next matchup.
7. **Pause:** anyone toggles it (hides the cards).
8. **Adjust team scores:** anyone, during play or after.
9. Ends after every matchup. Most points wins; equal is a tie.

## Rules text drift
1. "Every round shows **3-5** cards", but the code generates **3–6**.
2. "Whoever presses "Round Done" picks which of the two competitors won": the code also requires **a second player to confirm**.
3. The rules don't mention that New Letters needs the other competitor's agreement.

## Permissions
| Action | Who |
|---|---|
| Start | Anyone, once the rules are met |
| Remove player / set team | Anyone (team change is lobby-only) |
| Ready / New Letters / accept redeal | The two current competitors |
| Propose round winner | Anyone |
| Confirm round winner | Anyone except the proposer |
| Pause / adjust scores / back to lobby | Anyone |

## Bugs and risks
1. In the Cloudflare pilot, `/remove-player`, `/adjust-team-score`, `/set-paused` and `/reset-to-lobby` have no identity checks (any caller with the code). That's inherited from the SQL design.
2. The pilot's `WordBirdsCF/worker/wrangler.toml` uses `new_classes`; `WordBirds/worker` uses `new_sqlite_classes` (required on the free plan). Two copies of the worker exist.

## Questions
1. Should confirming a round winner require one of the competitors (or anyone, as now)?
2. Update the rules text to 3–6 cards and to mention the confirm step?
