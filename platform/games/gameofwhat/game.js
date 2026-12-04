// The Game of What: like Quiplash with DIY questions. Everyone writes one
// question. Each question is then played in turn: everyone but its author
// answers, the author and everyone who answered vote for a favourite (or
// None of the above), and votes become points.
//
// Ported from the live gow_* SQL (gow_start_next_round, gow_submit_answer,
// gow_force_advance_answering, gow_submit_vote, gow_toggle_like). Decisions
// applied (rebuild/AUDIT.md section 9): results move on at 50%+ ready
// (item 5); always one round (tasks.md); the room can continue without
// someone, skipping their answer and vote (item 19.10). Voter eligibility is
// now checked here (AUDIT bug 3), and answers show in an order the server
// shuffles once, never the order they came in.

export const ANSWER_GRACE_MS = 2000

const key = text => text.trim().toLowerCase()

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
const current = g => g.order[g.qi]
const answerers = (g, ctx) => active(ctx).filter(id => id !== current(g).author)
// The author plus everyone who answered (not skipped) votes.
const voters = (g, ctx) => active(ctx).filter(id => id === current(g).author || (g.answers[id] && !g.answers[id].skipped))
const realAnswers = g => Object.values(g.answers).filter(a => !a.skipped).length

function startQuestion(g, ctx) {
  ctx.applyStaged()
  g.phase = "answering"
  g.answers = {}
  g.votes = {}
  g.likes = {}
  g.groups = []
  g.timeUp = false
  const secs = ctx.settings.timer
  if (secs > 0) ctx.timer.startMs("answer", secs * 1000 + ANSWER_GRACE_MS)
}

function maybeStartPlaying(g, ctx) {
  const ids = active(ctx)
  if (!ids.length || !ids.every(id => g.questions[id])) return
  g.order = shuffle(ctx.rng, ids.map(id => ({ author: id, text: g.questions[id] })))
  g.qi = 0
  startQuestion(g, ctx)
}

function toVoting(g, ctx) {
  // Identical answers (ignoring case and spaces) become one choice.
  const groups = []
  for (const [id, a] of Object.entries(g.answers)) {
    if (a.skipped) continue
    const found = groups.find(gr => gr.key === key(a.text))
    if (found) found.authors.push(id)
    else groups.push({ key: key(a.text), text: a.text, authors: [id] })
  }
  g.groups = shuffle(ctx.rng, groups).map((gr, i) => ({ id: `a${i + 1}`, text: gr.text, authors: gr.authors }))
  g.phase = "voting"
  maybeScore(g, ctx)
}

// Everyone has answered, or time's up and at least 2 real answers are in
// (the rest are skipped).
function maybeVote(g, ctx) {
  const missing = answerers(g, ctx).filter(id => !g.answers[id])
  if (!missing.length) { toVoting(g, ctx); return }
  if (g.timeUp && realAnswers(g) >= 2) {
    for (const id of missing) g.answers[id] = { text: "", skipped: true }
    toVoting(g, ctx)
  }
}

function maybeScore(g, ctx) {
  if (!voters(g, ctx).every(id => g.votes[id])) return
  const q = current(g)
  for (const gr of g.groups) {
    gr.votes = Object.values(g.votes).filter(v => v === gr.id).length
    for (const id of gr.authors) {
      g.scores[id] = (g.scores[id] ?? 0) + gr.votes + (gr.authors.length > 1 ? 1 : 0)
    }
  }
  const likeCount = gid => Object.values(g.likes).filter(l => l.includes(gid)).length
  for (const gr of g.groups) for (const id of gr.authors) g.likeTotals[id] = (g.likeTotals[id] ?? 0) + likeCount(gr.id)
  g.last = {
    question: q,
    groups: g.groups.map(gr => ({ ...gr, voters: Object.keys(g.votes).filter(v => g.votes[v] === gr.id), likes: likeCount(gr.id) })),
    nota: Object.keys(g.votes).filter(v => g.votes[v] === "nota"),
    skipped: Object.keys(g.answers).filter(id => g.answers[id].skipped),
  }
  ;(g.past ??= []).push(g.last)
  g.phase = "results"
}

export const formatTimer = s => (!s ? "Off" : s < 60 ? `${s}s` : `${s / 60} min`)

