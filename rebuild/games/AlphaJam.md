# AlphaJam — audit

Sources read: `app/page.js`, `app/[code]/page.js`, `app/[code]/play/page.js`, live SQL (14 `aj_*` functions + `check_matchup_ready` trigger + `server_now`), tables `alphajam_games`, `alphajam_players`, `alphajam_matchup_results`, `aj_letter_pairs`.
Dead files: `play/page_old.js`, `DEBUG_TRACE.md`, `LOADING_TEST_CHECKLIST.md`, a stray `AlphaJam/packages/shared/` copy.

## What the game is
A word-race tournament. Each matchup shows two letters (a start letter and an end letter). The two competitors race to say a word that starts with one and ends with the other. Nobody types; the result is self-reported and confirmed by the room.

## Players and setup
1. Minimum is 2 players. There is no maximum.
2. With 2 players there is a single matchup, best of 5 (first to 3).
3. With 3 or more players it is a round robin: every pair plays once, one round per matchup (`rounds_per_matchup` is hard-coded to 1 by the client).
4. Matchup order follows join order (`created_at`): pairs (1,2), (1,3) … (2,3) …. It is not shuffled.
5. No teams, roles, or lobby settings.

## Lobby
1. Custom lobby, not the shared `Lobby` component.
2. Header: "Join code" eyebrow, the code split into two words (first word dimmed), and an Invite button (share sheet or copy).
3. **Bug:** the lobby's `splitCode` word list (AMBER, CEDAR, …) doesn't match the words codes are generated from (MAPLE, RIVER, …), so the split never works and the whole code is shown dimmed.
4. The player list shows names and "you". **Anyone** joined can remove any other player (✕ plus confirm; a client-side delete).
5. Join form: Username, plus First and Last name only if there's no saved profile. Duplicate usernames are rejected client-side, case-insensitive ("That username is already taken in this game.").
6. Footer: Join (not joined) or Start Game (joined; enabled at 2+ players). **Any** joined player can start.
7. Below minimum: "Need N more player(s) to start".
8. Menu (hamburger): Players, Rules, Lobby. There's no How to Play button in the header; the rules live only in the Menu.
9. Auto-join: dummy games auto-join a saved profile. Replays auto-join only browsers that had a player ID in the parent game.

## Phases (live DB)
`lobby → matchup_preview → countdown → (processing) → countdown … → matchup_preview (next matchup) … → tiebreaker_preview → countdown … → finished`

| Phase | Who acts | What happens |
|---|---|---|
| `matchup_preview` | The 2 competitors | Each taps **Ready**. A BEFORE UPDATE trigger (`check_matchup_ready`) flips to `countdown` once both IDs are in `ready_player_ids`, setting `reveal_at = now()+3s` (0s in dummy games). Spectators see "Getting ready" with ready dots, plus the full matchup list (past ones struck through). With 2 players: "Best of 5 — first to 3 wins". |
| `countdown` | — | Clients compute the reveal from `reveal_at` using a server-clock offset (`server_now()` RPC, re-synced every 60s). **The phase stays `countdown` after the reveal; `playing` is never actually set.** Every action RPC accepts `countdown` or `playing`. |
| countdown (before reveal) | — | Competitors see a big 3‑2‑1. Spectators see a "DON'T GUESS" banner and the countdown. |
| countdown (after reveal) | The 2 competitors | They see two big letter cards ("Starting letter" / "Ending letter"). Buttons: **New Letters** and **I Won**. Spectators see "DON'T GUESS", small letter tiles, and "X has requested new letters" notes. |
| claim pending | Everyone except the claimer | `aj_claim_win` sets `pending_winner_claim`. **Every other player, spectators included,** gets a modal: "Did X win? / X claims to have won this round." with **No** and **Yes, They Won**. The first answer wins. No → claim cleared. Yes → `aj_mark_winner`. The claimer's button reads "Waiting for {opponent} to verify". |
| `processing` | — | A transient guard inside `aj_mark_winner`. It inserts a result row, adds +1 score, then either clinches (next matchup) or deals the next round. |
| `tiebreaker_preview` | Tied players | If the top score is tied: a 2-way tie plays best of 3; a 3+-way tie plays a mini round robin of the tied players (1 round each). Afterwards the tie check runs again. Ready button as before (`aj_tiebreaker_ready`). The banner says "TIEBREAKER" plus "Best of 3" / "Sudden Death". |
| `finished` | Anyone | "{winner} wins!", final scores (ranked 1..N, **ties not shared**), **Play Again** (`aj_create_replay`: a new code with `replay_of`; everyone is redirected through `replay_code`), and Play Another Game. |

## Rules details
1. Letter pairs come from `aj_letter_pairs` and need at least 2 short (3–5 letter) dictionary words. Start letters are limited to A B C D E F G H I L M N O P R S T U W Y. No pair repeats within a game unless the pool is exhausted.
2. **New Letters** needs both competitors to request it. Then letters are regenerated with a fresh 3s countdown. A single request shows the other player "{name} wants new letters".
3. Scores are cumulative wins and carry into tiebreakers.
4. **Any player can adjust any player's score at any time** via the Menu → Settings tile (−/+ per player, floored at 0).

## Permissions
| Action | Who |
|---|---|
| Start game | Any joined player |
| Remove player (lobby) | Any joined player (not self) |
| Ready | Current matchup's two competitors |
| New Letters | Competitors (UI only; the server doesn't check) |
| Claim win ("I Won") | Competitors (UI only) |
| Confirm/deny a claim | Anyone except the claimer (UI only; the server doesn't check who confirms) |
| Adjust scores | Anyone, any time (Menu → Settings) |
| Back to lobby | Anyone (Menu → Lobby, 2-step confirm) |
| Pause | Not available |

## Text worth keeping
Home tagline "Word race tournament". Rules tile: Objective / How to Play / Tournament (see the code). "DON'T GUESS". "Did {X} win?" / "Yes, They Won". Tiebreaker copy (see the code). "Best of 5 — first to 3 wins".

## Bugs and risks found
1. The lobby code split uses the wrong word list (cosmetic bug).
2. The tiebreaker copy says 3+-way ties are "sudden death … Each matchup winner advances until one player remains", but the code runs a mini round robin and re-checks the tie. **The copy and the behavior disagree.**
3. `handleAdjustScore` is defined twice in the play page; the second (with no error handling) silently wins.
4. The play page calls a full `loadState()` on every `postgres_changes` event; there's no payload patching (REALTIME.md rule 3).
5. The server trusts the client for who may claim, confirm or request letters. `aj_confirm_win` has no phase check.
6. The finished screen picks `sortedPlayers[0]` as the winner. After tiebreakers there should be a unique top score, but if the scores were edited via the Settings tile there could be a tie and the screen would name one person arbitrarily.
7. The play page renders a full-screen modal confirm for every spectator. If two people answer differently at once, the first write wins silently.
8. Yellow buttons use white text (`textColor="white"`) almost everywhere, while other games use black text on yellow. Check whether that's deliberate for AlphaJam's palette.

## Questions (intentional or drift?)
1. Should **any** spectator be able to confirm a win claim, or only the opponent? (The current claimer text says "Waiting for {opponent} to verify", but anyone can.)
2. Is the open score-adjust tile (anyone, any time) intentional, and should it stay in the menu as "Settings"?
3. For 3+-way ties: true elimination (as the copy says), or a mini round robin (as the code does)?
4. Should matchup order be shuffled rather than follow join order?
