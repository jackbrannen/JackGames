// Fishbowl, Boys against Girls. Everyone writes clues in the lobby; they all
// go in the bowl. Sides take turns sending one player up: they draw clues
// one at a time and get their side to guess as many as they can before the
// clock runs out. When the bowl empties, the round ends and every clue goes
// back in for the next round (describe it, one word, act it out). If the
// bowl empties with 3 seconds or more left, the same player carries on into
// the next round with what's left of their clock. Most points wins.
//
// Ported from the live Fishbowl SQL (start_game_if_locked, start_turn,
// score_correct, skip_clue, end_turn, pause_for_new_round, end_round,
// pass_turn, fishbowl_choose_next_player, fishbowl_pick_active_clue).
// Decisions applied (rebuild/AUDIT.md section 9): only the player whose turn
// it is pauses, anyone resumes (SPEC 9.4.2); the server ends a turn when
// time runs out, so a closed phone can't stall the game (AUDIT bug 1); the
// room can continue without someone, who is skipped in turn order while
// their clues stay in the bowl (item 19.9). The clue on the card only
// reaches the clue-giver's phone (AUDIT bug 2). The round's rule stays in
// How to Play (Jack, 2026-10-25). The clue step is worker/room/clueBowl.js.
import { clueLobbySetup, clueLobbyReset, clueLobbyView, clueStartCheck, clueLobbyLeave, clueLobbyActions, bowlFrom } from "../../worker/room/clueBowl.js"
import { READY_SETTING } from "../../worker/room/lobbyRules.js"

export const SIDES = ["boys", "girls"]
export const SIDE_NAME = { boys: "Boys", girls: "Girls" }
const other = t => (t === "boys" ? "girls" : "boys")
const CARRY_MIN_MS = 3000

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
const inBowl = g => g.clues.filter(c => !c.used)

// Each side's players in join order (onLeave takes out anyone who leaves).
const lineup = (g, team) => g.order[team]

function pick(g, team) {
  const ids = lineup(g, team)
  if (!ids.length) return null
  const id = ids[g.idx[team] % ids.length]
  g.idx[team]++
  return id
}

// The next 3 players after this turn, alternating sides.
export function upNext(g) {
  const idx = { ...g.idx }
  const out = []
  let team = other(g.turnTeam)
  for (let i = 0; i < 3; i++) {
    const ids = lineup(g, team)
    if (ids.length) out.push(ids[idx[team]++ % ids.length])
    team = other(team)
  }
  return out
}

// A random clue still in the bowl, avoiding ones skipped this turn if it can.
function draw(g, ctx) {
  const left = inBowl(g)
  const fresh = left.filter(c => !g.skipped.includes(c.id))
  const from = fresh.length ? fresh : left
  g.active = from.length ? from[Math.floor(ctx.rng() * from.length)].id : null
}

function nextTurn(g, ctx) {
  g.turnTeam = other(g.turnTeam)
  g.turnPlayer = pick(g, g.turnTeam)
  g.bank = null
  toReady(g)
}

function toReady(g) {
  g.phase = "ready"
  g.active = null
  g.skipped = []
  g.skips = 0
}

// The bowl is empty: everything goes back in for the next round, or the
// game ends after the last one.
function nextRound(g, ctx) {
  if (g.round >= ctx.settings.rounds) { finish(g, ctx); return false }
  g.round++
  g.roundStart = true
  for (const c of g.clues) c.used = false
  return true
}

// Each round's points per side, for the end screen.
function tally(g, round, team, n) {
  const t = ((g.tally ??= {})[round] ??= {})
  t[team] = (t[team] ?? 0) + n
}

function finish(g, ctx) {
  g.done = true
  ctx.end()
}

function endTurn(g, ctx) {
  ctx.timer.cancel("turn")
  nextTurn(g, ctx)
}

const turnOnly = (g, id) => g.turnPlayer === id || "It's not your turn."

