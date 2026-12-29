// Typecast: a cooperative casting game. Everyone gets a handful of random
// words and, at the same time, casts one onto each name on their board,
// leaving the extras out. Then, one board at a time, the group rebuilds that
// caster's picks on one shared board and scores a point per match.
//
// Ported from the live tc_* SQL (tc_open_roster, tc_lock_roster,
// tc_submit_key, tc_set_pending, tc_submit_guess_ready,
// tc_submit_reveal_ready) and the play page. Decisions applied
// (rebuild/AUDIT.md section 9): the design is confirmed as is, with the rules
// rewritten from the code (item 17.11); the room can continue without
// someone, whose board is skipped (item 19.22). A caster's picks never reach
// another phone before the reveal (AUDIT bug 1), and the score is added once,
// by construction (bug 2).
import { moveChip } from "../../worker/room/board.js"
import { READY_SETTING } from "../../worker/room/lobbyRules.js"
import IDEAS from "../../data/random-ideas.json"

export const MAX_NAMES = 4
export const MAX_SWAP = 4   // words you can trade in, once a game (Jack, 2026-12-29)

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
const caster = g => g.order[g.gi]
const board = g => g.boards[caster(g)]
const guessers = (g, ctx) => active(ctx).filter(id => id !== caster(g))

// Deal every caster a board (tc_lock_roster). With 4 names or fewer, everyone
// casts onto every name, themselves included. With more, each caster gets the
// next 4 names round a shuffled circle, so everyone is cast onto equally.
function deal(g, ctx) {
  const ids = active(ctx)
  const targets = shuffle(ctx.rng, [...ids, ...g.names.map(n => n.id)])
  const per = Math.min(targets.length, MAX_NAMES)
  const words = shuffle(ctx.rng, [...new Set(IDEAS)]).slice(0, 2 * per * ids.length)
  g.order = shuffle(ctx.rng, ids)
  g.boards = {}
  g.order.forEach((id, i) => {
    const at = targets.indexOf(id)
    const slots = targets.length <= MAX_NAMES ? targets : Array.from({ length: MAX_NAMES }, (_, k) => targets[(at + 1 + k) % targets.length])
    g.boards[id] = {
      slots,
      words: words.slice(i * 2 * per, (i + 1) * 2 * per),
      cast: slots.map(() => null),
      submitted: false,
      swapped: null,   // the new words, once you've used your one swap
    }
  })
  g.phase = "casting"
}

function maybeStartGuessing(g, ctx) {
  const ids = active(ctx)
  if (!ids.length || !ids.every(id => g.boards[id]?.submitted)) return
  g.order = g.order.filter(id => ids.includes(id))
  g.gi = -1
  nextBoard(g, ctx)
}

// On to the next caster still here, or the end.
function nextBoard(g, ctx) {
  const ids = active(ctx)
  do g.gi++
  while (g.gi < g.order.length && !ids.includes(caster(g)))
  if (g.gi >= g.order.length) { g.phase = "over"; ctx.end(); return }
  const b = board(g)
  b.pool = shuffle(ctx.rng, b.cast)
  b.guess = b.slots.map(() => null)
  g.ready = []
  g.changed = []
  g.phase = "guessing"
}

function maybeReveal(g, ctx) {
  if (!ctx.enoughReady(guessers(g, ctx), g.ready)) return
  const b = board(g)
  b.correct = b.slots.filter((_, i) => b.guess[i] === b.cast[i]).length
  g.score += b.correct
  g.played += b.slots.length
  g.phase = "reveal"
}

const chipId = word => `w:${word}`
const wordOf = chip => String(chip).slice(2)

