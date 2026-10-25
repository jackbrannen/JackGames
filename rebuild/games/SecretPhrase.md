# Secret Phrase — audit

Sources read: `ui-text.md` (a detailed mechanics and copy spec, quoted below), live SQL (`secretphrase_reveal_phrase`, `secretphrase_vote_outcome`, `secretphrase_end_answer_early`, `secretphrase_play_again` in full; 12 functions total), tables `secretphrase_*`, and spot checks of the play page.

**`ui-text.md` is a full, authoritative spec** (written before coding and approved). The rebuild should follow it.

## What the game is (from the spec)
Boys vs Girls (≥2 per team, uneven allowed). Each turn, one team holds a secret phrase. The opposing team's **official guesser** asks a question out loud; the phrase team's **primary** answerer, then the **secondary** answerer, must slip the phrase into their spoken answers, each against their own countdown (**default 20s**; 10/15/20/25/35/40/45 in settings). Then the guesser makes an official guess out loud, the phrase is revealed, and **everyone votes Correct/Incorrect**: majority decides, and an exact 50/50 tie counts as Correct. A correct guess scores the guessing team 1 point. Fully verbal; the app never captures questions or answers.

1. Roles are auto-assigned and fair: everyone is primary once, secondary once, and guesser once. Turns = 2 × the larger team's size. Extras for the smaller team are distributed fairly.
2. Phrases come from an AI-generated pool (30, topped up by 24 when ≤6 remain).
3. Sub-states within `answering` are computed client-side from `primary_started_at` / `secondary_started_at` (the HearingVoices pattern): primary wait → primary timer → "⏰ Time's up!" → secondary (no lockout) → time's up → after a **3s lockout**, the guesser gets **Guess the phrase** → confirm modal "Make your official guess" → **Reveal Secret Phrase** → `guess_confirm` (inline ✅ Correct / ❌ Incorrect, live team-grouped vote tracker) → `turn_result` ("They got it!" / "So close — the phrase was:", the score line, **Next turn →** at 50%+).
4. Answerers can **end their answer early** (server-checked: primary or secondary only).
5. Lobby: Fishbowl-style header, settings cog (answer duration, direct write, "live for anyone in the lobby"), **Change Genders**, **joining a team auto-marks you ready** (no ready toggle), "Need at least 2 players per team to start.", and a turn-count preview "8 turns total — 4 each".
6. End: shared EndGame. **Play Again resets the same code back to the lobby** (`secretphrase_play_again`), like Nominations. **Menu → Lobby calls the same function.**

## Permissions
| Action | Who |
|---|---|
| Settings | Anyone in the lobby; mid-game staged via Menu |
| Start answer timers | Primary / secondary themselves (server checks) |
| End answer early | Primary / secondary (server checks) |
| Reveal (official guess) | **Official guesser only** (server raises an error otherwise) |
| Vote Correct/Incorrect | Everyone (majority; a tie counts as Correct) |
| Next turn | 50%+ |
| Pause | Not available |

## Bugs and risks
1. **The phrase is sent to every client.** `secretphrase_games` is loaded with `select *`, and realtime payloads include `current_phrase`, so the guessing team can read it. It's only gated in the UI.
2. **A double-score race in `secretphrase_vote_outcome`:** it reads without a row lock, and the final UPDATE doesn't re-check `turn_phase`. Two votes landing at the same moment (likely, since everyone votes at once) can both cross the threshold and **award the point twice**.
3. Leftover `ready` column (joining auto-readies).

## Questions
1. Add Pause? It's the one timed team game without one.
