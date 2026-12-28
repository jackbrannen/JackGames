// Reverse Charades, Boys against Girls: Fishbowl's sibling. Everyone writes
// clues in the lobby. On each turn one guesser faces their own side, which
// acts the clue out in the chosen Game style, while one teammate (the
// controller, picked at random each turn) holds the clue and taps Correct
// or Skip. Sides alternate. The Rounds setting (1 to 4) is how many passes
// through the bowl: each time it empties, every clue goes back in and the
// turn carries on; after the last, the game ends. Most points wins.
//
// Ported from the live rc_* SQL (rc_start_game, rc_start_turn, rc_correct,
// rc_skip, rc_end_turn). Decisions applied (rebuild/AUDIT.md section 9):
// only the playing side pauses, anyone resumes (SPEC 9.4.2); the server ends
// a turn when time runs out (AUDIT bug 1); the room can continue without
// someone, who is skipped as guesser or controller (item 19.15); the
// controller stays random and the bowl is played once (Jack, 2026-10-25).
// The clue only reaches the playing side (minus the guesser). The clue step
// is worker/room/clueBowl.js.
import { clueLobbySetup, clueLobbyReset, clueLobbyView, clueStartCheck, clueLobbyLeave, clueLobbyActions, bowlFrom } from "../../worker/room/clueBowl.js"
import { READY_SETTING } from "../../worker/room/lobbyRules.js"

export const SIDES = ["boys", "girls"]
export const SIDE_NAME = { boys: "Boys", girls: "Girls" }
export const STYLES = {
  catchphrase: { name: "Catchphrase", about: "Teammates can say anything except the clue." },
  body_cues: { name: "Body cues", about: "Teammates tell the guesser what to do with their body until they figure it out." },
  chain_reaction: { name: "Chain reaction", about: "Teammates take turns saying one word at a time to build whole sentences." },
}
const other = t => (t === "boys" ? "girls" : "boys")

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left)
const members = (ctx, team) => active(ctx).filter(p => p.team === team).map(p => p.id)
const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
const inBowl = g => g.clues.filter(c => !c.done)

function drawClue(g, ctx, not = null) {
  const left = inBowl(g).filter(c => c.id !== not)
  g.clue = left.length ? left[Math.floor(ctx.rng() * left.length)].id : null
}

// A turn for `team`: its next guesser in join order, a random controller.
function setTurn(g, ctx, team) {
  g.team = team
  const order = g.order[team]
  g.guesser = order[g.idx[team] % order.length]
  g.idx[team]++
  g.turns[team]++
  pickController(g, ctx)
  drawClue(g, ctx)
  g.got = 0
  g.skips = 0
  g.phase = "start"
}

function pickController(g, ctx) {
  const mates = g.order[g.team].filter(id => id !== g.guesser)
  g.controller = mates[Math.floor(ctx.rng() * mates.length)]
}

function finish(g, ctx) {
  g.done = true
  ctx.end()
}

// The bowl is empty: with rounds to go, every clue goes back in and the
// turn carries on; otherwise the game is over. Returns false when it ended.
function refill(g, ctx) {
  if (g.round >= ctx.settings.rounds) return false
  g.round++
  for (const c of g.clues) c.done = false
  drawClue(g, ctx)
  ctx.notify(`Round ${g.round}: every clue is back in the bowl.`)
  return true
}

// Each round's points per side, for the end screen.
function tally(g, round, team, n) {
  const t = ((g.tally ??= {})[round] ??= {})
  t[team] = (t[team] ?? 0) + n
}

function endTurn(g, ctx) {
  ctx.timer.cancel("turn")
  g.last = { team: g.team, got: g.got, skips: g.skips }
  if (!inBowl(g).length && !refill(g, ctx)) { finish(g, ctx); return }
  setTurn(g, ctx, other(g.team))
}

const onSide = (g, ctx, id) => teamOf(ctx, id) === g.team

