// Exquisite Corpse: a blind drawing chain. Everyone starts a drawing and
// sets a fold line; each round you add to someone else's, seeing only the
// strip below the last artist's fold. Then each chain is revealed layer by
// layer, stitched at the folds.
//
// Ported from the live ec_* SQL (ec_start_game, ec_submit_drawing,
// ec_advance_reveal). Decisions applied (rebuild/AUDIT.md section 9): an
// optional drawing timer, a lobby setting that starts Off (item 17.6); the
// reveal is driven by the chain's owner, and by anyone once the owner has
// stepped away (17.6); the room can continue without someone, skipping
// their layers (19.7). Fixes: the server decides which chain you add to and
// checks the phase (AUDIT bugs 2 and 3), and the next player only ever
// receives the strip below the fold, never the whole drawing.
import { newChains, chainFor, lastEntry, adders, pending, add, nextRound, startReveal, presenter, current, allShown, lastChain, canPresent, advance, rounds, revealAt } from "../../worker/room/chains.js"

export const DRAW_GRACE_MS = 5000
const FOLD_MIN = 0.5
const FOLD_MAX = 0.9

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)

function startRound(g, ctx) {
  ctx.applyStaged()
  const secs = ctx.settings.drawSeconds
  if (secs > 0) ctx.timer.startMs("draw", secs * 1000 + DRAW_GRACE_MS)
}

function maybeNextRound(g, ctx) {
  if (pending(g.c, ctx).length) return
  if (nextRound(g.c)) { startRound(g, ctx); return }
  g.phase = "reveal"
  if (!startReveal(g.c, ctx.rng)) ctx.end()
}

// What one layer looks like in a view.
const layerView = l => ({ author: l.author, image: l.image, peek: l.peek })

export const formatTimer = s => (!s ? "Off" : s < 60 ? `${s}s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60}s` : `${s / 60} min`)

export default {
  id: "exquisitecorpse",
  name: "Exquisite Corpse",
  title: ["Exquisite", "Corpse"],
  tagline: "Cooperative blind drawing game",
  theme: {
    bg: "#1A3A5C", ink: "#FFFFFF",
    status: "#0E2438", statusInk: "#FFFFFF",
    dark: "#0E2438", onDark: "#FFFFFF", mid: "#1A3A5C", onMid: "#FFFFFF",
    wl: "#276994", onWl: "#FFFFFF", panel: "#224A72", onPanel: "#FFFFFF",
    input: "#276994", onInput: "#FFFFFF",
    accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
    notifBg: "#090F1A", onNotif: "#FFFFFF",
    nameInk: "#FBDF54", nameOnMid: "#FBDF54",
  },
  players: { min: 4, max: 12 },
  teams: "none",
  settings: {
    drawSeconds: { type: "choice", label: "Drawing timer", options: [0, 60, 90, 120, 180, 300], default: 0, midGame: true, format: formatTimer, note: "When it runs out, whatever you've drawn is sent." },
  },

  lobbyInfo(players, settings) {
    const n = players.filter(p => !p.left).length
    return `${n} drawings, ${n} layers each · ${settings.drawSeconds ? `${formatTimer(settings.drawSeconds)} a layer` : "No drawing timer"}`
  },

  setup({ players, settings, rng, timer }) {
    if (settings.drawSeconds > 0) timer.startMs("draw", settings.drawSeconds * 1000 + DRAW_GRACE_MS)
    return { phase: "drawing", c: newChains(rng, players) }
  },

  phases: {
    drawing: {
      waitingAmong: (g, ctx) => adders(g.c, ctx),
      waitingOn: (g, ctx) => pending(g.c, ctx),
      // Time's up: anyone whose layer never arrived is skipped this round.
      onTimer(g, ctx) {
        g.c.done = adders(g.c, ctx)
        maybeNextRound(g, ctx)
      },
    },
    reveal: {},
  },

  actions: {
    submitLayer: {
      phase: ["drawing"],
      // `round` is the round the phone was drawing for, so a layer sent
      // twice can't land in the next round too.
      run(g, ctx, { image, strip, fold, round }) {
        if (round !== g.c.round || g.c.done.includes(ctx.player)) throw ctx.error("Your layer is already in.")
        const lastRound = g.c.round + 1 >= rounds(g.c)
        const f = Number(fold)
        if (!lastRound && !(f >= FOLD_MIN && f <= FOLD_MAX)) throw ctx.error("Set your fold line first.")
        const prev = lastEntry(g.c, chainFor(g.c, ctx.player))
        add(g.c, ctx.player, {
          image: ctx.saveImage(image),
          strip: lastRound ? null : ctx.saveImage(strip),
          fold: lastRound ? null : f,
          peek: prev ? 1 - prev.fold : 0,
        })
        maybeNextRound(g, ctx)
      },
    },
    // `at` is the reveal the phone was showing, so a double tap can't skip a layer.
    showNext: {
      phase: ["reveal"],
      run(g, ctx, { at }) {
        if (!canPresent(g.c, ctx, ctx.player)) throw ctx.error("It's their drawing to show.")
        if (at !== revealAt(g.c)) return
        if (!advance(g.c)) ctx.end()
      },
    },
  },

  // While drawing you see only the strip below the last fold of the chain
  // you're adding to. In the reveal, the layers shown so far; at the end,
  // every chain.
  view(g, me) {
    const c = g.c
    const v = { phase: g.phase, round: c.round, rounds: rounds(c), done: c.done }
    if (g.phase === "drawing") {
      const owner = me ? chainFor(c, me) : null
      const prev = owner ? lastEntry(c, owner) : null
      v.mine = owner ? { owner, added: c.done.includes(me), peek: prev ? { strip: prev.strip, ratio: 1 - prev.fold } : null } : null
      return v
    }
    if (g.phase === "reveal") {
      v.ci = c.ci
      v.chains = c.order.length
      v.presenter = presenter(c)
      v.total = current(c).length
      v.layers = current(c).slice(0, c.step + 1).map(layerView)
      v.allShown = allShown(c)
      v.lastChain = lastChain(c)
      v.at = revealAt(c)
    }
    return v
  },

  // While drawing, no layer is seen whole, and a chain's last strip only
  // by whoever adds to it this round.
  secrets(g) {
    if (g.phase !== "drawing") return []
    const c = g.c
    const out = []
    for (const owner of c.seats) {
      const adder = c.seats.find(id => chainFor(c, id) === owner)
      c.chains[owner].forEach((l, i, all) => {
        out.push({ value: l.image, visibleTo: [] })
        if (l.strip) out.push({ value: l.strip, visibleTo: i === all.length - 1 ? [adder] : [] })
      })
    }
    return out
  },

  continueWithout() {
    return true
  },

  // Their layers are skipped; their own chain still goes on without them.
  onLeave(g, id, ctx) {
    if (g.phase === "drawing") maybeNextRound(g, ctx)
  },

  endGame(g) {
    const c = g.c
    return {
      coop: { title: "That's a wrap!", lines: ["This is your reminder to save your favorites."] },
      chains: c.order.map(owner => ({ owner, layers: c.chains[owner].map(layerView) })),
    }
  },
}
