// Same Page: a co-op survival game. Each round everyone privately answers
// the same 3 prompts, each with a starting letter. At the reveal the group
// counts the matching answers; the total has to reach the target, surplus is
// banked, and a shortfall comes out of the bank. Empty bank = game over.
//
// Ported from the live sp_* SQL (sp_generate_round, sp_submit_answers,
// sp_set_match_count, sp_resolve_round). Decisions applied (rebuild/AUDIT.md
// section 9): minimum 2 players (item 2), anyone can pause (item 9), one tap
// resolves the round since counting is done aloud (item 17.9), and the room
// can continue without someone, with the target adjusting (item 19.16).
import PROMPTS from "../../data/samepage-prompts.json"

export const SHRUG = "🤷"
// The server waits this long past the shown deadline, so answers a phone
// sends as its own countdown hits zero still count.
export const ANSWER_GRACE_MS = 2000

// Starting letters, weighted toward the common ones (from sp_generate_round).
const LETTER_WEIGHTS = [
  ["S", 11], ["C", 9], ["P", 8], ["T", 7], ["A", 7], ["B", 6], ["M", 6], ["D", 5], ["R", 5], ["F", 5],
  ["G", 4], ["H", 4], ["L", 4], ["E", 4], ["I", 4], ["W", 3], ["N", 3], ["O", 3], ["U", 2], ["V", 2], ["K", 2],
]
const LETTERS = LETTER_WEIGHTS.flatMap(([l, w]) => Array(w).fill(l))

const maxTarget = players => Math.max(2, players * 3)

function active(ctx) {
  return ctx.players.filter(p => !p.left).map(p => p.id)
}

// Prompts not used yet this game come first.
function dealPrompts(g, rng) {
  const unused = PROMPTS.filter(p => !g.used.includes(p))
  const pool = unused.length >= 3 ? unused : PROMPTS
  const picked = []
  while (picked.length < 3) {
    const p = pool[Math.floor(rng() * pool.length)]
    if (!picked.includes(p)) picked.push(p)
  }
  g.used.push(...picked)
  g.prompts = picked.map(text => ({ text, letter: LETTERS[Math.floor(rng() * LETTERS.length)] }))
}

function startRound(g, ctx) {
  ctx.applyStaged()
  dealPrompts(g, ctx.rng)
  g.answers = {}
  g.counts = [0, 0, 0]
  g.phase = "answering"
  const secs = ctx.settings.timer
  if (secs > 0) ctx.timer.startMs("answer", secs * 1000 + ANSWER_GRACE_MS)
}

function maybeReveal(g, ctx) {
  if (active(ctx).every(id => g.answers[id])) {
    g.phase = "reveal"
    g.counts = [0, 0, 0]
  }
}

// How many real (non-shrug) answers a prompt got: the most that can match.
export function maxMatch(g, i) {
  return Object.values(g.answers).filter(a => a[i] !== SHRUG).length
}

