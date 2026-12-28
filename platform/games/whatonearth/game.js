// What On Earth: each round two players are co-Earthlings beaming a secret
// word to everyone else, the Aliens. Their clue is a phrase in which
// each word begins with the next letter on a shared translator card, in order
// (a blank is any letter); the Aliens guess out loud.
// Three attempts per word, each with more blanks. Everyone is an Earthling
// twice. With exactly 3 players it's cooperative: one shared score.
//
// Ported from the live woe_* SQL (start_game's rotation, generate_letters,
// award_points, swap_word, the staged turn timer). Decisions applied
// (rebuild/AUDIT.md section 9): the minimum is 3, so the 3-player co-op mode
// is reachable (item 2); only the Earthlings pause, anyone resumes (SPEC
// 9.4.2); the room continues without an Alien, and if an Earthling leaves
// their partner carries on alone (item 19.23). The word only reaches the
// Earthlings' phones (AUDIT bug 1).
import FALLBACK from "../../data/whatonearth-words.json"

export const TIMER_OPTIONS = [30, 45, 60, 90, 120, 0]
const INTRO_S = 3
const ATTEMPTS = 3
const BLANKS = { 1: 1, 2: 2, 3: 4 }

// Common letters and strong word starters, enough vowels to form words, and
// none of J, Q, X, Z (woe_generate_letters).
const WEIGHTS = { A: 8, E: 9, I: 6, O: 6, U: 3, S: 9, T: 8, R: 7, C: 7, N: 6, P: 6, B: 5, M: 5, D: 5, L: 5, H: 4, F: 4, G: 4, W: 3, Y: 3, V: 2, K: 2 }
const POOL = Object.entries(WEIGHTS).flatMap(([l, w]) => Array(w).fill(l))

