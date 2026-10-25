# Mr. White — audit

Sources read: `app/[code]/page.js`, `app/[code]/play/page.js` (all 621 lines), `app/api/mw-start/route.js`, `app/api/mw-word/route.js`, live SQL (7 functions), tables `mrwhite_games`, `mrwhite_players`, `mrwhite_used_words`. RLS and grants were checked live.

## What the game is
"Undercover"-style deduction. Everyone gets the same secret word except Mr. White, who gets a similar but different word **and isn't told they're Mr. White**. Players take turns saying true statements about their word **out loud**, discuss, and vote **in person**; the app only tracks the flow. Mr. White wins by surviving until 2 players remain.

## Players and setup
1. 4–12 players (lobby; "Game is full." at 12).
2. **Word pair from Claude Haiku at start** (`/api/mw-start`): a random theme from 20, a long prompt describing good and bad pairs, a hard blocklist of the last 50 used words (`mrwhite_used_words`, up to 5 retries), and a random Mr. White. Runs server-side with the service-role key.
3. Each player fetches only their own word via `/api/mw-word`. The full reveal data only comes back once the game is `finished`.

## Lobby (shared Lobby)
1. Standard: Invite, How to Play (DB), body join form. Anyone can remove players. Start for joined players (4–12) → confirm modal.
2. Dummy auto-join (`is_dummy`).
3. No settings.

## Phases
`lobby → statements → discussion → reveal → statements (next round) … → finished`

| Phase | Details |
|---|---|
| `statements` (first view) | "Your word" card plus **Hide** (the card flies into the Menu; "Open the menu to view your card again."). Menu gets a **My Word** tile. |
| `statements` | "Round N / Statements". "All players go around and make a **true statement** about their word. Tap the button in the bar below when all statements are made." Footer **Statements all done** → "x / n ready…". **Advances at 50%+ of active (non-eliminated) players.** Eliminated players: "You've been eliminated. You can offer advice but can't vote on eliminations." |
| `discussion` | "Players discuss who to accuse of being Mr. White. When a player is officially accused, everyone raises their hand to vote to eliminate them. A vote of 50% or more eliminates them. When eliminated, press the button in the bar below." Footer **I've been eliminated.** → a confirm sheet ("Were you eliminated with a 50% or more vote? If so, everyone will now find out whether or not you were Mr. White." / Cancel / **Yes, reveal**). **The eliminated player reports their own elimination.** |
| `reveal` | 3-second "Revealing…" pause for everyone (synced via `reveal_at`). Then "The verdict is in." + "{name} was NOT Mr. White." Footer **Next Round** → 50%+ of active players. |
| `finished` | "Mr. White was caught!" or "Mr. White wins!" (when ≤2 non-eliminated remain). Every player is listed with their word (Mr. White highlighted yellow). Footer **Play Again** (`mw_create_replay`) plus a Play Another Game link. |

## Shared mechanics
Menu: Players, Rules (DB), **My Word**, Lobby. Notifications. Chirp on phase change. No Pause, no timer.

## Permissions
| Action | Who |
|---|---|
| Start | Joined players (4–12). **`/api/mw-start` itself has no phase or player check; calling it mid-game would re-deal words and Mr. White.** |
| Statements done / Next round | Active players; 50%+ |
| Report elimination | The eliminated player themself (any active player can press it for themself) |
| Back to lobby | Anyone |

## Bugs and risks
1. **The secret leaks through realtime.** `mrwhite_games` has **RLS off with anon SELECT granted**, and the play page subscribes to `postgres_changes` on that table. Every payload carries the **full row: `correct_word`, `impostor_word`, `mr_white_id`**, and the client stores it in state. Anyone can see who Mr. White is. (`loadState` carefully selects only safe columns; the realtime payload undoes that.) The server API routes were built to prevent exactly this.
2. **The rules disagree:** GAMES_SUMMARY says "If they're right, Mr. White loses — unless they can guess what the real word was" and "Last player standing wins." The code has **no word-guess step** for a caught Mr. White, and Mr. White wins at **2 remaining**, not last standing.
3. `/api/mw-start` isn't guarded (see Permissions).
4. Two reset functions (`mw_reset_game`, `mw_reset_to_lobby`) that differ slightly.
5. Dead bot code (`is_bot` filters everywhere; nothing creates bots).

## Questions
1. Should a caught Mr. White get one guess at the real word to steal the win (as the summary says)?
2. Mr. White wins at 2 players left (current) or at "last player standing"?
3. Should someone other than the eliminated player be able to record the elimination (e.g. if they're slow or their phone is away)?
