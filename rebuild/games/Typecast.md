# Typecast — audit

Sources read: `lib/rules.js` (How to Play, shared by the lobby and Menu), lobby scans, play page scans (phases, copy, RPCs), live SQL (`tc_open_roster`, `tc_lock_roster`, `tc_submit_guess_ready`, `tc_submit_reveal_ready`, and the custom-target trigger in full; 11 functions total), tables `tc_*`.

## What the game is
A cooperative casting game. **Everyone casts at the same time:** each player gets a set of random words (from `random_ideas`) and drags one word onto each target person, leaving the extras out. Then, one board at a time, the whole group works on **one shared board** to reconstruct a player's casting, and scores a point per match.

## Setup
1. Minimum 3 players.
2. **Roster step (only with exactly 3 players):** "Who gets words this game?" You can add **custom names** (people who aren't playing) until there are **4 names total**, enforced by a DB trigger ("A game can have at most 4 names total.") → "Lock in this list?". With 4+ players the roster step is skipped.
3. Each caster gets up to 4 target slots (with more than 4 names, a rotation picks 4) and **2× as many words as slots** (the extras are left out).

## Phases
`lobby → (roster) → assign ("Casting") → [guess → reveal] × each player → finished`
1. **assign:** "Cast a word onto each player — leave the extras out". **Submit your casting** (once every slot is filled). "Words cast — waiting for everyone".
2. **guess:** "Guess i of N". The caster sees "Your words — watch the group guess"; others see "Match the words the way {matcher} did". The shared board syncs live (`tc_set_pending`). **Ready** needs a full board ("Place every word") and **100% of the non-casters ready**. The server re-checks the board is full (BUGS.md's premature-lock-in fix).
3. **reveal:** "{matcher}'s picks vs. the group". **50%+ ready** to continue.
4. **finished:** "Final score" plus a rating: "Telepathic." (≥85%) / "Seriously in sync." (≥60%) / "Getting to know each other." (≥35%) / "Total strangers." Play Again (`tc_create_replay`).

## Bugs and risks
1. **The caster's answer key is sent to every client.** `tc_matchups` (including `key`) is loaded with `select *`, so guessers can read it.
2. **A double-score race:** in `tc_submit_guess_ready`, the phase change is guarded but the `score = score + v_correct` update isn't. Two last players readying at the same moment could both score.
3. **The rules text is slightly stale:** `lib/rules.js` says "one random word for each other player" and "Each round one player is the Matcher". The hub text is newer: everyone casts at once, there are spare words, and custom names exist.

## Questions
1. Guess needs 100% ready and reveal needs 50%. Intentional? (Same split as FTW.)
2. Custom names only appear with exactly 3 players. Intended?
