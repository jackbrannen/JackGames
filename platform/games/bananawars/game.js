// Banana Wars: two teams, one endless supply of letter tiles, one board.
// Everyone plays at once. Each team starts with 30 tiles per player
// (a setting) and races to get its count to zero by finishing words on the shared board.
//
// A team's count is the tiles in its hands, the ones it hasn't drawn yet,
// and the ones on the board it hasn't finished (its islands and broken words
// included). board.js works out who owns what and what can move; this file
// is the starting words, hands, moves, undo, trades and Done.
//
// Peaceful Mode (g.peaceful, the default): a finished tile stays its team's (`own`), and
// neither team can move, take or build onto the other's tiles. In Chaotic Mode
// finished tiles are anyone's, and islands can be taken.

import { grid, joined, runs, spell, derive, unfinished, liftProblem, holderOf, onBoard } from "./board.js"
import { isWord } from "./dictionary.js"
import STARTERS from "../../data/bananawars-starters.json"

export const TEAMS = ["boys", "girls"]
export const TEAM_NAME = { boys: "Boys", girls: "Girls" }
export const PER_PLAYER = [10, 15, 20, 25, 30, 40, 50, 60]
const DEFAULT_TILES = 30
export const HAND = 7
export const TRADE_FOR = 3
export const REACH = 60   // how far from the center a tile can go
const UNDO_KEEP = 10      // how many of your own moves you can undo

const other = t => (t === "boys" ? "girls" : "boys")

// How often each letter comes up, out of their sum.
const WEIGHTS = {
  a: 13, b: 3, c: 4, d: 6, e: 17, f: 3, g: 4, h: 4, i: 12, j: 1, k: 2, l: 6, m: 4,
  n: 8, o: 11, p: 4, q: 1, r: 9, s: 7, t: 9, u: 5, v: 2, w: 3, x: 1, y: 3, z: 1,
}
const VOWELS = new Set("aeiou")
const AWKWARD = new Set("jqxzvk")

// How likely each letter is next, given the letters already in the hand: the
// draw is weighted toward letters that help, for fun and speed, not a pure
// random draw. About two vowels in five, few repeats, a U for a Q, and not
// two awkward letters at once.
export function drawWeights(held) {
  const count = {}
  for (const l of held) count[l] = (count[l] ?? 0) + 1
  const vowels = held.filter(l => VOWELS.has(l)).length
  const share = held.length ? vowels / held.length : 0.4
  const awkward = held.some(l => AWKWARD.has(l))
  const out = {}
  for (const [l, w] of Object.entries(WEIGHTS)) {
    let n = w * 0.35 ** (count[l] ?? 0)
    if (held.length >= 2 && share < 0.3) n *= VOWELS.has(l) ? 3 : 0.7
    if (held.length >= 2 && share > 0.55) n *= VOWELS.has(l) ? 0.3 : 1.3
    if (awkward && AWKWARD.has(l)) n *= 0.25
    if (l === "u" && count.q && !count.u) n *= 8
    out[l] = n
  }
  return out
}

function pick(weights, rng) {
  const all = Object.entries(weights)
  let r = rng() * all.reduce((s, [, n]) => s + n, 0)
  for (const [l, n] of all) if ((r -= n) < 0) return l
  return all[all.length - 1][0]
}

// A new tile for this hand (`held` is the letters already in it).
function newTile(g, rng, held = []) {
  const id = `t${g.made++}`
  g.tiles[id] = { l: pick(drawWeights(held), rng) }
  held.push(g.tiles[id].l)
  return id
}

// Two long words crossing on the center, near the middle of both.
function layStarters(g, rng) {
  const any = list => list[Math.floor(rng() * list.length)]
  const middle = w => [...w].map((l, i) => ({ l, i })).slice(Math.floor(w.length / 2) - 2, Math.floor(w.length / 2) + 2)
  const across = any(STARTERS)
  const crossings = STARTERS.filter(w => w !== across)
    .flatMap(down => middle(down).flatMap(d => middle(across).filter(a => a.l === d.l).map(a => ({ down, a: a.i, d: d.i }))))
  const { down, a, d } = any(crossings)
  const put = (l, x, y) => { g.tiles[`t${g.made++}`] = { l, x, y, start: true } }
  ;[...across].forEach((l, i) => put(l, i - a, 0))
  ;[...down].forEach((l, i) => { if (i !== d) put(l, 0, i - d) })
  derive(g.tiles, { isWord })
}

const lettersOf = (g, ids) => ids.map(id => g.tiles[id].l)

const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
const inHand = (g, me) => g.hands[me] ?? []

