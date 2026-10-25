# Avalon — audit

Sources read: `app/page.js`, `app/[code]/page.js`, `app/[code]/play/page.js`, live SQL (11 functions), tables `avalon_games` and `avalon_players`. Images live in `public/roles/*` and `public/quests/*`.

## What the game is
Hidden-role social deduction (The Resistance: Avalon), limited to Merlin, Assassin, Loyal Servants and Minions. Approve/reject voting happens **in person**; the leader records the result in the app.

## Players and setup
1. 5–10 players. The join form blocks an 11th player client-side ("Game is full."); the server enforces 5–10 at start.
2. Team sizes: 5→3 good/2 evil, 6→4/2, 7→4/3, 8→5/3, 9→6/3, 10→6/4. Evil = 1 Assassin + Minions; good = 1 Merlin + Loyal Servants.
3. Quest sizes: 5:[2,3,2,3,3], 6:[2,3,4,3,4], 7:[2,3,3,4,4], 8–10:[3,4,4,5,5]. Quest 4 with 7+ players needs 2 fails (shown as † on the track).
4. Seats are shuffled at start; seat 1 leads first, and the leader rotates by seat.
5. Character art: Loyal and Minion each have 5 image variants, dealt without repeats per game. Merlin and Assassin have one image each.
6. No settings.

## Lobby
1. Uses the shared `Lobby`: game name "Avalon", gold first word in the code, Invite, How to Play.
2. **How to Play text comes from the `game_instructions` DB table** (`game_key='avalon'`), not from code.
3. **Anyone** joined can remove any player.
4. Join form: First/Last (only without a saved profile) plus Display Name, then a Join button **in the body**, not the footer.
5. Footer Start Game appears only when joined and 5–10 players. It opens a confirm modal: "Start the game? / Roles will be assigned. Are all players in?" with a numbered player list and Cancel / Start Game.
6. A non-joined visitor during a game sees "A game is in progress. This page will update automatically." with a "Join Lobby" button that only reloads.
7. If you've been removed, the lobby clears your stale player ID so the join form returns (`justJoinedRef` logic). Check whether other games have this.
8. **Dummy Game button just creates a normal game** (no `is_dummy`). Auto-join only fires with an `?isDummy` URL parameter, which nothing sets.
9. No Menu or hamburger in the lobby.

## Phases
`lobby → role_reveal → propose ⇄ vote → mission → result → (propose …) → servants_won → assassination → finished`, or `→ finished` directly (evil wins).

| Phase | Who acts | Details |
|---|---|---|
| `role_reveal` | Everyone | "Role Reveal". The **Reveal My Role** button flips your card: art, role name, team line. Merlin sees all evil players' cards. Evil players see fellow minions ("You act alone." if none). The Assassin gets "Your job is to try to determine Merlin's identity." Loyal: "You know nothing beyond your own allegiance." **Hide** flies the card into the menu ("Open the menu to view your card again."). The footer shows **I'm ready to play** after you've revealed. A WaitingList with pokes shows who's ready. **All** players must be ready → `propose`. |
| `propose` | Leader | Quest track at the top, "Quest N", "K players needed", the double-fail note, and "R / 5 consecutive rejections" if R > 0. The leader taps players (capped at the quest size); the footer reads **Propose Team (x/K)**. Others see "{leader} is proposing a team for the quest." |
| `vote` | Leader | "Proposed Team" list. "Vote in person. {leader} will enter the result." The leader taps **Approved** or **Rejected or Tie**. A reject passes leadership to the next seat. **The 5th consecutive reject means evil wins immediately.** The reject count resets each new quest. |
| `mission` | Quest members | "Team approved! Now time for the quest." Shows "On this quest (x/y submitted)" with ticks. Good players see only **Quest Succeeds**, plus "As a loyal servant of King Arthur, you can only vote for the quest to succeed. Thank you for your service." Evil players see Succeeds and **Quest Fails**. The server forces good players' cards to success. |
| `result` | Everyone (50%+ ready) | `reveal_at = now()+2s`. Shuffled cards flip in the same order on every device (deterministic seed from code+quest). Then "Quest Succeeded/Failed", then the score ("Loyal Servants: g / Evil Minions: e / First to three wins"). The quest bubble fills only after the last card flips. Footer: a raw button **Next Quest** / **Continue to Results**, which becomes "x/N ready — waiting…". **Advances when ready × 2 ≥ player count.** |
| `servants_won` | Assassin | "The Servants Have Won…" + "But the game isn't over yet — the Assassin now gets one chance to identify Merlin…". Only the Assassin sees **Proceed**; others see "Waiting for the Assassin…". |
| `assassination` | Assassin | The Assassin picks from **good** players only (Selections) → **Assassinate** (danger variant). Others: "The Assassin is choosing their target." Hitting Merlin means evil wins; otherwise good wins. |
| `finished` | — | Banner "{Good/Evil} wins" + "Long live King Arthur" / "Mordred Eats King Arthur". Every player's portrait card is shown, grouped by side. Footer: **Play Again** (secondary variant; `avalon_create_replay`). Also a "Play Another Game" link. Not the shared `EndGame`. |

## Shared mechanics
1. Menu: Players (no scores), Rules (from the DB), **My Role** (only after you've revealed it), Lobby. No Pause. No score adjustment.
2. Notifications (pokes and messages) on the play page only.
3. A chirp sound on every phase change.
4. Realtime follows the current best-practice shape: payload patching, gossip key, reconnect with a stable-window backoff.

## Permissions
| Action | Who |
|---|---|
| Start | Any joined player (with a confirm modal) |
| Remove player | Anyone in the lobby |
| Propose team | Current leader (server checks) |
| Record vote result | Current leader (UI only; the server doesn't check who calls `resolve_avalon_vote`) |
| Play a card | Quest members (server checks; good is forced to success) |
| Advance from result | 50%+ of players |
| Proceed / Assassinate | Assassin (UI only; the server doesn't check the caller) |
| Back to lobby | Anyone (Menu) |

## Bugs and risks
1. **Roles are visible to every client.** `avalon_players` is fetched with `select *`, so anyone can read every role and team in dev tools. The DOCS spec says roles must never be sent to all clients. The rebuild's per-player server views fix this.
2. `resolve_avalon_vote` and `submit_avalon_assassination` don't check who's calling.
3. Dead code: an unused `nextLabel` in the result phase ("Good guys win! Unless…"); `begin_avalon_quests` is unused; `next_game*` columns are leftovers; unused imports (Results, TextEntry, RandomIdeas, StatusBar).
4. The Dummy Game button doesn't make a dummy game.
5. The result screen's ready count uses `players.length` but the server threshold is 50%+, so the label "x/N ready — waiting…" doesn't say that only half are needed.
6. The non-joined "A game is in progress" button is labelled "Join Lobby" but only reloads.
7. tasks.md lists "don't reveal the quest result before the card flip finishes" as open. The code now delays the title and score until after the flips, so it looks fixed. Confirm and close it.

## Questions
1. The vote is in person, with the leader entering the result. Keep this, or move to in-app voting? (I assume keep, since it's clearly deliberate.)
2. Roles are limited to Merlin, Assassin, Loyal and Minion. Any interest in Percival/Morgana/Mordred/Oberon options, or keep it simple?
3. Should the Dummy Game button work here (with bot players) like other games?
