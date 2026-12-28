// Mind Reader (Jack's "Associations" spec, 2026-12-19): everyone types words
// that go with a base word at the same time. A word scores for every other
// player who typed it, and more when it makes a known phrase with the base
// word. Then one player picks the next base word from what was typed.
//
// Phases: typing (a 3-second countdown, then the clock) → reveal (Claude
// checks for real terms first; then each different word lands once, worst
// to best, gets its labels and drops into its players' rows, on one shared
// timeline) → pick (the picker chooses) or wrap (the last round, or a round
// with nothing typed: 50%+ move on). A real term is a phrase or compound
// word that starts with the base word (sand castle, sandcastle).
import { keyOf, nextBase, afterWord, sameRoot, isGibberish } from "./words.js"
import NOUNS from "../../data/mindreader-nouns.json"
import { READY_SETTING } from "../../worker/room/lobbyRules.js"

const CHECK_MS = 10_000            // how long the real-term check may take
const MAX_WORDS = 150              // a round; only a stuck key gets here

// The reveal's timeline (Jack's mockup, 2026-12-20), in ms from when a word's
// bubble lands. A word that scores gets a label per reason, then the labels
// float away and the word flies down into its players' rows.
export const LEAD_MS = 600
export const FLY_MS = 560
export const FLOAT_MS = 520
export const TAIL_MS = 400
export function steps({ match, term }) {
  if (!match && !term) return { fly: 620, next: 1000 }
  const matchAt = match ? 800 : null
  const termAt = term ? 800 + (match ? 650 : 0) : null
  const fly = 800 + 650 * ((match ? 1 : 0) + (term ? 1 : 0)) + 250
  return { matchAt, termAt, float: fly, fly, next: fly + 850 }
}

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
const pickerOf = g => g.pickers[g.ri] ?? null
const totalRounds = g => g.pickers.length + 1

function randomBase(g, rng) {
  const fresh = NOUNS.filter(w => !g.chain.includes(w))
  return fresh[Math.floor(rng() * fresh.length)]
}

function startRound(g, ctx, base, pickedBy) {
  ctx.applyStaged()
  Object.assign(g, { phase: "typing", open: false, base, pickedBy, chips: [], done: [], order: null, startAt: null, revealed: false, checked: false, failed: false })
  g.chain.push(base)
  ctx.timer.start("countdown", 3)
}

// Everyone's done, or time's up. Matches are worked out here; the reveal
// waits for Claude's answer (onTask), or for the check timer if it never comes.
function toReveal(g, ctx) {
  const groups = new Map()
  g.chips.forEach(c => {
    if (!groups.has(c.key)) groups.set(c.key, groups.size)
    c.k = groups.get(c.key)
  })
  if (!g.chips.length) { finishRound(g, ctx); return }
  g.phase = "reveal"
  // One question per different word, however the base word was typed with it;
  // each remembers which words it answers for.
  g.asked = []
  g.chips.forEach((c, i) => {
    if (isGibberish(c.text)) return
    const text = afterWord(c.text, g.base)
    const had = g.asked.find(a => a.text === text)
    if (had) had.chips.push(i)
    else g.asked.push({ text, chips: [i] })
  })
  if (!g.asked.length) { g.checked = true; startReveal(g, ctx); return }
  ctx.timer.startMs("check", CHECK_MS)
  ctx.task("phrases", { base: g.base, words: g.asked.map(a => g.chips[a.chips[0]].text) })
}

function applyCheck(g, data) {
  g.checked = true
  g.failed = !data
  for (const i of data?.phrases ?? []) for (const c of g.asked[i].chips) g.chips[c].phrase = true
  for (const group of data?.same ?? []) {
    for (const a of group) for (const b of group) {
      const [x, y] = [a, b].map(i => g.chips[g.asked[i].chips[0]])
      if (x.k >= y.k || !sameRoot(x.key, y.key)) continue
      const from = y.k
      for (const c of g.chips) if (c.k === from) c.k = x.k
    }
  }
}

const worth = c => (c.phrase ? (c.n ? c.n * 2 : 2) : c.n)

// Every chip's points, worked out before the reveal so it can go worst to best.
function score(g) {
  for (const c of g.chips) {
    c.n = new Set(g.chips.filter(o => o.k === c.k && o.by !== c.by).map(o => o.by)).size
    c.pts = worth(c)
  }
  // Two of your own words can turn out to be one (bedwetting, bedwetter):
  // only the better one scores.
  for (const c of g.chips) {
    const mine = g.chips.filter(o => o.by === c.by && o.k === c.k)
    if (mine.length > 1 && c !== mine.reduce((a, b) => (b.pts > a.pts ? b : a))) c.pts = 0
  }
}

