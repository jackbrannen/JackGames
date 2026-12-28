# Games platform: spec

**Status:** decisions settled (2026-10-18), pending Jack's read-through. No code has been written against it yet.
**Built from:** [AUDIT.md](AUDIT.md) section 5 (bug classes to rule out) and section 9 (Jack's decisions 1–19). Section 14 records the decisions Jack made on it.
**Scope:** the shared platform every game runs on: the room server, the connection, the shared screens and components, the format a game is written in, and how it's all tested. Individual game rules stay in `games/<Game>.md`.

---

## 1. The shape in one paragraph

There is **one app** at one address, containing every game. Each game room (one game code) is **one Cloudflare Durable Object**: a tiny server that holds that room's entire state in memory, saves it to its own built-in storage, and processes every player action **one at a time, in order**. Each phone keeps **one WebSocket** open to its room. When anything changes, the room sends **every player their own view** of the new state (secrets stripped out), numbered so a phone can tell if it missed one. Players never write to a database; they send an *action* ("submit this clue"), the room checks it (is it your turn? is it this phase? is the text valid?), applies it, and replies ok or with an error message. Timers run on the server. Supabase, polling, gossip broadcasts, presence channels and idle gates all go away.

---

## 2. Hosting and layout

1. **Everything on Cloudflare** (decided, 14.1). One Worker serves both the web app (as static files) and the API, and hosts the room Durable Objects. This means:
   1.1. One deploy for all games: `wrangler deploy`. Cloudflare has no 100-deploys-a-day limit like Vercel's.
   1.2. The app and the rooms live on the same domain, so there's no cross-origin setup.
   1.3. Rooms that nobody is connected to cost nothing (they hibernate) and are evicted from memory; their state stays saved.
2. **One address** (decided, 14.2): `games.jackbrannen.com`.
   2.1. Home (the hub): `games.jackbrannen.com/`
   2.2. A game's home screen: `games.jackbrannen.com/wordbirds`
   2.3. A room: `games.jackbrannen.com/wordbirds/ROBINMEADOW`. The same URL shows the lobby, the game and the end screen; there's no separate `/play` page, so a link can never point at the "wrong" page.
   2.4. The old subdomains (`wordbirds.jackbrannen.com`, …) redirect to the new paths once each game switches over.
3. **The web app is a plain React single-page app** (decided, 14.3), built with Vite. Every page today is already `"use client"` with no server rendering, so Next.js adds nothing here, and a static build is what Cloudflare serves best. Inline styles and `styles.js` tokens stay exactly as they are.
4. **Folder layout** (new top-level folder `Games/platform/`, its own git-tracked project):

```
platform/
  worker/            the Cloudflare side
    index.js         router: /api/create, /api/<code>/ws, static files
    Room.js          the Durable Object (one per game code)
    room/            platform logic the Room uses: lobby, presence, votes,
                     timers, pokes, play again, play something else
  app/               the React side
    main.jsx, App.jsx    routing: hub / game home / room
    room/            useRoom() hook (the socket), RoomShell (renders
                     lobby/game/end + the shared chrome)
    components/      the shared component set (one copy, imported)
  games/
    wordbirds/
      game.js        the game definition: rules, setup, actions, views
      screens/       the game's own React screens, one per phase
      rules.md       How to Play text, shown in the app
      game.test.js   simulation tests
    ...one folder per game
  data/              word pools, random ideas, prompts (JSON, bundled)
  tests/             cross-game checks and the browser test harness
  wrangler.toml
```

5. **No database outside the rooms.** Data that's currently in Supabase tables moves as follows:
   5.1. Word pools, prompts and `random_ideas` become JSON files in `data/`, bundled into the app. To edit the list, you edit the file and deploy.
   5.2. `game_instructions` (How to Play text) becomes each game's `rules.md`.
   5.3. Pokes and messages travel over the room socket and are never stored.
   5.4. Cross-game high scores (Hearing Voices) go in one small extra Durable Object called `Records`.

---

## 3. Identity and profile

1. **Profile:** the same three fields as today (first name, last name, username), stored in `localStorage` under `jackgames:profile`. Because everything is on one domain now, the cookie workaround isn't needed for new games. During the switchover the app reads the old `.jackbrannen.com` cookie once, so nobody has to re-enter their name. The existing rules all still apply: never save a profile without a username, never fill in a username as a fallback, and auto-join only when a saved profile exists.
2. **Device ID:** a random ID created once per browser and stored as `jackgames:deviceId`. It identifies "this phone" across every game and room.
3. **Seat:** the first time a device joins a room, the room gives it a player ID and a secret seat key. The phone keeps both under `jackgames:seat:<CODE>`. Every connection sends the seat key, and the room uses it to know which player the socket belongs to. Today any phone can send an action claiming to be anyone; with the seat key, it can't.
4. **Reopening a link puts you back in your seat.** It doesn't matter whether the phone was asleep or the tab was closed. You get the same player, team, role and submissions (decision 14).
5. **Another device for the same person** (e.g. you switch from phone to laptop): the lobby's join flow sees the same username already seated and asks "Take over this seat?". If you confirm, the new device gets the seat and the old one becomes a viewer.

---

## 4. The connection (what fixes stale screens)

This is the part of the platform that fixes "stale or empty screen until I refresh". It's written and tested once, and no game touches it.

1. **One socket per phone per room.** The `useRoom(code)` hook opens it, and every screen reads from it.
2. **A full snapshot on every connect and reconnect.** The first message on any new socket is the player's complete current view. There's no separate "fetch, then subscribe" step, so there's no window where an update can be missed.
3. **Every update is a full view, numbered.** After each change, the room sends each player their entire view (not a diff) with an increasing number `seq`. Views are a few KB and rooms have at most about 12 players, so this costs nothing. It also means a phone can never be "half updated".
   3.1. If a phone sees a number skip (e.g. 41 → 43), it asks for a fresh snapshot.
   3.2. If a view arrives with a number lower than the one already shown, it's ignored, so out-of-order updates can't roll the screen back.
4. **Heartbeat.** The phone sends a tiny ping every 10 s. If no pong comes back within 5 s, it treats the socket as dead, closes it and reconnects. The room answers pings automatically without waking up (Cloudflare's hibernation auto-response), so the heartbeat is free.
5. **Reconnect immediately** on any of the following, rather than waiting for a backoff timer:
   5.1. The page becoming visible.
   5.2. The window getting focus.
   5.3. The browser coming back online.
   5.4. A failed heartbeat.
   While the socket is down, it retries with backoff (0.5 s, 1, 2, 4… capped at 10 s).
6. **A visible "Reconnecting…" state.** If the socket has been down for more than 1.5 s, a thin bar at the top says "Reconnecting…" and action buttons are disabled. The screen never silently shows old data as if it were current.
7. **"Room not found" only when the room really doesn't exist.** A network error is shown as "Reconnecting…", never as "game gone". Only an explicit "no such room" reply from the server shows the not-found screen.
8. **Hidden tabs** (replaces the idle gate, decision 8):
   8.1. The "Still there?" modal is gone.
   8.2. When a tab has been hidden for 10 minutes, the app closes its socket on purpose. When the tab is shown again, it reconnects and gets a fresh snapshot (point 2).
   8.3. Phones usually kill the socket much sooner when locked, and that's fine for the same reason.
9. **Actions:** the phone sends `{ action: "submitClue", args: {...}, id }`. The room always replies `{ reply: id, ok: true }` or `{ reply: id, ok: false, error: "It's not your turn." }`. The updated state arrives as the next view, never inside the reply.
10. **Acceptance test** (runs in the browser harness, section 11):
    10.1. Put a phone to sleep (or take the browser offline).
    10.2. Change the game from other players.
    10.3. Wake the phone.
    10.4. It must show the correct current state within 2 s, with no refresh.
    This test must pass in the pilot before any other game is rebuilt.

---

## 5. The room server

1. **One Durable Object per game code.** It holds this:

```
room = {
  code, gameId, createdAt, isDummy,
  phase: "lobby" | "playing" | "ended",
  players: [{ id, name, username, team, seatKey, joinedAt, left }],
  settings: { ... },            // the game's lobby settings
  game: { ... },                // the game's own state (set by game.js)
  timers: { name: { endsAt, remainingMs, paused } },
  pause: { pausedBy, at } | null,
  vote: { ... } | null,         // the stuck-game room vote (section 7)
  next: { code, gameId } | null // where Play Again / Play something else sent people
}
```

2. **Actions are processed one at a time.** A Durable Object handles one message at a time, so two simultaneous "Next round" taps run one after the other. The second one sees the phase has already moved on and becomes a harmless no-op. That rules out the whole class of double-scoring and skipped-turn races (AUDIT section 2, bugs 11–15) without any locks.
3. **Each action goes through the same steps:**
   3.1. Who's asking? This comes from the socket's seat, never from the message.
   3.2. Is it allowed? The action's declared rules (who, which phase) are checked.
   3.3. The game's handler runs. It may throw a user-facing error ("Pick 2 cards first").
   3.4. The new state is saved.
   3.5. Views are sent to every player.
4. **Saving.** The state is written to the Durable Object's built-in storage after every action, before views go out, so a deploy or an eviction never loses a move.
5. **Timers** (AUDIT section 5, timer row):
   5.1. Every deadline is a server alarm. Phones only display a countdown from `endsAt`, adjusted by the phone's measured clock offset from the server.
   5.2. When a timer runs out, the room runs the game's `onTimer` handler, exactly like an action. It doesn't matter whether any phone is open.
   5.3. Pause stores the remaining time and resume sets a new `endsAt`. The platform does this for every game.
   5.4. A setting changed mid-game is staged for the next turn or round, as nine games do today.
6. **Room lifetime.** A room with nobody connected for 24 hours deletes its own storage, using an alarm.
7. **Codes.** Always two words (decision 7), for new games, Play Again and Play something else alike. The code must be unused, checked by asking the target room.

---

## 6. Presence: connected, away, left

1. **Three states per player**, all computed by the room:
   1.1. **Here:** at least one live socket.
   1.2. **Away** ("stepped away"): no live socket for more than **15 s** (decided, 14.5). The room checks this on socket close and on a light sweep alarm while a game is running.
   1.3. **Left:** removed by someone, or the player tapped Leave. This is deliberate. Their seat is released.
2. **Away is not left** (decision 14). An away player keeps their seat, role and everything they submitted. The game **waits** for them, and the waiting list shows "stepped away" so the room can nudge them.
3. **Every view includes everyone's presence,** so every screen (waiting list, Menu, status) shows the same thing. There's no separate presence channel.
4. **Known limit** (decision 16): a locked phone in someone's pocket reads as away after 15 s. That's accurate in effect, because the phone can't act until it's unlocked.

---

## 7. When the game is stuck (decisions 18 and 19)

1. **Nothing happens automatically.**
2. **The bar.** The room knows, from the game's declared phase, who it's waiting on (section 8.4). When everyone it's waiting on is away, every phone shows a bar: **"Waiting for Sam · Options"**. If several players are away, it reads "Waiting for Sam and Alex · Options".
3. **The vote.** Any player can tap Options to open a room vote. It shows on every phone, and it passes at **50%+ of the players who are here**. The choices are:
   3.1. **Wait for Sam.** Closes the vote, and the bar stays.
   3.2. **Continue without Sam.** Shown only if this game's `continueWithout` rule allows it for Sam's role right now (decision 19). If it passes, Sam is marked *left* and the game's own skip rule runs.
   3.3. **Back to lobby.** Everyone goes back to this room's lobby, still joined.
   3.4. **Play something else.** Opens the game picker (section 9.3); Back to the game closes it for everyone.
   3.5. **Vote** (2026-12-28, Jack) sends your choice and closes the window on that phone; ✕ closes it without voting. A sent vote stands, and the bar shows it and leads back. Once everyone here has voted, the most votes wins and a tie changes nothing.
4. **Coming back clears everything.** If Sam reconnects, the bar and any open vote disappear at once.
5. **Player-count floor.** Any removal that drops the game below its minimum, or breaks a team requirement, goes straight back to the lobby and tells everyone why ("Not enough players to continue").
6. **Removal mid-game** (decision 13): any joined player can remove another, after a confirm ("Remove Sam?"). Removing mid-game is the same as a passed "Continue without", so the same per-game rule and floor apply. If the game doesn't allow continuing without that player, removing them goes back to the lobby, and the confirm says so first.

---

## 8. The game definition format

Each game is one `game.js` file that the room server imports, plus React screens. The platform owns everything that isn't the game's own rules.

1. **What a game declares:**

```js
export default {
  id: "wordbirds",
  name: "Word Birds",
  colors: { bg, dark, mid, wl, accent },     // from the StyleGuide
  players: { min: 4, max: 12 },
  teams: "boysGirls",                        // "none" | "boysGirls" | "custom"
  teamMin: 1,                                // per team, if teams
  settings: {                                // lobby settings; the platform renders them
    reverseChance: { type: "choice", label: "Reverse cards", options: [0, 10, 25], default: 10 },
  },
  rules: "./rules.md",

  setup({ players, settings, rng }) { return initialGameState },

  phases: {
    reveal: {
      waitingOn: (g) => [...competitorIds],  // who the game is waiting for, if anyone
      timer: { name: "countdown", seconds: 3, pausable: true },
      onTimer: (g, ctx) => { ... },
    },
    confirm: { advance: "majority" },        // "majority" = 50%+ ready; "share" = the "need to be ready" setting
    ...
  },

  actions: {
    proposeWinner: {
      phase: ["playing"], who: "competitor",
      run(g, ctx, { winner }) { ... },       // mutate g; throw ctx.error("...") to refuse
    },
    ...
  },

  view(g, playerId) { return what this player may see },   // secrets stripped
  continueWithout(g, playerId) { return true | false },
  onLeave(g, playerId, ctx) { ... },          // the game's skip rule
  dummyFill(g, playerId, ctx) { ... },        // pre-fill text fields (Dummy Game)
  endGame(g) { return { scores, winners } },  // feeds the shared end screen
}
```

2. **`ctx`** gives the handlers everything they need:
   2.1. `ctx.player`: who's acting.
   2.2. `ctx.players`: everyone, with presence.
   2.3. `ctx.rng`: a seeded random source, so tests can replay a game exactly.
   2.4. `ctx.timer.start(name, s)`, `ctx.timer.cancel(name)`.
   2.5. `ctx.draw(pool, n)`: an atomic draw from a word pool, so the room never deals the same word twice (AUDIT section 5, pool row).
   2.6. `ctx.notify(text)`: a toast on every phone.
   2.7. `ctx.end()`: finish the game.
3. **Views carry secrets safely.** The room never sends `g` itself, only `view(g, playerId)`. A test (section 11.2) checks that every secret field the game names, such as Mr. White's word, the Codenames key or the Avalon roles, never appears in the wrong player's view. That fixes the 13 secret leaks by construction.
4. **`waitingOn` drives the shared chrome.** From it the platform shows:
   4.1. The waiting list, with done / waiting / stepped away for each player. A phase can add `waitingAmong` (everyone the phase involves) so the list shows all of them, ✓ for the ones no longer in `waitingOn` (UI standards, round 1).
   4.2. The nudge (poke) buttons.
   4.3. The "Waiting for {name} · Options" bar.
   4.4. The status bar text "Waiting for 2 players".
   A game can't forget to wire these up (decision 15).
5. **Ready gates are a platform feature.** A phase with `advance: "majority"` or `"share"` gets a shared Ready button, a counter ("3 of 5 ready") and the advance logic. The counting rule depends on the gate:
   5.1. **"majority"** counts only players who are here, so a reading screen never stalls on someone who's away (decided, 14.4).
   5.2. **"share"** (2026-12-28, Jack; it replaced "all") waits for the number in the Players who need to be ready setting: by default 3 of 3, 4 of 6, 5 of 8, 7 of 10 and so on, counting away players. The Options bar shows if only away players could make up the number.
   5.3. **A "No" side** (added 2026-10-18, Jack): a phase that declares `onDecline` also gets a No button. No votes are counted the same way as Ready, and whichever side reaches its share first decides. Word Birds' round-winner confirm uses it.
6. **The screens** are plain React components, one per phase. Each receives `{ view, me, players, act }`. `act("proposeWinner", { winner })` returns a promise that resolves on ok and rejects with the error text. The shared `FooterButton` shows loading until the reply arrives, so a button can never stay stuck on "Loading…" (AUDIT section 5, silent no-op row).
7. **Live interactions** (drags, cursors, the So Clover shared board, the First to Worst list, Typecast/Overboard boards):
   7.1. While the finger is moving, the phone sends **live** messages, at most 10 per second. The room relays them straight to everyone else without saving them.
   7.2. On drop, the phone sends a normal action, which is saved and versioned.
   7.3. Each live element shows who's moving it, and if two people grab the same card, the first drop wins.
   7.4. This replaces every hand-rolled gossip channel. It's also what makes So Clover's collaborative board (decision 17.12) practical.

---

## 9. What the platform renders (shared screens and components)

One copy of each, imported by every game (decision 15). The game supplies only its own phase screens.

1. **Lobby** (shared, same for every game):
   1.1. The player list with presence dots.
   1.2. Join with your profile, Leave, and Remove (joined players only, with a confirm).
   1.3. Team pickers for team games, plus a Randomize teams button.
   1.4. The settings form, generated from `settings`. Only joined players can edit it (decision 2), and every change is a server action, so two people can't race.
   1.5. The Start button. Joined players only (decision 3). It's disabled with a reason ("Need 1 more player", "Each team needs 2") computed from the same `players`/`teamMin` the server checks, so the lobby and the server can't disagree (AUDIT bug 7).
   1.6. How to Play, from `rules.md`.
   1.7. Games with extra lobby steps, like Fishbowl's clue writing or the Things in Rings Knower, add a lobby slot that the shared lobby renders.
2. **In-game chrome:**
   2.1. **Status bar:** round, phase and timer.
   2.2. **Footer:** the hamburger menu plus the game's action buttons.
   2.3. **Menu:**
      2.3.1. Players, with presence.
      2.3.2. Poke and Message.
      2.3.3. Pause.
      2.3.4. How to Play.
      2.3.5. Back to lobby, which opens the same 50% room vote.
      2.3.6. Any tiles the game adds, like Avalon's "My Role".
   2.4. **Pause modal:** shown on every phone while the game is paused.
   2.5. **Notifications strip:** pokes, messages and toasts.
   2.6. **Waiting list.**
   2.7. **Reconnecting bar and Options bar.**
3. **End screen** (shared):
   3.1. Scores, tie-aware: players with equal scores share a rank (AUDIT section 4, drift 8).
   3.2. **Play Again:** creates a new two-word room with the same game. Everyone in the room is moved there automatically, already joined and on the same teams. In games where clues are written after joining, like Fishbowl and Reverse Charades, players arrive with no clues and not ready (decision 6). First to Worst keeps its Mode.
   3.3. **Play something else** (decision 11): anyone picks a game from the picker. The room creates the new room and pushes "go to /<game>/<CODE>" down every open socket. Everyone lands in that game's lobby, already joined, on the same team when both games use Boys/Girls. Anyone whose phone is closed is sent there the next time they open the old link, because the old room remembers `next`.
4. **Pause rules** (decisions 4 and 9):
   4.1. Every timed game gets the standard Menu Pause, and anyone can use it.
   4.2. The game can restrict pause to certain players. Fishbowl allows only the turn-holder, Reverse Charades the playing team, and What On Earth the Earthlings to pause (anyone can resume).
5. **Shared building blocks** that games import:
   5.1. TextEntry.
   5.2. Selections.
   5.3. RandomIdeas.
   5.4. Results.
   5.5. The drawing canvas (one copy for Drawful, Exquisite Corpse and Telestrations).
   5.6. The score list.
   5.7. Likes (Copycats, Drawful, Game of What thumbs-up; Overboard emoji).
   5.8. Typing indicators, which become live messages (section 8.7).

---

## 10. Dummy Game (decision 10)

1. On any game's home screen, "Dummy game" creates a room flagged as a dummy.
2. **It auto-joins from the saved profile,** only if one exists. With no saved profile, the three join fields are pre-filled with a random first name, last name and username. Those random names are never saved; a profile is saved only once all three have been replaced.
3. **Each time a phase starts,** the game's `dummyFill` pre-fills text fields with random ideas.
4. **It never submits** and there are no bot players. It's a tool for Jack's manual testing with several browser profiles.
5. Dummy rooms are hidden from any future "recent games" lists and are deleted after 2 hours.

---

## 11. Testing

1. **Simulation tests,** one file per game, run with `vitest`. They take seconds and need no browser:
   1.1. **Scripted games:** a full game with 4, 6 and the maximum number of players, checking the score at the end.
   1.2. **Fuzz:** thousands of random action sequences from random players. Invariants checked after every action:
      1.2.1. The game never throws an unexpected error.
      1.2.2. The phase is always valid.
      1.2.3. Scores never go down unless the game says they can.
      1.2.4. Every phase that waits on someone always waits on at least one present player, or shows the Options bar.
   1.3. **Duplicates:** every action is sent twice in a row, and the result must equal sending it once. This is the double-tap and race check.
   1.4. **Leave and away:** a random player goes away or leaves at every phase. The game must either continue under its `continueWithout` rule or return to the lobby. It must never get stuck.
2. **Cross-game checks,** run for every game:
   2.1. **Secrets:** no secret field appears in a view it shouldn't.
   2.2. **Minimums agree:** the lobby minimum equals the server minimum equals the number in `rules.md`.
   2.3. **Rules up to date:** every action and setting is mentioned in `rules.md` (a lint, not a guarantee).
3. **Browser tests,** using Playwright with 4 separate browser contexts, run locally against `wrangler dev`:
   3.1. A full game played through from 4 browsers.
   3.2. The sleep/wake test (section 4.10).
   3.3. Kill one player's socket mid-phase: "stepped away" shows, the Options bar shows, the vote works, and reconnecting clears it.
   3.4. Play Again and Play something else move all 4 browsers.
   3.5. Screenshots of every phase at phone width, compared visually against the StyleGuide.
4. **Before a game switches over,** the following must all pass:
   4.1. Its simulation tests.
   4.2. The browser tests.
   4.3. A check against its `games/<Game>.md`.
   4.4. Jack plays it on real phones.

---

## 12. Rollout

1. **Build the platform, with Word Birds as the pilot.** The existing `WordBirdsCF/` worker is reused for its game logic (the card generation and round flow), moved into `platform/games/wordbirds/game.js`. The connection, lobby, presence and chrome are new platform code.
2. **Pilot acceptance:**
   2.1. All of section 11 passes for Word Birds, including the sleep/wake test.
   2.2. Jack plays a real game on phones at a `*.workers.dev` test address. The old Word Birds keeps running.
3. **Switch Word Birds over:** point the domain at the platform and redirect the old subdomain. Nothing in Supabase is deleted.
4. **Then the rest of the games, one at a time,** in an order to be agreed. Suggested: simplest first, to harden the platform, then the games with live boards and hidden roles. Each game is checked against its `games/<Game>.md`, with the section 9 decisions applied and its rules text rewritten from the code.
5. **Supabase** stays up until the last game has switched, then is wound down.
6. **The hub** (JackGames) moves to `games.jackbrannen.com/` as part of the platform, with its catalog generated from the game definitions, so the player counts can't drift.
7. **Git and deploys:** the same rule as today. Nothing is committed, pushed or deployed without Jack saying so in the same message. `wrangler deploy` replaces `vercel --prod` for platform games.

---

## 13. Watching a game in progress

1. **Who sees it:** anyone who opens a room's link mid-game without a seat, including players who left.
2. **What they see:** the game's **public view**, which is `view(g, null)`. That's what everyone at the table could see: the board, scores, whose turn it is, timers and revealed answers. Every secret is stripped. They see the same phase screens as the players, but with no action buttons and no private panels, and a strip that says "Watching · you'll join the next game".
3. **What they can't do:** look at one particular player's private screen. That would show them secrets they could say out loud.
4. **Joining:** spectators who have a profile are seated automatically when the room does Play Again or Play something else.
5. **Cost:** a few lines per game, because most `view` functions already build the public part first. The cross-game secrets test (11.2.1) also checks the public view.

---

## 14. Decisions (Jack, 2026-10-18)

1. **Hosting:** everything on Cloudflare, with the app and the rooms in one deploy.
2. **Address:** one domain with paths (`games.jackbrannen.com/wordbirds/CODE`).
3. **App framework:** plain React (Vite).
4. **50%+ reading screens:** count only the players who are here, so an away player never blocks a reading screen.
5. **"Stepped away" grace period:** 15 s.
6. **Joining mid-game:** late arrivals watch with the public view (section 13) and are seated for the next game.
7. **Second device:** the new device asks "Take over this seat?".
8. **Rollout order** after Word Birds: simplest first.