// An empty hand is dealt 7 new tiles (fewer once the team has fewer left to
// draw). A hand with any tiles left gets nothing until it's played out, and
// neither does a player whose letters are still in an unsubmitted word.
const unsubmitted = (g, id) => onBoard(g.tiles).some(([, t]) => t.by === id && t.o === g.team[id])
function refill(g, ctx, id) {
  const team = teamOf(ctx, id)
  if (g.hands[id].length || unsubmitted(g, id)) return
  const held = lettersOf(g, g.hands[id])
  while (g.hands[id].length < HAND && g.draw[team] > 0) {
    g.draw[team]--
    g.hands[id].push(newTile(g, ctx.rng, held))
  }
}

export function countOf(g, team) {
  const hands = Object.entries(g.hands).filter(([id]) => g.team[id] === team).reduce((n, [, h]) => n + h.length, 0)
  return hands + g.draw[team] + unfinished(g.tiles, team, isWord)
}

const recount = g => { for (const t of TEAMS) g.count[t] = countOf(g, t) }

const who = (ctx, g) => ({ team: g.team[ctx.player], peaceful: g.peaceful })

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

// Tiles that just went down can't join a word that's off limits. An undo
// passes `since`: words that were already there before the move are fine.
function checkLines(g, ctx, placed, since = -1) {
  const team = g.team[ctx.player]
  const theirs = t => (g.peaceful ? holderOf(t) === other(team) : t.s === "locked" && t.o !== team && (t.at ?? 0) > since)
  for (const run of runs(g.tiles)) {
    if (run.some(id => placed.has(id)) && run.some(id => !placed.has(id) && theirs(g.tiles[id]))) {
      throw ctx.error(g.peaceful ? "That touches the other team's word." : "They're still building that word.")
    }
  }
}

function settle(g, ctx, before) {
  const team = g.team[ctx.player]
  derive(g.tiles, { cause: team, before, isWord, peaceful: g.peaceful })
  g.bad[team] = []
  for (const id of Object.keys(g.hands)) refill(g, ctx, id)
  recount(g)
}

// ── Undo ──
// Each player's last few moves: { seq, tiles: [[id, was, now], ...] }, with every
// tile a move put somewhere else or gave to another team. A move can be undone while all
// of its tiles are still just as it left them.
const KEPT = ["x", "y", "own", "o", "by", "at"]
const stateOf = t => Object.fromEntries(KEPT.filter(k => t[k] != null).map(k => [k, t[k]]))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function remember(g, me, move) {
  const was = Object.fromEntries(Object.entries(g.tiles).map(([id, t]) => [id, stateOf(t)]))
  move()
  const changed = Object.entries(was).map(([id, w]) => [id, w, stateOf(g.tiles[id])]).filter(([, w, now]) => !same(w, now))
  g.undo ??= {}
  if (changed.length) g.undo[me] = [...(g.undo[me] ?? []), { seq: g.seq ?? 0, tiles: changed }].slice(-UNDO_KEEP)
  forgetStale(g)
}

