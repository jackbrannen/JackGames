// Secret Phrase: Boys vs Girls. Each turn one team holds a secret phrase.
// The other team's official guesser asks a question out loud; the phrase
// team's first answerer, then its second, must slip the phrase into their
// spoken answers against a timer. The guesser makes an official guess out
// loud, the phrase is revealed, and everyone votes on whether they got it.
// Fully verbal: the app never captures questions or answers.
// Spec: SecretPhrase/ui-text.md.
//
// Ported from the live secretphrase_* SQL (start_game's turn order with
// build_queue and derange, start_primary_timer, start_secondary_timer,
// end_answer_early, reveal_phrase, vote_outcome, ready_next_turn).
// Decisions applied (rebuild/AUDIT.md section 9): anyone can pause (items 4.3
// and 9); Play Again makes a new room like every game (item 6); the room can
// continue without someone, whose roles pass to a teammate, while each team
// still has 2 (item 19.17). The phrase never reaches a phone that shouldn't
// see it (AUDIT bug 1), and the point is scored once, by construction (bug 2).
import FALLBACK from "../../data/secretphrase-phrases.json"

export const ANSWER_OPTIONS = [10, 15, 20, 25, 35, 40, 45]
const LOCKOUT_S = 3

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Everyone once in random order, then extras drawn fairly until the queue
// is n long (secretphrase_build_queue).
function buildQueue(rng, team, n) {
  const q = shuffle(rng, team)
  while (q.length < n) q.push(...shuffle(rng, team).slice(0, n - q.length))
  return q.slice(0, n)
}

// Nobody is their own second answerer (secretphrase_derange).
function derange(primary, secondary) {
  const s = secondary.slice()
  const n = s.length
  if (n < 2) return s
  for (let pass = 0; pass < n; pass++) {
    for (let i = 0; i < n; i++) {
      if (s[i] === primary[i]) {
        const j = (i + 1) % n
        ;[s[i], s[j]] = [s[j], s[i]]
      }
    }
  }
  return s
}

const other = team => (team === "boys" ? "girls" : "boys")
const active = ctx => ctx.players.filter(p => !p.left)
const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
const turn = g => g.turns[g.ti]

// Turns = 2 × the larger team. Each player on the larger team is first
// answerer, second answerer and official guesser exactly once; the smaller
// team's extras are spread fairly.
export function turnCount(players) {
  const boys = players.filter(p => p.team === "boys").length
  const girls = players.filter(p => p.team === "girls").length
  return 2 * Math.max(boys, girls)
}

function buildTurns(rng, players) {
  const boys = shuffle(rng, players.filter(p => p.team === "boys").map(p => p.id))
  const girls = shuffle(rng, players.filter(p => p.team === "girls").map(p => p.id))
  const [larger, smaller, lt, st] = boys.length >= girls.length ? [boys, girls, "boys", "girls"] : [girls, boys, "girls", "boys"]
  const n = larger.length
  const roles = (team, guessers) => {
    const primary = buildQueue(rng, team, n)
    return { primary, secondary: derange(primary, buildQueue(rng, team, n)), guesser: buildQueue(rng, guessers, n) }
  }
  const L = roles(larger, smaller)
  const S = roles(smaller, larger)
  const first = rng() < 0.5 ? lt : st
  const turns = []
  for (let i = 0; i < n; i++) {
    const a = { team: lt, primary: L.primary[i], secondary: L.secondary[i], guesser: L.guesser[i] }
    const b = { team: st, primary: S.primary[i], secondary: S.secondary[i], guesser: S.guesser[i] }
    turns.push(...(first === lt ? [a, b] : [b, a]))
  }
  return turns
}

function startTurn(g, ctx) {
  ctx.applyStaged()
  g.step = "primaryWait"
  g.guessOpen = false
  g.votes = {}
  g.outcome = null
  g.phase = "answering"
}

