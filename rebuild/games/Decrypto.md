# Decrypto — audit

Sources read: `app/[code]/page.js`, `app/[code]/play/page.js`, live SQL (11 functions), tables `dc_games`, `dc_players`, `dc_rounds`, `dc_guesses`, `dc_words`. `ui-text.md` exists (113 lines) and still needs comparing against the code.

## What the game is
Decrypto with **Boys vs Girls** teams. A light-blue palette with dark ink text.

## Players and setup
1. At least 2 per team (enforced server-side with an error).
2. At start: each team's player order is shuffled (this sets the encryptor rotation). 8 random keywords come from `dc_words` (4 per team), the first team is random, and the first code is 3 distinct digits from 1–4.
3. **Turn structure:** teams alternate turns, and **one "round" = one turn per team**. That makes 8 rounds = 16 turns. The header shows "Round r/8 · {Team} clueing".

## Lobby (custom)
1. Header: "Decrypto" eyebrow, the code (not split), and **Invite**, **How to Play** (hard-coded text), and a **Settings** text button (not a cog). These are visible to everyone, including people who haven't joined.
2. Settings (inline panel): **Clue timer** Off / 1–10 min. Writes directly to the games row.
3. Boys and Girls boxes; ✕ remove on others (anyone).
4. Join: First/Last/Display Name, then **Join Boys** / **Join Girls**. After joining: "{name} · Boys" and a **Switch Genders** button.
5. "Each team needs 2+ players to start." The footer Start shows for **anyone, joined or not**, once the condition is met → confirm modal.
6. **Non-joined visitors are redirected into `/play` when the game starts**, where they see "You haven't joined this game. Back to lobby".
7. **Idle gate is 3 minutes here (5 everywhere else).**
8. Dummy: auto-joins a saved profile onto the smaller team; the encryptor's clue fields are prefilled with the code digits.

## Play
`round_phase`: `clue → guess → reveal → (next turn)`; `phase` `playing → finished`.

1. **Token bar**: each team shows Intercepts (✓ ×2) and Misses (✕ ×2).
2. **"Your keywords" panel shows only when it's your team's turn** (hidden while intercepting). The encryptor's in-code keywords are highlighted.
3. **Clue phase:** the encryptor sees "You're the Encryptor", "Your code" with three rows (digit plus input, "Clue for N"). The footer reads "Write all 3 clues" until all three are filled, then **Submit clues**. Others see "{encryptor} is writing clues…".
4. **Guess phase:**
   1. The active team (minus the encryptor) decodes ("Decode your team's code").
   2. From **turn 3** on, the other team intercepts ("Intercept their code").
   3. Number cards 1–4 are **dragged into 3 slots** beside the clues. **The team shares one live board** (`dc_set_pending_guess`, queued writes, swap animations replayed for teammates): "Drag the numbers into the slots — your team sees it live."
   4. Footer: "Pick all 3 digits" → **Lock in decode** / **Lock in intercept**. **Any one teammate locks it in for the team.** Then "Locked in. Waiting for the other team…".
   5. The encryptor watches read-only: "Your team is decoding your clues…". In the first round the non-active team sees "No intercepting in round 1 — just listen."
5. **Reveal:** "The code was" plus the digits; "{Team} decoded it." or "{Team} miscommunicated. +1 Miscommunication"; "{Other} intercepted! +1 Interception" or "{Other} didn't crack it." Footer **Next round →**: **any single player advances** (no ready-up).
6. **Clue history** board below: only the *active* team's revealed clues, grouped by keyword slot. If it's your team, your keywords label the slots.
7. **Win:** 2 interceptions wins; 2 miscommunications loses. After 16 turns: most interceptions; **tiebreak fewest miscommunications** (undocumented); otherwise a tie.
8. Finished: "Game over", "{Team} win!" / "It's a tie!" plus a reason line, token summary, **Play Again** (`dc_create_replay` copies players and teams; players are re-matched by name), and Play Another Game. Not the shared EndGame.
9. **Clue timer** (clue phase only): on expiry any client calls `dc_force_advance_clue`, which inserts **"(no clue)" ×3** and moves to guessing. Mid-game changes via Menu → Settings ("Starts next round: …").
10. Menu: Players (team-grouped), Rules (4 sections, hard-coded), Settings (timer), Pause, Lobby. PauseModal: anyone resumes.

## Permissions
| Action | Who |
|---|---|
| Lobby settings / start | Anyone (start even if not joined) |
| Remove player | Anyone |
| Submit clues | Current encryptor (server checks) |
| Move cards / lock in guess | Any non-encryptor on the guessing team (the server checks only that the player exists; it doesn't check encryptor or role) |
| Next round | Anyone, alone |
| Pause / resume / timer | Anyone |

## Bugs and risks
1. **Double-advance race in `dc_next_round`:** no row lock, and the final UPDATE doesn't re-check `round_phase='reveal'`. Two people tapping "Next round →" together can advance two turns at once (turn +2, active team flips twice, the encryptor rotates wrongly). Same bug class as the SoClover counter-advance in BUGS.md.
2. **`dc_force_advance_clue` race:** every client calls it every 250ms after the deadline, with no lock. Concurrent calls can insert **duplicate `dc_rounds` rows** for the turn.
3. **The rules contradict each other:** the lobby How to Play says "Round 1 can't be intercepted" (correct: turn 3 = round 2). The Menu → Rules says "From round 3 on, the other team tries to intercept". GAMES_SUMMARY matches the lobby.
4. **The secret code and both teams' keywords are sent to every client** (`dc_games` select *). Interceptors can read the answer.
5. A timed-out clue phase shows "(no clue)" ×3 and still asks the team to guess. BUGS.md says placeholders shouldn't be presented as real content; here that probably means an automatic miscommunication.
6. `dc_submit_guess` doesn't stop the encryptor from submitting, and trusts the `p_is_intercept` flag from the client.
7. Idle timeout is 3 minutes here vs 5 minutes everywhere else (drift or intentional?).

## Questions
1. Should "Next round" need everyone (or 50%) to be ready, like other reveal screens, instead of any single tap?
2. The 3-minute idle gate: intentional for Decrypto?
3. On a clue timeout: auto-miscommunicate and skip guessing, or keep the current "(no clue)" behaviour?
4. Keep the miscommunication tiebreak after 8 rounds (and document it)?
