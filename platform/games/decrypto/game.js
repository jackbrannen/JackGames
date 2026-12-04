// Decrypto, Boys against Girls. Each side has 4 secret keywords, numbered
// 1 to 4. Sides take turns; on a side's turn its Encryptor gets a secret
// 3-digit code (three different digits from 1 to 4) and gives one clue per
// digit. Their side decodes it together on one shared board; from the
// second round on the other side tries to intercept it, using every clue
// given so far. A wrong decode is a Miscommunication, a right intercept an
// Interception. Two Interceptions wins; two Miscommunications loses. After
// 8 rounds (one turn each per round), most Interceptions wins, then fewest
// Miscommunications, else it's a tie.
//
// Ported from the live dc_* SQL (dc_start_game, dc_submit_clues,
// dc_submit_guess, dc_next_round, dc_force_advance_clue). Decisions applied
// (rebuild/AUDIT.md section 9): Next round is 50%+ ready (item 5); a clue
// timeout is an automatic Miscommunication with no guessing (item 17.4);
// the room can continue without someone, the Encryptor role passing to a
// teammate, as long as each side keeps 2 (item 19.5). The code and the
// keywords only reach the phones allowed to see them (AUDIT secret leaks),
// and one turn advances once (AUDIT bug 11).
import WORDS from "../../data/decrypto-words.json"
import { moveChip } from "../../worker/room/board.js"

export const SIDES = ["boys", "girls"]
export const SIDE_NAME = { boys: "Boys", girls: "Girls" }
export const ROUNDS = 8
export const TURNS = ROUNDS * 2
export const DIGITS = ["1", "2", "3", "4"]
const other = t => (t === "boys" ? "girls" : "boys")
export const interceptOn = turn => turn >= 3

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
export const encryptorOf = g => {
  const order = g.order[g.turnTeam]
  return order.length ? order[g.encIdx[g.turnTeam] % order.length] : null
}
const sameCode = (a, b) => Array.isArray(a) && a.length === 3 && a.every((d, i) => d === b[i])

// The sides that guess this turn, and who on each may move cards.
export const guessingSides = g => (interceptOn(g.turn) ? [g.turnTeam, other(g.turnTeam)] : [g.turnTeam])
const guessersOf = (g, ctx, team) => members(ctx, team).filter(id => team !== g.turnTeam || id !== encryptorOf(g))

function newCode(rng) {
  return shuffle(rng, [1, 2, 3, 4]).slice(0, 3)
}

function startTurn(g, ctx) {
  ctx.applyStaged()
  g.code = newCode(ctx.rng)
  g.clues = null
  g.boards = { boys: [null, null, null], girls: [null, null, null] }
  g.locked = {}
  g.outcome = null
  g.phase = "clue"
  if (ctx.settings.timer > 0) ctx.timer.start("clue", ctx.settings.timer)
}

// The guesses are in (or time ran out): score the turn and show it.
function resolve(g, timedOut = false) {
  const team = g.turnTeam
  const foe = other(team)
  const decoded = !timedOut && sameCode(g.locked[team], g.code)
  const intercepted = !timedOut && interceptOn(g.turn) && sameCode(g.locked[foe], g.code)
  if (!decoded) g.miscomms[team]++
  if (intercepted) g.intercepts[foe]++
  g.history.push({ turn: g.turn, team, encryptor: encryptorOf(g), code: g.code, clues: g.clues, decode: g.locked[team] ?? null, intercept: g.locked[foe] ?? null })
  g.outcome = { team, code: g.code, decoded, intercepted, timedOut, decode: g.locked[team] ?? null, intercept: g.locked[foe] ?? null }
  g.phase = "reveal"
  g.winner = winnerOf(g)
}

