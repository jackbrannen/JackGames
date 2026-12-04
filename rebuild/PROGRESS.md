# Rebuild audit — working progress

## Handoff (2026-10-31): the switch-over is done, start here in a new session

**Where things stand:**
1. **games.jackbrannen.com is the Cloudflare platform** (Jack's go-ahead, 2026-10-31). The 24 Vercel DNS records (games + 23 game subdomains) were deleted in the Cloudflare dashboard and attached to the `jackgames` Worker as custom domains (`routes` in platform/wrangler.toml). The workers.dev address stays on (`workers_dev = true`).
2. The 23 old subdomains redirect (302) every path to their game: `wordbirds.jackbrannen.com/ANYTHING` → `games.jackbrannen.com/wordbirds` (`worker/redirect.js`, and a script in index.html for the bare address). Old room codes don't carry over.
3. The final Supabase import ran: the game log holds 878 Supabase games and the platform's own.
4. Paused: the 25 old Vercel projects (jack-games hub, the 23 games, and the older game-of-what duplicate), and the Supabase project hgbvzuqqdwaobxnxvvsu (resumable from its dashboard for a year; backups downloadable after). Reading List, Macros and Family Scheduler are untouched.
5. The projects directory links to games.jackbrannen.com/<game> (deployed).
6. Also this session: So Clover's swap preview (the card you hover over moves to your card's old spot while you hold it, on every phone); punctuation touching a name is part of the Name (test in crossgame.test.js); the shared HolderTag ("Bo has it") cuts long names short; long names wrap in titles and the status bar; First to Worst's moved row no longer flies in from above on the other phones.
7. Tests: 1,067 simulation tests; all 24 browser scripts pass locally and against the live Worker at 360px.