export default {
  id: "fishbowl",
  name: "Fishbowl",
  title: ["Fishbowl"],
  tagline: "Teams guess clues from a bowl",
  theme: {
    // Aqua water with goldfish-orange buttons (picked 2026-11-01).
    bg: "#6CCBD6", ink: "#0E3440",
    status: "#12505A", statusInk: "#FFFFFF",
    dark: "#12505A", onDark: "#FFFFFF", mid: "#1A6570", onMid: "#FFFFFF",
    wl: "#28808C", onWl: "#FFFFFF", panel: "#A3E0E6", onPanel: "#0E3440",
    input: "#C8EEF2", onInput: "#0E3440",
    accent: "#F66D3B", onAccent: "#000000", btn: "#F66D3B", btnText: "#0E3440",
    notifBg: "#0B3A42", onNotif: "#FFFFFF",
    nameInk: "#B5400F", nameOnMid: "#A3E0E6",
    good: "#1F8A4C", skip: "#12505A",
  },
  players: { min: 4, max: null },
  teams: "boysGirls",
  teamMin: 2,
  settings: {
    rounds: { type: "choice", label: "Rounds", options: [1, 2, 3, 4], default: 3, midGame: true, next: "turn" },
    turnSeconds: { type: "choice", label: "Turn length", options: [30, 45, 60, 75, 90], default: 45, midGame: true, next: "turn", format: s => `${s}s` },
    skipLimit: { type: "choice", label: "Skip limit", options: [0, 1, 2, 3, 4, 5], default: 1, format: n => (n ? `${n} per turn` : "Unlimited") },
    skipPenalty: { type: "choice", label: "Skip penalty", options: [0, -1], default: 0, format: n => (n ? "−1 point" : "None") },
    minClues: { type: "choice", label: "Min clues per player", options: [1, 2, 3, 4, 5, 6, 7, 8], default: 3 },
    maxClues: { type: "choice", label: "Max clues per player", options: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], default: 6, format: n => (n ? n : "Unlimited") },
    readyShare: { ...READY_SETTING, midGame: false, note: "The game can start once this many have added their clues and tapped I'm ready. Anyone still writing plays too, with the clues they've added so far." },
    firstTeam: { type: "choice", label: "First turn", options: ["girls", "boys"], default: "girls", format: t => SIDE_NAME[t] },
  },

  lobbyInfo(players, settings) {
    return `${settings.rounds} round${settings.rounds === 1 ? "" : "s"} · ${settings.turnSeconds}s turns`
  },

  lobbySetup: clueLobbySetup,
  lobbyReset: clueLobbyReset,
  lobbyView: clueLobbyView,
  startCheck: clueStartCheck,
  onLobbyLeave: clueLobbyLeave,

  setup({ players, settings, rng, lobby }) {
    const order = {}
    for (const t of SIDES) order[t] = players.filter(p => p.team === t).map(p => p.id)
    const g = {
      phase: "ready", round: 1, roundStart: true,
      clues: shuffle(rng, bowlFrom(lobby, players)).map(c => ({ ...c, used: false, round: null })),
      order, idx: { boys: 0, girls: 0 }, turnTeam: settings.firstTeam, turnPlayer: null,
      scores: { boys: 0, girls: 0 }, active: null, skipped: [], skips: 0, bank: null, turnN: 0, lastTurn: null, tally: {},
    }
    g.turnPlayer = pick(g, g.turnTeam)
    return g
  },

  phases: {
    ready: {
      waitingOn: g => [g.turnPlayer],
      needs: g => [g.turnPlayer],
    },
    turn: {
      waitingOn: g => [g.turnPlayer],
      onTimer(g, ctx) {
        ctx.notify("Time's up!")
        nextTurn(g, ctx)
      },
    },
  },

  actions: {
    ...clueLobbyActions,
    // Start (or carry on) your turn. A fresh turn picks up a new turn length.
    startTurn: {
      phase: ["ready"],
      who: turnOnly,
      run(g, ctx) {
        let ms = g.bank
        if (ms == null) {
          ctx.applyStaged()
          ms = ctx.settings.turnSeconds * 1000
        }
        if (g.round > ctx.settings.rounds) { finish(g, ctx); return }
        g.bank = null
        g.roundStart = false
        g.phase = "turn"
        g.turnN++
        g.skipped = []
        g.skips = 0
        g.got = 0
        draw(g, ctx)
        ctx.timer.startMs("turn", ms)
      },
    },
    // Hand the turn to the next teammate before it starts.
    passTurn: {
      phase: ["ready"],
      who: turnOnly,
      run(g, ctx) {
        if (g.bank != null) throw ctx.error("You're carrying on your turn. Start it when you're ready.")
        const ids = lineup(g, g.turnTeam)
        if (ids.length < 2) throw ctx.error("Nobody else on your side to pass to.")
        g.turnPlayer = ids[(ids.indexOf(g.turnPlayer) + 1) % ids.length]
        g.idx[g.turnTeam]++
      },
    },
    correct: {
      phase: ["turn"],
      who: turnOnly,
      run(g, ctx, { clue }) {
        if (clue !== g.active) return
        const c = g.clues.find(x => x.id === clue)
        c.used = true
        c.round = g.round
        c.got = g.turnTeam
        g.scores[g.turnTeam]++
        tally(g, g.round, g.turnTeam, 1)
        g.got++
        draw(g, ctx)
        if (g.active) return
        // The bowl is empty.
        const left = ctx.timer.remaining("turn") ?? 0
        ctx.timer.cancel("turn")
        if (left >= CARRY_MIN_MS) {
          if (!nextRound(g, ctx)) return
          g.bank = left
          toReady(g)
          return
        }
        if (!nextRound(g, ctx)) return
        nextTurn(g, ctx)
      },
    },
    skip: {
      phase: ["turn"],
      who: turnOnly,
      run(g, ctx, { clue }) {
        if (clue !== g.active) return
        const limit = ctx.settings.skipLimit
        if (limit > 0 && g.skips >= limit) throw ctx.error(`You've used your ${limit === 1 ? "skip" : `${limit} skips`} this turn.`)
        if (inBowl(g).length <= 1) throw ctx.error("It's the last clue. No skipping!")
        g.skips++
        g.skipped.push(clue)
        g.scores[g.turnTeam] += ctx.settings.skipPenalty
        tally(g, g.round, g.turnTeam, ctx.settings.skipPenalty)
        draw(g, ctx)
      },
    },
    endEarly: {
      phase: ["turn"],
      who: turnOnly,
      run(g, ctx) { endTurn(g, ctx) },
    },
    // Menu → Scores: anyone can fix a side's score.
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
    return (g.phase === "turn" && g.turnPlayer === id) || "Only the player giving clues can pause."
  },

  view(g, me) {
    return {
      phase: g.phase, round: g.round, roundStart: g.roundStart, tally: g.tally ?? {}, turnTeam: g.turnTeam, turnPlayer: g.turnPlayer,
      upNext: upNext(g), scores: g.scores, left: inBowl(g).length, total: g.clues.length,
      skips: g.skips, bank: g.bank, turnN: g.turnN, got: g.got ?? 0,
      clue: g.phase === "turn" && me && me === g.turnPlayer && g.active ? { id: g.active, text: g.clues.find(c => c.id === g.active).text } : null,
      clues: g.done ? g.clues.map(c => ({ text: c.text, by: c.by })) : null,
    }
  },

  secrets(g) {
    return g.clues.map(c => ({ value: c.text, visibleTo: [] }))
  },

  continueWithout(g, id, ctx) {
    const team = teamOf(ctx, id)
    return members(ctx, team).filter(x => x !== id).length >= 2
  },

  // Skipped in turn order; their clues stay in the bowl. If it was their
  // turn, it passes to the other side.
  onLeave(g, id, ctx) {
    for (const t of SIDES) {
      const i = g.order[t].indexOf(id)
      if (i === -1) continue
      const pos = g.idx[t] % g.order[t].length
      g.order[t].splice(i, 1)
      const n = g.order[t].length
      g.idx[t] = n ? (i < pos ? pos - 1 : pos % n) : 0
    }
    if (g.turnPlayer === id) {
      ctx.timer.cancel("turn")
      nextTurn(g, ctx)
    }
  },

  endGame(g) {
    return { teams: g.scores }
  },
}