// Two Interceptions wins, two Miscommunications loses; after the last turn,
// most Interceptions, then fewest Miscommunications.
function winnerOf(g) {
  for (const t of SIDES) if (g.intercepts[t] >= 2) return { team: t, why: "intercepts" }
  for (const t of SIDES) if (g.miscomms[t] >= 2) return { team: other(t), why: "miscomms" }
  if (g.turn < TURNS) return null
  const [b, gi] = [g.intercepts.boys, g.intercepts.girls]
  if (b !== gi) return { team: b > gi ? "boys" : "girls", why: "rounds" }
  const [bm, gm] = [g.miscomms.boys, g.miscomms.girls]
  if (bm !== gm) return { team: bm < gm ? "boys" : "girls", why: "rounds" }
  return { team: "tie", why: "rounds" }
}

function checkAllLocked(g) {
  if (guessingSides(g).every(t => g.locked[t])) resolve(g)
}

export default {
  id: "decrypto",
  name: "Decrypto",
  title: ["Decrypto"],
  tagline: "Clue your side to its keywords without the other side cracking them",
  theme: {
    bg: "#B7DAEE", ink: "#15314A",
    status: "#15314A", statusInk: "#FFFFFF",
    dark: "#15314A", onDark: "#FFFFFF", mid: "#2C5172", onMid: "#FFFFFF",
    wl: "#6FA8CE", onWl: "#15314A", panel: "#D6EAF5", onPanel: "#15314A",
    input: "#E9F4FA", onInput: "#15314A",
    accent: "#FFC857", onAccent: "#000000", btn: "#FFC857", btnText: "#000000",
    notifBg: "#15314A", onNotif: "#FFFFFF",
    nameInk: "#945D00", nameOnMid: "#FFC857",
    good: "#1F8A4C", bad: "#C0392B",
  },
  players: { min: 4, max: null },
  teams: "boysGirls",
  teamMin: 2,
  settings: {
    timer: { type: "choice", label: "Clue timer", options: [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600], default: 0, midGame: true, next: "turn", format: s => (s ? `${s / 60} min` : "Off") },
  },

  lobbyInfo(players, settings) {
    return `${ROUNDS} rounds · ${settings.timer ? `${settings.timer / 60} min to write clues` : "No clue timer"}`
  },

  setup({ players, rng, settings, timer, applyStaged }) {
    const words = shuffle(rng, WORDS).slice(0, 8)
    const order = {}
    for (const t of SIDES) order[t] = shuffle(rng, players.filter(p => p.team === t).map(p => p.id))
    const g = {
      phase: "clue", turn: 1, turnTeam: SIDES[Math.floor(rng() * 2)],
      keywords: { boys: words.slice(0, 4), girls: words.slice(4, 8) },
      order, encIdx: { boys: 0, girls: 0 },
      sideOf: Object.fromEntries(players.map(p => [p.id, p.team])),
      code: null, clues: null, boards: null, locked: {}, outcome: null,
      intercepts: { boys: 0, girls: 0 }, miscomms: { boys: 0, girls: 0 },
      history: [], winner: null,
    }
    startTurn(g, { rng, settings, timer, applyStaged })
    return g
  },

  phases: {
    clue: {
      waitingOn: g => [encryptorOf(g)],
      needs: g => [encryptorOf(g)],
      onTimer(g, ctx) {
        ctx.notify(`Time's up. ${SIDE_NAME[g.turnTeam]} miscommunicated.`)
        resolve(g, true)
      },
    },
    guess: {
      waitingAmong: (g, ctx) => guessingSides(g).flatMap(t => guessersOf(g, ctx, t)),
      waitingOn: (g, ctx) => guessingSides(g).filter(t => !g.locked[t]).flatMap(t => guessersOf(g, ctx, t)),
    },
    // Everyone sees the code and how it went; 50%+ moves on.
    reveal: {
      advance: "majority",
      onAdvance(g, ctx) {
        if (g.winner) { g.done = true; ctx.end(); return }
        g.encIdx[g.turnTeam]++
        g.turn++
        g.turnTeam = other(g.turnTeam)
        startTurn(g, ctx)
      },
    },
  },

  actions: {
    submitClues: {
      phase: ["clue"],
      run(g, ctx, { clues }) {
        if (ctx.player !== encryptorOf(g)) throw ctx.error("Only the Encryptor writes the clues.")
        const list = Array.isArray(clues) ? clues.slice(0, 3).map(c => String(c ?? "").trim().replace(/\s+/g, " ").slice(0, 40)) : []
        if (list.length < 3 || list.some(c => !c)) throw ctx.error("Write all 3 clues.")
        // A lone "." or "-" isn't a clue.
        if (list.some(c => !/[\p{L}\p{N}]/u.test(c))) throw ctx.error("Each clue needs at least one letter or number.")
        g.clues = list
        ctx.timer.cancel("clue")
        g.phase = "guess"
      },
    },
    // A card dragged on your side's shared board.
    move: {
      phase: ["guess"],
      run(g, ctx, { chip, to, from }) {
        const team = teamOf(ctx, ctx.player)
        if (!guessingSides(g).includes(team)) throw ctx.error("No intercepting in round 1. Just listen.")
        if (team === g.turnTeam && ctx.player === encryptorOf(g)) throw ctx.error("Your side is decoding your clues.")
        if (g.locked[team]) throw ctx.error("Your side has locked in.")
        try {
          g.boards[team] = moveChip(g.boards[team], { chip, to: to ?? null, from }, { chips: DIGITS })
        } catch (e) {
          throw ctx.error(e.message)
        }
      },
    },
    lockIn: {
      phase: ["guess"],
      run(g, ctx) {
        const team = teamOf(ctx, ctx.player)
        if (!guessingSides(g).includes(team)) throw ctx.error("No intercepting in round 1. Just listen.")
        if (team === g.turnTeam && ctx.player === encryptorOf(g)) throw ctx.error("Your side is decoding your clues.")
        if (g.locked[team]) return
        if (g.boards[team].some(d => d == null)) throw ctx.error("Pick all 3 digits.")
        g.locked[team] = g.boards[team].map(Number)
        checkAllLocked(g)
      },
    },
  },

  // Your side's keywords; the code only on the Encryptor's phone until the
  // reveal; your side's board but never the other side's. Clues are said out
  // loud, so everyone sees them. Everything shows at the end.
  view(g, me) {
    const team = me ? g.sideOf[me] ?? null : null
    const enc = encryptorOf(g)
    return {
      phase: g.phase, turn: g.turn, turnTeam: g.turnTeam, encryptor: enc, clues: g.clues,
      intercepts: g.intercepts, miscomms: g.miscomms, myTeam: team,
      keywords: g.done ? g.keywords : team ? { [team]: g.keywords[team] } : {},
      code: g.phase === "reveal" || (me && me === enc) ? g.code : null,
      board: team && g.boards ? g.boards[team] : null,
      locked: Object.fromEntries(SIDES.map(t => [t, !!g.locked[t]])),
      outcome: g.outcome, history: g.history, winner: g.winner,
    }
  },

  secrets(g) {
    // Each side's keywords. (The code is checked in game.test.js.)
    const side = t => Object.keys(g.sideOf).filter(id => g.sideOf[id] === t)
    return SIDES.flatMap(t => g.keywords[t].map(w => ({ value: w, visibleTo: side(t) })))
  },

  continueWithout(g, id, ctx) {
    const team = teamOf(ctx, id)
    return members(ctx, team).filter(x => x !== id).length >= 2
  },

  // The Encryptor role passes to the next teammate.
  onLeave(g, id, ctx) {
    for (const t of SIDES) {
      const order = g.order[t]
      const i = order.indexOf(id)
      if (i === -1) continue
      const wasEncryptor = t === g.turnTeam && encryptorOf(g) === id
      const cur = g.encIdx[t] % order.length
      order.splice(i, 1)
      if (i < cur) g.encIdx[t] = cur - 1
      else g.encIdx[t] = cur % Math.max(1, order.length)
      if (wasEncryptor && g.phase === "clue") {
        ctx.notify(`${ctx.players.find(p => p.id === encryptorOf(g))?.name} is the Encryptor now.`)
        if (ctx.settings.timer > 0) ctx.timer.start("clue", ctx.settings.timer)
      }
    }
    if (g.phase === "guess") checkAllLocked(g)
  },

  endGame(g) {
    return { custom: true, winner: g.winner }
  },
}
