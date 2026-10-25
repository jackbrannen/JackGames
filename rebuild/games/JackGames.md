# JackGames hub — audit

Sources read: `app/page.js` (846 lines; skimmed the catalog data, read the logic in full) and `app/api/keepalive/route.js`.

## What it is
games.jackbrannen.com: the catalog and launcher. It's not a game itself.

## Features
1. **Catalog:** game cards grouped into **Easy Peasy** ("Quick and low-energy"), **Medium Schmedium** ("Some brainpower required") and **Big Boys** ("Better lock in"). Each card has a colour, player count, type tags and an info (ⓘ) panel with **its own How to Play text**.
2. **Filters:** player count (hides games whose `minPlayers` is above it) and type tags (Word games, Cooperative, Drawing, Voting/Judging, Teams, Hidden roles, Acting, Original).
3. **External games:** Secret Hitler (web), Wavelength, Heads Up!, Among Us (App Store links).
4. **Profile editor:** First name, Last name, Display name, saved to the shared `jackgames:profile` localStorage + `.jackbrannen.com` cookie that every game reads.
5. **Game Logs (Jack only):** shown when the profile name is "Jack Brannen" (**a client-side check; anyone can type that name**). It aggregates every player row from 20 games' player tables (people → games played, first/last dates; game instances with player lists) and filters out test-looking names and Alice/Bob. **It doesn't include Nominations, Overboard, ThingsInRings or WordBirds.**
6. **Keepalive cron:** a weekly Vercel cron hits `/api/keepalive` (Bearer `CRON_SECRET`) to stop the free Supabase project pausing.
7. **AlphaJam is hidden** from the catalog (still deployed, still in the logs).

## Drift with the games
1. **How to Play text lives in three places:** the hub catalog (`instructions` per game), the `game_instructions` DB table (most games' lobby and Menu), and hard-coded text in some games (Decrypto, Fishbowl's unused constant, HearingVoices' component, AlphaJam's Menu rules). Plus GAMES_SUMMARY.md and GAME_INSTRUCTIONS.md in the repo. They already disagree in places (e.g. Copycats' points, Decrypto's interception round).
2. **The hub's `minPlayers` doesn't match the games' real minimums**, e.g. Copycats 3 (game needs 4), Word Birds 2 (game needs 4: 2 per team), So Clover 2, Telestrations 5, FTW 3, Typecast 3, Same Page 2.

## For the rebuild
1. One game registry (name, colour, min/max players, groups, tags, rules text) should drive the hub, every lobby's How to Play, the Menu Rules tile and the docs. Everything comes from one source.
2. Game Logs needs a real access check if it stays.
3. The keepalive becomes unnecessary if the backend moves off Supabase's free tier.

## Questions
1. Keep Game Logs? If yes, should it be protected properly (e.g. a passcode) rather than by name?
2. Keep the three difficulty groups and the type tags as-is?
