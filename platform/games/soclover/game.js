// So Clover: cooperative. Everyone is dealt 4 keyword cards, arranges and
// rotates them on their own clover board, and writes one clue for each of
// the four leaves (each leaf sits between two cards' outward words). Then
// the boards are solved one at a time: everyone except the board's author
// moves the cards on one shared, live board, and taps Ready when they like
// it; any change un-readies everyone, and once every solver is ready it's
// scored (like First to Worst). Two attempts per board, never more; the
// points go into one team score.
//
// Ported from the live soclover_* SQL (start_game's deal, submit_clues,
// force_advance_clues, next_board, submit_guess, start_attempt2,
// mark_ready). Decisions applied (rebuild/AUDIT.md section 9): solving is
// collaborative, not one designated guesser (17.12); the room continues
// without someone and their board is skipped (19.18); the answer key never
// reaches a phone before the board is solved (AUDIT bug 1); a board is
// scored once, by construction (bug 2).
//
// The board: positions 0-3 are top-left, top-right, bottom-right and
// bottom-left. A card's words sit on its top, right, bottom and left edges;
// `rot` turns it clockwise in quarter turns. Leaves 0-3 are the top, right,
// bottom and left strips, each between the outward words of two cards.
import CARDS from "../../data/soclover-cards.json"
import { READY_SETTING } from "../../worker/room/lobbyRules.js"

export { CARDS }
export const TIMER_OPTIONS = [0, 60, 90, 120, 180, 240, 300]
export const NO_CLUE = "(no clue)"
const MAX_CLUE = 20

// [position, edge] pairs facing each leaf.
export const LEAF_EDGES = [
  [[0, 0], [1, 0]],
  [[1, 1], [2, 1]],
  [[3, 2], [2, 2]],
  [[0, 3], [3, 3]],
]
// The two outward edges of each position.
export const OUTER_EDGES = [[0, 3], [0, 1], [1, 2], [2, 3]]

export const wordAt = (card, rot, edge) => CARDS[card][(edge - rot + 4) % 4]

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
const owner = g => g.order[g.bi]
const board = g => g.boards[owner(g)]
const solvers = (g, ctx) => active(ctx).filter(id => id !== owner(g))
const isBlank = b => !b.clues || b.clues.every(c => c === NO_CLUE)

// The cards on the shared board, wherever they are.
const allCards = gs => [...gs.slots.filter(Boolean), ...gs.pool]
const findCard = (gs, card) => {
  const i = gs.slots.findIndex(s => s?.card === card)
  if (i !== -1) return { at: i, entry: gs.slots[i] }
  const entry = gs.pool.find(p => p.card === card)
  return entry ? { at: null, entry } : null
}

// The dealt cards, shuffled, each turned at random. Locked slots keep their
// cards. There's no decoy: the live game's fifth card was never switched on
// (Jack, 2026-10-25).
function dealGuess(g, ctx, locked = [false, false, false, false]) {
  const b = board(g)
  const keep = g.guess?.slots.map((s, i) => (locked[i] ? s : null)) ?? [null, null, null, null]
  const kept = new Set(keep.filter(Boolean).map(s => s.card))
  const cards = b.dealt.filter(c => !kept.has(c))
  // A board's first deal has no guess yet; the only re-deal is the second
  // try, even when the first got nothing right (that used to count as a
  // first try again, so a board could be tried over and over).
  g.guess = {
    attempt: g.guess ? 2 : 1,
    locked,
    slots: keep,
    pool: shuffle(ctx.rng, cards).map(card => ({ card, rot: Math.floor(ctx.rng() * 4) })),
    ready: [],
  }
}

// Enough solvers are ready, with all 4 slots filled: score it.
function maybeScore(g, ctx) {
  if (g.guess.slots.some(s => !s) || !ctx.enoughReady(solvers(g, ctx), g.guess.ready ?? [])) return
  score(g)
}

// On to the next board that has real clues and an author still here.
function nextBoard(g, ctx, from) {
  const here = new Set(active(ctx))
  let i = from
  while (i < g.order.length && (isBlank(g.boards[g.order[i]]) || !here.has(g.order[i]))) {
    g.boards[g.order[i]].points = isBlank(g.boards[g.order[i]]) ? 0 : null
    i++
  }
  if (i >= g.order.length) { g.bi = i; ctx.end(); return }
  g.bi = i
  g.guess = null
  dealGuess(g, ctx)
  g.phase = "guessing"
}

function maybeStartGuessing(g, ctx) {
  if (g.phase !== "writing") return
  if (active(ctx).some(id => !g.boards[id]?.submitted)) return
  ctx.timer.cancel("clues")
  nextBoard(g, ctx, 0)
}

function blankLate(g, ctx) {
  if (!g.timeUp || !active(ctx).some(id => g.boards[id].submitted && !isBlank(g.boards[id]))) return
  for (const id of active(ctx)) {
    const b = g.boards[id]
    if (b.submitted) continue
    b.key = b.dealt.map(card => ({ card, rot: 0 }))
    b.clues = [NO_CLUE, NO_CLUE, NO_CLUE, NO_CLUE]
    b.submitted = true
  }
  maybeStartGuessing(g, ctx)
}

