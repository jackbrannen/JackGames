# Games rebuild: audit summary

**Status:** read-only audit complete (2026-10-17). Nothing in any game was changed.
**Per-game detail:** [games/](games/) has one file per game: rules, phases, a permissions table, bugs and open questions.
**Method:** every lobby and play page was read; the **live** Postgres functions were dumped from Supabase (local `.sql` files are often stale), and live data was spot-checked where a bug was suspected.

---

## 1. Headline findings

1. **The games are mostly sound as designs.** The rules are thoughtful, and the newer games (Hearing Voices, Nominations, Overboard, Secret Phrase) are well specified. The problems are almost entirely in the plumbing, which every game re-implements by hand.
2. **Most of the bugs fall into about a dozen repeating classes** (section 5). They recur because each game copies and adapts the same patterns. A shared, server-authoritative platform removes most of them by construction rather than by vigilance.
3. **Secret information leaks in 13 games.** Roles, answer keys, secret words and prompts are sent to every phone (via `select *` or realtime payloads), and only the UI hides them. Anyone curious can read them in dev tools. The rebuild needs per-player views.
4. **There are real live bugs right now.** Section 2 lists them: one makes Drawful's real answer usually appear first, First to Worst's "Back to lobby" does nothing, Copycats' question timer never runs, Mr. White's impostor is visible to everyone, and there are several double-scoring races.
5. **Intentional variation is real but finite.** Across 24 games, the behaviours that legitimately differ fit in about 15 settings (section 3). Everything else that differs is drift and should be standardised.
6. **The docs have drifted from the code in at least 9 games** (section 6). In Things in Rings, players currently read rules for a version of the game that no longer exists.
7. **Shared components have diverged badly:** Lobby 7 versions (2 of 21 copies match the canonical one), EndGame 9 versions (1 of 22), HomeScreen 7, Menu 7, FooterButton 7. The canonical `useSubmitNudge` and `useTypingPresence` are older than every game's copy.

---

## 2. Live bugs (production today)

These could be fixed in the current code before the rebuild. ★ = players would notice.

| # | Game | Bug | Effect |
|---|---|---|---|
| 1 ★ | Drawful | `display_order` never set since June | Real answer listed first in ~58% of rounds (chance ≈ 20–25%) |
| 2 ★ | Mr. White | `mrwhite_games` has RLS off; realtime payload carries `correct_word`, `impostor_word`, `mr_white_id` | Anyone can see who Mr. White is |
| 3 ★ | First to Worst | `ftw_reset_to_lobby` writes non-existent columns | Menu → Back to Lobby silently does nothing |
| 4 ★ | Copycats | Lobby calls the old 1-arg `cc_start_game` overload | Question-writing timer never runs; stale timestamp after a lobby reset |
| 5 ★ | Things in Rings | Rules text describes the old individual game | Players read wrong rules (no teams, 7 words, etc.) |
| 6 ★ | Same Page | `sp_force_shrug_missing` is a bare, unsent `rpc()` | With the timer on, a closed tab stalls the round forever |
| 7 | Same Page | Lobby min 2, server min 3 | Start appears with 2 players, then errors |
| 8 | What On Earth | Server min 4 | The advertised 3-player co-op mode is unreachable |
| 9 | Codenames | A wrong guess passes the turn without resetting `clue_started_at` | With the clue timer on, the next team's timer can expire at once |
| 10 | Copycats | Blank (timed-out) answers count as "identical" | Two timed-out players each get a +1 match bonus |
| 11 | Decrypto | `dc_next_round` has no lock or phase recheck | Two "Next round" taps can skip a turn |
| 12 | Secret Phrase | `vote_outcome` has no lock or phase recheck | Simultaneous votes can award the point twice |
| 13 | Sound Board | `sb_submit_team_guess` has no lock | Two teammates submitting together can double-score and double-advance |
| 14 | Typecast | Score update not phase-guarded | Two last "Ready" taps can double-score |
| 15 | Drawful / FTW | Ready/advance RPCs with no lock | Possible skipped drawing / double scoring |
| 16 | Hearing Voices | Start sends the local draft settings | Start can use stale settings if someone else changed them |
| 17 | FTW | Opt-out effects use bare `rpc()` | Dead feature, never fires (no UI sets it anyway) |
| 18 | Same Page | Timer effects not idle-gated (BUGS.md says they are) | AFK tab keeps acting |

