# Exquisite Corpse — audit

Sources read: `app/page.js`, `app/[code]/page.js`, `app/[code]/play/page.js` (the drawing canvas was skimmed; it's a variant of Drawful's), live SQL (5 functions), tables `ec_games`, `ec_players`, `ec_drawings`. `ui-text.md` exists (225 lines) and still needs comparing against the code.

## What the game is
A collaborative blind drawing chain. Each player starts a chain; each round you add to a different chain, seeing only the strip below the previous artist's fold line. Then each chain is revealed layer by layer.

## Players and setup
1. 4–12 players (lobby). The server doesn't check.
2. Seats are shuffled at start. `pass_offsets` = a shuffled permutation of 1..n−1, so each round every player works on a different chain and every player touches every chain once.
3. Rounds = number of players; each chain ends up with n layers.
4. No settings, **no timer**, no Pause.

## Lobby (shared Lobby)
1. Game name, accent code, How to Play from the `game_instructions` table.
2. Anyone can remove players. Start only for **joined** players with 4–12 → confirm modal.
3. Dummy game: sets `is_dummy` and auto-joins. In play, a dummy game lets you submit a blank canvas and **auto-advances reveals for bot presenters**, but nothing creates bot players (dead code, like Drawful).

## Phases
`lobby → play (round 0..n−1) → reveal → finished`

| Phase | Details |
|---|---|
| `play` | StatusBar "ROUND r OF n" + "x of n done". Round 0: "Start something and adjust your fold line. The next player will only see below your fold line." Later rounds: "Add to the drawing below the fold. You can draw over the existing art, but can't erase it." The canvas shows the previous layer's below-fold strip as a locked image on top. **Draggable FOLD line** (default 80%) with the hint "Drag the fold line — the next player only sees what falls below it." RandomIdeas for inspiration. Footer **Done Drawing**, disabled until you've drawn something ("Draw something first!"). Waiting: "Waiting for everyone to finish…" with WaitingList and pokes. The round advances when everyone has submitted. |
| `reveal` | Chains are revealed in random order. **Only the chain's owner (the "presenter") has the controls**: **Reveal** (one layer at a time, then auto-scroll) and **Next chain → / Finish →**. Others see "Waiting for {presenter} to start…" / "Waiting for {presenter}…". "CHAIN c OF n" + "{owner}'s chain". Layers are stitched by overlapping each image at the previous fold, with "{name} added this" labels. "That's the full exquisite corpse!" |
| `finished` | "That's a wrap!" + "This is your reminder to take screenshots." "All Chains" thumbnail grid → a modal with the full stitched chain and **⬇ Save image** (share sheet on iOS so it saves to Photos; otherwise a download). Play Again → `ec_create_replay`. Not the shared EndGame. |

## Shared mechanics
Menu: Players, Rules (DB), Lobby. Notifications. Chirp on phase change. No typing or online presence.

## Permissions
| Action | Who |
|---|---|
| Start | Joined players (4–12) |
| Remove | Anyone |
| Submit a layer | Each player for their assigned chain (the server trusts the chain/author the client sends) |
| Reveal / next chain | **Presenter only** (UI only; `ec_advance_reveal` accepts any caller and any target step) |
| Back to lobby | Anyone |

## Bugs and risks
1. **The game can stall forever.** There's no timer, a blank submission isn't allowed, and only the chain owner can drive their chain's reveal. One player leaving mid-game blocks everyone (the only way out is Menu → Lobby).
2. `ec_advance_reveal` takes absolute values from the client with no validation (any player could skip steps or finish the game via the API).
3. `ec_submit_drawing` doesn't check that the author really owns that chain this round, or the phase.
4. Dead code: bot reveal automation, `makeBlankDataUrl`, `host_id`, `ready_player_ids`, `next_game*`.
5. The drawing canvas is a near-duplicate of Drawful's and Telestrations' (check those). It's a strong candidate for one shared canvas component with options (peek strip / fold line).

## Questions
1. If the presenter is gone, should anyone be able to advance the reveal (or should it fall back to anyone after a delay)?
2. Add an optional drawing timer (like Telestrations) so a missing player can't stall the round?
3. Should someone who leaves mid-game be skippable (their chain still revealed with fewer layers)?