// 7 to 10 slots; 1, 2 or 4 of them blank ("_"), never two blanks side by side.
export function generateLetters(rng, attempt) {
  const length = 7 + Math.floor(rng() * 4)
  const blanks = BLANKS[attempt] ?? 4
  // Placing blanks one at a time can box itself in (7 slots, blanks at 1, 3
  // and 5 leave no room for a fourth), so start over until they all fit.
  let spots = new Set()
  for (let round = 0; round < 50 && spots.size < blanks; round++) {
    spots = new Set()
    for (let tries = 0; spots.size < blanks && tries < 200; tries++) {
      const pos = Math.floor(rng() * length)
      if (!spots.has(pos) && !spots.has(pos - 1) && !spots.has(pos + 1)) spots.add(pos)
    }
  }
  let out = ""
  for (let i = 0; i < length; i++) out += spots.has(i) ? "_" : POOL[Math.floor(rng() * POOL.length)]
  return out
}

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Round r pairs player r with player r+1 (in a shuffled order), so everyone
// is an Earthling twice, with a different partner each time.
function buildRotation(rng, ids) {
  const order = shuffle(rng, ids)
  return order.map((id, i) => [id, order[(i + 1) % order.length]])
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
export const earthlings = g => g.rotation[g.ri] ?? []
const isEarthling = (g, id) => earthlings(g).includes(id)
const aliensOf = (g, ctx) => active(ctx).filter(id => !isEarthling(g, id))
export const pointsFor = attempt => 4 - attempt

function nextWord(g) {
  g.wi++
  if (g.wi >= g.words.length) g.wi = 0
}

function startAttempt(g, ctx) {
  ctx.applyStaged()
  g.letters = generateLetters(ctx.rng, g.attempt)
  g.timeUp = false
  g.phase = "playing"
  if (ctx.settings.turnSeconds > 0) ctx.timer.start("attempt", ctx.settings.turnSeconds)
}

function toIntro(g, ctx) {
  g.phase = "intro"
  g.letters = null
  ctx.timer.start("intro", INTRO_S)
}

function finishRound(g, ctx, alien) {
  g.last = { word: g.words[g.wi], earthlings: earthlings(g).slice(), alien, points: alien ? pointsFor(g.attempt) : 0 }
  nextRound(g, ctx)
}

function nextRound(g, ctx) {
  if (g.ri + 1 >= g.rotation.length) { ctx.end(); return }
  g.ri++
  g.attempt = 1
  g.swapUsed = false
  g.letters = null
  g.timeUp = false
  nextWord(g)
  g.phase = "ready"
}

const earthlingOnly = (g, id) => isEarthling(g, id) || "Only this round's Earthlings can do that."

export default {
  id: "whatonearth",
  name: "What On Earth",
  title: ["What On", "Earth"],
  tagline: "Translate words for aliens",
  theme: {
    bg: "#1A1F2E", ink: "#FFFFFF",
    status: "#111419", statusInk: "#FFFFFF",
    dark: "#111419", onDark: "#FFFFFF", mid: "#151922", onMid: "#FFFFFF",
    wl: "#2D3745", onWl: "#FFFFFF", panel: "#2D3745", onPanel: "#FFFFFF",
    input: "#2D3745", onInput: "#FFFFFF",
    accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
    notifBg: "#0D0D15", onNotif: "#FFFFFF",
    nameInk: "#FBDF54", nameOnMid: "#FBDF54",
  },
  players: { min: 3, max: null },
  teams: "none",
  settings: {
    turnSeconds: { type: "choice", label: "Attempt timer", options: TIMER_OPTIONS, default: 30, midGame: true, next: "attempt", format: s => (s ? `${s}s` : "Off") },
  },

  lobbyInfo(players) {
    const n = players.length
    if (n === 3) return "3 rounds · 3 players play together for one score"
    return n ? `${n} rounds · everyone is an Earthling twice` : "Everyone is an Earthling twice"
  },

  // Claude writes this game's words (worker only); offline, the words left
  // in the old Supabase pool.
  async prepare(env, helpers) {
    const { generateWords } = await import("./words.js")
    return generateWords(env, helpers)
  },
  prepareOffline(rng) {
    return { words: shuffle(rng, FALLBACK) }
  },

  setup({ players, prepared, rng }) {
    const rotation = buildRotation(rng, players.map(p => p.id))
    // A word per round plus a New word each; topped up from the fallback.
    const words = [...new Set(prepared?.words ?? [])]
    for (const w of shuffle(rng, FALLBACK)) if (words.length < rotation.length * 2 && !words.includes(w)) words.push(w)
    return {
      phase: "ready",
      coop: players.length === 3,
      rotation,
      words,
      wi: 0,
      ri: 0,
      attempt: 1,
      swapUsed: false,
      letters: null,
      timeUp: false,
      last: null,
      scores: Object.fromEntries(players.map(p => [p.id, 0])),
      group: 0,
    }
  },

  phases: {
    // Either Earthling taps Ready.
    ready: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: g => earthlings(g),
      waitingOn: g => earthlings(g),
      needs: g => earthlings(g),
    },
    // "Attempt 2 · Earthlings giving clues", then the letters.
    intro: {
      onTimer(g, ctx) { startAttempt(g, ctx) },
    },
    playing: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: g => earthlings(g),
      waitingOn: g => earthlings(g),
      needs: g => earthlings(g),
      onTimer(g) { g.timeUp = true },
    },
  },

  actions: {
    begin: {
      phase: ["ready"],
      who: earthlingOnly,
      run(g, ctx) { toIntro(g, ctx) },
    },
    // Who figured it out: an Alien, or nobody (alien: null). Works while the
    // clock runs (Got it!) and after it stops.
    award: {
      phase: ["playing"],
      who: earthlingOnly,
      run(g, ctx, { alien = null }) {
        if (alien !== null) {
          if (!aliensOf(g, ctx).includes(alien)) throw ctx.error("Pick one of the Aliens.")
          const pts = pointsFor(g.attempt)
          for (const id of [...earthlings(g), alien]) g.scores[id] = (g.scores[id] ?? 0) + pts
          g.group += pts
          finishRound(g, ctx, alien)
          return
        }
        if (g.attempt < ATTEMPTS) {
          g.attempt++
          toIntro(g, ctx)
          return
        }
        finishRound(g, ctx, null)
      },
    },
    endEarly: {
      phase: ["playing"],
      who: earthlingOnly,
      run(g, ctx) {
        if (g.timeUp) return
        g.timeUp = true
        ctx.timer.cancel("attempt")
      },
    },
    // Once per round, on the first attempt: a fresh word and a fresh clock.
    // The old word is never shown again.
    newWord: {
      phase: ["playing"],
      who: earthlingOnly,
      run(g, ctx) {
        if (g.swapUsed) throw ctx.error("You've already had a new word this round.")
        if (g.attempt !== 1) throw ctx.error("New words are only for the first attempt.")
        if (g.timeUp) throw ctx.error("Time's up for this attempt.")
        g.swapUsed = true
        nextWord(g)
        if (ctx.settings.turnSeconds > 0) ctx.timer.start("attempt", ctx.settings.turnSeconds)
      },
    },
    // Menu → Scores: anyone can fix a score.
    adjustScore: {
      roomPhase: ["playing", "ended"],
      whilePaused: true,
      run(g, ctx, { playerId, delta }) {
        if (delta !== 1 && delta !== -1) throw ctx.error("Scores change by 1 at a time.")
        if (g.coop) { g.group = Math.max(0, g.group + delta); return }
        if (!(playerId in g.scores)) throw ctx.error("Unknown player.")
        g.scores[playerId] = Math.max(0, g.scores[playerId] + delta)
      },
    },
  },

  canPause(g, id) {
    return isEarthling(g, id) || "Only the Earthlings can pause."
  },

  view(g, me) {
    const v = {
      phase: g.phase, coop: g.coop, rounds: g.rotation.length, ri: g.ri, attempt: g.attempt,
      earthlings: earthlings(g), letters: g.letters, timeUp: g.timeUp, swapUsed: g.swapUsed,
      last: g.last, scores: g.scores, group: g.group, maxGroup: g.rotation.length * 3,
    }
    if (g.phase === "playing" && me && isEarthling(g, me)) v.word = g.words[g.wi]
    return v
  },

  secrets(g) {
    return [{ value: g.words[g.wi], visibleTo: g.phase === "playing" ? earthlings(g) : [] }]
  },

  continueWithout() {
    return true
  },

  // An Alien just stops guessing. An Earthling's partner carries on alone
  // for every round still to come; a round with nobody left is skipped.
  onLeave(g, id, ctx) {
    delete g.scores[id]
    const wasCurrent = isEarthling(g, id)
    g.rotation = g.rotation.map((pair, i) => (i < g.ri ? pair : pair.filter(x => x !== id)))
    const currentEmpty = wasCurrent && !earthlings(g).length
    g.rotation = g.rotation.filter((pair, i) => i < g.ri || pair.length > 0)
    if (!currentEmpty) return
    // The current round lost both Earthlings, so the next round has moved
    // into its place: start it.
    if (g.ri >= g.rotation.length) { ctx.end(); return }
    g.attempt = 1
    g.swapUsed = false
    g.letters = null
    g.timeUp = false
    nextWord(g)
    g.phase = "ready"
  },

  endGame(g) {
    if (g.coop) {
      const max = g.rotation.length * 3
      return {
        coop: {
          title: g.group === max ? "A perfect score!" : "Translation complete!",
          lines: [`${g.group} out of ${max} points, together.`],
        },
      }
    }
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score })) }
  },
}
