// Banana Wars: two teams, one endless supply of letter tiles, one board.
// Everyone plays at once. Each team starts with 30 tiles per player and
// races to get its count to zero by finishing words on the shared board.
//
// A team's count is the tiles in its hands, the ones it hasn't drawn yet,
// and the ones on the board it hasn't finished (its islands and broken words
// included). board.js works out who owns what and what can move; this file
// is hands, moves, trades and Done.

import { grid, joined, runs, spell, derive, unfinished, liftProblem, onBoard } from "./board.js"
import { isWord } from "./dictionary.js"

export const TEAMS = ["boys", "girls"]
export const TEAM_NAME = { boys: "Boys", girls: "Girls" }
export const PER_PLAYER = 30
export const HAND = 7
export const TRADE_FOR = 3
export const REACH = 60   // how far from the center a tile can go

const other = t => (t === "boys" ? "girls" : "boys")

// How often each letter comes up, out of their sum.
const WEIGHTS = {
  a: 13, b: 3, c: 4, d: 6, e: 17, f: 3, g: 4, h: 4, i: 12, j: 1, k: 2, l: 6, m: 4,
  n: 8, o: 11, p: 4, q: 1, r: 9, s: 7, t: 9, u: 5, v: 2, w: 3, x: 1, y: 3, z: 1,
}
const BAG = Object.entries(WEIGHTS).flatMap(([l, n]) => Array(n).fill(l))

function newTile(g, rng) {
  const id = `t${g.made++}`
  g.tiles[id] = { l: BAG[Math.floor(rng() * BAG.length)] }
  return id
}

const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
const inHand = (g, me) => g.hands[me] ?? []

// An empty hand is dealt 7 new tiles (fewer once the team has fewer left to
// draw). A hand with any tiles left gets nothing until it's played out.
function refill(g, ctx, id) {
  const team = teamOf(ctx, id)
  if (g.hands[id].length) return
  while (g.hands[id].length < HAND && g.draw[team] > 0) {
    g.draw[team]--
    g.hands[id].push(newTile(g, ctx.rng))
  }
}

export function countOf(g, team) {
  const hands = Object.entries(g.hands).filter(([id]) => g.team[id] === team).reduce((n, [, h]) => n + h.length, 0)
  return hands + g.draw[team] + unfinished(g.tiles, team, isWord)
}

const recount = g => { for (const t of TEAMS) g.count[t] = countOf(g, t) }

const who = (ctx, g) => ({ team: g.team[ctx.player], me: ctx.player, gone: id => !ctx.players.some(p => p.id === id && !p.left) })

// Taking a tile from the other team's island takes on every island they
// have; taking one from a word they broke takes on that word.
function inherit(g, team, id) {
  const t = g.tiles[id]
  const them = other(team)
  if (t.o === them && t.s === "island") {
    for (const [, n] of onBoard(g.tiles)) if (n.o === them && n.s === "island") { n.o = team; delete n.by }
  }
  if (t.f === them) {
    for (const run of runs(g.tiles)) {
      if (run.includes(id)) for (const n of run) if (g.tiles[n].f === them) g.tiles[n].f = team
    }
  }
}

// Building onto an unlocked word of theirs takes over that word.
function snipe(g, team, id) {
  const them = other(team)
  const at = grid(g.tiles)
  const todo = [id]
  while (todo.length) {
    const t = g.tiles[todo.pop()]
    if (t.o !== them || t.s !== "open") continue
    t.o = team
    delete t.by
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = at.get(`${t.x + dx},${t.y + dy}`)
      if (n) todo.push(n)
    }
  }
}

function checkSpots(g, ctx, moves) {
  if (!Array.isArray(moves) || !moves.length || moves.length > 400) throw ctx.error("Pick a tile first.")
  const seen = new Set()
  for (const m of moves) {
    const t = typeof m?.id === "string" && Object.hasOwn(g.tiles, m.id) ? g.tiles[m.id] : null
    if (!t || seen.has(m.id)) throw ctx.error("That tile is gone.")
    seen.add(m.id)
    if (t.x == null ? !inHand(g, ctx.player).includes(m.id) : m.from?.[0] !== t.x || m.from?.[1] !== t.y) {
      throw ctx.error("Someone else got there first.")
    }
  }
  return [...seen]
}

