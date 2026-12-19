// Faker: everyone writes a hot take at once. Each round takes the next one
// (no names), everyone votes Agree or Disagree, then the game secretly picks
// one faker, who has to argue the side they didn't vote for. Everyone
// argues out loud, and everyone but the faker votes on who it is (the faker
// taps Okay instead). Individual scores.
//
// Replaced Nominations on 2026-12-19, keeping its colors. Like every game:
// nobody joins mid-game (they watch), and someone who leaves is skipped from
// then on: their take is tossed, and a round they're the faker in ends
// without points.

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
const other = side => (side === "agree" ? "disagree" : "agree")
const round = g => g.rounds[g.ri]

// The next round from the next banked take, skipping any tossed. No take
// left ends the game.
function nextRound(g, ctx) {
  while (g.queue.length && !g.takes[g.queue[0]]) g.queue.shift()
  if (!g.queue.length) { g.phase = "over"; ctx.end(); return }
  const author = g.queue.shift()
  g.rounds.push({ author, text: g.takes[author], sides: {}, faker: null, accuse: {}, okay: false, points: {}, done: false })
  g.ri = g.rounds.length - 1
  g.phase = "voting"
}

// Everyone has picked a side: choose the faker (anyone, the author too).
function maybeAssign(g, ctx) {
  const r = round(g)
  const ids = active(ctx)
  if (!ids.length || !ids.every(id => r.sides[id])) return
  r.faker = ids[Math.floor(ctx.rng() * ids.length)]
  g.phase = "arguing"
}

// Who argues what: your own vote, except the faker argues the other side.
export const stanceOf = (r, id) => (id === r.faker ? other(r.sides[id]) : r.sides[id])

// Done arguing: a vote for who the faker is, or, for the faker (who doesn't
// vote), Okay. The waiting list counts both the same, so it never gives the
// faker away.
const settled = (r, id) => (id === r.faker ? !!r.okay : !!r.accuse[id])

// Every faker vote is in, and the faker's Okay: score it and reveal.
function maybeReveal(g, ctx) {
  const r = round(g)
  const ids = active(ctx)
  if (!ids.every(id => settled(r, id))) return
  let fooled = 0
  for (const id of ids) {
    if (id === r.faker) continue
    if (r.accuse[id] === r.faker) r.points[id] = 1
    else fooled++
  }
  if (fooled) r.points[r.faker] = fooled
  for (const [id, n] of Object.entries(r.points)) g.scores[id] = (g.scores[id] ?? 0) + n
  r.done = true
  g.phase = "reveal"
}

