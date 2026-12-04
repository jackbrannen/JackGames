// Mr. White: everyone gets the same secret word except Mr. White, who gets
// a similar one and isn't told. Players make true statements about their
// word out loud, discuss, and vote in person; the app tracks the flow.
//
// Ported from the live mw_* SQL and /api/mw-start. Decisions applied
// (rebuild/AUDIT.md section 9): a caught Mr. White gets one guess at the
// real word, which the group confirms (item 17.8); Mr. White wins at 2
// players left; continuing without someone reveals whether they were
// Mr. White, and if they were, the game ends (item 19.12). Words never reach
// a phone that shouldn't see them (AUDIT bug 1).
import PAIRS from "../../data/mrwhite-pairs.json"

export const REVEAL_MS = 3000

const stillIn = g => g.order.filter(id => !g.eliminated.includes(id) && !g.gone.includes(id))

function outcome(g, winner, how) {
  g.winner = winner
  g.how = how
}

export default {
  id: "mrwhite",
  name: "Mr. White",
  title: ["Mr.", "White"],
  tagline: "One player has a slightly different word. Find the impostor.",
  theme: {
    bg: "#2C2540", ink: "#FFFFFF",
    status: "#1F1829", statusInk: "#FFFFFF",
    dark: "#1F1829", onDark: "#FFFFFF", mid: "#251E33", onMid: "#FFFFFF",
    wl: "#464171", onWl: "#FFFFFF", panel: "#251E33", onPanel: "#FFFFFF",
    input: "#464171", onInput: "#FFFFFF",
    accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
    notifBg: "#15062A", onNotif: "#FFFFFF",
    nameInk: "#FBDF54", nameOnMid: "#FBDF54",
  },
  players: { min: 4, max: 12 },
  teams: "none",
  settings: {},

  // Claude picks the pair (worker only); offline, a known good pair.
  async prepare(env, helpers) {
    const { generatePair } = await import("./wordpair.js")
    return generatePair(env, helpers)
  },
  prepareOffline(rng) {
    const [correct, impostor] = PAIRS[Math.floor(rng() * PAIRS.length)]
    return { correct, impostor }
  },

  setup({ players, prepared, rng }) {
    const order = players.map(p => p.id)
    return {
      phase: "statements",
      round: 1,
      correct: prepared.correct,
      impostor: prepared.impostor,
      mrWhite: order[Math.floor(rng() * order.length)],
      order,
      eliminated: [],
      gone: [],
      lastOut: null,
      guess: null,
      winner: null,
    }
  },

  phases: {
    // Everyone still in makes a true statement out loud; 50%+ of them tap done.
    statements: {
      advance: "majority",
      gateEligible: g => stillIn(g),
      gateRefusal: "You've been eliminated, so you don't vote.",
      onAdvance(g) { g.phase = "discussion" },
    },
    // The room votes in person; whoever's voted out taps "I've been eliminated."
    discussion: {},
    // A shared pause before the verdict.
    revealing: {
      onTimer(g, ctx) {
        if (g.lastOut === g.mrWhite) { g.phase = "guess"; return }
        if (stillIn(g).length <= 2) { outcome(g, "mrwhite", "survived"); ctx.end(); return }
        g.phase = "reveal"
      },
    },
    // "{name} was NOT Mr. White." 50%+ of those still in start the next round.
    reveal: {
      advance: "majority",
      gateEligible: g => stillIn(g),
      gateRefusal: "You've been eliminated, so you don't vote.",
      onAdvance(g) {
        g.round++
        g.lastOut = null
        g.phase = "statements"
      },
    },
    // Mr. White was caught and gets one guess at the real word.
    guess: {
      waitingOn: g => [g.mrWhite],
      needs: g => [g.mrWhite],
    },
    // Everyone else decides whether the guess counts (Agree or No, 50%+).
    judge: {
      advance: "majority",
      gateEligible: g => g.order.filter(id => id !== g.mrWhite && !g.gone.includes(id)),
      gateRefusal: "The others decide whether your guess counts.",
      onAdvance(g, ctx) { outcome(g, "mrwhite", "guessed"); ctx.end() },
      onDecline(g, ctx) { outcome(g, "group", "caught"); ctx.end() },
    },
  },

  actions: {
    eliminateMe: {
      phase: ["discussion"],
      who: (g, id) => !g.eliminated.includes(id) || "You've already been eliminated.",
      run(g, ctx) {
        g.eliminated.push(ctx.player)
        g.lastOut = ctx.player
        g.phase = "revealing"
        ctx.timer.startMs("reveal", REVEAL_MS)
      },
    },
    guessWord: {
      phase: ["guess"],
      who: (g, id) => id === g.mrWhite || "Only Mr. White guesses.",
      run(g, ctx, { text }) {
        const t = String(text ?? "").trim().slice(0, 60)
        if (!t) throw ctx.error("Type your guess first.")
        g.guess = t
        g.phase = "judge"
      },
    },
  },

  // Each phone gets its own word. Who Mr. White is, and the other word,
  // stay on the server until the verdict or the end.
  view(g, me) {
    const caught = ["guess", "judge"].includes(g.phase) || g.winner
    const v = {
      phase: g.phase, round: g.round, eliminated: g.eliminated, gone: g.gone, stillIn: stillIn(g),
      lastOut: ["reveal", "guess", "judge"].includes(g.phase) || g.winner ? g.lastOut : null,
      myWord: me && g.order.includes(me) ? (me === g.mrWhite ? g.impostor : g.correct) : null,
      guess: g.guess,
      winner: g.winner,
      how: g.how,
    }
    if (caught) v.mrWhite = g.mrWhite
    if (g.phase === "judge" || g.winner) { v.correct = g.correct; v.impostor = g.impostor }
    return v
  },

  secrets(g) {
    if (g.winner || g.phase === "judge") return []
    return [
      { value: g.correct, visibleTo: g.order.filter(id => id !== g.mrWhite) },
      { value: g.impostor, visibleTo: [g.mrWhite] },
    ]
  },

  continueWithout() {
    return true
  },

  // Continuing without someone reveals whether they were Mr. White. If they
  // were, the game ends; if not, they're out like an eliminated player.
  onLeave(g, id, ctx) {
    g.gone.push(id)
    const name = ctx.players.find(p => p.id === id)?.name ?? "They"
    if (id === g.mrWhite) {
      ctx.notify(`${name} was Mr. White.`)
      outcome(g, "group", "left")
      ctx.end()
      return
    }
    ctx.notify(`${name} was not Mr. White.`)
    if (stillIn(g).length <= 2) { outcome(g, "mrwhite", "survived"); ctx.end() }
  },

  // Mr. White draws its own end screen (screens/End.jsx).
  endGame(g) {
    return { custom: true, winner: g.winner }
  },
}
