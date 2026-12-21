# Games

Jack's multiplayer party games: players join a room on their own phones and play together in person. Every game runs on one Cloudflare Worker, live at https://games.jackbrannen.com (Home account).

## Layout

- `platform/`: the games. One Worker serving every game, one Durable Object per room, one WebSocket per phone. **Read `platform/README.md` before changing anything**: layout, how to add a game, running locally, tests, deploying.
- `rebuild/`: the spec (`SPEC.md`) and audit the platform was built from.
- `tools/GameTester/`: the Game Tester Mac app (many phone-sized panes on one game). `zsh tools/GameTester/build.sh` installs it into /Applications and publishes it with Sparkle. Its game list (`Sources/Games.swift`) is typed in by hand.
- `tools/open-players/`: opens several browser players at once.
- `GiftsSurvey/`: a one-time spiritual gifts survey for Jack's community group (its own Worker, `gifts-survey`). Kept for now.
- `TUTORIAL_BRIEF.md`: brief for writing the animated How to Play scripts.
- `TUTORIALS_HANDOFF.md`: where the How to Play tutorials stand, how to build and ship one, and Jack's tutorial rules. Read it before working on a tutorial.
- `art/` (not in git): the original full-size art (Hearing Voices character cards, Avalon characters). It lives in Dropbox and `link-secrets.sh` links it in; the platform serves small copies from `platform/public/`.

The old Next.js + Supabase games (one folder per game, plus the JackGames hub) were retired on 2026-10-31 and removed from this repo on 2026-12-04; they're in git history before that. Their Vercel projects and the Supabase project are paused.

## Working rules

1. **Read the spec first.** Before building, check `platform/README.md`, the game's `rules.md` and `rebuild/SPEC.md`. If the spec asks for something you want to shortcut, ask before deviating.
2. **Verify locally yourself** (`npm test`, `npm run e2e`, `npm run dev`, Game Tester) before reporting a change done. Never ask Jack to run the dev server.
3. **Deploy only with Jack's go-ahead in the same message.** Committing and pushing are separate from deploying; `npx wrangler deploy` from `platform/` ships it.
4. Before removing or renaming anything, grep for every reference and fix them all first.
5. **Game Tester always has the newest games.** Whenever a game is added, renamed or removed in code (built, not only once it's live), update `tools/GameTester/Sources/Games.swift` and rebuild it (`zsh tools/GameTester/build.sh`) in the same piece of work, from the newest branch. Jack tests unreleased games in it (Local source), so never wait for a deploy.
6. **Every new How to Play tutorial also replaces the written rules on the Games hub**, in the same piece of work. Hook it up as `TUTORIALS_HANDOFF.md` describes, then open it from the ? on the game's hub card to check, and again on the live hub once it's deployed.

## Domains

- `jackbrannen.com` DNS is on Cloudflare (Squarespace is only the registrar). A Worker gets a subdomain with `routes = [{ pattern = "<name>.jackbrannen.com", custom_domain = true }]` at the top level of its `wrangler.toml`.