export default {
  id: "faker",
  name: "Faker",
  title: ["Faker"],
  tagline: "Argue your side and spot the faker",
  theme: {
    // Nominations' red carpet, kept when Faker replaced it.
    bg: "#B3263A", ink: "#FFFFFF",
    status: "#6E1322", statusInk: "#FFFFFF",
    dark: "#6E1322", onDark: "#FFFFFF", mid: "#84182A", onMid: "#FFFFFF",
    wl: "#C23A4D", onWl: "#FFFFFF", panel: "#9C1F31", onPanel: "#FFFFFF",
    input: "#9C1F31", onInput: "#FFFFFF",
    accent: "#F2C14E", onAccent: "#000000", btn: "#F2C14E", btnText: "#2A1E05",
    notifBg: "#4A0D17", onNotif: "#FFFFFF",
    nameInk: "#F2C14E", nameOnMid: "#F2C14E",
  },
  players: { min: 4, max: null },
  teams: "none",
  settings: {},

  lobbyInfo(players) {
    return players.length ? `${players.length} rounds, one per hot take` : "One round per hot take"
  },

  setup({ players, rng }) {
    return {
      phase: "writing",
      takes: {},
      queue: shuffle(rng, players.map(p => p.id)),
      rounds: [],
      ri: 0,
      scores: Object.fromEntries(players.map(p => [p.id, 0])),
    }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.takes[id]),
    },
    voting: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !round(g).sides[id]),
    },
    arguing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !settled(round(g), id)),
      needs: g => [round(g).faker],
    },
    reveal: {
      advance: "majority",
      onAdvance(g, ctx) { nextRound(g, ctx) },
    },
  },

  actions: {
    submitTake: {
      phase: ["writing"],
      run(g, ctx, { text }) {
        const t = String(text ?? "").trim().slice(0, 140)
        if (!t) throw ctx.error("Write a hot take first.")
        if (g.takes[ctx.player]) throw ctx.error("Yours is already in.")
        g.takes[ctx.player] = t
        if (active(ctx).every(id => g.takes[id])) nextRound(g, ctx)
      },
    },
    side: {
      phase: ["voting"],
      run(g, ctx, { side }) {
        if (side !== "agree" && side !== "disagree") throw ctx.error("Pick Agree or Disagree.")
        const r = round(g)
        if (r.sides[ctx.player]) throw ctx.error("Your vote is in.")
        r.sides[ctx.player] = side
        maybeAssign(g, ctx)
      },
    },
    accuse: {
      phase: ["arguing"],
      run(g, ctx, { target }) {
        const r = round(g)
        if (ctx.player === r.faker) throw ctx.error("The faker doesn't vote.")
        if (target === ctx.player) throw ctx.error("Pick someone other than yourself.")
        if (!active(ctx).includes(target)) throw ctx.error("They're not in this game.")
        if (r.accuse[ctx.player]) throw ctx.error("Your vote is in.")
        r.accuse[ctx.player] = target
        maybeReveal(g, ctx)
      },
    },
    // The faker's button in place of a vote.
    okay: {
      phase: ["arguing"],
      run(g, ctx) {
        const r = round(g)
        if (ctx.player !== r.faker) throw ctx.error("Vote for who you think the faker is.")
        r.okay = true
        maybeReveal(g, ctx)
      },
    },
    // End game from the reveal: asks every phone first.
    endEarly: {
      phase: ["reveal"],
      confirmable: true,
      run(g, ctx) {
        g.phase = "over"
        ctx.end()
      },
    },
  },

  // Your own take while writing; in a round, the take without its author,
  // your own side and stance (only the faker learns they're the faker), and
  // who has picked a side. Everything comes out at the reveal.
  view(g, me) {
    const v = { phase: g.phase, scores: g.scores, ri: g.ri, total: g.rounds.length + g.queue.filter(id => g.takes[id]).length, written: Object.keys(g.takes) }
    if (g.phase === "writing") v.myTake = me ? g.takes[me] ?? null : null
    const r = round(g)
    if (r && g.phase !== "writing") {
      v.round = { text: r.text, sided: Object.keys(r.sides), mySide: me ? r.sides[me] ?? null : null }
      if (g.phase === "arguing" && me && r.sides[me]) {
        v.round.myStance = stanceOf(r, me)
        v.round.faker = me === r.faker
        v.round.myAccuse = r.accuse[me] ?? null
        if (me === r.faker) v.round.okay = !!r.okay
      }
      if (g.phase === "reveal") v.round = { ...v.round, ...r }
    }
    v.history = g.rounds.filter(x => x.done)
    return v
  },

  secrets(g) {
    const out = []
    if (g.phase === "writing") for (const [id, value] of Object.entries(g.takes)) out.push({ value, visibleTo: [id] })
    return out
  },

  continueWithout() {
    return true
  },

  // Skipped from then on: their take is tossed, and the game stops waiting
  // for their votes. If they were this round's faker, the round ends
  // without points and the next take comes up.
  onLeave(g, id, ctx) {
    if (g.phase === "writing") {
      delete g.takes[id]
      if (active(ctx).length && active(ctx).every(x => g.takes[x])) nextRound(g, ctx)
      return
    }
    delete g.takes[id]
    const r = round(g)
    if (!r) return
    if (g.phase === "voting") {
      delete r.sides[id]
      maybeAssign(g, ctx)
    } else if (g.phase === "arguing") {
      if (r.faker === id) { r.skipped = true; nextRound(g, ctx); return }
      // A vote for them no longer counts: that voter picks again.
      delete r.accuse[id]
      for (const [voter, target] of Object.entries(r.accuse)) if (target === id) delete r.accuse[voter]
      maybeReveal(g, ctx)
    }
  },

  endGame(g) {
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score })) }
  },
}