// Takes tiles off the board or out of the hand, ready to go somewhere else.
function lift(g, ctx, ids) {
  const problem = liftProblem(g.tiles, ids, who(ctx, g))
  if (problem) throw ctx.error(problem)
  for (const id of ids) if (g.tiles[id].x != null) inherit(g, g.team[ctx.player], id)
  for (const id of ids) {
    g.tiles[id] = { l: g.tiles[id].l }
    g.hands[ctx.player] = g.hands[ctx.player].filter(x => x !== id)
  }
}

function settle(g, ctx, before) {
  const team = g.team[ctx.player]
  derive(g.tiles, { cause: team, before, isWord })
  g.bad[team] = []
  refill(g, ctx, ctx.player)
  recount(g)
}

export default {
  id: "bananawars",
  name: "Banana Wars",
  title: ["Banana", "Wars"],
  tagline: "Race the other team to use up your letters",
  theme: {
    bg: "#F2D24B", ink: "#2A1F00",
    status: "#2A1F00", statusInk: "#FFFFFF",
    dark: "#33270A", onDark: "#FFFFFF", mid: "#4A3A12", onMid: "#FFFFFF",
    wl: "#6B5520", onWl: "#FFFFFF", panel: "#FBE68A", onPanel: "#2A1F00",
    input: "#FFF8DC", onInput: "#2A1F00",
    accent: "#FFE566", onAccent: "#2A1F00", btn: "#2E6B2E", btnText: "#FFFFFF",
    notifBg: "#2A1F00", onNotif: "#FFFFFF",
    nameInk: "#7A3E00", nameOnMid: "#FFE566",
    tile: "#FFFDF2", onTile: "#2A1F00",
  },
  players: { min: 2, max: null },
  teams: "boysGirls",
  teamMin: 1,
  settings: {},

  lobbyInfo() {
    return `${PER_PLAYER} tiles per player`
  },

  setup(ctx) {
    const g = {
      phase: "play", tiles: {}, hands: {}, team: {}, draw: {}, made: 0,
      count: {}, bad: { boys: [], girls: [] }, winner: null,
    }
    for (const p of ctx.players) if (!p.left) { g.team[p.id] = p.team; g.hands[p.id] = [] }
    for (const t of TEAMS) g.draw[t] = PER_PLAYER * Object.values(g.team).filter(x => x === t).length
    for (const id of Object.keys(g.hands)) refill(g, ctx, id)
    recount(g)
    return g
  },

  // Everyone plays at once, so nobody is ever waited for.
  phases: { play: {} },

  actions: {
    // moves: [{ id, x, y, from: [x, y] | undefined }], from your hand or the board.
    place: {
      phase: ["play"],
      run(g, ctx, { moves }) {
        const team = g.team[ctx.player]
        const ids = checkSpots(g, ctx, moves)
        if (moves.every(m => m.from && m.from[0] === m.x && m.from[1] === m.y)) return
        for (const m of moves) {
          if (!Number.isInteger(m.x) || !Number.isInteger(m.y) || Math.abs(m.x) > REACH || Math.abs(m.y) > REACH) throw ctx.error("That's too far out.")
        }
        const before = joined(g.tiles)
        lift(g, ctx, ids)
        for (const id of ids) before.delete(id)   // wherever it lands, it's newly built
        // The first tile of the game goes on the center mark.
        const [ox, oy] = onBoard(g.tiles).length ? [0, 0] : [moves[0].x, moves[0].y]
        const at = grid(g.tiles)
        g.seq = (g.seq ?? 0) + 1   // when it went down: the newest word claims a shared path
        for (const m of moves) {
          const [x, y] = [m.x - ox, m.y - oy]
          if (at.has(`${x},${y}`)) throw ctx.error("Someone else got that spot first.")
          at.set(`${x},${y}`, m.id)
          Object.assign(g.tiles[m.id], { x, y, o: team, by: ctx.player, at: g.seq })
        }
        const placed = new Set(ids)
        for (const run of runs(g.tiles, at)) {
          if (run.some(id => placed.has(id)) && run.some(id => !placed.has(id) && g.tiles[id].s === "locked" && g.tiles[id].o !== team)) {
            throw ctx.error("They're still building that word.")
          }
        }
        for (const id of ids) {
          const t = g.tiles[id]
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const n = at.get(`${t.x + dx},${t.y + dy}`)
            if (!n || placed.has(n)) continue
            inherit(g, team, n)
            snipe(g, team, n)
          }
        }
        settle(g, ctx, before)
      },
    },

    takeBack: {
      phase: ["play"],
      run(g, ctx, { moves }) {
        const ids = checkSpots(g, ctx, moves).filter(id => g.tiles[id].x != null)
        if (!ids.length) return
        const before = joined(g.tiles)
        lift(g, ctx, ids)
        g.hands[ctx.player].push(...ids)
        settle(g, ctx, before)
      },
    },

    // One tile, from your hand or an island, for three new ones.
    trade: {
      phase: ["play"],
      run(g, ctx, { move }) {
        const [id] = checkSpots(g, ctx, [move])
        const t = g.tiles[id]
        if (t.x != null && t.s !== "island") throw ctx.error("You can trade a tile from your hand or from an island.")
        const before = joined(g.tiles)
        lift(g, ctx, [id])
        delete g.tiles[id]
        const got = Array.from({ length: TRADE_FOR }, () => newTile(g, ctx.rng))
        g.hands[ctx.player].push(...got)
        settle(g, ctx, before)
        return { got }
      },
    },

    // Checks every word the team is building and frees the valid ones.
    done: {
      phase: ["play"],
      run(g, ctx) {
        const team = g.team[ctx.player]
        const board = onBoard(g.tiles)
        if (board.some(([, t]) => t.o === team && t.s === "island")) throw ctx.error("Fix your island first.")
        if (board.some(([, t]) => t.f === team)) throw ctx.error("Fix the word your team broke first.")
        const mine = board.filter(([, t]) => t.o === team).map(([id]) => id)
        if (!mine.length && countOf(g, team) > 0) throw ctx.error("Your team has no words to finish.")

        // Tiles that share a line stand or fall together.
        const group = new Map(mine.map(id => [id, id]))
        const root = id => { while (group.get(id) !== id) id = group.get(id); return id }
        const bad = new Set()
        const lined = new Set()
        const wrong = []
        const lines = runs(g.tiles).map(run => [run, run.filter(id => group.has(id))]).filter(([, ours]) => ours.length)
        for (const [run, ours] of lines) {
          for (const id of ours) { lined.add(id); group.set(root(id), root(ours[0])) }
          if (!isWord(spell(g.tiles, run))) { wrong.push(run); bad.add(ours[0]) }
        }
        const stuck = new Set([...bad].map(root))
        const freed = mine.filter(id => lined.has(id) && !stuck.has(root(id)))
        for (const id of freed) { const t = g.tiles[id]; delete t.o; delete t.by; delete t.open; delete t.at }
        derive(g.tiles, { cause: team, before: joined(g.tiles), isWord })
        g.bad[team] = [...new Set([...wrong.flat(), ...mine.filter(id => !lined.has(id))])]
        recount(g)
        if (g.count[team] === 0) {
          g.winner = team
          ctx.end()
        }
        return { freed, wrong: wrong.map(run => spell(g.tiles, run)), alone: mine.some(id => !lined.has(id)) }
      },
    },
  },

  continueWithout(g, id, ctx) {
    return ctx.players.some(p => !p.left && p.id !== id && p.team === g.team[id])
  },

  // Their hand goes back to the team's tiles to draw; teammates can pick up
  // what they'd placed.
  onLeave(g, id, ctx) {
    const team = g.team[id]
    g.draw[team] += inHand(g, id).length
    for (const t of inHand(g, id)) delete g.tiles[t]
    delete g.hands[id]
    delete g.team[id]
    for (const p of Object.keys(g.hands)) if (g.team[p] === team) refill(g, ctx, p)
    recount(g)
  },

  // Phones get the board, and the hands on their own team.
  view(g, me) {
    const team = g.team[me] ?? null
    const board = {}
    for (const [id, t] of onBoard(g.tiles)) board[id] = t
    const hands = {}
    for (const [id, h] of Object.entries(g.hands)) {
      if (team && g.team[id] === team) hands[id] = h.map(t => ({ id: t, l: g.tiles[t].l }))
    }
    return { phase: g.phase, team, board, hands, count: g.count, bad: team ? g.bad[team] : [], winner: g.winner }
  },

  endGame(g) {
    return { custom: true, winner: g.winner }
  },
}