export default {
  id: "samepage",
  name: "Same Page",
  title: ["Same Page"],
  tagline: "Try to come up with the same answer as everyone else",
  theme: {
    // Bubblegum: a softer pink with plum buttons (picked 2026-11-01); light pink accent (2026-11-27).
    bg: "#F5A3D7", ink: "#3A1030",
    status: "#7A2468", statusInk: "#FFFFFF",
    dark: "#7A2468", onDark: "#FFFFFF", mid: "#5C1A4F", onMid: "#FFFFFF",
    wl: "#8E2E7A", onWl: "#FFFFFF", panel: "#FBD3EC", onPanel: "#3A1030",
    input: "#F8BFE3", onInput: "#3A1030",
    accent: "#FBD3EC", onAccent: "#3A1030", btn: "#7A2468", btnText: "#FFFFFF",
    notifBg: "#4E1A5C", onNotif: "#FFFFFF",
    nameInk: "#A3256F", nameOnMid: "#FBD3EC",
  },
  players: { min: 2, max: null },
  teams: "none",
  settings: {
    rounds: { type: "number", label: "Number of rounds", min: 4, max: 12, default: 8 },
    target: { type: "number", label: "Matching answers needed per round", min: 2, max: maxTarget, default: 2 },
    timer: { type: "choice", label: "Answering timer", options: [0, 60, 90, 120], default: 0, midGame: true, format: s => (s ? `${s}s` : "Off") },
  },

  lobbyInfo(players, settings) {
    return `${settings.rounds} rounds · ${settings.target} need to match · ${settings.timer ? `${settings.timer}s timer` : "No timer"}`
  },

  setup(ctx) {
    const g = { round: 1, rounds: ctx.settings.rounds, target: ctx.settings.target, bank: 0, used: [], outcome: null, past: [] }
    startRound(g, ctx)
    return g
  },

  phases: {
    answering: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.answers[id]),
      // Time's up: whoever hasn't submitted shrugs every prompt.
      onTimer(g, ctx) {
        for (const id of active(ctx)) if (!g.answers[id]) g.answers[id] = [SHRUG, SHRUG, SHRUG]
        maybeReveal(g, ctx)
      },
    },
    reveal: {},
  },

  actions: {
    submitAnswers: {
      phase: ["answering"],
      run(g, ctx, { texts }) {
        if (g.answers[ctx.player]) throw ctx.error("Your answers are already in.")
        if (!Array.isArray(texts) || texts.length !== 3) throw ctx.error("Answer all 3 prompts.")
        const clean = texts.map(t => String(t ?? "").trim().slice(0, 60))
        if (clean.some(t => !t)) throw ctx.error("Fill in all 3, or shrug the ones you can't answer.")
        g.answers[ctx.player] = clean
        maybeReveal(g, ctx)
      },
    },
    setMatchCount: {
      phase: ["reveal"],
      run(g, ctx, { index, value }) {
        if (![0, 1, 2].includes(index)) throw ctx.error("Unknown prompt.")
        let v = Math.max(0, Math.min(Math.round(Number(value) || 0), maxMatch(g, index)))
        if (v === 1) v = 0 // a match needs at least 2 people
        g.counts[index] = v
      },
    },
    resolveRound: {
      phase: ["reveal"],
      confirmable: true,   // asks on every phone first (core.js do_requestConfirm)
      run(g, ctx) {
        const achieved = g.counts.reduce((a, b) => a + b, 0)
        g.lastRound = { achieved, target: g.target }
        ;(g.past ??= []).push({ prompts: g.prompts, answers: g.answers, counts: g.counts.slice(), achieved, target: g.target, bank: g.bank })
        g.bank += achieved - g.target
        if (g.bank < 0) {
          g.bank = 0
          g.outcome = "loss"
          ctx.end()
        } else if (g.round >= g.rounds) {
          g.outcome = "win"
          ctx.end()
        } else {
          g.round++
          startRound(g, ctx)
        }
      },
    },
  },

  // Answers stay private until the reveal: during answering you see only
  // your own, plus who has submitted.
  view(g, playerId) {
    const v = { ...g, submitted: Object.keys(g.answers) }
    if (g.phase === "answering") v.answers = playerId && g.answers[playerId] ? { [playerId]: g.answers[playerId] } : {}
    return v
  },

  secrets(g) {
    if (g.phase !== "answering") return []
    return Object.entries(g.answers).flatMap(([id, texts]) =>
      texts.filter(t => t !== SHRUG).map(value => ({ value, visibleTo: [id] })))
  },

  continueWithout() {
    return true
  },

  // Their answers are dropped and the target comes down to what the
  // smaller group can reach.
  onLeave(g, id, ctx) {
    delete g.answers[id]
    const remaining = active(ctx).filter(x => x !== id).length
    g.target = Math.min(g.target, maxTarget(remaining))
    if (g.phase === "answering") maybeReveal(g, { ...ctx, players: ctx.players.filter(p => p.id !== id) })
    else g.counts = g.counts.map((c, i) => { const v = Math.min(c, maxMatch(g, i)); return v === 1 ? 0 : v })
  },

  endGame(g) {
    const win = g.outcome === "win"
    return {
      coop: {
        win,
        eyebrow: win ? "You did it" : "Game over",
        title: win ? "On the same page!" : "Out of sync.",
        lines: win
          ? [`You matched your way through all ${g.rounds} rounds.`, `${g.bank} match${g.bank === 1 ? "" : "es"} left in the bank.`]
          : [`You made it ${g.round} of ${g.rounds} rounds.`],
      },
    }
  },
}
