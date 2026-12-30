# How to Play tutorials: hand-off

Written 2026-12-19, updated 2026-12-28, for a Claude session (possibly on another account) picking up the animated How to Play tutorials. Read this, then `CLAUDE.md`, `platform/README.md` and `TUTORIAL_BRIEF.md`. Everything you need is in the repo and here; you don't need the earlier conversation.

## Where things stand

All 25 games have a tutorial, and all 25 are live at https://games.jackbrannen.com (last deployed 2026-12-29 from `faker-and-tutorials` at `5ec8b31`, with everything below). Jack has approved these eight:

| Game | Screens | File |
|---|---|---|
| So Clover | 18 | `platform/games/soclover/tutorial.jsx` |
| Typecast | 11 | `platform/games/typecast/tutorial.jsx` |
| First to Worst | 12 | `platform/games/firsttoworst/tutorial.jsx` |
| Overboard | 13 | `platform/games/overboard/tutorial.jsx` |
| Exquisite Corpse | 8 | `platform/games/exquisitecorpse/tutorial.jsx` |
| Faker | 14 | `platform/games/faker/tutorial.jsx` |
| Mr. White | 16 | `platform/games/mrwhite/tutorial.jsx` |
| Copycats | 14 | `platform/games/copycats/tutorial.jsx` |

**Also live 2026-12-29:** Typecast's one-time word swap (up to 4 words), with its tutorial screen 3, and "How to Play" in place of the ? on the hub's cards.

**Changed 2026-12-28 and 29 from Jack's review, live:** every tutorial is a pop-up with a bordered phone screen, and people and text sit outside it (rule 3). The Game of What and Mind Reader were rebuilt, Word Birds says purple instead of red, and glitches were fixed in many others.

**Not approved by Jack yet:** the other 17, except Same Page ("fine", 2026-12-28) and Drawful ("fine", 2026-12-29). He has given notes on The Game of What, Word Birds, Mind Reader, Telestrations, Sound Board, Hearing Voices, Secret Phrase, Reverse Charades, Fishbowl, What On Earth, Things in Rings, Codenames, Decrypto, Avalon and Banana Wars, and hasn't approved the fixes. Each replaces its written rules on the hub, in the lobby and in the game's menu.

| Game | Screens | File |
|---|---|---|
| The Game of What | 9 | `platform/games/gameofwhat/tutorial.jsx` |
| Word Birds | 9 | `platform/games/wordbirds/tutorial.jsx` |
| Things in Rings | 14 | `platform/games/thingsinrings/tutorial.jsx` |
| Sound Board | 9 | `platform/games/soundboard/tutorial.jsx` |
| Drawful | 10 | `platform/games/drawful/tutorial.jsx` |
| What On Earth | 10 | `platform/games/whatonearth/tutorial.jsx` |
| Secret Phrase | 10 | `platform/games/secretphrase/tutorial.jsx` |
| Telestrations | 7 | `platform/games/telestrations/tutorial.jsx` |
| Hearing Voices | 8 | `platform/games/hearingvoices/tutorial.jsx` |
| Same Page | 10 | `platform/games/samepage/tutorial.jsx` |
| Banana Wars | 25 | `platform/games/bananawars/tutorial.jsx` |
| Mind Reader | 8 | `platform/games/mindreader/tutorial.jsx` |
| Reverse Charades | 8 | `platform/games/reversecharades/tutorial.jsx` |
| Codenames | 10 | `platform/games/codenames/tutorial.jsx` |
| Avalon | 11 | `platform/games/avalon/tutorial.jsx` |
| Decrypto | 14 | `platform/games/decrypto/tutorial.jsx` |
| Fishbowl | 11 | `platform/games/fishbowl/tutorial.jsx` |

**What On Earth's rule, settled by Jack 2026-12-24:** the Earthlings' phrase is a clue to the secret word, and each word begins with the next letter **on the card**, in order (Pirate, card M S _ T G A S: My Ship Hid The Gold At Sea). It does not spell the secret word: cards are random letters. The banner, `rules.md`, the brief and the tutorial all say so.

**Rules the new tutorials leave out**, besides pausing, leaving and fixing scores:

- The Game of What: the answer timer, random ideas, the matching bonus (Jack, 2026-12-28: leave it out).
- Word Birds: more cards appearing as rounds go on, how many matchups there are.
- Sound Board: topping up the words when they run low, the settings.
- Secret Phrase: Done answering, how many votes it takes.
- Drawful: likes, the drawing timer, a fake that matches the real title.
- Things in Rings: what a tie does, running low on words, the Knower's extra tools, starter words.
- What On Earth: New word, End early, the 3-player co-op version.
- Telestrations: the step timer, random ideas.
- Hearing Voices: Collaborative mode, the point settings.
- Same Page: the timer and settings.
- Banana Wars: taking one letter back out of a stuck group (tap it twice), zooming and moving the board, dropping a letter between others. It's 25 screens because Jack asked for locked tiles, sticking letters together, tapping twice and islands (2026-12-24), then starting words, the turn button, undo and two modes (2026-12-30). Screens 1-20 are Peaceful Mode, the default; 21-24 are Chaotic Mode.
- Mind Reader: timer and laps settings, ending early with Done (Jack: just let the timer run out).
- Reverse Charades: turn length and round settings, not being able to skip the last clue, the actor with the controls being picked at random.
- Fishbowl: passing the turn, time carrying over to the next round.
- Codenames: the first side having 9 words to the other's 8, the clue timer.
- Avalon: quest 4 needing two Fails with 7 or more players.
- Decrypto: the clue timer, Miscommunications breaking a tie.
- Copycats (Jack, 2026-12-29: fine as it is, matching bonus screens included): matching the real answer also scores 2, anonymous mode, the writing timer.

**Next:** Jack looks at the 2026-12-28 changes, then the rest of the 17.

## Branches and deploying

- `faker-and-tutorials`: all work, including unreleased games (Banana Wars). Commit tutorial work here.
- `soclover-tutorial-live`: out of date since the 2026-12-28 deploy, which put everything live. Before deploying, check what's live and which branch it came from; the steps below are how it worked until then.
- **Other sessions work in the same checkout and deploy from the same branch.** One is working on Banana Wars (uncommitted files under `platform/games/bananawars/`); never commit, stash or revert those. Before deploying, `git fetch` and build on the latest `origin/soclover-tutorial-live`. If a session messages you that it's deploying, wait for its "done".
- **Deploy only when Jack says so in that message.**

How to ship a tutorial, without touching the shared checkout:

```bash
cd ~/Code/Games && git fetch
git worktree add -B tut-live /tmp/tut-live origin/soclover-tutorial-live
cd /tmp/tut-live && git cherry-pick <commits>
ln -s ~/Code/Games/platform/node_modules platform/node_modules
"$HOME/Library/CloudStorage/Dropbox-Personal/Code/link-secrets.sh"
cd platform && npx vitest run && npx vite build
npx wrangler dev --port 3633 --inspector-port 9439    # in the background; 3433 and 3533 are other sessions'
BASE=http://127.0.0.1:3633 node tests/e2e-tutorials.js
BASE=http://127.0.0.1:3633 node tests/e2e-<game>.js  # plus So Clover's if the shared pieces changed
CLOUDFLARE_ACCOUNT_ID=927142e074969cff8a3393180cddfc84 npx wrangler deploy
```

Then wait until both https://games.jackbrannen.com and https://jackgames.jackbrannen.workers.dev serve the new `assets/index-*.js` named in `dist/index.html`; checking before that fails falsely. Then run `BASE=https://jackgames.jackbrannen.workers.dev node tests/e2e-tutorials.js` and the game's script with `WIDTH=360`. Push with `git push origin HEAD:soclover-tutorial-live`, then remove the worktree (delete the `node_modules` symlink first). This is the shorter test run Jack approved for tutorial-only deploys (`platform/README.md`). Anything that isn't tutorial-only needs the full run.

## How a tutorial is built

- Shared player and pieces: `platform/app/components/tutorial/`.
  - `Tutorial.jsx` is the player: the "1 of 8" count, X, text, stage, Replay, Back and Next. It plays each screen once, then Next pulses.
  - `pieces.jsx` has `Face` (emoji: happy, think, shush, laugh), `Hand`, `Crew`, `Pulse`, `MockButton`, `Caret`, `Bubble` (someone talking out loud) and `RaisedHand`, plus the fixed spots `ALONE` (top right), `CREW` (bottom left) and `AREA`.
  - `motion.js` has the timing helpers: `prog`, `glove`, `plan` for drags and taps, `carried`, `everyoneTaps`, `typed`.