// Who the turn is waiting on right now.
function actor(g) {
  const t = turn(g)
  if (g.step === "primaryWait" || g.step === "primary") return t.primary
  if (g.step === "primaryDone" || g.step === "secondary") return t.secondary
  return t.guesser
}

// Correct wins at half or more of the players who are here; Incorrect needs
// more than half. An exact split counts as Correct.
function tally(g, ctx) {
  const here = active(ctx).filter(p => !ctx.isAway(p.id)).map(p => p.id)
  const n = here.length
  const yes = here.filter(id => g.votes[id] === true).length
  const no = here.filter(id => g.votes[id] === false).length
  if (n && yes * 2 >= n) return finishTurn(g, true)
  if (n && no * 2 > n) return finishTurn(g, false)
}

function finishTurn(g, correct) {
  g.outcome = correct
  if (correct) g.scores[other(turn(g).team)]++
  g.history.push({ ...turn(g), phrase: g.phrases[g.ti], correct, votes: { ...g.votes } })
  g.phase = "result"
}

const answerer = (g, id) => id === turn(g).primary || id === turn(g).secondary

export default {
  id: "secretphrase",
  name: "Secret Phrase",
  title: ["Secret", "Phrase"],
  tagline: "Slip the secret phrase into your answer. The other team guesses it.",
  theme: {
    bg: "#2434C4", ink: "#FFFFFF",
    status: "#2920AD", statusInk: "#FFFFFF",
    dark: "#2920AD", onDark: "#FFFFFF", mid: "#2224B7", onMid: "#FFFFFF",
    wl: "#2858DB", onWl: "#FFFFFF", panel: "#2224B7", onPanel: "#FFFFFF",
    input: "#2858DB", onInput: "#FFFFFF",
    accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
    notifBg: "#1A178A", onNotif: "#FFFFFF",
    nameInk: "#FBDF54", nameOnMid: "#FBDF54",
  },
  players: { min: 4, max: null },
  teams: "boysGirls",
  teamMin: 2,
  settings: {
    answerSeconds: { type: "choice", label: "Answer time", options: ANSWER_OPTIONS, default: 20, midGame: true, next: "turn", format: s => `${s}s` },
  },

  lobbyInfo(players, settings) {
    const n = turnCount(players)
    return n ? `${n} turns total, ${n / 2} each · ${settings.answerSeconds}s to answer` : `${settings.answerSeconds}s to answer`
  },

  // Claude writes this game's phrases (worker only); offline, the bundled
  // ones from the old phrase pool.
  async prepare(env, helpers) {
    const { generatePhrases } = await import("./phrases.js")
    return generatePhrases(env, helpers)
  },
  prepareOffline(rng) {
    return { phrases: shuffle(rng, FALLBACK).slice(0, 24) }
  },

  setup({ players, prepared, rng }) {
    const turns = buildTurns(rng, players)
    const phrases = [...new Set(prepared?.phrases ?? [])]
    for (const p of shuffle(rng, FALLBACK)) if (phrases.length < turns.length && !phrases.includes(p)) phrases.push(p)
    const teams = Object.fromEntries(players.map(p => [p.id, p.team]))
    const g = { phase: "answering", teams, turns, phrases, ti: 0, step: "primaryWait", guessOpen: false, votes: {}, outcome: null, scores: { boys: 0, girls: 0 }, history: [] }
    return g
  },

  phases: {
    answering: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: g => [actor(g)],
      waitingOn: g => [actor(g)],
      needs: g => [actor(g)],
      onTimer(g, ctx, name) {
        if (name === "lockout") { g.guessOpen = true; return }
        if (g.step === "primary") g.step = "primaryDone"
        else if (g.step === "secondary") {
          g.step = "secondaryDone"
          ctx.timer.start("lockout", LOCKOUT_S)
        }
      },
    },
    confirm: {
      waitingAmong: (g, ctx) => active(ctx).map(p => p.id),
      waitingOn: (g, ctx) => active(ctx).map(p => p.id).filter(id => g.votes[id] === undefined),
    },
    result: {
      advance: "majority",
      onAdvance(g, ctx) {
        if (g.ti + 1 >= g.turns.length) { g.phase = "over"; ctx.end(); return }
        g.ti++
        startTurn(g, ctx)
      },
    },
  },

  actions: {
    startAnswer: {
      phase: ["answering"],
      run(g, ctx) {
        const t = turn(g)
        if (g.step === "primaryWait" && ctx.player === t.primary) g.step = "primary"
        else if (g.step === "primaryDone" && ctx.player === t.secondary) g.step = "secondary"
        else if ((g.step === "primary" && ctx.player === t.primary) || (g.step === "secondary" && ctx.player === t.secondary)) return
        else throw ctx.error("It's not your turn to answer.")
        ctx.timer.start("answer", ctx.settings.answerSeconds)
      },
    },
    // Either answerer can end the running answer early: the phone doing the
    // talking isn't always the answerer's own.
    endAnswer: {
      phase: ["answering"],
      run(g, ctx) {
        if (!answerer(g, ctx.player)) throw ctx.error("Only this turn's answerers can do that.")
        if (g.step === "primary") g.step = "primaryDone"
        else if (g.step === "secondary") {
          g.step = "secondaryDone"
          ctx.timer.start("lockout", LOCKOUT_S)
        } else return
        ctx.timer.cancel("answer")
      },
    },
    revealPhrase: {
      phase: ["answering"],
      run(g, ctx) {
        if (ctx.player !== turn(g).guesser) throw ctx.error("Only this turn's official guesser can do that.")
        if (g.step !== "secondaryDone" || !g.guessOpen) throw ctx.error("Wait for both answers first.")
        g.phase = "confirm"
      },
    },
    vote: {
      phase: ["confirm"],
      run(g, ctx, { correct }) {
        if (typeof correct !== "boolean") throw ctx.error("Pick Correct or Incorrect.")
        g.votes[ctx.player] = correct
        tally(g, ctx)
      },
    },
  },

  // The phrase: the phrase team sees it, except an answerer before they
  // start their own answer; the guessing team only once it's revealed.
  view(g, me) {
    const t = turn(g)
    const v = {
      phase: g.phase, ti: g.ti, total: g.turns.length, turn: t, step: g.step, guessOpen: g.guessOpen,
      scores: g.scores, votes: g.votes, outcome: g.outcome, history: g.history,
    }
    if (!t) return v
    let sees = g.phase !== "answering"
    if (g.phase === "answering" && me) {
      if (me === t.primary) sees = g.step !== "primaryWait"
      else if (me === t.secondary) sees = g.step === "secondary" || g.step === "secondaryDone"
      else sees = g.teams[me] === t.team
    }
    if (sees) v.phrase = g.phrases[g.ti]
    return v
  },

  secrets(g) {
    const t = turn(g)
    if (g.phase !== "answering") return []
    const team = Object.keys(g.teams).filter(id => g.teams[id] === t.team)
    return [{ value: g.phrases[g.ti], visibleTo: team.filter(id => id !== t.primary && id !== t.secondary) }]
  },

  continueWithout(g, id, ctx) {
    const team = teamOf(ctx, id)
    return ctx.players.filter(p => !p.left && p.id !== id && p.team === team).length >= 2
  },

  // Their roles pass to a teammate for every turn still to come.
  onLeave(g, id, ctx) {
    const team = teamOf(ctx, id)
    const mates = active(ctx).filter(p => p.team === team).map(p => p.id)
    for (let i = g.ti; i < g.turns.length; i++) {
      const t = g.turns[i]
      for (const role of ["primary", "secondary", "guesser"]) {
        if (t[role] !== id) continue
        const free = mates.filter(m => m !== t.primary && m !== t.secondary)
        const pool = free.length ? free : mates
        t[role] = pool[Math.floor(ctx.rng() * pool.length)]
      }
    }
    delete g.votes[id]
    if (g.phase === "confirm") tally(g, ctx)
  },

  endGame(g) {
    return { teams: g.scores }
  },
}