function forgetStale(g) {
  for (const [me, list] of Object.entries(g.undo ?? {})) {
    const stands = ([id, , now]) => g.tiles[id] && same(stateOf(g.tiles[id]), now) && (now.x != null || inHand(g, me).includes(id))
    while (list.length && !list.at(-1).tiles.every(stands)) list.pop()
  }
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
    notifBg: "#FFFFFF", onNotif: "#2A1F00",   // white, so it stands out on the dark header
    nameInk: "#7A3E00", nameOnMid: "#FFE566",
    tile: "#FFFDF2", onTile: "#2A1F00",
    starter: "#33270A", onStarter: "#FFE566",   // the two words the game starts with
  },
  players: { min: 2, max: null },
  teams: "boysGirls",
  teamMin: 1,
  settings: {
    mode: { type: "choice", label: "Mode", options: ["peaceful", "chaotic"], default: "peaceful", format: m => (m === "chaotic" ? "Chaotic" : "Peaceful") },
    perPlayer: { type: "choice", label: "Tiles per player", options: PER_PLAYER, default: DEFAULT_TILES },
  },

  lobbyInfo(players, settings) {
    return `${settings.mode === "chaotic" ? "Chaotic" : "Peaceful"} Mode · ${settings.perPlayer ?? DEFAULT_TILES} tiles per player`
  },

  setup(ctx) {
    const g = {
      phase: "play", tiles: {}, hands: {}, team: {}, draw: {}, made: 0,
      words: [], stats: {},   // for the end screen: [{ w, team, by: [player] }] and { player: { letters, swaps } }
      count: {}, bad: { boys: [], girls: [] }, winner: null, undo: {},
      peaceful: ctx.settings.mode !== "chaotic",
    }
    layStarters(g, ctx.rng)
    for (const p of ctx.players) if (!p.left) { g.team[p.id] = p.team; g.hands[p.id] = [] }
    for (const t of TEAMS) g.draw[t] = (ctx.settings.perPlayer ?? DEFAULT_TILES) * Object.values(g.team).filter(x => x === t).length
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
        remember(g, ctx.player, () => {
          const before = joined(g.tiles)
          // Moving a teammate's letters around the board doesn't make them yours.
          const writer = Object.fromEntries(ids.map(id => [id, g.tiles[id].o === team && g.tiles[id].by]))
          lift(g, ctx, ids)
          for (const id of ids) before.delete(id)   // wherever it lands, it's newly built
          const at = grid(g.tiles)
          g.seq = (g.seq ?? 0) + 1   // when it went down: the newest word claims a shared path
          for (const { id, x, y } of moves) {
            if (at.has(`${x},${y}`)) throw ctx.error("Someone else got that spot first.")
            at.set(`${x},${y}`, id)
            Object.assign(g.tiles[id], { x, y, o: team, by: writer[id] || ctx.player, at: g.seq })
          }
          const placed = new Set(ids)
          checkLines(g, ctx, placed)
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
        })
      },
    },

    takeBack: {
      phase: ["play"],
      run(g, ctx, { moves }) {
        const ids = checkSpots(g, ctx, moves).filter(id => g.tiles[id].x != null)
        if (!ids.length) return
        remember(g, ctx.player, () => {
          const before = joined(g.tiles)
          lift(g, ctx, ids)
          g.hands[ctx.player].push(...ids)
          settle(g, ctx, before)
        })
      },
    },

    // Puts your own last move back exactly how it was. Trades and Done stand.
    undo: {
      phase: ["play"],
      run(g, ctx) {
        const me = ctx.player
        const last = g.undo?.[me]?.at(-1)
        if (!last) throw ctx.error("There's nothing to undo.")
        const moved = last.tiles.filter(([, was, now]) => was.x !== now.x || was.y !== now.y)
        const ids = moved.map(([id]) => id)
        const problem = liftProblem(g.tiles, ids, who(ctx, g))
        if (problem) throw ctx.error(problem)
        const before = joined(g.tiles)
        for (const [id] of last.tiles) before.delete(id)   // each goes back to whoever had it
        const taken = new Set(onBoard(g.tiles).filter(([id]) => !ids.includes(id)).map(([, t]) => `${t.x},${t.y}`))
        if (moved.some(([, was]) => was.x != null && taken.has(`${was.x},${was.y}`))) throw ctx.error("Something else is in that spot now.")
        g.hands[me] = g.hands[me].filter(id => !ids.includes(id))
        for (const [id, was] of last.tiles) {
          g.tiles[id] = { l: g.tiles[id].l, ...was }
          if (was.x == null) g.hands[me].push(id)
        }
        checkLines(g, ctx, new Set(ids.filter(id => g.tiles[id].x != null)), last.seq)
        g.undo[me].pop()
        settle(g, ctx, before)
        forgetStale(g)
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
        const gave = t.l
        delete g.tiles[id]
        // Weighed against the hand and the letter you gave up, so it rarely comes back.
        const held = [...lettersOf(g, inHand(g, ctx.player)), gave]
        const got = Array.from({ length: TRADE_FOR }, () => newTile(g, ctx.rng, held))
        g.hands[ctx.player].push(...got)
        settle(g, ctx, before)
        forgetStale(g)
        g.stats ??= {}
        ;(g.stats[ctx.player] ??= { letters: 0, swaps: 0 }).swaps++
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
        // For the end screen: the words this made, and who placed each letter
        // (the one who submitted, when a letter's placer isn't known).
        const done = new Set(freed)
        g.words ??= []
        g.stats ??= {}
        const writer = id => (g.tiles[id].by && g.team[g.tiles[id].by] === team ? g.tiles[id].by : ctx.player)
        for (const [run] of lines) {
          const fresh = run.filter(id => done.has(id))
          if (fresh.length) g.words.push({ w: spell(g.tiles, run), team, by: [...new Set(fresh.map(writer))] })
        }
        for (const id of freed) (g.stats[writer(id)] ??= { letters: 0, swaps: 0 }).letters++
        for (const id of freed) {
          const t = g.tiles[id]
          delete t.o; delete t.by; delete t.open; delete t.at
          if (g.peaceful) t.own = team
        }
        derive(g.tiles, { cause: team, before: joined(g.tiles), isWord, peaceful: g.peaceful })
        for (const p of Object.keys(g.hands)) refill(g, ctx, p)
        forgetStale(g)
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
    delete g.undo?.[id]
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
    const over = !!g.winner
    return {
      phase: g.phase, team, board, hands, count: g.count, bad: team ? g.bad[team] : [], winner: g.winner,
      peaceful: !!g.peaceful, draw: team ? g.draw[team] : 0, undo: !!g.undo?.[me]?.length,
      // The end screen's recap. A game from before these were kept has none.
      ...(over && { words: g.words ?? null, stats: g.stats ?? null, teams: g.team }),
    }
  },

  endGame(g) {
    return { custom: true, winner: g.winner }
  },
}