- A game's tutorial is `games/<id>/tutorial.jsx`, exporting `{ bg, dark, btn, btnInk, steps: [{ text, ms, scene(t) }] }`. Each scene is a pure function of `t` (ms) on a 340 × 400 stage. Hook it up with `tutorial` in `games/<id>/screens/index.jsx`, and add the game to `tests/e2e-tutorials.js`. That one `tutorial` line replaces the written rules on the Games hub (the ? on the game's card), in the lobby and in the in-game menu. `tests/tutorials.test.js` fails if a `tutorial.jsx` isn't hooked up or isn't in the browser test.
- **Every new tutorial must also be on the Games hub** (Jack's standing rule, 2026-12-19). It isn't finished until you've opened it from the ? on the game's hub card, locally and again on the live hub after the deploy.
- **Start new ones from `film.jsx`** (the 17 of 2026-12-21 all use it): `export default film(def.theme, PEOPLE, [{ text, ms, faces, hands, draw(t) }])`. It keeps parts with the same key in place from screen to screen and fades the rest, stops each scene on the exact frame the next one starts from, and lights Next white when the game's button color is too close to its dark color. `cast` and `squad` take three names, or a fourth who gets a green face. It also has the common pieces: `Bar`, `Title`, `Input`, `Say`, `Clock`, `Sides`, `Final`, `Clue` with `swipe`, `Bowl`. The first eight tutorials are hand-built and don't use it.
- A game whose page is light needs `ink` (its text color) in the tutorial; `film()` sets it from the theme.
- Copy the game's real look. Run `SHOTS=<dir> node tests/e2e-<game>.js` against the dev server for screenshots of the real screens, and read its `screens/*.jsx` for colors and layout.
- Check by eye every time. With the app running (`npm run dev`, port 3430), `GAME="Overboard" node tests/tutorial-shots.js '[[0,99999],[6,1500]]'` saves frames to `/tmp/tutorial-shots`. `GAME="Overboard" OUT=<dir> node tests/tutorial-sheet.js` puts every screen at four moments on one picture (`TIMES='[900,1450,2900,99999]'` picks the moments), the quickest way to look over a whole tutorial. In the browser console, `window.__tutorial = { step, t }` freezes a frame.
- `node tests/tutorial-fit.js` measures every screen in Safari's and Chrome's engines: text that spills out of its box or is cut off, and anything but people crossing the border. Run it after any change (`ONLY="Drawful"` for one game).
- If a test says "Unknown action.", the server on 3433 is running old game code (seen 2026-12-29). Start your own (`npx wrangler dev --port 3633 --inspector-port 9439`) and run the tests with `BASE=http://127.0.0.1:3633`.
- The browser tests load the built site, so finish `npx vite build` before starting them.
- Jack can try tutorials locally at http://localhost:3430: tap "How to play" on a game. Never ask him to start the dev server; start it yourself.

## Jack's tutorial rules

These are his corrections; follow all of them in every tutorial.

1. The animation replaces the written rules: no "All the rules", no "Got it". X top right, Back and Next at the bottom.
2. A small centered "1 of 18" at the very top, then the text, then the animation right under it.
3. A pop-up in the game's own color, never full screen, with a rounded border that stands for the phone's screen (Jack, 2026-12-28; this replaced "full screen, no frame"). Everything the game shows is inside the border. The people and the text are outside it, and their hands reach in and out. Only hands and speech bubbles cross the border; anything else that slides goes in `Clip`.
4. Hands are one traditional outline, all in the player's color (yellow for you). They drag from between the middle and the bottom right corner of what they hold, and touch the exact middle only to rotate. Exception: First to Worst's rows are dragged by their ≡ handle, just below and right of its middle. Use a real grab handle where the game has one.
5. Faces look like familiar emoji. You are top right; the other players are clustered bottom left. When others need to be named (a board with their names), label their faces.
6. UI elements look the same and stay in the same place on every screen. **Moving from one screen to the next must not make anything jump.** First to Worst's reveal had to start on exactly the list the screen before ended on.
7. When everyone presses a button, show every hand doing it, at different spots and times.
8. A finished hand fades out right where it is. No extra movement, because movement looks like it means something.
9. Animations play once. When one ends, Next lights up with a soft pulse and a subtle "Replay" appears.
10. Show only the faces of people who are in that moment. When one player at a time acts (Exquisite Corpse's artists), show just that one, a different one each round, each in their own spot; everyone returns when the whole group is involved again.
11. Hide You whenever the scene shows something you can't see (others drawing on your folded drawing). Fade You out as it leaves you and back in when you see it again.

Other lessons from his reviews:

- **Typing is fast:** about 50–65 ms a letter, with short pauses.
- **Where the story allows, follow your own thing through.** In First to Worst the group guesses your own ranking, and in Exquisite Corpse it's your drawing that goes around.
- **Write the script yourself:** one idea per screen, concrete and slightly funny examples, and the last screen says how the game ends. List the screens to Jack in your report.
- **Don't skip over a step of play.** If the story has a second round, show what happens in it, even briefly (Mr. White's round 2 clues).
- **When everyone does something, show everyone doing it,** not just you: everyone's typing, everyone's votes (`Fields`, `Ballot` with `voting`, and `Checks` in `film.jsx`).
- **Everyone's fields look the same** (Jack, 2026-12-28): same color, real readable text, and either all named or none. Never dots, blanks or another color for the other players.
- **Copy the game's real screen,** not an invented diagram of it. Mind Reader's scoring only made sense once it used the real reveal.
- **Explain scoring one rule per screen,** simplest first, with the points visibly landing.
- **Call the sides Boys and Girls** (Jack, 2026-12-28), on screen and in the text, never "your side" and "their side". Codenames' sides are Red and Blue.
- **Words never touch a box's border**, or only just fit: Jack's browser sets text a little wider than ours. `tutorial-fit.js` checks both.
- **Teammates sit on your side** (Jack, 2026-12-28): `squad({ us, them, apart })` puts them bottom right under You, the other side bottom left, and someone on neither side (the Knower) top left, across from You.
- **The people have to add up.** Screen 1 names exactly the people shown, and in a team game they all stay on every screen, except a private one.
- **Speech bubbles are the speaker's side color with white text** in team games. `Say` does it by itself when the people come from `squad`.
- **When everyone works alone at once, show only You** (Telestrations' drawing and captioning), or it looks like they share one screen.
- **What players say follows the game's own rules**: in Hearing Voices, only the emoji's name.
- **Say who's acting, and for whom**, when that changes from screen to screen (Decrypto's bar along the top).
- **A game's own tiles, words or hands never get mixed with another player's.** The other side's come from off the screen's edge.
- **Example clues are things everyone knows** and could really guess: Harry Potter, not a haunted toilet.
- **A player says it, not the narrator**, when it's someone's reasoning.
- **Explain the board on its own first**, before anything is put on it (Things in Rings).
- **Timers run whenever the real one would**, and use `Clock` or `Drain`, never a bar that changes width.
- **No matching bonus** in The Game of What or Drawful.
- **Colors in the text must match the screen** (Word Birds' cards are purple, not red).
- **Look before reporting:** check screenshots mid-animation and at the end of every screen, including the moments between screens. For anything that animates (a fold, a slide), check what's behind it, so nothing shows white or the wrong color.
- **No left/right label gulfs.** Data and connecting words are styled differently (see Jack's global UI rules).

## Open items

1. Jack's review of the 17 new tutorials, and deploying the 2026-12-28 changes.
2. Unanswered question from earlier: should So Clover's real solving board get white clue boxes to match its tutorial? It uses yellow text on green now.
3. Copycats' screens 11-13 (approved) still teach its matching bonus, and only You is shown voting on its screen 6. Asked Jack 2026-12-28.
4. None of the tutorials has been tried on a real phone yet.
5. The DVV To-Dos note in Jack's Obsidian vault (`DVV To-Dos.md`, `## Games`) is the running hand-off for the whole Games project. Update its tutorial lines when you ship.
