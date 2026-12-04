// Copycats: everyone writes one personal question for the next player
// round the ring. Then each player's question is played in turn: its target
// answers truthfully, everyone else writes a fake in the target's voice, and
// the non-targets vote for which answer is real.
//
// Ported from the live cc_* SQL (cc_start_game, cc_submit_question,
// cc_submit_answer, cc_force_advance_*, cc_submit_vote, cc_mark_ready).
// Decisions applied (rebuild/AUDIT.md section 9): a correct guess is worth 2;
// a fake that exactly matches the real answer is merged into it (its voters
// score as correct) and its writer gets +2 (item 17.3); results move on at
// 50%+ ready; the room can continue without someone, skipping their fake and
// vote, and their round if they're the target (item 19.4). Blank (timed-out)
// answers never count as matches (AUDIT bug 10), answers can't be changed
// once in, and the target can't vote.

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
const isActive = (ctx, id) => active(ctx).includes(id)
const target = g => g.rounds[g.ri]
const askerOf = (g, t) => Object.keys(g.targetOf).find(a => g.targetOf[a] === t)
const fakers = (g, ctx) => active(ctx).filter(id => id !== target(g))
const voters = fakers
const realFakes = g => Object.entries(g.answers).filter(([id, a]) => id !== target(g) && !a.skipped).length

// Writing: everyone who still has someone to ask.
const askers = (g, ctx) => active(ctx).filter(id => g.targetOf[id])