export default {
  id: "typecast",
  name: "Typecast",
  title: ["Typecast"],
  tagline: "Cast a word onto everyone, then guess how everyone else did.",
  theme: {
    bg: "#D24E35", ink: "#FFF1EA",
    status: "#B83A22", statusInk: "#FFF1EA",
    dark: "#B83A22", onDark: "#FFF1EA", mid: "#A33420", onMid: "#FFF1EA",
    wl: "#8E2D1B", onWl: "#FFF1EA", panel: "#B83A22", onPanel: "#FFF1EA",
    input: "#FBD7CC", onInput: "#2A2D34",
    accent: "#FFF1EA", onAccent: "#2A2D34", btn: "#2A2D34", btnText: "#FFF1EA",
    notifBg: "#5C1E10", onNotif: "#FFF1EA",
    nameInk: "#2A2D34", nameOnMid: "#FFF1EA",
  },
  players: { min: 3, max: null },
  teams: "none",
  settings: { readyShare: READY_SETTING },

  lobbyInfo(players) {
    return players.length === 3 ? "With 3 players you can add a 4th name to cast onto" : "Everyone casts onto 4 names"
  },

  // With exactly 3 players the room first decides who gets words: it can
  // add names that aren't playing (an absent friend, a fictional character)
  // up to 4 in all. With 4 or more it goes straight to casting.
  setup(ctx) {
    const g = { phase: "roster", names: [], boards: {}, order: [], gi: 0, ready: [], changed: [], score: 0, played: 0 }
    if (active(ctx).length >= MAX_NAMES) deal(g, ctx)
    return g
  },

  phases: {
    roster: {},
    casting: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.boards[id]?.submitted),
    },
    guessing: {
      waitingAmong: (g, ctx) => guessers(g, ctx),
      waitingOn: (g, ctx) => guessers(g, ctx).filter(id => !g.ready.includes(id)),
      onReady: maybeReveal,
    },
    reveal: {
      advance: "majority",
      onAdvance: (g, ctx) => nextBoard(g, ctx),
    },
  },

  actions: {
    addName: {
      phase: ["roster"],
      run(g, ctx, { name }) {
        const n = String(name ?? "").trim().slice(0, 40)
        if (!n) throw ctx.error("Type a name first.")
        if (active(ctx).length + g.names.length >= MAX_NAMES) throw ctx.error(`A game can have at most ${MAX_NAMES} names.`)
        const taken = [...ctx.players.filter(p => !p.left).map(p => p.name), ...g.names.map(x => x.name)]
        if (taken.some(t => t.toLowerCase() === n.toLowerCase())) throw ctx.error(`${n} is already on the list.`)
        g.names.push({ id: `n${g.names.length + 1}:${n}`, name: n })
      },
    },
    removeName: {
      phase: ["roster"],
      run(g, ctx, { id }) {
        g.names = g.names.filter(n => n.id !== id)
      },
    },
    lockRoster: {
      phase: ["roster"],
      run(g, ctx) {
        deal(g, ctx)
      },
    },
    // Moves on your own casting board. Saved, so a reload keeps your place.
    castMove: {
      phase: ["casting"],
      run(g, ctx, { chip, to, from }) {
        const b = g.boards[ctx.player]
        if (!b) throw ctx.error("You don't have a board this game.")
        if (b.submitted) throw ctx.error("Your casting is in.")
        try {
          b.cast = moveChip(b.cast.map(w => w && chipId(w)), { chip, to: to ?? null, from }, { chips: b.words.map(chipId) }).map(c => c && wordOf(c))
        } catch (e) {
          throw ctx.error(e.message)
        }
      },
    },
    // Once a game: trade up to 4 of your words for new random ones, each in
    // the old one's place. A word already on a name comes off it.
    swapWords: {
      phase: ["casting"],
      run(g, ctx, { words }) {
        const b = g.boards[ctx.player]
        if (!b) throw ctx.error("You don't have a board this game.")
        if (b.submitted) throw ctx.error("Your casting is in.")
        if (b.swapped) throw ctx.error("You already swapped your words.")
        const out = Array.isArray(words) ? [...new Set(words)] : []
        if (!out.length || out.some(w => !b.words.includes(w))) throw ctx.error("Pick the words to swap first.")
        if (out.length > MAX_SWAP) throw ctx.error(`You can swap up to ${MAX_SWAP} words.`)
        // Never a word anyone has, or one that was already traded in.
        const seen = new Set([...Object.values(g.boards).flatMap(x => x.words), ...(g.traded ?? [])])
        const fresh = shuffle(ctx.rng, [...new Set(IDEAS)].filter(w => !seen.has(w))).slice(0, out.length)
        g.traded = [...(g.traded ?? []), ...out]
        b.words = b.words.map(w => (out.includes(w) ? fresh[out.indexOf(w)] : w))
        b.cast = b.cast.map(w => (out.includes(w) ? null : w))
        b.swapped = fresh
      },
    },
    submitCasting: {
      phase: ["casting"],
      run(g, ctx) {
        const b = g.boards[ctx.player]
        if (!b) throw ctx.error("You don't have a board this game.")
        if (b.submitted) return
        if (b.cast.some(w => !w)) throw ctx.error("Cast a word onto each name first.")
        b.submitted = true
        maybeStartGuessing(g, ctx)
      },
    },
    // The group's shared guess. Any change un-readies everyone.
    guessMove: {
      phase: ["guessing"],
      run(g, ctx, { chip, to, from }) {
        if (ctx.player === caster(g)) throw ctx.error("It's your board: watch them guess.")
        const b = board(g)
        let next
        try {
          next = moveChip(b.guess.map(w => w && chipId(w)), { chip, to: to ?? null, from }, { chips: b.pool.map(chipId) }).map(c => c && wordOf(c))
        } catch (e) {
          throw ctx.error(e.message)
        }
        if (next.every((w, i) => w === b.guess[i])) return
        b.guess = next
        g.changed = [...new Set([...g.changed, ...g.ready])]
        g.ready = []
      },
    },
    setReady: {
      phase: ["guessing"],
      run(g, ctx, { ready }) {
        if (ctx.player === caster(g)) throw ctx.error("It's your board: watch them guess.")
        if (!ready) {
          g.ready = g.ready.filter(id => id !== ctx.player)
          return
        }
        if (board(g).guess.some(w => !w)) throw ctx.error("Place every word first.")
        if (!g.ready.includes(ctx.player)) g.ready.push(ctx.player)
        g.changed = g.changed.filter(id => id !== ctx.player)
        maybeReveal(g, ctx)
      },
    },
  },

  // Your own words and casting are yours alone until your board is guessed;
  // the caster's picks come out at the reveal.
  view(g, me) {
    const v = { phase: g.phase, names: g.names, score: g.score, played: g.played, total: g.order.length, gi: g.gi }
    if (g.phase === "casting") {
      const b = me && g.boards[me]
      v.mine = b ? { slots: b.slots, words: b.words, cast: b.cast, submitted: b.submitted, swapped: b.swapped ?? null } : null
    }
    if (g.phase === "guessing" || g.phase === "reveal") {
      const b = board(g)
      v.caster = caster(g)
      v.slots = b.slots
      v.pool = b.pool
      v.guess = b.guess
      v.ready = g.ready
      v.changed = !!me && g.changed.includes(me)
      if (g.phase === "reveal") { v.cast = b.cast; v.correct = b.correct }
    }
    if (g.phase === "over") {
      v.past = g.order.filter(id => g.boards[id]?.correct != null).map(id => {
        const b = g.boards[id]
        return { caster: id, slots: b.slots, cast: b.cast, guess: b.guess, correct: b.correct, left: b.words.filter(w => !b.cast.includes(w)) }
      })
    }
    return v
  },

  secrets(g) {
    const out = []
    for (const [id, b] of Object.entries(g.boards)) {
      if (g.phase === "casting") for (const w of b.words) out.push({ value: w, visibleTo: [id] })
    }
    return out
  },

  continueWithout() {
    return true
  },

  // Their board is skipped. They stay a name on everyone else's board.
  onLeave(g, id, ctx) {
    if (g.phase === "casting") {
      delete g.boards[id]
      g.order = g.order.filter(x => x !== id)
      maybeStartGuessing(g, ctx)
      return
    }
    if (g.phase === "guessing") {
      g.ready = g.ready.filter(x => x !== id)
      g.changed = g.changed.filter(x => x !== id)
      if (caster(g) === id) nextBoard(g, ctx)
      else maybeReveal(g, ctx)
    }
  },

  endGame(g) {
    const pct = g.played ? g.score / g.played : 0
    const title = pct >= 0.85 ? "Telepathic." : pct >= 0.6 ? "Seriously in sync." : pct >= 0.35 ? "Getting to know each other." : "Total strangers."
    return { coop: { title, lines: [`The group matched ${g.score} of ${g.played}.`] } }
  },
}