export default {
  id: "reversecharades",
  name: "Reverse Charades",
  title: ["Reverse", "Charades"],
  tagline: "The team gives clues, one person guesses",
  theme: {
    // Dusty rose with cream buttons (picked 2026-11-01); cream accent (2026-11-15).
    bg: "#A8565A", ink: "#FFFFFF",
    status: "#7A3A40", statusInk: "#FFFFFF",
    dark: "#7A3A40", onDark: "#FFFFFF", mid: "#964C51", onMid: "#FFFFFF",
    wl: "#AA6263", onWl: "#FFFFFF", panel: "#964C51", onPanel: "#FFFFFF",
    input: "#AA6263", onInput: "#FFFFFF",
    accent: "#F3E3D3", onAccent: "#4A1F28", btn: "#F3E3D3", btnText: "#4A1F28",
    notifBg: "#4A1F28", onNotif: "#FFFFFF",
    nameInk: "#F3E3D3", nameOnMid: "#F3E3D3",
    good: "#22C55E", skip: "#4A1F28",
  },
  players: { min: 4, max: null },
  teams: "boysGirls",
  teamMin: 2,
  settings: {
    style: { type: "choice", label: "Game style", options: Object.keys(STYLES), default: "catchphrase", format: k => STYLES[k].name },
    rounds: { type: "choice", label: "Rounds", options: [1, 2, 3, 4], default: 1, format: n => `${n} pass${n === 1 ? "" : "es"} through the bowl` },
    turnSeconds: { type: "choice", label: "Turn length", options: [30, 45, 60, 75, 90], default: 45, midGame: true, next: "turn", format: s => `${s}s` },
    skipLimit: { type: "choice", label: "Skip limit", options: [0, 1, 2, 3, 4, 5], default: 1, format: n => (n ? `${n} per turn` : "Unlimited") },
    skipPenalty: { type: "choice", label: "Skip penalty", options: [0, -1], default: 0, format: n => (n ? "−1 point" : "None") },
    minClues: { type: "choice", label: "Min clues per player", options: [1, 2, 3, 4, 5, 6, 7, 8], default: 4 },
    maxClues: { type: "choice", label: "Max clues per player", options: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], default: 6, format: n => (n ? n : "Unlimited") },
    readyShare: { ...READY_SETTING, midGame: false, note: "The game can start once this many have added their clues and tapped I'm ready. Anyone still writing plays too, with the clues they've added so far." },
  },

  lobbyInfo(players, settings) {
    return `${STYLES[settings.style].name} · ${settings.rounds} round${settings.rounds === 1 ? "" : "s"} · ${settings.turnSeconds}s turns`
  },

  lobbySetup: clueLobbySetup,
  lobbyReset: clueLobbyReset,
  lobbyView: clueLobbyView,
  startCheck: clueStartCheck,
  onLobbyLeave: clueLobbyLeave,

  setup({ players, rng, lobby }) {
    const order = {}
    for (const t of SIDES) order[t] = players.filter(p => p.team === t).map(p => p.id)
    const g = {
      phase: "start", clues: shuffle(rng, bowlFrom(lobby, players)).map(c => ({ ...c, done: false })),
      order, idx: { boys: 0, girls: 0 }, turns: { boys: 0, girls: 0 }, scores: { boys: 0, girls: 0 },
      team: "boys", guesser: null, controller: null, clue: null, got: 0, skips: 0, last: null, turnN: 0, round: 1,
    }
    setTurn(g, { rng }, "boys")
    return g
  },

  phases: {
    start: {
      waitingOn: g => [g.guesser],
      needs: g => [g.guesser],
    },
    playing: {
      waitingOn: g => [g.controller],
      onTimer(g, ctx) {
        ctx.notify("Time's up!")
        endTurn(g, ctx)
      },
    },
  },

  actions: {
    ...clueLobbyActions,
    startTurn: {
      phase: ["start"],
      who: (g, id) => g.guesser === id || "The guesser starts the turn.",
      run(g, ctx) {
        ctx.applyStaged()
        g.phase = "playing"
        g.turnN++
        ctx.timer.start("turn", ctx.settings.turnSeconds)
      },
    },
    correct: {
      phase: ["playing"],
      who: (g, id) => g.controller === id || "Only the controller marks clues.",
      run(g, ctx, { clue }) {
        if (clue !== g.clue) return
        const c = g.clues.find(x => x.id === clue)
        c.done = true
        c.got = g.team
        g.scores[g.team]++
        tally(g, g.round ?? 1, g.team, 1)
        g.got++
        drawClue(g, ctx)
        if (!g.clue && !refill(g, ctx)) {
          ctx.timer.cancel("turn")
          g.last = { team: g.team, got: g.got, skips: g.skips }
          finish(g, ctx)
        }
      },
    },
    skip: {
      phase: ["playing"],
      who: (g, id) => g.controller === id || "Only the controller marks clues.",
      run(g, ctx, { clue }) {
        if (clue !== g.clue) return
        const limit = ctx.settings.skipLimit
        if (limit > 0 && g.skips >= limit) throw ctx.error(`You've used your ${limit === 1 ? "skip" : `${limit} skips`} this turn.`)
        if (inBowl(g).length <= 1) throw ctx.error("It's the last clue. No skipping!")
        g.skips++
        const before = g.scores[g.team]
        g.scores[g.team] = Math.max(0, g.scores[g.team] + ctx.settings.skipPenalty)
        tally(g, g.round ?? 1, g.team, g.scores[g.team] - before)
        drawClue(g, ctx, clue)
      },
    },
    endEarly: {
      phase: ["playing"],
      run(g, ctx) {
        if (!onSide(g, ctx, ctx.player)) throw ctx.error("Only the playing side can end the turn.")
        endTurn(g, ctx)
      },
    },
    adjustScore: {
      roomPhase: ["playing", "ended"],
      whilePaused: true,
      run(g, ctx, { team, delta }) {
        if (!SIDES.includes(team)) throw ctx.error("Unknown side.")
        if (delta !== 1 && delta !== -1) throw ctx.error("Scores change by 1 at a time.")
        g.scores[team] += delta
      },
    },
  },

  canPause(g, id) {
    return g.order[g.team].includes(id) || "Only the playing side can pause."
  },

  // The clue goes to the playing side, except the guesser.
  view(g, me) {
    const sees = me && g.order[g.team].includes(me) && me !== g.guesser && g.phase === "playing"
    return {
      phase: g.phase, team: g.team, guesser: g.guesser, controller: g.controller, scores: g.scores,
      turns: g.turns, left: inBowl(g).length, got: g.got, skips: g.skips, last: g.last, turnN: g.turnN, round: g.round ?? 1, tally: g.tally ?? {},
      side: g.order[g.team],
      clue: sees && g.clue ? { id: g.clue, text: g.clues.find(c => c.id === g.clue).text } : null,
      clues: g.done ? g.clues.map(c => ({ text: c.text, by: c.by, got: c.got ?? null })) : null,
    }
  },

  secrets(g) {
    return g.clues.map(c => ({ value: c.text, visibleTo: [] }))
  },

  continueWithout(g, id, ctx) {
    const team = teamOf(ctx, id)
    return members(ctx, team).filter(x => x !== id).length >= 2
  },

  // Skipped as guesser (the turn passes to the other side) or controller
  // (a teammate takes over).
  onLeave(g, id, ctx) {
    for (const t of SIDES) {
      const i = g.order[t].indexOf(id)
      if (i === -1) continue
      const pos = g.idx[t] % g.order[t].length
      g.order[t].splice(i, 1)
      const n = g.order[t].length
      g.idx[t] = n ? (i < pos ? pos - 1 : pos % n) : 0
    }
    if (g.guesser === id) {
      g.turns[g.team]--
      ctx.notify("Their turn is skipped.")
      ctx.timer.cancel("turn")
      setTurn(g, ctx, other(g.team))
    } else if (g.controller === id) {
      pickController(g, ctx)
      ctx.notify(`${ctx.players.find(p => p.id === g.controller)?.name} has the controls now.`)
    }
  },

  endGame(g) {
    return { teams: g.scores }
  },
}