function startRound(g, ctx) {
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

function nextRound(g, ctx) {
  if (g.ri + 1 >= g.rounds.length) { ctx.end(); return }
  g.ri++
  startRound(g, ctx)
}

// Everyone has written, or time's up and at least 2 questions are in (the
// rounds nobody wrote a question for are skipped).
function maybeStartPlaying(g, ctx) {
  const missing = askers(g, ctx).filter(id => !g.questions[id])
  const written = Object.keys(g.questions).length
  if (missing.length && !(g.timeUp && written >= 2)) return
  for (const id of missing) delete g.targetOf[id]
  // Rounds keep the ring's order; a target with no question sits out.
  g.rounds = g.order.filter(t => isActive(ctx, t) && g.questions[askerOf(g, t)])
  g.ri = 0
  if (!g.rounds.length) { ctx.end(); return }
  startRound(g, ctx)
}

function toVoting(g, ctx) {
  const t = target(g)
  const real = g.answers[t]
  const realKey = key(real.text)
  const realGroup = { text: real.text, authors: [t], real: true }
  const groups = [realGroup]
  for (const [id, a] of Object.entries(g.answers)) {
    if (id === t || a.skipped) continue
    if (key(a.text) === realKey) { realGroup.authors.push(id); continue }
    const found = groups.find(gr => !gr.real && key(gr.text) === key(a.text))
    if (found) found.authors.push(id)
    else groups.push({ text: a.text, authors: [id], real: false })
  }
  g.groups = shuffle(ctx.rng, groups).map((gr, i) => ({ id: `a${i + 1}`, ...gr }))
  g.phase = "voting"
  maybeScore(g, ctx)
}

// The target's answer is in, and every fake is too, or time's up and at
// least 2 real fakes are in (the rest are skipped).
function maybeVote(g, ctx) {
  if (!g.answers[target(g)]) return
  const missing = fakers(g, ctx).filter(id => !g.answers[id])
  if (!missing.length) { toVoting(g, ctx); return }
  if (g.timeUp && realFakes(g) >= 2) {
    for (const id of missing) g.answers[id] = { text: "", skipped: true }
    toVoting(g, ctx)
  }
}

function maybeScore(g, ctx) {
  if (!voters(g, ctx).every(id => g.votes[id])) return
  const t = target(g)
  const add = (id, n) => { g.scores[id] = (g.scores[id] ?? 0) + n }
  const real = g.groups.find(gr => gr.real)
  for (const [voter, choice] of Object.entries(g.votes)) {
    const gr = g.groups.find(x => x.id === choice)
    if (gr.real) add(voter, 2)
    else for (const id of gr.authors) add(id, 1)
  }
  for (const id of real.authors) if (id !== t) add(id, 2)
  for (const gr of g.groups) if (!gr.real && gr.authors.length > 1) for (const id of gr.authors) add(id, 1)

  const likeCount = gid => Object.values(g.likes).filter(l => l.includes(gid)).length
  for (const gr of g.groups) for (const id of gr.authors) g.likeTotals[id] = (g.likeTotals[id] ?? 0) + likeCount(gr.id)
  const chosenBy = gid => Object.keys(g.votes).filter(v => g.votes[v] === gid)
  g.last = {
    target: t,
    asker: askerOf(g, t),
    question: g.questions[askerOf(g, t)],
    real: { text: real.text, matchers: real.authors.filter(id => id !== t), matchCount: real.authors.length - 1, voters: chosenBy(real.id), likes: likeCount(real.id) },
    fakes: g.groups.filter(gr => !gr.real).map(gr => ({ id: gr.id, text: gr.text, authors: gr.authors, bonus: gr.authors.length > 1, voters: chosenBy(gr.id), likes: likeCount(gr.id) })),
    skipped: Object.keys(g.answers).filter(id => g.answers[id].skipped),
  }
  ;(g.past ??= []).push(g.last)
  g.phase = "results"
}

export const formatTimer = s => (!s ? "Off" : s < 60 ? `${s}s` : `${s / 60} min`)

export default {
  id: "copycats",
  name: "Copycats",
  title: ["Copycats"],
  tagline: "Answer questions as each other",
  theme: {
    bg: "#5C2D8C", ink: "#FFFFFF",
    status: "#3D1A70", statusInk: "#FFFFFF",
    dark: "#3D1A70", onDark: "#FFFFFF", mid: "#4A228C", onMid: "#FFFFFF",
    wl: "#7A3AAA", onWl: "#FFFFFF", panel: "#4A228C", onPanel: "#FFFFFF",
    input: "#7A3AAA", onInput: "#FFFFFF",
    accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
    notifBg: "#2D1050", onNotif: "#FFFFFF",
    nameInk: "#FBDF54", nameOnMid: "#FBDF54",
    good: "#12BAAA",
  },
  players: { min: 4, max: null },
  teams: "none",
  settings: {
    timer: {
      type: "choice", label: "Writing timer", options: [0, 30, 45, 60, 90, 120, 180, 240, 300], default: 0,
      midGame: true, format: formatTimer, note: "For writing your question and your fake answers. The person answering truthfully is never timed.",
    },
    anonymous: { type: "boolean", label: "Anonymous mode", default: false, note: "Never shows who wrote each answer, even in the results." },
  },

  lobbyInfo(players, settings) {
    return `${settings.timer ? `${formatTimer(settings.timer)} to write` : "No writing timer"}${settings.anonymous ? " · Anonymous" : ""}`
  },

  // A ring: everyone asks the next player in a shuffled order.
  setup({ players, settings, rng, timer }) {
    const order = shuffle(rng, players.map(p => p.id))
    const targetOf = Object.fromEntries(order.map((id, i) => [id, order[(i + 1) % order.length]]))
    const zero = () => Object.fromEntries(players.map(p => [p.id, 0]))
    if (settings.timer > 0) timer.startMs("write", settings.timer * 1000 + ANSWER_GRACE_MS)
    return {
      phase: "writing", order, targetOf, questions: {}, rounds: [], ri: 0, anonymous: !!settings.anonymous,
      scores: zero(), likeTotals: zero(), answers: {}, votes: {}, likes: {}, groups: [], last: null, past: [], timeUp: false,
    }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => askers(g, ctx),
      waitingOn: (g, ctx) => askers(g, ctx).filter(id => !g.questions[id]),
      onTimer(g, ctx) {
        g.timeUp = true
        maybeStartPlaying(g, ctx)
      },
    },
    answering: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.answers[id]),
      onTimer(g, ctx) {
        g.timeUp = true
        maybeVote(g, ctx)
      },
    },
    voting: {
      waitingAmong: (g, ctx) => voters(g, ctx),
      waitingOn: (g, ctx) => voters(g, ctx).filter(id => !g.votes[id]),
    },
    // Results: 50%+ of the players who are here tap Next round.
    results: {
      advance: "majority",
      onAdvance: nextRound,
    },
  },

  actions: {
    submitQuestion: {
      phase: ["writing"],
      run(g, ctx, { text }) {
        if (!g.targetOf[ctx.player]) throw ctx.error("You don't have anyone to ask this game.")
        const t = String(text ?? "").trim().slice(0, 200)
        if (!t) throw ctx.error("Write a question first.")
        if (g.questions[ctx.player]) throw ctx.error("Your question is already in.")
        g.questions[ctx.player] = t
        maybeStartPlaying(g, ctx)
      },
    },
    submitAnswer: {
      phase: ["answering"],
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
      who: (g, id) => target(g) !== id || "It's your answer they're looking for. Stay quiet!",
      run(g, ctx, { choice }) {
        if (g.votes[ctx.player]) throw ctx.error("Your vote is already in.")
        const gr = g.groups.find(x => x.id === choice)
        if (!gr) throw ctx.error("Pick one of the answers.")
        if (gr.authors.includes(ctx.player)) throw ctx.error("You can't vote for your own answer.")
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

  // Nobody sees a question before its round, another fake before voting, or
  // which answer is real before the results. The target watches the fakes
  // come in once they've answered, and the live vote counts while voting.
  view(g, me) {
    const playing = g.phase !== "writing"
    const t = playing ? target(g) : null
    const v = {
      phase: g.phase, ri: g.ri, total: g.rounds.length, scores: g.scores, likeTotals: g.likeTotals,
      last: g.last && g.anonymous ? anonymize(g.last) : g.last,
      past: (g.past ?? []).map(r => (g.anonymous ? anonymize(r) : r)),
      asked: Object.keys(g.questions),
      myTarget: me && g.phase === "writing" ? g.targetOf[me] ?? null : null,
      myQuestion: me ? g.questions[me] ?? null : null,
    }
    if (!playing) return v
    Object.assign(v, {
      target: t,
      asker: askerOf(g, t),
      question: g.questions[askerOf(g, t)],
      answered: Object.keys(g.answers),
      myAnswer: me ? g.answers[me] ?? null : null,
      voted: Object.keys(g.votes),
      myVote: me ? g.votes[me] ?? null : null,
    })
    if (g.phase === "answering" && me && g.answers[me] && !g.answers[me].skipped) {
      if (me === t) {
        v.incoming = Object.entries(g.answers).filter(([id, a]) => id !== t && !a.skipped).map(([, a]) => a.text)
      } else {
        // Matching another fake earns a bonus; matching the real answer stays a surprise.
        v.sameAs = Object.keys(g.answers).filter(id => id !== me && id !== t && !g.answers[id].skipped && key(g.answers[id].text) === key(g.answers[me].text))
      }
    }
    if (g.phase === "voting") {
      v.groups = g.groups.map(gr => ({
        id: gr.id, text: gr.text, mine: !!me && gr.authors.includes(me),
        likes: Object.values(g.likes).filter(l => l.includes(gr.id)).length,
        ...(me === t && { votes: Object.values(g.votes).filter(x => x === gr.id).length }),
      }))
      v.myLikes = me ? g.likes[me] ?? [] : []
    }
    return v
  },

  secrets(g) {
    const out = []
    if (g.phase === "writing") for (const [id, value] of Object.entries(g.questions)) out.push({ value, visibleTo: [id] })
    if (g.phase === "answering") {
      const t = target(g)
      for (const [id, a] of Object.entries(g.answers)) if (!a.skipped) out.push({ value: a.text, visibleTo: id === t ? [id] : [id, t] })
    }
    return out
  },

  continueWithout() {
    return true
  },

  // Their fake and vote are skipped, and their round if they're the target.
  onLeave(g, id, ctx) {
    if (g.phase === "writing") {
      leaveWhileWriting(g, id, ctx)
      maybeStartPlaying(g, ctx)
      return
    }
    const later = g.rounds.slice(g.ri + 1).filter(t => t !== id)
    g.rounds = [...g.rounds.slice(0, g.ri + 1), ...later]
    if (target(g) === id && g.phase !== "results") {
      ctx.notify("Skipping their round.")
      g.rounds.splice(g.ri, 1)
      if (g.ri >= g.rounds.length) ctx.end()
      else startRound(g, ctx)
      return
    }
    if (g.phase === "answering") { if (!g.answers[id]?.skipped) delete g.answers[id]; maybeVote(g, ctx); return }
    if (g.phase === "voting") maybeScore(g, ctx)
  },

  endGame(g) {
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score, likes: g.likeTotals[id] ?? 0 })) }
  },
}

// The ring closes around a leaver. If they hadn't written their question
// yet, whoever was asking them asks their target instead (starting over if
// they'd already written one for the leaver). If they had, their question
// still stands, and whoever was asking them has nobody left to ask.
function leaveWhileWriting(g, id, ctx) {
  const theirTarget = g.targetOf[id]
  const before = askerOf(g, id)
  g.order = g.order.filter(x => x !== id)
  if (!before) return
  const hadWritten = !!g.questions[before]
  delete g.questions[before]
  if (g.questions[id] || !theirTarget || before === theirTarget) {
    delete g.targetOf[before]
    return
  }
  delete g.targetOf[id]
  g.targetOf[before] = theirTarget
  const name = pid => ctx.players.find(p => p.id === pid)?.name
  ctx.notify(`${name(before)} now asks ${name(theirTarget)}${hadWritten ? " and writes a new question" : ""}.`)
}

function anonymize(last) {
  return { ...last, real: { ...last.real, matchers: [] }, fakes: last.fakes.map(f => ({ ...f, authors: [], bonus: f.authors.length > 1 })) }
}
