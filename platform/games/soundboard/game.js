// Sound Board: Boys against Girls. Everyone writes 5 words, which become
// the pool. 9 of them sit on the board, each worth 1 to 9 points. On your
// turn you secretly pick 1 to 3 board words, then after a quick 3-2-1
// countdown (1.5 s) you get 4, 7 or 10 seconds (a setting) to make sounds
// for them (no talking, no miming). Your
// side picks up to 3 words together and submits once: +value for each word
// you meant that they found, -value for each one they missed and for each
// wrong pick. Found words leave the board and new ones take their place;
// every word that survives a turn gains 1 point (up to 9). First side to
// the target wins.
//
// Ported from the live sb_* SQL (sb_submit_words, sb_fill_positions,
// sb_lock_selection, sb_submit_team_guess, sb_maybe_finish_turn,
// sb_submit_topup_words). Decisions applied (rebuild/AUDIT.md section 9):
// the results close at 50%+ (item 17.10) and the top-up waits for everyone,
// with Continue without for anyone away; someone who leaves is skipped as
// It and from the top-up (item 19.19). The It's picks stay on their phone
// until the results (AUDIT secret leaks), and one turn scores once (AUDIT
// bug 13).

export const HAND = 5
export const TOPUP = 3
export const SLOTS = 9
export const MAX_PICKS = 3
export const MAX_VALUE = 9
export const COUNTDOWN_MS = 1500
export const SOUND_TIMES = [4, 7, 10]
export const SIDES = ["boys", "girls"]
export const SIDE_NAME = { boys: "Boys", girls: "Girls" }
const other = t => (t === "boys" ? "girls" : "boys")

// A word the side missed stays on the board, so until the game is over no
// phone learns which one it was: only its value, for the round's total.
const hideMissed = (last, over) => (last && !over ? { ...last, missed: last.missed.map(w => ({ value: w.value })) } : last)

const cleanWord = w => String(w ?? "").trim().replace(/\s+/g, " ").slice(0, 40)
const active = ctx => ctx.players.filter(p => !p.left)
const members = (ctx, team) => active(ctx).filter(p => p.team === team).map(p => p.id)
const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
export const guessersOf = (g, ctx) => members(ctx, g.turn).filter(id => id !== g.it)

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Each empty slot gets a random pool word worth 1.
function fill(g, ctx, slots) {
  for (const i of slots) {
    if (!g.pool.length) break
    const k = Math.floor(ctx.rng() * g.pool.length)
    const id = g.pool.splice(k, 1)[0]
    g.words[id].value = 1
    g.board[i] = id
  }
}

function addWords(g, ctx, words, count, by) {
  const list = Array.isArray(words) ? words.slice(0, count).map(cleanWord) : []
  if (list.length < count || list.some(w => !w)) throw ctx.error(`Fill in all ${count} before submitting.`)
  const lower = list.map(w => w.toLowerCase())
  if (new Set(lower).size < count) throw ctx.error("No duplicates allowed.")
  const taken = list.find(w => Object.values(g.words).some(x => x.text.toLowerCase() === w.toLowerCase()))
  if (taken) throw ctx.error(`"${taken}" was already submitted. Try something else.`)
  for (const text of list) {
    const id = `w${g.nextWord++}`
    g.words[id] = { id, text, by, value: 1, scoredBy: [] }
    g.pool.push(id)
  }
}

// The next It: the side whose turn it is, in its own rotation. Players
// who have left are skipped.
function nextIt(g, ctx, team) {
  const order = g.order[team].filter(id => members(ctx, team).includes(id))
  if (!order.length) return null
  return order[g.idx[team] % order.length]
}

function startTurn(g, ctx, team) {
  g.turn = team
  g.it = nextIt(g, ctx, team)
  g.picks = []
  g.guess = []
  g.guessBy = {}
  g.phase = "board"
}

// A scored turn: the side's rotation moves on.
function endTurn(g) {
  g.idx[g.turn]++
  g.turnN++
}

const isGuesser = (g, ctx, id) => teamOf(ctx, id) === g.turn && id !== g.it