**Next steps:**
1. Rollback, if ever needed: unpause the Vercel projects and Supabase, remove the custom domains from the Worker, re-attach each `<name>.jackbrannen.com` to its Vercel project (`vercel domains add <name>.jackbrannen.com <project>`; they were detached on 2026-11-10 to stop Vercel's misconfigured-domain emails), and re-add the CNAMEs (DNS only) in the Cloudflare dashboard.
2. The old Next.js game folders and their uncommitted edits are now history; nothing deploys them.

## Handoff (2026-10-25, late night): start here in a new session

**Where things stand:**
1. The last six games are live (deployed 2026-10-29 with Jack's go-ahead, for his review): Avalon, Sound Board, Decrypto, Fishbowl, Reverse Charades, Hearing Voices. Every game is on the live site now (23). Their browser tests pass against the live site at 360px, and Game Tester lists them (it now installs into /Applications).
2. Alpha Jam is retired (Jack, 2026-10-25): not rebuilt, its row removed from the projects directory (redeployed), and its Vercel project paused (alphajam.jackbrannen.com returns 503; unpause to bring it back).
3. Platform additions:
   3.1. `worker/room/clueBowl.js` + `app/components/ClueWriter.jsx`: the clue-writing lobby step (Fishbowl, Reverse Charades). Back to lobby keeps everyone's clues, un-readied (`lobbyReset`).
   3.2. `teamsWhen(settings)`: a game's sides can switch off with a setting (Hearing Voices' Collaborative mode); `teamsOf(def, settings)` and `startProblem(..., settings)` take it into account.
   3.3. `lobbyView` gets the settings; `ctx.timer.remaining(name)`; `ctx.record(key, items, keep)` writes to Records after the move is saved (Hearing Voices' high scores).
   3.4. `DragBoard` takes `columns`; `app/components/TeamScorePanel.jsx` is Menu → Scores for side games; `public/` holds Avalon's and Hearing Voices' images.
4. Decisions applied: Avalon keeps the in-person vote and the four roles, no continuing without anyone; Sound Board results 50%+, top-up waits for all; Decrypto Next round 50%+, a clue timeout is a Miscommunication, the tiebreak (fewest Miscommunications) kept and documented; Fishbowl pause by the clue-giver only, round rules stay in How to Play (Jack); Reverse Charades random controller and one pass through the bowl (Jack), pause by the playing side; Hearing Voices high scores in Records (the Supabase table was empty, nothing to import).
5. Deviations to confirm with Jack:
   5.1. Avalon: Merlin's card shows each evil player's art, so Merlin can tell which one is the Assassin (as in the old game; real Avalon hides that). Kept.
   5.2. Decrypto: a game-deciding turn still shows its reveal (the code and the result) before the end screen; the old game jumped straight to Game over.
   5.3. Fishbowl: one tap to start a turn (the old game had Begin my turn, then Start turn).
   5.4. Fishbowl and Reverse Charades: the Min/Max clues settings and the clue lock are server-checked; the settings edit-lock is gone (every settings change is one server action, so nothing can race).
   5.5. Hearing Voices, Teams: if the clue-giver leaves, their turns go to a teammate (the turn in progress restarts) so both sides keep the same number of turns; in Collaborative their turn is dropped.
   5.6. Sound Board: Boys/Girls use the platform's one color pair, not the old navy/pink (UI standard).
6. Tests: 1,055 simulation tests; all 24 browser scripts pass locally at 390px, and the six new ones at 360px.

**Next steps:**
1. Jack reviews the six on real phones; answer the deviations in 5.
2. Nothing on the platform or in rebuild/ since the 09:02 commit is committed.
3. When the Supabase games are switched off: rerun `POST /api/logs/import` once more.

## Handoff (2026-10-25, night): start here in a new session

**Where things stand:**
1. Three more games are built and tested locally, **not deployed**: Drawful, Exquisite Corpse and Telestrations. The live site has fourteen games (Copycats, First to Worst and Codenames went out at 14:46 from a parallel session); locally there are seventeen. That session's First to Worst drag lists are also waiting to deploy (see the next handoff).
2. Platform additions:
   2.1. Drawings: `ctx.saveImage(dataUrl)` stores an image beside the room state and returns its id; `GET /api/room/<CODE>/img/<ID>` serves it. Starting a game clears the last game's images.
   2.2. `app/components/DrawingCanvas.jsx`: the one canvas (no Fabric.js). Draw, Erase (your own marks only), Fill, undo/redo/clear, 7 sizes, 30 colors, pinch-zoom, and Exquisite Corpse's peek strip and fold line.
   2.3. `worker/room/chains.js`: pass-the-chain rounds and the owner-led reveal (anyone once the owner is away or gone), shared by Exquisite Corpse and Telestrations.
   2.4. Actions that repeat on a double tap now carry what the phone saw (`round`, `at`), so a second tap can't add to the next round or skip a reveal step.
3. Decisions applied: Drawful's artist scores 1 per finder, drawing timer a lobby setting (default 90 s) with pause, real title shuffled in at random (fixes the "real one is usually first" bug); Exquisite Corpse's timer optional (default Off); Telestrations' step timer a setting (default 2 min) with pause; both reveals driven by the owner, anyone once they've stepped away; a leaver's Telestrations step is done by the next player so chains keep alternating.
4. Deviations to confirm with Jack:
   4.1. Drawful: a fake that matches the real title merges into it; its writer gets 1 point (as if they'd found it) and so does the artist.
   4.2. Drawful: prompts come from the 231 bundled ones (the old Supabase pool), skipping the last 150 used in any room. The Claude prompt generator isn't ported (nothing called it).
   4.3. Exquisite Corpse: the last round has no fold line (nobody adds after it).
   4.4. ~~Telestrations: Random ideas no longer mixes in another player's first name.~~ Jack (2026-10-25): keep the names. Built: about one tap in four offers another player's first name, each once per player.
   4.5. Telestrations: a step left empty when time runs out is skipped, and the next player does it (the old game sent whatever was typed, even nothing).
   4.6. Erase only removes your own marks on every canvas (so Exquisite Corpse's strip can't be erased, as its instructions always said).
5. Tests: 786 simulation tests; all 18 browser scripts pass locally at 390px, and the three new ones at 360px. Pinch-zoom can only be checked on a real phone.

**Next steps:**
1. With Jack's go-ahead: deploy (this also ships the First to Worst drag lists), run the three drawing games' browser tests and First to Worst's against the live site, add the drawing games to Game Tester's `liveGames`.
2. Next batch. Remaining: AlphaJam, Avalon, Decrypto, Fishbowl, Hearing Voices, Reverse Charades, Sound Board.

## Handoff (2026-10-25, evening): start here in a new session

**Where things stand:**
1. Copycats, First to Worst and Codenames are live (deployed 2026-10-25, 14:46, with Jack's go-ahead), and the browser tests pass against the live site at 360px. The live site has fourteen games, and Game Tester lists them.
2. Platform additions:
   2.1. A Red/Blue side set (`teams: "redBlue"`), worded in the singular ("Red needs 1 more to start").
   2.2. Settings can carry a `note` (one line under the label).
   2.3. `Selections` takes `tags` (a note after an option, e.g. "1 vote"); `Results` hides "Written by" when there are no names (anonymous mode).
   2.4. Game handlers get `ctx.isDummy` and `ctx.shownIdeas()` (the random ideas this room has shown).
   2.5. `seatedRoom` in the test harness takes `teams`; the cross-game secrets test seats any side game.
3. Decisions applied: Copycats +2 for a correct guess, a fake matching the real answer merges into it and its writer gets +2, blanks never match; First to Worst has no opt-out and Play Again keeps the mode; Codenames keeps End turn, clues 1 to 9, a teammate takes over as cluegiver.
4. Deviations: Jack (2026-10-25) approved all of them, except:
   4.1. First to Worst's two lists are now drag-to-reorder (the private ranking and the shared list). The shared list is live: while someone drags, every phone shows the word sliding to where it would land, the others making room, with "{name} is moving this". Only the landing spot travels, as live messages (never saved); the first drop wins.
   4.2. So Clover's shared board is live too (Jack, 2026-10-25): a held card glides under the holder's finger on every phone, positioned in board widths so any screen size lines up, sent at most every 120 ms.
   4.3. First to Worst refuses a word copied from a random idea shown on your own phone only (Jack, 2026-10-25), as the old game did. The room records who saw each idea (`ideasSeen`, cleared at each start); `ctx.shownIdeas()` returns the acting player's.
   4.4. Deployed 2026-10-25 (15:4x, Jack's go-ahead), together with the other session's Drawful, Exquisite Corpse and Telestrations (all their browser tests passed, live too). Live testing found that quick drags could lose their last live message (the room drops any within 100 ms, and messages bunch on a real network); `app/room/liveSender.js` now spaces them out, holds back the newest and resends it once the finger settles. Five live runs each of First to Worst and So Clover passed. Game Tester lists all 17 live games.
5. Tests: 669 simulation tests; all 15 browser scripts pass locally at 390px, and the three new ones at 360px. Not yet run against the live site (needs a deploy).

**Next steps:**
1. Deploy the drag lists (4.1) when Jack says so. Another session is adding drawing support to platform files (core.js, Room.js, index.js); its unfinished work must not go out with that deploy, so check with it first.
2. Next batch. Remaining: AlphaJam, Avalon, Decrypto, Drawful, Exquisite Corpse, Fishbowl, Hearing Voices, Reverse Charades, Sound Board, Telestrations.

## Handoff (2026-10-25, later): start here in a new session

**Where things stand:**
1. Three more games are live (deployed 2026-10-25 with Jack's go-ahead): What On Earth, Things in Rings and So Clover. The live site now has eleven games.
2. Platform additions:
   2.1. A game's own lobby step (SPEC 9.1.7): `lobbySetup`/`lobbyView`/`startCheck`/`onLobbyLeave`, lobby actions with `roomPhase: ["lobby"]`, `autoStart`, and the `LobbySlot`/`lobbyTag` screens. Things in Rings' Knower uses it. Back to lobby resets the step (the Knower sets up again), as the old tir_reset_to_lobby did. Jack (2026-10-25): keep wiping it.
   2.2. Menu tiles can be limited with `show(view)` (Things in Rings' Knower tools).
   2.3. The co-op end screen shows a game's `EndExtra` (So Clover's board results).
   2.4. The browser tests' overflow check ignores shapes inside an SVG (the SVG clips them).
3. Decisions applied: What On Earth's minimum is 3 (3 players = co-op), only Earthlings pause, an Earthling's partner carries on alone; Things in Rings is the team version with 5 words each and auto-start, no continuing without the Knower; So Clover solving is collaborative on one live shared board, anyone except the author moves cards and anyone submits, a leaver's board is skipped.
4. Deviations to confirm with Jack:
   4.1. So Clover's decoy: the audit said "always a decoy", but the live game only added it with `fifth_card_enabled`, which was false in all 273 games. Jack (2026-10-25): never a decoy. Removed.
   4.2. What On Earth's New word restarts the clock (the live game resumed the remaining time).
   4.3. So Clover's whole-board rotate button (a viewing aid for the old single guesser) isn't built; the side clue strips read sideways. Jack (2026-10-25): leave it out.
   4.4. The old Things in Rings play board had no way to pick N/A; the platform has an N/A button under the board.
5. Tests: 548 simulation tests; every browser script passes locally at 390px, and the three new ones at 360px locally and on the live site. Live testing found one test race (Things in Rings: tapping a word before "Try another word" had reached that phone is correctly ignored; the script now waits). Secret Phrase's browser test once timed out waiting for Claude's phrases (10 s limit) and passed on a rerun.

**Next steps:**
1. Next batch. Remaining: AlphaJam, Avalon, Codenames, Copycats, Decrypto, Drawful, Exquisite Corpse, First to Worst, Fishbowl, Hearing Voices, Reverse Charades, Sound Board, Telestrations.

## Handoff (2026-10-25): start here in a new session

**Where things stand:**
1. Three more games are live (deployed 2026-10-25): Overboard, Typecast and Secret Phrase. The live site now has eight games.
2. New shared pieces: `app/components/DragBoard.jsx` (the live shared drag board from SPEC 8.7: holds shown with the holder's name, first drop wins, chips slide when someone else moves them) and `worker/room/board.js` (the server side of a drop). Overboard and Typecast both use them; So Clover and First to Worst should too.
3. Decisions applied: Overboard's End game is a 50%+ vote (AUDIT 9.5), authors never reach a phone; Typecast keeps 100% to reveal and 50% to move on (17.11), with the roster step at exactly 3 players; Secret Phrase has Pause for anyone (9.9), votes can change, an exact split is Correct, roles pass to a teammate when someone leaves (19.17).
4. Secret Phrase asks Claude (claude-haiku-5-5, as Mr. White) for 24 phrases per game with the old approved prompt, skipping the last 200 used anywhere (Records). Offline fallback: the 130 phrases left in the Supabase pool.
5. Tests: 398 simulation tests; every browser script passes locally at 390px and against the live site at 360px. Live testing found one test race (a card grabbed from a board that hadn't caught up yet is correctly refused; the Typecast script now waits). Word Birds' wake check once took 2.3 s on the live site against the 2 s limit, then 1.3 s on a rerun.

**Open questions for Jack:**
1. Typecast deals its words from the random-ideas list (as the live game does since tc_lock_roster), which includes prompts like "Something that rhymes with orange". Keep, or switch to a nouns-only list?

**Next steps:**
1. Next batch, simplest first. Suggested: What On Earth, Things in Rings, So Clover (uses DragBoard).

## Handoff (2026-10-24): start here in a new session

**Where things stand:**
1. The platform is live on Cloudflare: **https://jackgames.jackbrannen.workers.dev** (Word Birds, Same Page, The Game of What, Mr. White, Nominations). Deploy steps are in [../platform/README.md](../platform/README.md).
2. Jack's UI audit picks (rounds 1 to 3, the artifact at https://claude.ai/artifact/M69byLrh3Q9UwL1epC4L7k) are built into the shared components. `app/components/kit.jsx` is the toolkit, and a test fails if a game screen sets its own font size, fades text below 0.65, or uses Title Case.
   2.1. Round 3: "Girls' turn · Guess!" on one line (TurnLine), lighter weight after the dot; the score right-aligned in the status bar, wrapping instead of overflowing; shared pick rows for jobs 1 to 4 only (team-pick grids keep their own look).
3. Tests: 265 simulation tests; 45 browser checks pass locally and on the live site at 360px wide. Testing on the live site found two races that local testing hid, both fixed: a settings Save could undo someone else's save, and a quick double tap on Same Page's + counted once.
4. Jack (2026-10-24): not interested in fixing bugs in the Vercel/Supabase versions any more; focus on Cloudflare. The Vercel-side fixes from the earlier audit are still uncommitted local edits in the game folders.
5. Nothing in `platform/` or `rebuild/` is committed to git (both untracked). The deploy doesn't need git.

**Next steps (ask Jack):**
1. Add the platform to the projects directory, and maybe give it a jackbrannen.com subdomain (Hub.jsx expects games.jackbrannen.com).
2. The phone test on home Wi-Fi is now unnecessary for the five built games: they're live.
3. Port the next batch of games.
4. Game log (2026-10-25): Cloudflare games are logged when they start (never a Dummy Game), and View logs is on the platform hub. The Supabase history is imported into the same log with `POST /api/logs/import`. **When the Supabase games are switched off, run that import once more** so the log keeps every Supabase game. The live site hasn't had its first import yet.

## Handoff (2026-10-18, evening)

**Where things stand:**
1. Jack read SPEC.md and approved it with no changes.
2. `Games/platform/` is built, with Word Birds as the pilot. See [../platform/README.md](../platform/README.md) for the layout, how to run it and the tests.
   2.1. Room server: `worker/room/core.js` (pure logic) and `worker/Room.js` (the Durable Object adapter, with hibernation, heartbeat auto-response and a stale-socket sweep).
   2.2. Client: `app/room/connection.js` (snapshot on connect, numbered views, heartbeat, wake check, 10-minute hidden sleep), plus the shared lobby, menu, waiting list, Options bar and vote, pause, end screen, picker and Dummy Game.
   2.3. Word Birds: `games/wordbirds/` (game.js ported from `WordBirdsCF/worker/src/GameRoom.js`, screens, rules.md). AUDIT 9.5 (50%+ win confirm) and 9.19.24 (each side keeps 1) are applied.
3. Tests, all passing:
   3.1. `npx vitest run`: 101 simulation tests (scripted 4/6/7/12-player games, 40 fuzz seeds, duplicates, leave and away at every phase, platform rules, cross-game checks).
   3.2. `npm run e2e`: browser checks per game (Word Birds' 21 include the SPEC 4.10 sleep/wake test, about 1.3 s, limit 2 s).
4. Nothing has been committed, pushed or deployed.

**Decided since (Jack, 2026-10-18):**
1. Round Done: "No" is a vote, not a veto. Built as an optional No side on the platform ready gate (`onDecline`, SPEC 8.5.3). Tests pass.
2. Real-phone testing happens later, on home Wi-Fi, with a batch of games ready. The dev server listens on the network: http://192.168.1.35:3430 (needs both dev servers running on this Mac). No deploy needed for that.
3. Next games for the batch: **Same Page, Game of What, Mr. White, Nominations.** Read each `games/<Game>.md` and apply the AUDIT section 9 decisions for it.
4. UI/UX inconsistencies: **Claude audits, Jack picks.** Compare every game's shared elements (lobby, footer, menu, status bar, waiting list, end screen, buttons, colors, copy) and publish one proposed standard per element as a page Jack can mark up. The platform components then follow his picks.

**Built (2026-10-18, night), at Jack's request ("build some more games") ahead of the UI audit:**
1. Same Page, The Game of What, Mr. White and Nominations are on the platform, each with simulation tests and a browser test. 261 simulation tests and 44 browser checks pass.
2. Platform additions they needed: settings with player-dependent ranges, mid-game settings staged for the next round, a co-op end screen, games' own end screens, timers with drain bars, typing indicators, Selections/Results/RandomIdeas (ideas drawn on the server), gates limited to some players, an async prepare step before a game deals, and the Records Durable Object.
3. Mr. White calls Claude (claude-haiku-4-5, the model it uses today) through the Anthropic SDK in the Worker. The key is in `platform/.dev.vars` locally; a deploy needs `wrangler secret put ANTHROPIC_API_KEY`.

**Next steps:**
1. The UI audit page (Jack: "I audit, you pick"), then bring the platform components to the chosen standards.
2. When Jack is ready: the batch phone test on home Wi-Fi (http://192.168.1.35:3430).
3. Done 2026-10-24: Wrangler 4.149.0, deployed to `jackgames.jackbrannen.workers.dev`.

**Known limits of the pilot:**
1. A socket that dies silently (a locked phone) shows as "stepped away" after about 22 to 32 s, not 15 s: the server needs about 25 s without a heartbeat to know it's dead. A socket that closes normally is exactly 15 s.
2. Randomize teams (SPEC 9.1.3) isn't built yet; only Boys/Girls exists so far. It comes with the first custom-teams game.
3. The Records Durable Object (Hearing Voices high scores) isn't built; it comes with Hearing Voices.

**Standing rules:**
1. Never commit, push or deploy (`vercel --prod` or `wrangler deploy`) unless Jack says so in that same message.
2. Ask questions as multiple choice.
3. Use decimal-numbered steps.
4. Put Desktop aliases for any files Jack should open.
5. Fire a notification when a task finishes.
6. Dummy Game never uses bots or auto-submits (AUDIT section 9, item 10).
7. `platform/node_modules`, `dist` and `.wrangler` are symlinks into `/tmp/platformbuild`. `npm install` replaces the node_modules link; move it back out (README).

Read-only audit of every game, ahead of a from-scratch rebuild (Cloudflare Durable Objects, one app with all games, a shared platform). Nothing in the games has been changed.

## Method (per game)
1. Read the lobby page, play page and home page in full (skimming only code duplicated from another game, e.g. the drawing canvas).
2. Read the **live** SQL functions. They were dumped from the Supabase "Games" project via `supabase db query --linked` (a read-only SELECT on `pg_proc`) into the scratchpad: `db/functions.json`, `db/games/<Game>.sql`, `db/tables.txt`. Local `supabase/*.sql` files are often stale; the live dump is the source of truth.
3. Spot-check the live data when a bug is suspected (read-only SELECTs).
4. Write `games/<Game>.md`: what it is, setup, lobby, phases, scoring, timers, shared mechanics, a permissions table, bugs, and questions for Jack.

## Status
| # | Game | Status |
|---|---|---|
| 1 | AlphaJam | done |
| 2 | Avalon | done |
| 3 | Codenames | done |
| 4 | Copycats | done |
| 5 | Decrypto | done |
| 6 | Drawful | done |
| 7 | ExquisiteCorpse | done |
| 8 | FirstToWorst | done |
| 9 | Fishbowl | done |
| 10 | GameOfWhat | done |
| 11 | HearingVoices | done |
| 12 | JackGames (hub) | done |
| 13 | MrWhite | done |
| 14 | Nominations | done |
| 15 | Overboard | done |
| 16 | ReverseCharades | done |
| 17 | SamePage | done |
| 18 | SecretPhrase | done |
| 19 | SoClover | done |
| 20 | SoundBoard | done |
| 21 | Telestrations | done |
| 22 | ThingsInRings | done |
| 23 | Typecast | done |
| 24 | WhatOnEarth | done |
| 25 | WordBirds | done |

**All games done (2026-10-17). `AUDIT.md` written.** Next: Jack reviews; questions asked in batches A/B (AUDIT.md §7).

Originally planned: write `AUDIT.md` (cross-game variation matrix, shared-platform spec, bug categories the new design must rule out, and a consolidated question list for Jack, to be asked in multiple-choice batches).

## Cross-cutting notes collected so far (feed into AUDIT.md)
1. **Idle gate timeout varies:** 5 min default, Decrypto 3 min, Fishbowl 2 min.
2. **Dummy flag naming varies:** `is_dummy` (most), `is_demo` (FirstToWorst, Fishbowl). Avalon has no dummy at all. Codenames' dummy = bots + auto-start. Drawful and EC have dead bot code.
3. **Replay codes:** most use two-word codes; Codenames and Fishbowl use 6 hex characters. Replays that copy players and teams: Codenames, Decrypto, Fishbowl.
4. **Start-button visibility varies:** some games show it to non-joined visitors (Codenames, Copycats, Decrypto, Fishbowl). Others need you to be joined (AlphaJam, Avalon, Drawful, EC, FTW).
5. **Remove player:** anyone can remove anyone in every game checked so far.
6. **Pause:** a Menu tile for anyone (Codenames, Copycats, Decrypto); turn-holder only (Fishbowl); none (AlphaJam, Avalon, Drawful, EC, FTW).
7. **Ready-to-advance thresholds vary:** 50%+ (Avalon result, Copycats, Drawful, FTW reveal); 100% (FTW dragging, Avalon role reveal); any single player (Decrypto "Next round", AlphaJam's two competitors).
8. **Secret info is sent to every client** (cheatable): Avalon roles, Codenames key, Decrypto code and keywords, Drawful prompts, Fishbowl active clue. HearingVoices and MrWhite already use server API routes to hide secrets (precedent).
9. **Counter-advance races with no lock / re-check:** Decrypto `dc_next_round`, Drawful `drawful_mark_ready`, FTW `ftw_submit_ready`.
10. **Bare `supabase.rpc()` (never sends):** FTW opt-out and bot effects.
11. **Wrong function or columns at runtime:** Copycats calls the old `cc_start_game` overload; FTW `ftw_reset_to_lobby` references non-existent columns (Back to Lobby is broken).
12. **Display-order bug:** in Drawful the real answer usually comes first.
13. **`game_instructions` DB table** holds How to Play text for many games; others hard-code it.
14. **Drawing canvas** is duplicated across Drawful, ExquisiteCorpse and (probably) Telestrations.
15. **Settings edit-lock** only in Fishbowl. Most games let anyone (even non-joined) change settings with direct client writes.
16. **Timers:** per-game lengths and scopes; mid-game changes are "staged for the next turn/round" in Codenames, Copycats, Decrypto and Fishbowl.