// One entry per different word, fewest points handed out first. When two
// tie, a match goes after a real term, then the order they were typed in.
// `at`: when its bubble lands, in ms after startAt.
function plan(g) {
  const groups = [...new Set(g.chips.map(c => c.k))].map(k => {
    const all = g.chips.filter(c => c.k === k)
    const first = g.chips.findIndex(c => c.k === k)
    return { k, first, match: all[0].n > 0, term: all.some(c => c.phrase), total: all.reduce((s, c) => s + c.pts, 0) }
  })
  groups.sort((a, b) => a.total - b.total || a.match - b.match || a.first - b.first)
  let at = LEAD_MS
  const order = groups.map(x => {
    const o = { k: x.k, at }
    at += steps(x).next
    return o
  })
  return { order, ms: at + TAIL_MS }
}

// The check is back (or gave up): score everything and start the show.
function startReveal(g, ctx) {
  if (g.startAt) return
  score(g)
  const { order, ms } = plan(g)
  g.order = order
  g.startAt = ctx.now
  ctx.timer.startMs("reveal", ms)
}

// Totals, the recap entry and the running highlights. Then someone picks,
// unless this was the last round or nobody typed anything.
function finishRound(g, ctx) {
  const round = {}
  if (g.chips.length) score(g)
  for (const id of active(ctx)) round[id] = 0
  for (const c of g.chips) round[c.by] = (round[c.by] ?? 0) + c.pts
  for (const [id, pts] of Object.entries(round)) g.scores[id] = (g.scores[id] ?? 0) + pts

  for (const k of new Set(g.chips.map(c => c.k))) {
    const all = g.chips.filter(c => c.k === k)
    const by = [...new Set(all.map(c => c.by))]
    if (by.length > (g.most?.count ?? 1)) g.most = { text: all[0].text, base: g.base, count: by.length }
    const top = Math.max(...all.map(c => c.pts))
    if (top > (g.best?.pts ?? 0)) {
      const winners = all.filter(c => c.pts === top)
      g.best = { text: winners[0].text, base: g.base, pts: top, by: winners.map(c => c.by) }
    }
  }
  g.past.push({ base: g.base, pickedBy: g.pickedBy, scores: round, words: g.chips.map(c => ({ by: c.by, text: c.text, n: c.n, pts: c.pts, phrase: !!c.phrase })) })
  g.phase = g.chips.length && pickerOf(g) ? "pick" : "wrap"
}

// The words are all out and the check is back: on to the badges.
function maybeFinish(g, ctx) {
  if (g.phase === "reveal" && g.revealed && g.checked) finishRound(g, ctx)
}

function maybeReveal(g, ctx) {
  if (g.phase === "typing" && g.open && ctx.enoughReady(active(ctx), g.done)) toReveal(g, ctx)
}