export default {
  id: "soundboard",
  name: "Sound Board",
  title: ["Sound", "Board"],
  tagline: "Make the sounds. Your team guesses what you meant",
  theme: {
    // Steel blue with amber buttons, so the warm word cards stand out (picked 2026-11-01).
    bg: "#3F5F8A", ink: "#FFFFFF",
    status: "#283F5E", statusInk: "#FFFFFF",
    dark: "#283F5E", onDark: "#FFFFFF", mid: "#36537A", onMid: "#FFFFFF",
    wl: "#4D71A0", onWl: "#FFFFFF", panel: "#36537A", onPanel: "#FFFFFF",
    input: "#4D71A0", onInput: "#FFFFFF",
    accent: "#FFB547", onAccent: "#000000", btn: "#FFB547", btnText: "#2A1A05",
    notifBg: "#1A2A40", onNotif: "#FFFFFF",
    nameInk: "#FFB547", nameOnMid: "#FFB547",
    cardInk: "#2A303C",
  },
  players: { min: 4, max: null },
  teams: "boysGirls",
  teamMin: 2,
  settings: {
    firstTeam: { type: "choice", label: "First turn", options: ["girls", "boys"], default: "girls", format: t => SIDE_NAME[t] },
    soundTime: { type: "choice", label: "Time to make sounds", options: SOUND_TIMES, default: 4, format: v => `${v} seconds` },
    winScore: { type: "choice", label: "Points to win", options: [10, 12, 14, 16, 18, 20, 25, 30, 40, 50], default: 16 },
  },

  lobbyInfo(players, settings) {
    return `${SIDE_NAME[settings.firstTeam]} go first · ${settings.soundTime ?? 4} seconds of sounds · first to ${settings.winScore} points`
  },

  setup({ players, settings }) {
    const order = {}
    for (const t of SIDES) order[t] = players.filter(p => p.team === t).map(p => p.id)
    return {
      phase: "submit", words: {}, nextWord: 1, pool: [], board: Array(SLOTS).fill(null),
      written: {}, topped: {}, order, idx: { boys: 0, girls: 0 }, turn: settings.firstTeam, it: null,
      picks: [], guess: [], guessBy: {}, scores: { boys: 0, girls: 0 }, last: null, past: [], winner: null, turnN: 0,
      win: settings.winScore, soundS: settings.soundTime ?? 4,
    }
  },

  phases: {
    submit: {
      waitingOn: (g, ctx) => active(ctx).map(p => p.id).filter(id => !g.written[id]),
      waitingAmong: (g, ctx) => active(ctx).map(p => p.id),
    },
    board: {
      waitingOn: g => [g.it],
      needs: g => [g.it],
    },
    countdown: {
      onTimer(g, ctx) {
        g.phase = "sounds"
        ctx.timer.start("sounds", g.soundS)
      },
    },
    sounds: {
      onTimer(g) { g.phase = "guessing" },
    },
    guessing: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: (g, ctx) => guessersOf(g, ctx),
      waitingOn: (g, ctx) => guessersOf(g, ctx),
    },
    // Everyone reads the result; 50%+ moves on.
    results: {
      advance: "majority",
      onAdvance(g, ctx) {
        if (g.winner) { ctx.end(); return }
        if (g.pool.length < TOPUP) { g.topped = {}; g.phase = "topup"; return }
        startTurn(g, ctx, other(g.last.team))
      },
    },
    topup: {
      waitingOn: (g, ctx) => active(ctx).map(p => p.id).filter(id => !g.topped[id]),
      waitingAmong: (g, ctx) => active(ctx).map(p => p.id),
    },
  },

  actions: {
    submitWords: {
      phase: ["submit"],
      run(g, ctx, { words }) {
        if (g.written[ctx.player]) throw ctx.error("Your words are already in.")
        addWords(g, ctx, words, HAND, ctx.player)
        g.written[ctx.player] = true
        if (active(ctx).every(p => g.written[p.id])) {
          fill(g, ctx, [...Array(SLOTS).keys()])
          startTurn(g, ctx, g.turn)
        }
      },
    },
    lockIn: {
      phase: ["board"],
      who: (g, id) => g.it === id || "It's not your turn to pick.",
      run(g, ctx, { ids }) {
        const pick = [...new Set(Array.isArray(ids) ? ids : [])]
        if (!pick.length || pick.length > MAX_PICKS) throw ctx.error("Pick 1 to 3 words.")
        if (pick.some(id => !g.board.includes(id))) throw ctx.error("Pick words on the board.")
        g.picks = pick
        g.phase = "countdown"
        ctx.timer.startMs("countdown", COUNTDOWN_MS)
      },
    },
    // The side's one shared guess: a tap adds or removes a word for everyone.
    select: {
      phase: ["guessing"],
      run(g, ctx, { id }) {
        if (!isGuesser(g, ctx, ctx.player)) throw ctx.error(ctx.player === g.it ? "Your side is guessing." : "It's not your side's turn.")
        if (!g.board.includes(id)) throw ctx.error("Pick a word on the board.")
        if (g.guess.includes(id)) {
          g.guess = g.guess.filter(x => x !== id)
          delete g.guessBy[id]
          return
        }
        if (g.guess.length >= MAX_PICKS) throw ctx.error("Up to 3 words. Tap one to take it back.")
        g.guess.push(id)
        g.guessBy[id] = ctx.player
      },
    },
    submitGuess: {
      phase: ["guessing"],
      run(g, ctx) {
        if (!isGuesser(g, ctx, ctx.player)) throw ctx.error(ctx.player === g.it ? "Your side is guessing." : "It's not your side's turn.")
        if (!g.guess.length) throw ctx.error("Pick at least 1 word.")
        const value = id => g.words[id].value
        const correct = g.picks.filter(id => g.guess.includes(id))
        const missed = g.picks.filter(id => !g.guess.includes(id))
        const wrong = g.guess.filter(id => !g.picks.includes(id))
        const total = correct.reduce((n, id) => n + value(id), 0) - missed.reduce((n, id) => n + value(id), 0) - wrong.reduce((n, id) => n + value(id), 0)
        const snap = id => ({ id, text: g.words[id].text, value: value(id) })
        g.last = { team: g.turn, it: g.it, correct: correct.map(snap), missed: missed.map(snap), wrong: wrong.map(snap), total }
        ;(g.past ??= []).push(g.last)
        for (const id of correct) g.words[id].scoredBy.push(ctx.player)
        // Found words leave; survivors gain a point; the gaps fill from the pool.
        const gaps = []
        g.board = g.board.map((id, i) => {
          if (correct.includes(id)) { gaps.push(i); return null }
          return id
        })
        for (const id of g.board) if (id) g.words[id].value = Math.min(MAX_VALUE, g.words[id].value + 1)
        fill(g, ctx, gaps)
        g.scores[g.turn] += total
        if (g.scores[g.turn] >= g.win) g.winner = g.turn
        endTurn(g)
        g.picks = []
        g.guess = []
        g.guessBy = {}
        g.phase = "results"
      },
    },
    submitTopup: {
      phase: ["topup"],
      run(g, ctx, { words }) {
        if (g.topped[ctx.player]) throw ctx.error("Your words are already in.")
        addWords(g, ctx, words, TOPUP, ctx.player)
        g.topped[ctx.player] = true
        if (active(ctx).every(p => g.topped[p.id])) {
          fill(g, ctx, g.board.map((id, i) => (id ? null : i)).filter(i => i != null))
          startTurn(g, ctx, other(g.last.team))
        }
      },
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

  view(g, me) {
    const board = g.board.map(id => (id ? { id, text: g.words[id].text, value: g.words[id].value, by: g.guessBy[id] ?? null } : null))
    const v = {
      phase: g.phase, board, turn: g.turn, it: g.it, guess: g.guess, scores: g.scores, win: g.win, soundS: g.soundS ?? 4,
      last: hideMissed(g.last, g.winner), winner: g.winner, turnN: g.turnN, poolLeft: g.pool.length,
      written: Object.keys(g.written), topped: Object.keys(g.topped),
    }
    if (me && me === g.it) v.picks = g.picks
    if (g.winner) { v.words = Object.values(g.words); v.past = g.past ?? [] }
    return v
  },

  // Each side keeps 2, so the It always has someone to guess.
  continueWithout(g, id, ctx) {
    const team = teamOf(ctx, id)
    return members(ctx, team).filter(x => x !== id).length >= 2
  },

  // Skipped as It: if it was their turn, the turn passes to the other side
  // without scoring. Skipped from the top-up: it carries on without them.
  onLeave(g, id, ctx) {
    delete g.written[id]
    delete g.topped[id]
    for (const w of Object.keys(g.guessBy)) if (g.guessBy[w] === id) delete g.guessBy[w]
    if (g.phase === "submit" && active(ctx).every(p => g.written[p.id])) {
      fill(g, ctx, [...Array(SLOTS).keys()])
      startTurn(g, ctx, g.turn)
      return
    }
    if (g.phase === "topup" && active(ctx).every(p => g.topped[p.id])) {
      fill(g, ctx, g.board.map((x, i) => (x ? null : i)).filter(i => i != null))
      startTurn(g, ctx, other(g.last.team))
      return
    }
    if (g.it === id && ["board", "countdown", "sounds", "guessing"].includes(g.phase)) {
      ctx.notify("Their turn is skipped.")
      ctx.timer.cancel("countdown")
      ctx.timer.cancel("sounds")
      g.turnN++
      startTurn(g, ctx, other(g.turn))
    }
  },

  endGame(g) {
    return { teams: g.scores }
  },
}
