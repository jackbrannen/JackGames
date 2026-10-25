# Same Page — audit

Sources read: `lib/rules.js`, `app/[code]/page.js` (settings and start), `app/[code]/play/page.js` (lines 150–615 in full), live SQL (`sp_start_game`, `sp_submit_answers`, `sp_set_match_count`, `sp_resolve_round` in full; 10 functions total), tables `sp_*`.

## What the game is
A cooperative survival game. Each round everyone privately answers the same 3 prompts, each with a starting letter. On the reveal the group counts how many answers matched per prompt. The total has to reach a threshold; surplus is **banked** and covers future shortfalls. Run out of bank and you lose; survive every round and you win.

**The rules in `lib/rules.js` are current and shared by the lobby and the Menu** (good). **GAMES_SUMMARY.md describes an older version** (check a box where *everyone* matched, need ≥1 per round).

## Settings (lobby; apply instantly on each tap, no Save; anyone)
1. **Number of rounds** 4–12 (default 8).
2. **Matching answers needed per round** 2 to 3×players (default 2). Auto-lowered if players leave.
3. **Answering timer** Off/60/90/120s. Mid-game: Menu → Settings, staged "Starts next round".

## Lobby
1. Custom light-themed lobby (Invite, How to Play, Settings).
2. **MIN_PLAYERS = 2 in the lobby, but the server requires 3** ("Need at least 3 players"). With 2 players, Start appears and then fails. The hub also says 2+.

## Play
1. Top: "Round r of N · Answer/Reveal", a timer drain bar, and **bank boxes** ("Banked matches / cover empty rounds" and "matching answers needed this round").
2. **Answering:** 3 prompts, each a letter square + prompt text + an input ("Answer starting with X…", max 60) + a **🤷 shrug** toggle to pass. Footer "Fill in all 3" → **Submit answers**. Then "Your answers are in. Waiting for everyone…" + WaitingList (typing, pokes). **Advances when everyone has submitted.**
3. **Timer expiry:** your own tab force-submits (typed text kept, blanks shrugged). Every tab is also *supposed* to call `sp_force_shrug_missing` to cover closed tabs (see bug 1).
4. **Reveal:** every answer shown per prompt (with names). Per prompt, a **−/+ stepper of "how many matched"** (skips 1, since a match needs ≥2; capped at the non-shrug answer count). **Anyone can change the counts** (shared). Footer **Submit N matches / Submit (no matches)** → a confirm ("Confirm N matches?" plus "You'll spend X banked matches to continue — and if the bank runs out, the game ends."). **Any single player resolves the round.**
5. **Finished:** win "You did it / On the same page! / You matched your way through all N rounds. / N matches left in the bank." or loss "Game over / Out of sync. / You made it r of N rounds." Play Again / Play Another Game.
6. Menu: Players, Rules (`lib/rules.js`), Settings (timer), Lobby. Notifications with a game-supplied pokes list.

## Permissions
| Action | Who |
|---|---|
| Settings | Anyone |
| Start | Anyone once the lobby's minimum (2) is met; the server needs 3 |
| Adjust match counts | Anyone (shared steppers) |
| Resolve round | **Any single player** (with confirm) |

## Bugs and risks
1. **The closed-tab fallback never fires.** `supabase.rpc("sp_force_shrug_missing", …)` is a bare, un-awaited call (the "lazy thenable" class in BUGS.md), so a player whose tab is closed stalls the round forever when the timer is on.
2. **The answering timer isn't idle-gated**, though BUGS.md lists SamePage as fixed. The tick and auto-submit effects don't check `isIdle`.
3. Lobby minimum 2 vs server 3.
4. GAMES_SUMMARY is out of date.

## Questions
1. Minimum players: 2 or 3?
2. Should resolving a round need group agreement (e.g. 50% ready), or is one person tapping Submit fine since counting is done together out loud?
