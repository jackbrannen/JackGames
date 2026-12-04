// Telestrations: telephone with drawing. Everyone writes a sentence; it
// passes on and the next player draws it, the next writes what the drawing
// shows, and so on round the room. Then each chain is revealed step by step.
//
// Ported from the live tel_* SQL (tel_start_game, tel_submit_step,
// tel_advance_reveal); structurally a twin of Exquisite Corpse, sharing
// worker/room/chains.js. Decisions applied (rebuild/AUDIT.md section 9): at
// least 4 players (item 2); a normal step timer, a lobby setting, with the
// standard pause instead of the fixed 120 s (4.2); the reveal is driven by
// the chain's owner, and by anyone once the owner has stepped away (17.6);
// the room can continue without someone, and the next player does the
// step they missed, so each chain still alternates (19.20). A step whose
// time ran out with nothing in it is skipped the same way. As in the old
// game, Random ideas sometimes offers another player's first name.
import { newChains, chainFor, lastEntry, adders, pending, add, nextRound, startReveal, presenter, current, allShown, lastChain, canPresent, advance, rounds, revealAt } from "../../worker/room/chains.js"

export const STEP_GRACE_MS = 5000

// What this chain needs next: a sentence to start it or to say what the
// last drawing shows, or a drawing of the last sentence.
const nextType = (c, owner) => (lastEntry(c, owner)?.type === "text" ? "drawing" : "text")

function startRound(g, ctx) {
  ctx.applyStaged()
  const secs = ctx.settings.stepSeconds
  if (secs > 0) ctx.timer.startMs("step", secs * 1000 + STEP_GRACE_MS)
}

function maybeNextRound(g, ctx) {
  if (pending(g.c, ctx).length) return
  if (nextRound(g.c)) { startRound(g, ctx); return }
  g.phase = "reveal"
  if (!startReveal(g.c, ctx.rng)) ctx.end()
}

function addStep(g, ctx, type, round, entry) {
  const c = g.c
  if (round !== c.round || c.done.includes(ctx.player)) throw ctx.error("Your step is already in.")
  if (nextType(c, chainFor(c, ctx.player)) !== type) throw ctx.error(type === "text" ? "This step is a drawing." : "This step is a sentence.")
  add(c, ctx.player, { type, ...entry })
  maybeNextRound(g, ctx)
}

const entryView = e => ({ type: e.type, author: e.author, text: e.text ?? null, image: e.image ?? null })

export const formatTimer = s => (!s ? "Off" : s < 60 ? `${s}s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60}s` : `${s / 60} min`)

