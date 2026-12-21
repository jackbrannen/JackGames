# How to Play tutorials: hand-off

Written 2026-12-19 for a Claude session (possibly on another account) picking up the animated How to Play tutorials. Read this, then `CLAUDE.md`, `platform/README.md` and `TUTORIAL_BRIEF.md`. Everything you need is in the repo and here; you don't need the earlier conversation.

## Where things stand

Eight games have a tutorial, all approved by Jack and live at https://games.jackbrannen.com:

| Game | Screens | File |
|---|---|---|
| So Clover | 18 | `platform/games/soclover/tutorial.jsx` |
| Typecast | 10 | `platform/games/typecast/tutorial.jsx` |
| First to Worst | 12 | `platform/games/firsttoworst/tutorial.jsx` |
| Overboard | 13 | `platform/games/overboard/tutorial.jsx` |
| Exquisite Corpse | 8 | `platform/games/exquisitecorpse/tutorial.jsx` |
| Faker | 14 | `platform/games/faker/tutorial.jsx` |
| Mr. White | 16 | `platform/games/mrwhite/tutorial.jsx` |
| Copycats | 14 | `platform/games/copycats/tutorial.jsx` |

**Not live yet:** nothing. Copycats' went live 2026-12-19 as `797cadd` (`0f6ca73` and `3ebb012` on `faker-and-tutorials`). It leaves out: matching the real answer also scores 2, anonymous mode and the writing timer. Mr. White's went live the same day as `58f4af6`.

**Next:** Jack's pattern is "Great! Next game": pick the next game, write its script yourself, build it, check it, then show him. Go in hub order (`platform/app/components/gameList.jsx`, the Easy Peasy group first):

1. **Game of What**
2. Then the Medium Schmedium group: Word Birds, Things in Rings, Sound Board, Drawful, What On Earth, Secret Phrase, Telestrations, Hearing Voices, Same Page.

Each game's rules are in `platform/games/<id>/rules.md`, with plain-language rules for most games in `TUTORIAL_BRIEF.md`.

## Branches and deploying

- `faker-and-tutorials`: all work, including unreleased games (Banana Wars). Commit tutorial work here.
- `soclover-tutorial-live`: exactly what's live. Deploy only from this branch, so unreleased games don't go out. To ship a tutorial, cherry-pick its commits onto it.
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
- Copy the game's real look. Run `SHOTS=<dir> node tests/e2e-<game>.js` against the dev server for screenshots of the real screens, and read its `screens/*.jsx` for colors and layout.
- Check by eye every time. With the app running (`npm run dev`, port 3430), `GAME="Overboard" node tests/tutorial-shots.js '[[0,99999],[6,1500]]'` saves frames to `/tmp/tutorial-shots`. In the browser console, `window.__tutorial = { step, t }` freezes a frame.
- Jack can try tutorials locally at http://localhost:3430: tap "How to play" on a game. Never ask him to start the dev server; start it yourself.

## Jack's tutorial rules

These are his corrections; follow all of them in every tutorial.

1. The animation replaces the written rules: no "All the rules", no "Got it". X top right, Back and Next at the bottom.
2. A small centered "1 of 18" at the very top, then the text, then the animation right under it.
3. Full screen in the game's own color. No phone outline or frame; the pieces float.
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
- **When everyone does something, show everyone doing it,** not just you. What you can't read shows as dots (Copycats' screen 4).
- **Look before reporting:** check screenshots mid-animation and at the end of every screen, including the moments between screens. For anything that animates (a fold, a slide), check what's behind it, so nothing shows white or the wrong color.
- **No left/right label gulfs.** Data and connecting words are styled differently (see Jack's global UI rules).

## Open items

1. Write and build Game of What's tutorial.
2. Next tutorial: see "Next" above.
3. Unanswered question from earlier: should So Clover's real solving board get white clue boxes to match its tutorial? It uses yellow text on green now.
4. None of the tutorials has been tried on a real phone yet.
5. The DVV To-Dos note in Jack's Obsidian vault (`DVV To-Dos.md`, `## Games`) is the running hand-off for the whole Games project. Update its tutorial lines when you ship.