function score(g) {
  const b = board(g)
  const gs = g.guess
  const right = gs.slots.map((s, i) => !gs.locked[i] && s.card === b.key[i].card && s.rot === b.key[i].rot)
  const n = right.filter(Boolean).length
  if (gs.attempt === 1) {
    if (n === 4) {
      b.points = 5
      b.correct = [true, true, true, true]
      g.phase = "complete"
      return
    }
    b.points = n
    b.correct = right
    gs.locked = right
    g.phase = "scored"
    return
  }
  b.points += n
  b.correct = gs.locked.map((l, i) => l || right[i])
  g.phase = "complete"
}

const solver = (g, id) => (id !== owner(g)) || "It's your board. Watch the others solve it."

export default {
  id: "soclover",
  name: "So Clover",
  title: ["So", "Clover"],
  tagline: "Clue your clover, then solve everyone else's together",
  theme: {
    // True clover green with cream buttons (picked 2026-11-01).
    bg: "#2C8654", ink: "#FFFFFF",
    status: "#1C5E39", statusInk: "#FFFFFF",
    dark: "#1C5E39", onDark: "#FFFFFF", mid: "#287A4C", onMid: "#FFFFFF",
    wl: "#348558", onWl: "#FFFFFF", panel: "#287A4C", onPanel: "#FFFFFF",
    input: "#1C5E39", onInput: "#FFFFFF",
    accent: "#FFE38A", onAccent: "#000000", btn: "#FFF1C9", btnText: "#1C3B27",
    notifBg: "#123D25", onNotif: "#FFFFFF",
    nameInk: "#FFE38A", nameOnMid: "#FFE38A",
    clueInk: "#FFE38A",
  },
  players: { min: 2, max: null },
  teams: "none",
  settings: {
    clueSeconds: { type: "choice", label: "Clue-writing timer", options: TIMER_OPTIONS, default: 0, format: s => (s ? `${s / 60} min`.replace(".5 min", "½ min") : "Off") },
    readyShare: READY_SETTING,
  },

  lobbyInfo(players) {
    const n = players.length
    return n ? `${n} boards to solve` : "A board each"
  },

  // Four cards each, never repeated within a game.
  setup({ players, settings, rng, timer }) {
    const deck = shuffle(rng, CARDS.map((_, i) => i))
    const order = shuffle(rng, players.map(p => p.id))
    const boards = {}
    for (const id of order) {
      boards[id] = { dealt: deck.splice(0, 4), key: null, clues: null, submitted: false, points: null, correct: null }
    }
    if (settings.clueSeconds > 0) timer.start("clues", settings.clueSeconds)
    return { phase: "writing", order, boards, bi: 0, guess: null, timeUp: false }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.boards[id]?.submitted),
      // Time's up: anyone who hasn't submitted gets a blank board (skipped
      // later), as long as someone wrote real clues; if nobody has yet, that
      // happens the moment the first real board comes in. Work in progress
      // is dropped, as in the live game.
      onTimer(g, ctx) {
        g.timeUp = true
        blankLate(g, ctx)
      },
    },
    guessing: {
      waitingAmong: (g, ctx) => solvers(g, ctx),
      waitingOn: (g, ctx) => solvers(g, ctx).filter(id => !(g.guess.ready ?? []).includes(id)),
      onReady: maybeScore,
    },
    scored: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: (g, ctx) => solvers(g, ctx),
      waitingOn: (g, ctx) => solvers(g, ctx),
    },
    complete: {
      advance: "majority",
      onAdvance(g, ctx) { nextBoard(g, ctx, g.bi + 1) },
    },
  },

  actions: {
    submitBoard: {
      phase: ["writing"],
      run(g, ctx, { key, clues }) {
        const b = g.boards[ctx.player]
        if (!b) throw ctx.error("You don't have a board this game.")
        if (b.submitted) throw ctx.error("Yours is already in.")
        if (!Array.isArray(key) || key.length !== 4 || key.some(s => !s)) throw ctx.error("Fill all 4 slots.")
        const cards = key.map(s => s.card)
        if (new Set(cards).size !== 4 || !cards.every(c => b.dealt.includes(c))) throw ctx.error("Use your own 4 cards.")
        if (key.some(s => ![0, 1, 2, 3].includes(s.rot))) throw ctx.error("Fill all 4 slots.")
        if (!Array.isArray(clues) || clues.length !== 4) throw ctx.error("Write all 4 clues.")
        const list = clues.map(c => String(c ?? "").trim().slice(0, MAX_CLUE))
        if (list.some(c => !c)) throw ctx.error("Write all 4 clues.")
        const words = new Set(cards.flatMap(c => CARDS[c].map(w => w.toLowerCase())))
        for (const c of list) if (words.has(c.toLowerCase())) throw ctx.error(`"${c}" is one of your keywords. Pick a different clue.`)
        b.key = key.map(s => ({ card: s.card, rot: s.rot }))
        b.clues = list
        b.submitted = true
        if (g.timeUp) blankLate(g, ctx)
        else maybeStartGuessing(g, ctx)
      },
    },
    // The shared board. `from` is where this phone saw the card when the
    // drag started; if it has moved since, someone else got there first.
    moveCard: {
      phase: ["guessing"],
      who: solver,
      run(g, ctx, { card, to, from }) {
        const gs = g.guess
        const found = findCard(gs, card)
        if (!found) throw ctx.error("That card isn't on this board.")
        if (from !== undefined && from !== found.at) throw ctx.error("Someone else just moved that one.")
        if (to !== null && !(Number.isInteger(to) && to >= 0 && to < 4)) throw ctx.error("That's not a spot on the board.")
        if (to === found.at) return
        if ((found.at !== null && gs.locked[found.at]) || (to !== null && gs.locked[to])) throw ctx.error("That one's locked in.")
        gs.ready = []   // the board changed: everyone looks again
        const entry = found.entry
        if (found.at === null) gs.pool = gs.pool.filter(p => p.card !== card)
        else gs.slots[found.at] = null
        if (to === null) { gs.pool.push(entry); return }
        const displaced = gs.slots[to]
        gs.slots[to] = entry
        if (!displaced) return
        if (found.at === null) gs.pool.push(displaced)
        else gs.slots[found.at] = displaced
      },
    },
    rotateCard: {
      phase: ["guessing"],
      who: solver,
      run(g, ctx, { card }) {
        const found = findCard(g.guess, card)
        if (!found) throw ctx.error("That card isn't on this board.")
        if (found.at !== null && g.guess.locked[found.at]) throw ctx.error("That one's locked in.")
        found.entry.rot = (found.entry.rot + 1) % 4
        g.guess.ready = []
      },
    },
    // Ready when you like the board (or Not ready). Enough of you ready scores it.
    setReady: {
      phase: ["guessing"],
      who: solver,
      run(g, ctx, { ready = true }) {
        if (ready && g.guess.slots.some(s => !s)) throw ctx.error("Fill all 4 slots first.")
        g.guess.ready = (g.guess.ready ?? []).filter(id => id !== ctx.player)
        if (ready) g.guess.ready.push(ctx.player)
        maybeScore(g, ctx)
      },
    },
    secondAttempt: {
      phase: ["scored"],
      who: solver,
      run(g, ctx) {
        dealGuess(g, ctx, g.guess.locked)
        g.phase = "guessing"
      },
    },
  },

  view(g, me) {
    const v = { phase: g.phase, order: g.order, bi: g.bi, submitted: {}, results: [] }
    for (const id of g.order) v.submitted[id] = g.boards[id].submitted
    for (const id of g.order.slice(0, g.bi + 1)) {
      const b = g.boards[id]
      if (b.points !== null && (id !== owner(g) || g.phase === "complete")) v.results.push({ owner: id, points: b.points, blank: isBlank(b) })
    }
    const mine = me && g.boards[me]
    if (g.phase === "writing" && mine) v.mine = { dealt: mine.dealt, submitted: mine.submitted }
    if (g.phase !== "writing" && g.bi < g.order.length) {
      const b = board(g)
      v.board = { owner: owner(g), clues: b.clues, attempt: g.guess.attempt, locked: g.guess.locked, slots: g.guess.slots, pool: g.guess.pool, ready: g.guess.ready ?? [], points: b.points, correct: g.phase === "guessing" ? null : b.correct }
      if (g.phase === "complete" || me === owner(g)) v.board.key = b.key
    }
    v.total = g.order.reduce((a, id) => a + (g.boards[id].points ?? 0), 0)
    v.max = g.order.filter(id => g.boards[id].points !== null && !isBlank(g.boards[id])).length * 5
    return v
  },

  continueWithout() {
    return true
  },

  onLeave(g, id, ctx) {
    if (g.phase === "writing") { maybeStartGuessing(g, ctx); return }
    if (owner(g) === id) { nextBoard(g, ctx, g.bi + 1); return }
    if (g.phase === "guessing") { g.guess.ready = (g.guess.ready ?? []).filter(x => x !== id); maybeScore(g, ctx) }
  },

  endGame(g) {
    const total = g.order.reduce((a, id) => a + (g.boards[id].points ?? 0), 0)
    const solved = g.order.filter(id => g.boards[id].points !== null && !isBlank(g.boards[id])).length
    return {
      coop: {
        title: `${total} ${total === 1 ? "point" : "points"}`,
        lines: [`Out of ${solved * 5} possible.`],
      },
      boards: g.order.map(id => ({ owner: id, points: g.boards[id].points, blank: isBlank(g.boards[id]), clues: g.boards[id].clues ?? [], key: g.boards[id].key ?? null, correct: g.boards[id].correct ?? null })),
    }
  },
}