export default {
  id: "telestrations",
  name: "Telestrations",
  title: ["Telestrations"],
  tagline: "Write a sentence, draw it, then write a sentence, then a drawing…",
  theme: {
    // Sketchbook: paper with red-pencil buttons (picked 2026-11-01).
    bg: "#EDE6D8", ink: "#1E1B2E",
    status: "#1E1B2E", statusInk: "#FFFFFF",
    dark: "#1E1B2E", onDark: "#FFFFFF", mid: "#3A3650", onMid: "#FFFFFF",
    wl: "#5A5570", onWl: "#FFFFFF", panel: "#DFD5C2", onPanel: "#1E1B2E",
    input: "#FFFFFF", onInput: "#1E1B2E",
    accent: "#CD4857", onAccent: "#000000", btn: "#CD4857", btnText: "#FFFFFF",
    notifBg: "#1E1B2E", onNotif: "#FFFFFF",
    nameInk: "#C2303F", nameOnMid: "#DFD5C2",
  },
  players: { min: 4, max: 12 },
  teams: "none",
  settings: {
    stepSeconds: { type: "choice", label: "Step timer", options: [0, 60, 90, 120, 180, 300], default: 120, midGame: true, format: formatTimer, note: "For each sentence and drawing. When it runs out, whatever you've done is sent." },
  },

  lobbyInfo(players, settings) {
    const n = players.filter(p => !p.left).length
    return `${n} chains, ${n} steps each · ${settings.stepSeconds ? `${formatTimer(settings.stepSeconds)} a step` : "No step timer"}`
  },

  setup({ players, settings, rng, timer }) {
    if (settings.stepSeconds > 0) timer.startMs("step", settings.stepSeconds * 1000 + STEP_GRACE_MS)
    return { phase: "playing", c: newChains(rng, players) }
  },

  phases: {
    playing: {
      waitingAmong: (g, ctx) => adders(g.c, ctx),
      waitingOn: (g, ctx) => pending(g.c, ctx),
      // Time's up: anyone whose step never arrived is skipped this round,
      // and the next player on that chain does their step instead.
      onTimer(g, ctx) {
        g.c.done = adders(g.c, ctx)
        maybeNextRound(g, ctx)
      },
    },
    reveal: {},
  },

  actions: {
    submitText: {
      phase: ["playing"],
      run(g, ctx, { text, round }) {
        const t = String(text ?? "").trim().slice(0, 150)
        if (!t) throw ctx.error("Write something first.")
        addStep(g, ctx, "text", round, { text: t })
      },
    },
    submitDrawing: {
      phase: ["playing"],
      run(g, ctx, { image, round }) {
        if (round !== g.c.round || g.c.done.includes(ctx.player)) throw ctx.error("Your step is already in.")
        addStep(g, ctx, "drawing", round, { image: ctx.saveImage(image) })
      },
    },
    // `at` is the reveal the phone was showing, so a double tap can't skip a step.
    showNext: {
      phase: ["reveal"],
      run(g, ctx, { at }) {
        if (!canPresent(g.c, ctx, ctx.player)) throw ctx.error("It's their telestration to show.")
        if (at !== revealAt(g.c)) return
        if (!advance(g.c)) ctx.end()
      },
    },
  },

  // While playing you see only the last step of the chain you're adding to.
  // In the reveal, the steps shown so far; at the end, every chain.
  view(g, me) {
    const c = g.c
    const v = { phase: g.phase, round: c.round, rounds: rounds(c), done: c.done }
    if (g.phase === "playing") {
      const owner = me ? chainFor(c, me) : null
      const prev = owner ? lastEntry(c, owner) : null
      v.mine = owner ? { owner, added: c.done.includes(me), type: nextType(c, owner), prev: prev ? entryView(prev) : null } : null
      return v
    }
    if (g.phase === "reveal") {
      Object.assign(v, {
        ci: c.ci, chains: c.order.length, presenter: presenter(c), total: current(c).length,
        steps: current(c).slice(0, c.step + 1).map(entryView), allShown: allShown(c), lastChain: lastChain(c), at: revealAt(c),
      })
    }
    return v
  },

  // While playing, a step is seen only by whoever adds the next one.
  secrets(g) {
    if (g.phase !== "playing") return []
    const c = g.c
    const out = []
    for (const owner of c.seats) {
      const adder = c.seats.find(id => chainFor(c, id) === owner)
      c.chains[owner].forEach((e, i, all) => {
        out.push({ value: e.text ?? e.image, visibleTo: i === all.length - 1 ? [adder, e.author] : [e.author] })
      })
    }
    return out
  },

  // Random ideas sometimes offers another player's first name.
  ideaExtras(players, me) {
    return players.filter(p => !p.left && p.id !== me).map(p => p.firstName || p.name)
  },

  continueWithout() {
    return true
  },

  onLeave(g, id, ctx) {
    if (g.phase === "playing") maybeNextRound(g, ctx)
  },

  endGame(g) {
    const c = g.c
    return {
      coop: { title: "That's a wrap!", lines: ["This is your reminder to save your favorites."] },
      chains: c.order.map(owner => ({ owner, steps: c.chains[owner].map(entryView) })),
    }
  },
}