Secret-leak list (same class as #2, lower urgency because it needs dev tools): Avalon roles, Codenames key card colours, Decrypto code and keywords, Drawful prompts, Fishbowl active clue, Nominations bluffer, Overboard authors, Secret Phrase phrase, So Clover answer layout, Sound Board "It" picks, Things in Rings ring rules, Typecast keys, What On Earth word. Hearing Voices does it right (server-only secret via an API route).

---

## 3. The variation catalog: behaviour that differs by game

These are the knobs the rebuild needs as **explicit per-game settings or per-game code**. Section 4 classifies each difference.

### 3a. Players, teams, lobby

| Game | Teams / roles | Min players (lobby / server / docs) | Lobby settings | Start shows for |
|---|---|---|---|---|
| AlphaJam | none | 2 / 2 / – | none | joined |
| Avalon | hidden roles | 5–10 / 5–10 / 5–10 | none | joined (+confirm) |
| Codenames | Red/Blue + cluegiver each | 2+2, cluegivers, all ready | first team, clue timer | **anyone** |
| Copycats | none | 4 / – / 3 hub | writing timer, anonymous mode | **anyone** |
| Decrypto | Boys/Girls | 2+2 / 2+2 | clue timer | **anyone** |
| Drawful | none | 4 humans / – | none | joined |
| Exquisite Corpse | none | 4–12 / – | none | joined |
| First to Worst | none | 3–12 / – | mode, theme, distribution | joined |
| Fishbowl | Boys/Girls | 2+2, all ready, min clues | 7 settings, **edit-lock** | **anyone** |
| Game of What | none | 4 / – | answer timer | **anyone** |
| Hearing Voices | Boys/Girls **or** Collaborative | 2+2 or 3 | mode, turn length, points | anyone |
| Mr. White | none | 4–12 | none | joined |
| Nominations | none | 6 / 6 | none | anyone |
| Overboard | none | 4 / 4 | none | anyone |
| Reverse Charades | Boys/Girls | 2+2, all ready, min clues | style, turn, skips, clues | joined |
| Same Page | none | **2 / 3** / 2 hub | rounds, threshold, timer | anyone |
| Secret Phrase | Boys/Girls | 2+2 | answer duration | anyone |
| So Clover | none | 2 / 2 | clue timer | joined |
| Sound Board | Boys/Girls | 2+2 | first team, win score | anyone |
| Telestrations | none | **4 / – / 5 docs** | none | joined |
| Things in Rings | Boys/Girls + Knower | per team; **auto-start** when Knower ready | Knower writes rules | (auto) |
| Typecast | none | 3 / 3 / 3 | custom names (3p only) | anyone |
| What On Earth | rotating co-Earthlings | **4 / 4 / 3 docs** | turn length | anyone |
| Word Birds | Boys/Girls | 2+2 | none | anyone |

Common to all: anyone can remove anyone from the lobby; nobody is a host; settings are mostly editable by anyone (often even before joining, via direct writes).

### 3b. Timers and who controls them

| Game | Timer | Default / configurable | Who pauses | Who resumes |
|---|---|---|---|---|
| AlphaJam | 3s reveal countdown | fixed | — (no pause) | — |
| Codenames | clue phase | off; 1–10 min | anyone (Menu) | anyone |
| Copycats | question + fake answer (not target) | off; 30s–5m | anyone (Menu) | anyone |
| Decrypto | clue phase | off; 1–10 min | anyone (Menu) | anyone |
| Drawful | drawing | **90s fixed** | — (no pause) | — |
| Fishbowl | per turn | 45s; 30–90 | **turn player only** (action bar) | turn player only |
| Game of What | answering | off; 30s–5m | anyone (Menu) | anyone |
| Hearing Voices | per turn | 45s; 15–60 (always on) | **anyone (footer)** | anyone |
| Reverse Charades | per turn | 45s; 30–90 | **playing team** (footer) | playing team |
| Same Page | answering | off; 60/90/120 | — (no pause) | — |
| Secret Phrase | per answer | 20s; 10–45 | — (no pause) | — |
| So Clover | clue writing | off; set | anyone (Menu) | anyone |
| Sound Board | 3s countdown + 4s sounds | fixed | — (no pause) | — |
| Telestrations | per step | **120s fixed** | — (no pause) | — |
| What On Earth | per attempt | 30s; set | **Earthlings** (footer) | anyone (modal) |
| Word Birds | 3s reveal countdown | fixed | anyone (toggle) | anyone |
| Avalon, EC, FTW, Mr. White, Nominations, Overboard, Things in Rings, Typecast | none | — | — | — |

The mid-game timer change is "staged for next turn/round" in Codenames, Copycats, Decrypto, Fishbowl, Game of What, Hearing Voices, Reverse Charades, Same Page and What On Earth. Who **starts** a turn: Fishbowl turn player, Hearing Voices incoming clue-giver, Reverse Charades guesser, What On Earth Earthlings, Word Birds/AlphaJam both competitors.

### 3c. Advancing and ending

| Pattern | Games |
|---|---|
| **50%+ "ready" to continue** (reading screens) | Avalon result, Copycats, Drawful, FTW reveal, Hearing Voices end round, Mr. White, Nominations, Secret Phrase, So Clover, Typecast reveal |
| **100% ready** (group must agree) | FTW dragging, Typecast guess, Overboard assignment, Avalon role reveal, Fishbowl/RC lobby, Sound Board results + top-up |
| **Any single player advances** | Decrypto next round, Game of What results (with per-player frozen snapshot), Same Page resolve round, AlphaJam/Word Birds win confirm, Overboard end game |
| **One specific role advances** | EC/Telestrations reveal (presenter), Avalon vote (leader) and assassination, Mr. White elimination (self-report), Things in Rings (Knower) |
| **Advances when all submit** | most writing/answering/voting phases |
| **Play Again** | new two-word code (most); **new 6-hex code** (Codenames, Fishbowl); **same code reset** (Nominations, Secret Phrase); **copies players and teams** (Codenames, Decrypto, Fishbowl, Hearing Voices) |
| **Idle timeout** | 5 min (most); **3 min Decrypto; 2 min Fishbowl and Reverse Charades** |
| **Live "likes"** | Copycats, Drawful, Game of What (thumbs-up); Overboard (emoji reactions) |
| **Cross-game high scores** | Hearing Voices (collab); unused component in Nominations |

---

## 4. Intentional, drift, or unclear?

**Intentional (keep as per-game settings or code):**
1. Team structures and roles (cluegiver, encryptor, Knower, leader, submitter, controller, presenter…).
2. Settings sets per game (timers, scoring options, modes).
3. **100% for "the group agrees" screens, 50%+ for "read the results" screens.** That's a consistent principle that only looks like drift at first.
4. Fishbowl's turn-holder-only pause, Reverse Charades' playing-team pause and What On Earth's Earthling pause (players physically performing control their own clock).
5. Shared live boards (Codenames cursor, Decrypto slots, FTW list, Typecast/Overboard drag boards).
6. Verbal-only games (Avalon vote, Mr. White, Secret Phrase, Word Birds/AlphaJam) where the app records what the room decides.

**Likely drift (standardise in the platform):**
1. Start button and settings available to people who haven't joined (some games yes, some no) → **joined players only**.
2. Idle timeout 2/3/5 min → **one default** (per-game override only if you want it).
3. Play Again: four different styles → **one style**.
4. How to Play text in three places (hub, `game_instructions` table, hard-coded) → **one game registry**.
5. Custom vs shared lobbies, 9 EndGame variants, 7 Menu variants → **one component set with slots**.
6. Dummy/demo: `is_dummy` vs `is_demo`, bots in some, auto-start in Codenames, broken in Avalon/GoW → **one Dummy Game mode** per tasks.md: auto-join from the saved profile and pre-fill text fields with random ideas, but **never auto-submit** (no bot players). Decided 2026-10-18.
7. "A game is in progress" screens with a misleading "Join Lobby" button → one standard spectator/late-join screen.
8. Rank displays that don't share ranks on ties (tasks.md wants tie-aware everywhere) → one score-list component.
9. Settings edit races (Fishbowl has a lock, nobody else does) → the server makes settings changes safe for everyone.

**Unclear (needs your call):** see section 7.

---

## 5. Bug classes the new design must make impossible

| Class | Seen in | Design answer in the rebuild |
|---|---|---|
| Client-trusted writes (no server validation; direct table writes) | nearly all | Every action is a server handler that validates the actor, role and phase. Clients never write state directly. |
| Counter-advance races and double scoring | SoClover (BUGS.md), Decrypto, Secret Phrase, Sound Board, Typecast, Drawful, FTW | One Durable Object per room processes actions **one at a time**. Each transition checks the current phase first, so duplicates are harmless no-ops. |
| Secret info sent to everyone | 13 games | The server sends each player **their own view**. Secrets never leave the server until they're meant to be revealed. |
| Silent no-op guards → stuck "Loading…" | Decrypto, Codenames, Avalon, Typecast, So Clover (key mismatch) | Every action returns ok or an error the UI shows. Button loading state is tied to that reply, not to unmounting. |
| Button state leaking across screens | Nominations (BUGS.md), EC | Platform footer buttons are keyed by screen automatically. |
| Realtime/egress: full reloads, unfiltered subscriptions, gossip loops, flapping backoff, bare unsent RPCs | most (documented incidents) | One WebSocket per room; the server pushes state. No polling, no gossip, no per-game sync code. Written and tested once. |
| **Stale or empty screen until refresh** (the symptom Jack's group actually notices) | all: missed events between initial fetch and subscribe or during phone sleep, out-of-order responses, unsubscribed content tables (BUGS.md), transient errors read as "game gone", one slow device stalling the room | State lives in one place (the room's Durable Object) and arrives over one socket. **Full snapshot on every connect and reconnect**, over the same socket that carries updates, so there's no gap to miss. **Numbered updates**: a client that sees a gap asks for a fresh snapshot. Heartbeat to detect dead sockets fast; reconnect immediately on wake/focus/online; show a visible "Reconnecting…" state instead of silently showing old data. **Pilot acceptance test:** sleep a phone, change state, wake it, and it shows correct state with no refresh. |
| Timers driven by one client (stalls if that phone closes); idle-gate gaps | Fishbowl, Codenames timer reset, Copycats, Same Page | **Server-side alarms** own every deadline. Phones only display the countdown. |
| One absent player stalls the game | EC/Tel presenter, Fishbowl turn player, HV clue-giver, Mr. White self-report, Sound Board 100% gates, Same Page closed tab | The platform knows who's connected (sockets). Standard "absent player" rules: thresholds exclude disconnected players, and role actions fall back to anyone after a timeout. |
| Shared word-pool races; swapped words returning | What On Earth (BUGS.md) | Pools are drawn atomically inside the server; one pool service. |
| Order/shuffle inconsistencies | Drawful display order | The server decides orders once and stores them. |
| Code and schema out of sync (wrong overload, missing columns, stale SQL files) | Copycats, FTW | One codebase per game: rules and state in the same typed module, covered by simulation tests. |
| Rules text drifting from code | TIR, WOE, Same Page, Sound Board, Word Birds, Decrypto, Copycats, Typecast | The rules text lives in the game's definition file, beside the code. A test checks lobby min = server min, etc. |
| Copied components drifting | all | One shared package, imported, never copied. |

---

## 6. Documentation drift

| Game | Doc says | Code does |
|---|---|---|
| Things in Rings | individual Finders, 7 words | Boys vs Girls + Knower, 5 words, keep-going penalty |
| What On Earth | 3-player co-op; aliens type guesses; primary/backup Earthling (ui-text) | min 4; verbal guesses; co-Earthlings |
| Same Page | all-match checkboxes (GAMES_SUMMARY) | match-count steppers, threshold, bank |
| Sound Board | individual guesses, ±1 scoring (ui-text) | shared team guess, value-based scoring |
| Word Birds | 3–5 cards; Round Done decides alone | 3–6 cards; a second player confirms |
| Decrypto | Menu: "From round 3 on…" | intercepts from round 2 |
| Copycats | "earn a point" for a correct guess | +2 |
| Mr. White | a caught Mr. White can guess the word; last standing wins | no guess step; wins at 2 left |
| Typecast | one Matcher per round, 1 word each (rules.js) | everyone casts at once, 2× words, custom names |
| So Clover | host, Fifth-card setting (spec, tasks.md) | no host; decoy always on |
| Telestrations | min 5 (ui-text, hub) | min 4 |
| Hub catalog | min players per game | several disagree with the games |
| BUGS.md | Copycats 1-arg `cc_start_game` is dead; SamePage idle-gated | it's the live one; not gated |

---

## 7. Questions for you (to ask in multiple-choice batches)

**Batch A — platform-wide rules (decides the shared platform):**
1. Host: keep "everyone is equal" (anyone can start, change settings, remove players) or add a host?
2. Who can start the game and change settings: joined players only (recommended), or anyone viewing?
3. Play Again: new code with everyone auto-rejoined on the same teams (recommended), or same code reset?
4. Idle timeout: one value for all games (5 min?), or keep per-game?
5. ~~Absent players~~ Decided: wait and show "stepped away"; per-game "Continue without" and mid-game-removal rules (section 9, item 14).
6. Pause: a standard Menu Pause for every timed game (anyone), with per-game exceptions (Fishbowl turn-holder, RC playing team, WOE Earthlings)?
7. Single-tap advances (Decrypto next round, GoW results, Same Page resolve, Overboard end): keep, or make them 50%+ ready?
8. Remove player: anyone (current) or with a confirm only?
9. ~~Dev/test mode: bot players?~~ Decided: no bots; Dummy Game = auto-join + pre-fill, no auto-submit (section 9).

**Batch B — per-game rule calls** (each game file lists its own): *Decided 2026-10-18: see section 9, items 17–19.*
1. AlphaJam: who confirms a win; 3+-way tie behaviour.
2. Codenames: auto-end the turn at n+1 guesses; allow clue 0/∞.
3. Copycats: 2 vs 1 point; target bonus on an exact match.
4. Decrypto: on clue timeout, auto-miscommunicate?
5. Drawful: artist scoring; a 90s timer as a setting?
6. EC/Telestrations: optional timer; who advances the reveal; min players for Telestrations.
7. FTW: finish or remove opt-out; keep Mode on replay.
8. Mr. White: Mr. White's word guess; win condition.
9. Same Page / What On Earth: min players and co-op.
10. Sound Board: 100% gates.
11. Things in Rings / Typecast / What On Earth: confirm the current designs so the rules can be rewritten.

---

## 8. Recommended next steps

1. **You review this summary** (and any game files you care about) and we work through Batches A and B as multiple-choice questions.
2. **Optional quick wins first:** the starred live bugs in section 2 could be fixed in the current code now, independent of the rebuild (they're small). Your call.
3. **Platform spec:** turn Batch A's answers plus section 5 into a written spec for the shared platform (room server, client library, components, game-definition format, test harness). You review it before any code.
4. **Pilot:** rebuild one small game end to end on the platform (Word Birds is already half done on Cloudflare), alongside the old version, verified by simulation and 4-player browser tests, including the sleep/wake/reconnect test in section 5 (stale-screen row).
5. **Then the rest**, one at a time, each checked against its `games/<Game>.md` and switched over when verified.

---

## 9. Decisions so far (from Jack's review, 2026-10-18; to be confirmed when writing the platform spec)

Anything in section 3 not listed here: Jack confirmed it's as designed.

1. **Things in Rings:** one Knower for the whole game (not rotating).
2. **Minimum players:** Same Page 2, Telestrations 4, What On Earth 3 (make the server, lobby, docs and hub all agree; What On Earth's 3-player co-op mode must be reachable).
3. **Start button:** joined players only, in every game. Things in Rings keeps its auto-start.
4. **Pause:**
   1. Add pause to Drawful.
   2. Telestrations: a normal configurable timer with the standard pause, instead of the fixed 120s.
   3. Add pause to Same Page and Secret Phrase.
5. **"Any single player advances" screens** (Decrypto next round, Game of What results, Same Page resolve, AlphaJam/Word Birds win confirm, Overboard end game) → change to **50%+ ready**.
6. **Play Again:** always a **new code**, with everyone **auto-rejoined on the same teams** where the game has teams. In Fishbowl / Reverse Charades, team is chosen at join and clues are written after joining, so carried-over players land in the new lobby on their team with no clues and not ready.
7. **Game codes:** always two words. The 6-hex codes (Codenames, Fishbowl replays) are a mistake.
8. **Idle timeout:** existed only to save Supabase usage. Replace with whatever suits Cloudflare (see the spec; likely: drop the "Still there?" modal, close the socket when a tab has been hidden for a while, and reconnect with a full snapshot when it's shown again).
9. **Pause in Same Page and Secret Phrase:** anyone can pause.
10. **Dummy Game:** no bot players. It auto-joins from the saved profile and pre-fills text fields with random ideas, but never submits anything. It's a tool to make Jack's manual testing easier.
11. **New feature: "Play something else" with the same group.** When a game ends, someone picks a different game and everyone in the room moves straight into that game's lobby, already joined (on the same teams where both games use Boys/Girls). Today there's a partial version (tasks.md: the picker navigates, others see an invite banner with a Join button). On the new platform this becomes a first-class feature: one app and one domain, the profile is shared, and the server can push "go to this lobby" down every open socket in the room.
12. **No host:** everyone stays equal.
13. **Removing a player:** any joined player, with a confirm ("Remove Sam?"). Non-joined viewers can't.
14. **Disconnected (accidental) vs left (deliberate) are different.** A disconnected player keeps their seat, role and submissions; reopening the link puts them back exactly where they were.
    1. Default on disconnect: the game **waits**, and the waiting list shows "stepped away" so the room can nudge them.
    2. Each game decides whether a **"Continue without {name}"** button is allowed (e.g. Copycats yes, Avalon no). Add to Batch B per game.
    3. Deliberate removal/leave mid-game: per game, either **continue** without them or tell the room and offer **Back to lobby** with everyone else kept. Add to Batch B per game.
15. **Shared components:** imported from one package, never copied. The platform renders the common pieces (waiting list, footer, status bar, menu, pause) itself from the game's declared phase, so a game can't forget to wire them. Verified in real browsers per game.
16. **"Stepped away":** derived from the game socket itself (closed longer than a short grace period), computed once by the server, not by a separate presence channel per game. Known limit: a locked phone in someone's pocket still reads as away after the grace period.
17. **Batch B rule calls:**
    1. **AlphaJam:** anyone except the claimer can confirm a win (fix the "Waiting for {opponent}" copy). A 3+-way tie becomes **sudden death, all at once**: every tied player races on the same letters, and the first to finish wins (a new mechanic that replaces both the round robin and the elimination copy).
    2. **Codenames:** keep End Turn (no auto-end at n+1). Clues are 1 and up only (no 0 or ∞).
    3. **Copycats:** a correct guess is worth 2 (fix GAME_INSTRUCTIONS). An exact match between a fake and the real answer is **merged into the real answer** (voters get the correct-guess points), and **the faker gets +2**.
    4. **Decrypto:** on clue timeout, auto-miscommunicate and skip guessing.
    5. **Drawful:** the artist earns points for each player who finds the real title. The drawing timer becomes a lobby setting, defaulting to 90s, and is pausable.
    6. **Exquisite Corpse:** optional drawing timer, a lobby setting with default Off. **EC and Telestrations reveal:** the presenter advances, and anyone can once the presenter is "stepped away".
    7. **First to Worst:** remove opt-out entirely. Play Again keeps the Mode.
    8. **Mr. White:** a caught Mr. White is told and gets one guess at the real word, and the group confirms it. Mr. White wins at 2 players left (as now).
    9. **Same Page:** anyone resolves the round with one tap (counting is done aloud).
    10. **Sound Board:** results close at 50%+. Top-up waits for every player, with "Continue without" covering anyone who's away.
    11. **Things in Rings:** the team version is the design, with 5 words per team. Rewrite the rules from the code. **Typecast** and **What On Earth:** the current designs are confirmed. Rewrite the docs from the code.
    12. **So Clover:** solving becomes collaborative. Everyone except the board's author moves cards on one shared, live board, and one person taps Submit.
18. **When the game is stuck on away or removed players:** nothing happens automatically. Once the game is waiting only on away players, a "Waiting for {name} · Options" bar appears, and **any player can open a room vote (50%+)** with the choices **Wait for {name}** / **Continue without {name}** (only where the game allows it, below) / **Back to lobby** / **Play something else** (item 11). If the player reconnects, the server notices immediately, and the bar and vote disappear. Any removal that drops the game below its minimum number of players goes straight back to the lobby.
19. **Per-game "Continue without" (the starting rule; confirm each game when it's rebuilt):**
    1. AlphaJam: **no** (skipping matchups breaks the tournament).
    2. Avalon: **no**.
    3. Codenames: yes. A teammate takes over as cluegiver if needed.
    4. Copycats: yes. Their fake and vote are skipped, and if they're the target, their round is skipped.
    5. Decrypto: yes, the clue-giver role passes to a teammate. Each team needs 2 or more, otherwise back to lobby.
    6. Drawful: yes. Their drawing, answer and vote are skipped.
    7. Exquisite Corpse: yes. Their layer is skipped.
    8. First to Worst: yes. Their ranking round is skipped.
    9. Fishbowl: yes. They're skipped in turn order, and their clues stay in the bowl.
    10. Game of What: yes. Their answer and vote are skipped.
    11. Hearing Voices: yes. They're skipped as clue-giver, and submitter passes to someone else.
    12. Mr. White: yes. Continuing **reveals whether they were Mr. White**. If they were, the game ends.
    13. Nominations: yes. Their speaker turns are skipped.
    14. Overboard: yes.
    15. Reverse Charades: yes. They're skipped as guesser or controller.
    16. Same Page: yes. The threshold adjusts to the player count.
    17. Secret Phrase: yes, their roles are reassigned. Each team needs 2 or more, otherwise back to lobby.
    18. So Clover: yes. Their board is skipped.
    19. Sound Board: yes. They're skipped as It, and from top-up.
    20. Telestrations: yes. **The next player does the missing step** (draws the sentence or describes the drawing), so the chain keeps alternating even though their step type differs from others that round.
    21. Things in Rings: team players yes. **The Knower no** (if the Knower leaves, back to lobby).
    22. Typecast: yes. Their board is skipped.
    23. What On Earth: Aliens yes. If an Earthling leaves, their partner carries on alone.
    24. Word Birds: yes. Their matchups are skipped. Each team needs 1 or more.
