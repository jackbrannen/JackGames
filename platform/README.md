# Games platform

The rebuild described in [../rebuild/SPEC.md](../rebuild/SPEC.md): one Cloudflare Worker serving every game, one Durable Object per room, one WebSocket per phone.

Games so far: Word Birds (the pilot), Same Page, The Game of What, Mr. White, Nominations, Overboard, Typecast, Secret Phrase, What On Earth, Things in Rings, So Clover.

## Layout

| Path | What it is |
|---|---|
| `worker/index.js` | Router: `POST /api/create`, `/api/room/<CODE>/ws`, `GET /api/logs`, `POST /api/logs/import`, `POST /api/logs/forget` (removes a test room from the log; needs the `LOG_ADMIN_KEY` secret, also in `.dev.vars`), the app for every other path |
| `worker/Room.js` | The Durable Object: sockets, storage, alarms. Thin adapter around `room/core.js` |
| `worker/room/core.js` | The room itself: seats, lobby, presence, timers, pause, ready gates, the stuck-game vote, Play Again. No Cloudflare APIs, so tests drive it directly |
| `worker/room/lobbyRules.js` | Start rules and settings checks, shared by the server and the lobby screen |
| `worker/room/board.js` | The drag board's one move (place, swap, back to the tray; first drop wins), shared by the server side of every drag board |
| `worker/Records.js` | Small data shared across rooms (Mr. White's last 50 words, Secret Phrase's last 200 phrases), and the hub's game log: one entry per game started, never a Dummy Game |
| `worker/logImport.js` | Copies the Supabase games' history into the game log. Safe to rerun; run `curl -X POST <site>/api/logs/import` once more when the Supabase games are switched off |
| `app/components/GameLog.jsx` | The hub's View logs (Jack only): By player and By session |
| `app/room/connection.js` | The phone's socket: snapshots, numbered views, heartbeat, wake checks, reconnect |
| `app/room/RoomShell.jsx` | Renders lobby / game / end screen plus the shared chrome |
| `app/components/` | The shared component set (one copy, imported); `kit.jsx` holds the building blocks screens use; `DragBoard.jsx` is the live shared drag board (Overboard, Typecast) |
| `games/<game>/game.js` | A game's rules, phases, actions and views. A game with a lobby step of its own (the Things in Rings Knower) also declares `lobbySetup`, `lobbyView`, `startCheck`, `onLobbyLeave` and lobby actions (`roomPhase: ["lobby"]`), plus `autoStart` to start without a Start tap; its screens add `LobbySlot` and `lobbyTag` |
| `games/<game>/screens/` | The game's own React screens, one per phase |
| `games/<game>/rules.md` | How to Play, shown in the app |
| `games/index.js`, `app/gameScreens.js` | The registries; add a game to both |
| `data/` | Bundled data: random ideas, Same Page prompts, Mr. White fallback pairs, Secret Phrase fallback phrases, What On Earth fallback words, So Clover's 500 cards |

## Running it locally

`node_modules`, `dist` and `.wrangler` are symlinks into `/tmp/platformbuild/`, so Dropbox never syncs build churn. After a reboot (which empties `/tmp`), recreate them:

```bash
cd platform
rm -f node_modules dist .wrangler
mkdir -p /tmp/platformbuild/dist /tmp/platformbuild/wrangler
npm install
mv node_modules /tmp/platformbuild/node_modules
ln -s /tmp/platformbuild/node_modules node_modules
ln -s /tmp/platformbuild/dist dist
ln -s /tmp/platformbuild/wrangler .wrangler
```

`npm install` always replaces the `node_modules` symlink with a real folder, which is why it's moved back out afterwards.

1. `npx vite build` writes the app to `dist/`.
2. `npx wrangler dev --port 3433` runs the Worker and rooms locally, serving `dist/`.
3. `npx vite` serves the app with hot reload on **http://localhost:3430**, forwarding `/api` (and the sockets) to port 3433.

## Tests

1. `npx vitest run`: simulation tests. Scripted games, fuzz, duplicate actions, leave and away at every phase, platform rules, cross-game checks. Takes a couple of seconds.
2. `npm run e2e`: phone-sized browsers against `wrangler dev` on 3433 (run `vite build` first), one script per game in `tests/e2e-<game>.js`. `WIDTH=360` runs them on a narrow phone; `BASE=<url>` runs them against the live site. Word Birds' script also covers the platform: sleep/wake, a dead socket, the vote, a late watcher, Play Again, Play something else and Dummy Game. Screenshots go to `/tmp/platformbuild/shots`.

## Secrets

Mr. White asks Claude for its word pair, Secret Phrase for each game's phrases and What On Earth for each game's words, so the Worker needs `ANTHROPIC_API_KEY`. Locally it reads `.dev.vars` (gitignored). For a deploy: `npx wrangler secret put ANTHROPIC_API_KEY`. Without a key, or if the call fails, they fall back to `data/mrwhite-pairs.json`, `data/secretphrase-phrases.json` (the 130 phrases left in the old Supabase pool on 2026-10-25) and `data/whatonearth-words.json` (the 35 words left in the old pool on 2026-10-25).

## Deploying

Live at **https://jackgames.jackbrannen.workers.dev** (first deployed 2026-10-24). A deploy still needs Jack's go-ahead in the same message, like every other deploy.

1. `npx vitest run`, `npx vite build`, then `npm run e2e` against `wrangler dev` on 3433. All must pass.
2. `CLOUDFLARE_ACCOUNT_ID=927142e074969cff8a3393180cddfc84 npx wrangler deploy`. The login can see two accounts; this is the jackbrannen@gmail.com one, which also holds the jackbrannen.com zone.
3. Run the browser tests against the live site: `BASE=https://jackgames.jackbrannen.workers.dev WIDTH=360 node tests/e2e-<game>.js`. Real network delay finds races that `wrangler dev` hides (two found this way on 2026-10-24).

The `ANTHROPIC_API_KEY` secret is already set on the Worker. To change it: `npx wrangler secret put ANTHROPIC_API_KEY` (with the same account variable).

Test rooms on the live site delete themselves 24 hours after everyone leaves.

## UI standards

Jack's picks from the UI audit (rounds 1 to 3) are built into the shared components; `app/components/kit.jsx` is the toolkit. `tests/crossgame.test.js` fails if a game screen sets its own font size, fades text below 0.65 opacity, or writes a label in Title Case. `WIDTH=360` on any browser test also fails if anything is wider than the screen.
