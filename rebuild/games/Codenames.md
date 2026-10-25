# Codenames — audit

Sources read: `app/page.js`, `app/[code]/page.js`, `app/[code]/play/page.js`, `lib/words.js`, live SQL (11 functions), tables `codenames_games`, `codenames_players`, `codenames_cards`.

## What the game is
Standard Codenames for 2 teams (red and blue), each with one cluegiver. Light tan "paper" palette with dark text, unlike most of the dark games.

## Players and setup
1. At least 2 per team, and each team needs a cluegiver.
2. Board: 25 words. The first team gets 9 cards and the other 8; there's 1 black (assassin) and 7 tan.
3. **The client** picks the 25 words (`pick25Words`, avoiding the previous game's `last_used_words`) and passes them to the start RPC.

## Lobby (custom, not the shared Lobby)
1. Header: "Codenames" eyebrow, the code with the second word in tan, a **cog (settings; joined players only)**, Invite, and How to Play (text from the `game_instructions` table).
2. Settings panel (inline, not a modal): **First Turn** (Red/Blue) and **Clue timer** (Off, 1–10 min). Save writes directly to the games row. **Any joined player can change settings.**
3. Two team boxes (Red Team / Blue Team), each with ready dots, a "Cluegiver" badge, and ✕ remove on others. **Anyone** can remove anyone.
4. **Tapping a player on your own team toggles them as cluegiver.** Teammates can appoint each other. The server makes it one cluegiver per team.
5. Join: First/Last (no saved profile), Display Name, then **Join Red** / **Join Blue** buttons. "That name is already taken. Please choose another."
6. After joining, the "You" section shows **Switch Teams**, **Play as Cluegiver / Cluegiver ✓**, and **I'm Ready / Not Ready**. Ready is blocked until: "Your team needs a cluegiver before you can mark yourself ready." / "Your team needs at least 2 players." / "The other team needs at least 2 players." Switch and cluegiver toggling are disabled once you're ready.
7. **Start condition:** at least 2 per team, a cluegiver on each team, and **every player marked ready**. Then the footer shows Start Game → a confirm modal ("Start the game? This will begin for everyone. Are all players in?").
8. **The footer Start shows for anyone, even someone who hasn't joined, once the conditions are met** (`canStart` doesn't check `me`).
9. No hamburger or Menu in the lobby.
10. **Dummy Game:** inserts 4 ready bots (RedSpy/RedAgent/BlueSpy/BlueAgent) plus "You" on red, starts immediately, and jumps to play. This contradicts the tasks.md dummy spec (auto-join + prefill, no auto-play).

## Play
Phases: `play` (with `turn_phase` = `clue` | `guess`) → `finished`.

1. Top: a team strip ("Red Team"/"Blue Team"), the optional clue-timer bar (black, turning yellow under 30%), and a header with "{Team}'s Turn" and "Needed to win: Red n · Blue n".
2. **Clue turn:** the turn team's cluegiver types a clue (letters and spaces only, max 30). A **?** opens "What clues are allowed?" (rules copy in the code). They pick a number **1–9** (no 0 or ∞) → footer **Give Clue** (team colour). Everyone else sees "Waiting for {cluegiver}'s clue…".
3. **Guess turn:** the clue banner shows "WORD n", plus "Guesses used: x / n+1" or "All guesses used". **Any non-cluegiver on the turn team** taps a card. **The selection is a shared cursor**: `turn_selected_card_id` is written straight to the games row, so all teammates see one dashed outline. Then **Submit Guess** (any guesser) and **End Turn** (secondary; any guesser).
4. Guess resolution (server): black → the other team wins. Opponent card → the turn passes (and the opponent wins if that was their last card). Tan → the turn passes. Own card → if it's the last one, the team wins; otherwise `guesses_used + 1`. **When guesses run out the turn doesn't end automatically.** The team must press End Turn.
5. Feedback toast **only for the player who submitted**: "Correct!" / "Incorrect! Play passes to the other team." / "Black card!".
6. Cluegivers see colours; "Hide colors / Show colors" toggle. Revealed cards get an X overlay for cluegivers.
7. **Clue timer:** only counts the clue phase. On expiry any client calls `codenames_force_end_clue_phase`, which re-checks the deadline server-side and passes the turn. Mid-game changes go through Menu → Settings → "Clue timer" → staged as "Starts next turn: …".
8. **Pause:** Menu → Pause (anyone). PauseModal with "paused by {name}" → anyone can Resume. Pause shifts `clue_started_at` so the timer resumes where it left off.
9. Finished: the shared `EndGame` with `players={[]}` (so no score list), team rows with "Winner", "The Board" (full colour reveal) and "Turn History" (cards revealed per turn, grouped). Play Again → `create_codenames_replay`.
10. **Replay is unique:** it copies every player's name and team into the new lobby; returning players are matched by name (`redirectToReplay`) and re-claim their row.

## Permissions
| Action | Who |
|---|---|
| Change lobby settings | Any joined player |
| Remove player | Anyone |
| Appoint cluegiver | Any member of that team (including yourself) |
| Start | Anyone (even not joined) once conditions are met |
| Give clue | Turn team's cluegiver (server checks) |
| Select / submit guess / end turn | Any non-cluegiver on the turn team (server checks for submit/end; select is an unchecked client write) |
| Pause / resume | Anyone |
| Change timer mid-game | Anyone (staged for next turn) |
| Back to lobby | Anyone (Menu) |

## Bugs and risks
1. **Timer bug:** when a wrong guess passes the turn, `submit_codenames_guess` doesn't reset `clue_started_at` or apply `next_timer_seconds`. With the timer on, the next team's clue timer counts from the *previous* clue start and may expire immediately. `end_codenames_turn` and `force_end` do reset it.
2. **Card colours are sent to every client** (`codenames_cards.color`), so guessers can read the key from dev tools. Same class of problem as Avalon's roles.
3. `submit_codenames_clue` and `submit_codenames_guess` no-op silently on a guard failure. The client resets its loading flags anyway, so there's no hang, but nothing tells the user.
4. Non-joined visitors can press Start.
5. Replay codes are 6 hex characters (`md5`), not the two-word codes every other path uses.
6. `reset_codenames_game` doesn't clear pause or timer state.
7. Unused imports (WaitingList, Results, TextEntry, RandomIdeas, StatusBar); `next_game*` columns unused.

## Questions
1. Should guessing auto-end the turn when guesses reach n+1? (Currently it stops allowing guesses but needs End Turn.)
2. Should a clue of 0 or "unlimited" be allowed (official rules allow both)?
3. Is the shared team cursor (one selection for the whole team) intentional? I assume yes; it's a deliberate design.
4. Dummy Game here = bots plus auto-start. Keep that for Codenames, or align with the general dummy approach?
5. Should a teammate be able to make *someone else* cluegiver, or only themselves?
