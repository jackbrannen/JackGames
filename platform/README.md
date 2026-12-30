# Games platform

The rebuild described in [../rebuild/SPEC.md](../rebuild/SPEC.md): one Cloudflare Worker serving every game, one Durable Object per room, one WebSocket per phone.

Games so far: Word Birds (the pilot), Same Page, The Game of What, Mr. White, Faker, Overboard, Typecast, Secret Phrase, What On Earth, Things in Rings, So Clover, Copycats, First to Worst, Codenames, Drawful, Exquisite Corpse, Telestrations, Avalon, Sound Board, Decrypto, Fishbowl, Reverse Charades, Hearing Voices, Banana Wars, Mind Reader. That is every game; Faker replaced Nominations on 2026-12-19; Alpha Jam was retired (2026-10-25) and isn't coming over.

## Layout

| Path | What it is |
|---|---|
| `worker/index.js` | Router: `POST /api/create`, `/api/room/<CODE>/ws`, `GET /api/room/<CODE>/img/<ID>` (a drawing), `GET /api/logs`, `POST /api/logs/import`, `POST /api/logs/forget` (removes a test room from the log; needs the `LOG_ADMIN_KEY` secret, also in `.dev.vars`), the app for every other path |
| `worker/Room.js` | The Durable Object: sockets, storage, alarms. Thin adapter around `room/core.js` |
| `worker/room/core.js` | The room itself: seats, lobby, presence, timers, pause, ready gates, the stuck-game vote, Play Again. No Cloudflare APIs, so tests drive it directly |
| `worker/room/lobbyRules.js` | Start rules and settings checks, shared by the server and the lobby screen |
| `worker/room/chains.js` | Pass-the-chain rounds and the owner-led reveal, shared by Exquisite Corpse and Telestrations |
| `worker/room/clueBowl.js` | The clue-writing lobby step (write clues, I'm ready locks them), shared by Fishbowl and Reverse Charades; `app/components/ClueWriter.jsx` is its screen |
| `worker/room/board.js` | The drag board's one move (place, swap, back to the tray; first drop wins), shared by the server side of every drag board |
| `worker/Records.js` | Small data shared across rooms (Mr. White's last 50 words, Secret Phrase's last 200 phrases), and the hub's game log: one entry per game started, never a Dummy Game |
| `worker/logImport.js` | Copies the Supabase games' history into the game log. Safe to rerun; run `curl -X POST <site>/api/logs/import` once more when the Supabase games are switched off |
| `app/components/GameLog.jsx` | The hub's View logs (Jack only): By player and By session |
| `app/room/connection.js` | The phone's socket: snapshots, numbered views, heartbeat, wake checks, reconnect |
| `app/room/RoomShell.jsx` | Renders lobby / game / end screen plus the shared chrome |
| Lobby steps and settings | `lobbyView(L, me, settings)` sees the settings; `lobbyReset(L)` keeps part of a lobby step on Back to lobby (Fishbowl keeps the clues); `teamsWhen(settings)` turns a game's sides off for a setting (Hearing Voices' Collaborative mode) |
| Players who need to be ready | Games with a screen where everyone taps Ready (or Done) list `readyShare: READY_SETTING` (`lobbyRules.js`) in their settings: the usual number for the size of the room by default (`usualReady`: 3 of 3, 4 of 6, 5 of 8, 7 of 10), changeable in the lobby, in Menu → Settings and from the waiting list's Change button, and it applies at once. Such a phase names its check as `onReady` and asks `ctx.enoughReady(ids, ready)`, or uses `advance: "share"`; `view.quorum` is `{ needed, done, of }`. Screens where people hand something in (writing, drawing, voting) still wait for everyone, and the 50% Next screens are unchanged |
| Lost-player vote | Pick a choice, then Vote sends it and closes the window; ✕ closes it without voting. A sent vote stands, and the top bar shows it and leads back. Once everyone here has voted, the most votes wins and a tie changes nothing. The Play something else list has Back to the game (`cancelPick`) |
| Shared confirms and votes | Start game asks on every phone (`requestConfirm` / `answerConfirm`; `app/components/ProposalModal.jsx`); a game action marked `confirmable` does the same, with its text from the screens' `proposals` (Same Page's Submit matches). Picking another game from the end screen opens a yes/no vote that needs half of the other players here |
| Lobby and waiting-list hooks | `screens.lobbyFooter(view, me)` puts a lobby step's own action (I'm ready) in the footer instead of a grayed-out Start; `def.teamExempt(lobby)` lists players who never pick a side (the Things in Rings Knower). The waiting list shows only for a ready gate or a phase with `waitingAmong`; `waitingList: false` hides it for phases where everyone acts together |
| Text helpers | `Name` (kit.jsx) is a player's name inside a sentence: the accent color, heavy (`theme.nameInk` on light themes). `fitFont(text, maxPx)` (styles.js) shrinks a word to fit its box, never under 13px |
| Game handlers' extras | `ctx.timer.remaining(name)` (Fishbowl's carried-over clock); `ctx.record(key, items, keep)` adds to a Records list after the move is saved (Hearing Voices' high scores, `hv:highscores`); `ctx.task(name, input)` runs `def.tasks[name](env, input)` outside the game mid-play and hands the result, or null if it failed, to `def.onTask` (Mind Reader's phrase check). Give the phase a timer of its own too, so a lost answer can't hold the game up. `quiet: true` on the def turns off the turn and time's-up ping |
| `public/` | Images served as they are: Avalon's role and quest art, Hearing Voices' 83 character cards |
| `app/components/` | The shared component set (one copy, imported); `kit.jsx` holds the building blocks screens use; `DragBoard.jsx` is the live shared drag board (Overboard, Typecast, Decrypto; `columns` sets the grid); `TeamScorePanel.jsx` is Menu → Scores for side games; `DrawingCanvas.jsx` is the one drawing canvas (Drawful, Exquisite Corpse, Telestrations) |
| Drawings | A game handler calls `ctx.saveImage(dataUrl)` and keeps only the returned id. The room stores the image beside its state (`img:<id>` in Durable Object storage), phones fetch it from `/api/room/<CODE>/img/<id>` (`app/lib/images.js`), and starting a game clears the last game's. Views never carry images, and ids are random, so only a phone whose view named one can fetch it |
| `games/<game>/game.js` | A game's rules, phases, actions and views. A game with a lobby step of its own (the Things in Rings Knower) also declares `lobbySetup`, `lobbyView`, `startCheck`, `onLobbyLeave` and lobby actions (`roomPhase: ["lobby"]`), plus `autoStart` to start without a Start tap; its screens add `LobbySlot` and `lobbyTag` |
| `games/<game>/screens/` | The game's own React screens, one per phase |
| `games/<game>/rules.md` | How to Play, shown in the app |
| `games/index.js`, `app/gameScreens.js` | The registries; add a game to both |
| `data/` | Bundled data: random ideas, Same Page prompts, Mr. White fallback pairs, Secret Phrase fallback phrases, What On Earth fallback words, So Clover's 500 cards, Codenames' 400 words, Decrypto's 2,000 keywords, Hearing Voices' cards and 509 emojis, Mind Reader's 429 starting nouns (picked by hand), Banana Wars' 181 starting words (`bananawars-starters.json`, picked by hand, 10 to 13 letters) and its dictionary (which Mind Reader also compares words with; built by `tools/banana-words/build.mjs`: ENABLE, public domain; Wiktionary's English slang and internet slang, CC BY-SA 4.0; and our own `extra.txt`. Only the room server loads it, through `worker/room/words.js`, so phones never download it), Drawful's 231 prompts (copied from the Supabase pool on 2026-10-25; a game skips the last 150 used in any room, kept in Records) |

## Running it locally

`npm run dev` installs the packages when they're missing or `package-lock.json` changed, builds `dist/` if needed, and starts both servers; Game Tester runs it when its Local list can't connect. Once, for the e2e tests: `npx playwright install chromium`.

1. `npx vite build` writes the app to `dist/`.
2. `npx wrangler dev --port 3433` runs the Worker and rooms locally, serving `dist/`.
3. `npx vite` serves the app with hot reload on **http://localhost:3430**, forwarding `/api` (and the sockets) to port 3433.

## Tests

1. `npx vitest run`: simulation tests. Scripted games, fuzz, duplicate actions, leave and away at every phase, platform rules, cross-game checks. Takes a couple of seconds.
2. `npm run e2e`: phone-sized browsers against `wrangler dev` on 3433 (run `vite build` first), one script per game in `tests/e2e-<game>.js`. `WIDTH=360` runs them on a narrow phone; `BASE=<url>` runs them against the live site; `BROWSER=webkit` uses Safari's engine (Game Tester and iPhones). Word Birds' script also covers the platform: sleep/wake, a dead socket, the vote, a late watcher, Play Again, Play something else and Dummy Game. Screenshots go to `/tmp/platformbuild/shots` (`SHOTS=<dir>` to change).

## Secrets

Mr. White asks Claude for its word pair, Secret Phrase for each game's phrases, What On Earth for each game's words and Mind Reader which words make real terms after every round, so the Worker needs `ANTHROPIC_API_KEY`. Locally it reads `.dev.vars` (gitignored). For a deploy: `npx wrangler secret put ANTHROPIC_API_KEY`. Without a key, or if the call fails, they fall back to `data/mrwhite-pairs.json`, `data/secretphrase-phrases.json` (the 130 phrases left in the old Supabase pool on 2026-10-25) and `data/whatonearth-words.json` (the 35 words left in the old pool on 2026-10-25); Mind Reader scores that round on matches only.

## Deploying

Live at **https://games.jackbrannen.com** since 2026-10-31, replacing the Vercel/Supabase games and hub. The same Worker still answers at https://jackgames.jackbrannen.workers.dev (`workers_dev = true` in wrangler.toml; Game Tester and the tests use it). A deploy still needs Jack's go-ahead in the same message, like every other deploy.

The 23 old game subdomains (`wordbirds.jackbrannen.com`, …) are custom domains on this Worker too, listed in wrangler.toml's `routes`. They send every path to that game here (`worker/redirect.js`, plus a script in index.html for the bare address, which is a static file the Worker never sees). Old room codes don't carry over.

Wrangler can attach a custom domain but can't delete a DNS record someone else made: a hostname that already has one (an old Vercel CNAME) has to be deleted in the Cloudflare dashboard first. Keep `workers_dev = true` whenever `routes` is set, or a deploy switches the workers.dev address off.

1. `npx vitest run`, `npx vite build`, then `npm run e2e` against `wrangler dev` on 3433. All must pass.
   - **Tutorial-only changes** (Jack's call, 2026-12-19): when everything that would newly go live is inside `app/components/tutorial/`, `games/<id>/tutorial.jsx`, the two lines in `games/<id>/screens/index.jsx` that hook it up, and tests or docs, run `npx vitest run`, `npx vite build`, `tests/e2e-tutorials.js` and one full game (`tests/e2e-<game>.js`) of each game whose tutorial changed (So Clover's if only the shared player did). Anything else in the deploy means the full run.
2. `CLOUDFLARE_ACCOUNT_ID=927142e074969cff8a3393180cddfc84 npx wrangler deploy`. The login can see two accounts; this is the jackbrannen@gmail.com one, which also holds the jackbrannen.com zone.
3. Run the browser tests against the live site: `BASE=https://jackgames.jackbrannen.workers.dev WIDTH=360 node tests/e2e-<game>.js`. Real network delay finds races that `wrangler dev` hides (two found this way on 2026-10-24).

The `ANTHROPIC_API_KEY` secret is already set on the Worker. To change it: `npx wrangler secret put ANTHROPIC_API_KEY` (with the same account variable).

Test rooms on the live site delete themselves 24 hours after everyone leaves.

After adding a game, add it to `platformGames` in `tools/GameTester/Sources/Games.swift` and rebuild Game Tester (`zsh tools/GameTester/build.sh`, which installs it into /Applications): its game list is typed in by hand, and `tests/crossgame.test.js` fails until it's there. Game Tester's Local list is this platform on 3430, Cloudflare is the live site, and Old Next.js is the old games.

## UI standards

Jack's picks from the UI audit (rounds 1 to 3) are built into the shared components; `app/components/kit.jsx` is the toolkit. `tests/crossgame.test.js` fails if a game screen sets its own font size, fades text below 0.65 opacity, or writes a label in Title Case. `WIDTH=360` on any browser test also fails if anything is wider than the screen.

Tablets (shorter side 700+, so every iPad either way up) draw everything 1.25× bigger: a script in `index.html` sets the viewport to `initial-scale=1.25`, so the browser lays the page out 1.25× narrower (656 wide on an upright 820 iPad) and scales it up. Not CSS `zoom`: Chrome's zoom scales `100dvh` and positions but not touch coordinates, which breaks the drag boards and drawing. Desktop browsers ignore the viewport tag. Game Tester's iPad sizes copy the scale (`tabletScale` in `tools/GameTester/Sources/Games.swift`); keep the two in step.

Larger screens (iPads, laptops): every screen's content sits in a centered column 640px wide (`COLUMN` in `styles.js`), while page colors and the status bar, turn line and lobby header still run edge to edge. `Screen`, `Lobby` and the end screens handle it; a page of its own pads its sides with `sideX()` (the 24px margin plus the space beside the column), and anything `position: fixed` insets by `GUTTER`. `useWide()` says when the column has room beside it (Things in Rings then shows its whole diagram instead of the phone's edge-to-edge crop). `WIDTH=820 HEIGHT=1180` runs a browser test on an upright iPad, `WIDTH=1180 HEIGHT=820` on one held sideways.