export default {
  id: "gameofwhat",
  name: "The Game of What",
  title: ["The Game", "of What"],
  tagline: "Like Quiplash but with DIY questions",
  theme: {
    bg: "#6B1A44", ink: "#FFFFFF",
    status: "#4A123B", statusInk: "#FFFFFF",
    dark: "#4A123B", onDark: "#FFFFFF", mid: "#5C1640", onMid: "#FFFFFF",
    wl: "#8B2060", onWl: "#FFFFFF", panel: "#5C1640", onPanel: "#FFFFFF",
    input: "#8B2060", onInput: "#FFFFFF",
    accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
    notifBg: "#300A20", onNotif: "#FFFFFF",
    nameInk: "#FBDF54", nameOnMid: "#FBDF54",
  },
  players: { min: 4, max: null },
  teams: "none",
  settings: {
    timer: { type: "choice", label: "Answer timer", options: [0, 30, 45, 60, 90, 120, 180, 240, 300], default: 0, midGame: true, next: "question", format: formatTimer },
  },

  lobbyInfo(players, settings) {
    return `One question each · ${settings.timer ? `${formatTimer(settings.timer)} to answer` : "No answer timer"}`
  },

  setup({ players }) {
    const zero = () => Object.fromEntries(players.map(p => [p.id, 0]))
    return { phase: "writing", questions: {}, order: [], qi: 0, scores: zero(), likeTotals: zero(), answers: {}, votes: {}, likes: {}, groups: [], last: null, past: [] }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.questions[id]),
    },
    answering: {
      waitingAmong: (g, ctx) => answerers(g, ctx),
      waitingOn: (g, ctx) => answerers(g, ctx).filter(id => !g.answers[id]),
      onTimer(g, ctx) {
        g.timeUp = true
        maybeVote(g, ctx)
      },
    },
    voting: {
      waitingAmong: (g, ctx) => voters(g, ctx),
      waitingOn: (g, ctx) => voters(g, ctx).filter(id => !g.votes[id]),
    },
    // Results: 50%+ of the players who are here tap Next Question.
    results: {
      advance: "majority",
      onAdvance(g, ctx) {
        if (g.qi + 1 >= g.order.length) { ctx.end(); return }
        g.qi++
        startQuestion(g, ctx)
      },
    },
  },

  actions: {
    submitQuestion: {
      phase: ["writing"],
      run(g, ctx, { text }) {
        const t = String(text ?? "").trim().slice(0, 200)
        if (!t) throw ctx.error("Write a question first.")
        if (g.questions[ctx.player]) throw ctx.error("Your question is already in.")
        g.questions[ctx.player] = t
        maybeStartPlaying(g, ctx)
      },
    },
    submitAnswer: {
      phase: ["answering"],
      who: (g, id) => current(g).author !== id || "It's your question. Sit back while the others answer.",
      run(g, ctx, { text }) {
        const t = String(text ?? "").trim().slice(0, 300)
        if (!t) throw ctx.error("Write an answer first.")
        if (g.answers[ctx.player]) throw ctx.error("Your answer is already in.")
        g.answers[ctx.player] = { text: t, skipped: false }
        maybeVote(g, ctx)
      },
    },
    vote: {
      phase: ["voting"],
      run(g, ctx, { choice }) {
        if (!voters(g, ctx).includes(ctx.player)) throw ctx.error("Only the question's author and the players who answered vote.")
        if (g.votes[ctx.player]) throw ctx.error("Your vote is already in.")
        const gr = g.groups.find(x => x.id === choice)
        if (choice !== "nota" && !gr) throw ctx.error("Pick one of the answers.")
        if (gr?.authors.includes(ctx.player)) throw ctx.error("You can't vote for your own answer.")
        g.votes[ctx.player] = choice
        maybeScore(g, ctx)
      },
    },
    like: {
      phase: ["voting"],
      run(g, ctx, { choice }) {
        const gr = g.groups.find(x => x.id === choice)
        if (!gr) throw ctx.error("Pick one of the answers.")
        if (gr.authors.includes(ctx.player)) throw ctx.error("You can't like your own answer.")
        const mine = g.likes[ctx.player] ?? []
        g.likes[ctx.player] = mine.includes(choice) ? mine.filter(x => x !== choice) : [...mine, choice]
      },
    },
  },

  // Nobody sees another player's answer before voting, who wrote what
  // before the results, or how anyone voted until everyone has.
  view(g, me) {
    const v = {
      phase: g.phase, qi: g.qi, total: g.order.length, scores: g.scores, likeTotals: g.likeTotals, last: g.last, past: g.past ?? [],
      question: g.order.length ? current(g) : null,
      asked: Object.keys(g.questions),
      myQuestion: me ? g.questions[me] ?? null : null,
      answered: Object.keys(g.answers),
      myAnswer: me ? g.answers[me] ?? null : null,
      voted: Object.keys(g.votes),
      myVote: me ? g.votes[me] ?? null : null,
    }
    if (g.phase === "answering" && v.myAnswer && !v.myAnswer.skipped) {
      v.sameAs = Object.keys(g.answers).filter(id => id !== me && !g.answers[id].skipped && key(g.answers[id].text) === key(v.myAnswer.text))
    }
    if (g.phase === "voting") {
      v.groups = g.groups.map(gr => ({
        id: gr.id, text: gr.text, mine: !!me && gr.authors.includes(me),
        likes: Object.values(g.likes).filter(l => l.includes(gr.id)).length,
      }))
      v.myLikes = me ? g.likes[me] ?? [] : []
    }
    return v
  },

  secrets(g) {
    const out = []
    if (g.phase === "writing") for (const [id, value] of Object.entries(g.questions)) out.push({ value, visibleTo: [id] })
    if (g.phase === "answering") for (const [id, a] of Object.entries(g.answers)) if (!a.skipped) out.push({ value: a.text, visibleTo: [id] })
    return out
  },

  continueWithout() {
    return true
  },

  // Their question, answer and vote are skipped; the game stops waiting for them.
  onLeave(g, id, ctx) {
    if (g.phase === "writing") { delete g.questions[id]; maybeStartPlaying(g, ctx); return }
    if (g.phase === "answering") { if (!g.answers[id]?.skipped) delete g.answers[id]; maybeVote(g, ctx); return }
    if (g.phase === "voting") maybeScore(g, ctx)
  },

  endGame(g) {
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score, likes: g.likeTotals[id] ?? 0 })) }
  },
}