export default {
  id: "mindreader",
  name: "Mind Reader",
  title: ["Mind", "Reader"],
  tagline: "Type what everyone else is thinking",
  theme: {
    bg: "#B9A7F2", ink: "#1B1033",
    status: "#1B1033", statusInk: "#FFFFFF",
    dark: "#2A1B54", onDark: "#FFFFFF", mid: "#3A2870", onMid: "#FFFFFF",
    wl: "#55409A", onWl: "#FFFFFF", panel: "#E6DDFD", onPanel: "#1B1033",
    input: "#F0EAFF", onInput: "#1B1033",
    accent: "#FF5FA0", onAccent: "#1B1033", btn: "#FF5FA0", btnText: "#1B1033",
    notifBg: "#1B1033", onNotif: "#FFFFFF",
    nameInk: "#4A1FB0", nameOnMid: "#FF5FA0",
  },
  players: { min: 3, max: 10, continueMin: 2 },
  teams: "none",
  quiet: true,   // no turn or time's-up ping (Jack, 2026-12-19)
  settings: {
    seconds: { type: "choice", label: "Typing time", options: [10, 15, 20, 25, 30, 35, 40, 45], default: 20, midGame: true, format: s => `${s}s` },
    laps: { type: "choice", label: "Laps", options: [1, 2, 3], default: 1, note: "How many times each player picks the next word." },
    readyShare: { ...READY_SETTING, note: "When everyone is typing, the round ends once this many have tapped Done." },
  },

  lobbyInfo(players, settings) {
    return `${players.length * settings.laps + 1} rounds · ${settings.seconds}s to type`
  },

  // pickers[r] chooses the word after round r; nobody picks after the last.
  setup(ctx) {
    const order = shuffle(ctx.rng, ctx.players.map(p => p.id))
    const g = {
      ri: 0, pickers: Array.from({ length: ctx.settings.laps }, () => order).flat(),
      scores: Object.fromEntries(order.map(id => [id, 0])), chain: [], past: [], most: null, best: null, over: false,
    }
    startRound(g, ctx, randomBase(g, ctx.rng), null)
    return g
  },

  phases: {
    typing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.done.includes(id)),
      onReady: maybeReveal,
      onTimer(g, ctx, name) {
        if (name === "countdown") {
          g.open = true
          ctx.timer.startMs("type", ctx.settings.seconds * 1000)
        } else {
          toReveal(g, ctx)
        }
      },
    },
    reveal: {
      onTimer(g, ctx, name) {
        if (name === "reveal") g.revealed = true
        else if (!g.checked) { applyCheck(g, null); startReveal(g, ctx) }
        maybeFinish(g, ctx)
      },
    },
    pick: {
      waitingOn: g => [pickerOf(g)],
      needs: g => [pickerOf(g)],
    },
    wrap: {
      advance: "majority",
      onAdvance(g, ctx) {
        if (!pickerOf(g)) { g.over = true; ctx.end(); return }
        g.ri++
        startRound(g, ctx, randomBase(g, ctx.rng), null)
      },
    },
  },

  // Slow work the room runs for the game (Room.js), then hands to onTask.
  tasks: {
    async phrases(env, input) {
      const { checkPhrases } = await import("./phrases.js")
      return checkPhrases(env, input)
    },
  },

  // `data` is null when the check failed: matches still count.
  onTask(g, ctx, name, data) {
    if (g.phase !== "reveal" || g.checked) return
    applyCheck(g, data)
    startReveal(g, ctx)
  },

  actions: {
    addWord: {
      phase: ["typing"],
      run(g, ctx, { text }) {
        if (!g.open) throw ctx.error("Wait for the word.")
        if (g.done.includes(ctx.player)) throw ctx.error("You've already tapped Done.")
        const t = String(text ?? "").trim().replace(/\s+/g, " ").slice(0, 40)
        if (!t) throw ctx.error("Type a word first.")
        const key = keyOf(t, g.base)
        if (!key) throw ctx.error("That's the base word. Add something to it.")
        const mine = g.chips.filter(c => c.by === ctx.player)
        if (mine.some(c => c.key === key)) throw ctx.error("You already have that one.")
        if (mine.length >= MAX_WORDS) throw ctx.error("That's plenty of words for one round.")
        g.chips.push({ by: ctx.player, text: t, key })
      },
    },
    finishTyping: {
      phase: ["typing"],
      run(g, ctx) {
        if (!g.open) throw ctx.error("Wait for the word.")
        if (!g.done.includes(ctx.player)) g.done.push(ctx.player)
        maybeReveal(g, ctx)
      },
    },
    pickWord: {
      phase: ["pick"],
      who: (g, id) => pickerOf(g) === id || "It isn't your turn to pick.",
      run(g, ctx, { chip }) {
        const c = Number.isInteger(chip) ? g.chips[chip] : null
        if (!c) throw ctx.error("Pick one of the words.")
        g.ri++
        startRound(g, ctx, nextBase(c.text, g.base, c.phrase || g.failed), ctx.player)
      },
    },
  },

  // Nobody sees the base word before the countdown ends, or anyone else's
  // words before the reveal.
  view(g, me) {
    const v = {
      phase: g.phase, ri: g.ri, total: totalRounds(g), scores: g.scores,
      picker: pickerOf(g), pickedBy: g.pickedBy, base: g.phase !== "typing" || g.open ? g.base : null,
    }
    if (g.phase === "typing") {
      return { ...v, open: g.open, done: g.done, mine: g.chips.filter(c => c.by === me).map(c => c.text) }
    }
    v.revealed = g.revealed
    v.failed = g.failed
    v.order = g.order
    v.startAt = g.startAt
    // Points are only worked out once the check is back.
    v.chips = g.chips.map(c => ({ by: c.by, text: c.text, k: c.k, n: c.n ?? 0, pts: c.pts ?? 0, phrase: !!c.phrase, next: nextBase(c.text, g.base, c.phrase || g.failed) }))
    if (g.over) Object.assign(v, { chain: g.chain, past: g.past, most: g.most, best: g.best })
    return v
  },

  secrets(g) {
    if (g.phase !== "typing") return []
    const texts = [...new Set(g.chips.map(c => c.text))]
    return [
      ...(g.open ? [] : [{ value: g.base, visibleTo: [] }]),
      ...texts.map(value => ({ value, visibleTo: g.chips.filter(c => c.text === value).map(c => c.by) })),
    ]
  },

  continueWithout() {
    return true
  },

  // Their words stay in; their turns to pick are dropped, so the game gets
  // shorter. If it was their pick now, the next player in line takes it.
  onLeave(g, id, ctx) {
    // A round nobody typed in has already used up its picker's turn.
    const from = g.phase === "wrap" ? g.ri + 1 : g.ri
    g.pickers = g.pickers.filter((p, i) => i < from || p !== id)
    if (g.phase === "pick" && !pickerOf(g)) g.phase = "wrap"
    maybeReveal(g, ctx)
  },

  endGame(g) {
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score })) }
  },
}
