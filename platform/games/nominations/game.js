// Nominations: everyone writes a superlative ("Most likely to…"). Each round
// two players argue who it fits best, one truth-teller and one bluffer; the
// rest vote on who's bluffing. Individual scores. Spec: Nominations/ui-text.md.
//
// Ported from the live nom_* SQL (nom_submit_superlative's deal,
// nom_choose_role, nom_choose_assignment_target, nom_try_start_rounds,
// nom_submit_vote, nom_ready_next_round). Decisions applied (rebuild/AUDIT.md
// section 9): Play Again makes a new room like every game (item 6); the
// room can continue without someone, skipping their speaking turns (item
// 19.13). Who's bluffing never reaches a phone that shouldn't know (AUDIT
// bug 1).

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)

// The deal: player i argues the superlative written by player i+1, against
// player i+2. Nobody draws their own, and everyone speaks exactly twice.
function deal(g, ctx) {
  const ids = shuffle(ctx.rng, active(ctx))
  const n = ids.length
  g.deals = ids.map((id, i) => ({
    author: ids[(i + 1) % n],
    text: g.superlatives[ids[(i + 1) % n]],
    assignee: id,
    partner: ids[(i + 2) % n],
    role: null, assigneePick: null, partnerPick: null,
  }))
  g.phase = "assigning"
}

const ownDeal = (g, id) => g.deals.find(d => d.assignee === id)
const partnerDeal = (g, id) => g.deals.find(d => d.partner === id)

// Finished picking: chose a role, picked a target if truth-teller, and
// picked for their second superlative. Players with no deal left are done.
function donePicking(g, id) {
  const own = ownDeal(g, id)
  const partner = partnerDeal(g, id)
  if (own && (!own.role || (own.role === "truthteller" && !own.assigneePick))) return false
  return !partner || !!partner.partnerPick
}

// Everyone has picked: build the running order (nom_try_start_rounds).
function maybeStartRounds(g, ctx) {
  if (!active(ctx).every(id => donePicking(g, id))) return
  const here = new Set(active(ctx))
  g.rounds = shuffle(ctx.rng, g.deals).map(d => {
    const truth = d.role === "truthteller" ? d.assignee : d.partner
    const bluffer = d.role === "truthteller" ? d.partner : d.assignee
    const truthTarget = d.role === "truthteller" ? d.assigneePick : d.partnerPick
    const options = [...here].filter(id => id !== bluffer && id !== truthTarget)
    return {
      text: d.text, author: d.author, truth, bluffer, truthTarget,
      bluffTarget: options[Math.floor(ctx.rng() * options.length)],
      first: ctx.rng() < 0.5 ? bluffer : truth,
      votes: {}, done: false,
    }
  })
  g.ri = 0
  skipDeadRounds(g, ctx)
}

const current = g => g.rounds[g.ri]
const speakers = r => [r.first, r.first === r.bluffer ? r.truth : r.bluffer]
const voters = (g, ctx) => active(ctx).filter(id => !speakers(current(g)).includes(id))

function maybeReveal(g, ctx) {
  const r = current(g)
  if (!voters(g, ctx).every(id => r.votes[id])) return
  let spotted = 0
  let fooled = 0
  for (const [voter, guess] of Object.entries(r.votes)) {
    if (guess === r.bluffer) { g.scores[voter] = (g.scores[voter] ?? 0) + 1; spotted++ } else fooled++
  }
  g.scores[r.bluffer] = (g.scores[r.bluffer] ?? 0) + fooled * 2
  g.scores[r.truth] = (g.scores[r.truth] ?? 0) + spotted
  r.done = true
  g.phase = "reveal"
}

// Rounds whose speaker left are skipped.
function skipDeadRounds(g, ctx) {
  const here = new Set(active(ctx))
  while (g.ri < g.rounds.length && speakers(current(g)).some(id => !here.has(id))) {
    current(g).skipped = true
    g.ri++
  }
  if (g.ri >= g.rounds.length) { g.phase = "over"; ctx.end(); return }
  g.phase = "voting"
  maybeReveal(g, ctx)
}

export default {
  id: "nominations",
  name: "Nominations",
  title: ["Nominations"],
  tagline: "Who does it fit best?",
  theme: {
    // Red carpet: crimson with gold buttons (picked 2026-11-01).
    bg: "#B3263A", ink: "#FFFFFF",
    status: "#6E1322", statusInk: "#FFFFFF",
    dark: "#6E1322", onDark: "#FFFFFF", mid: "#84182A", onMid: "#FFFFFF",
    wl: "#C23A4D", onWl: "#FFFFFF", panel: "#9C1F31", onPanel: "#FFFFFF",
    input: "#9C1F31", onInput: "#FFFFFF",
    accent: "#F2C14E", onAccent: "#000000", btn: "#F2C14E", btnText: "#2A1E05",
    notifBg: "#4A0D17", onNotif: "#FFFFFF",
    nameInk: "#F2C14E", nameOnMid: "#F2C14E",
  },
  players: { min: 6, max: null },
  teams: "none",
  settings: {},

  lobbyInfo(players) {
    return `${players.length} rounds, one per superlative`
  },

  setup({ players }) {
    return {
      phase: "writing",
      superlatives: {},
      deals: [],
      rounds: [],
      ri: 0,
      scores: Object.fromEntries(players.map(p => [p.id, 0])),
    }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.superlatives[id]),
    },
    assigning: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !donePicking(g, id)),
    },
    voting: {
      waitingAmong: (g, ctx) => voters(g, ctx),
      waitingOn: (g, ctx) => voters(g, ctx).filter(id => !current(g).votes[id]),
      needs: g => speakers(current(g)),
    },
    reveal: {
      advance: "majority",
      onAdvance(g, ctx) {
        g.ri++
        skipDeadRounds(g, ctx)
      },
    },
  },

  actions: {
    submitSuperlative: {
      phase: ["writing"],
      run(g, ctx, { text }) {
        const t = String(text ?? "").trim().slice(0, 140)
        if (!t) throw ctx.error("Write a superlative first.")
        if (g.superlatives[ctx.player]) throw ctx.error("Yours is already in.")
        g.superlatives[ctx.player] = t
        if (active(ctx).every(id => g.superlatives[id])) deal(g, ctx)
      },
    },
    chooseRole: {
      phase: ["assigning"],
      run(g, ctx, { role }) {
        if (role !== "truthteller" && role !== "bluffer") throw ctx.error("Pick truth-teller or bluffer.")
        const d = ownDeal(g, ctx.player)
        if (!d) throw ctx.error("You don't have a superlative to choose for.")
        if (d.role) throw ctx.error("You've already chosen.")
        d.role = role
        maybeStartRounds(g, ctx)
      },
    },
    pickTarget: {
      phase: ["assigning"],
      run(g, ctx, { which, target }) {
        if (target === ctx.player) throw ctx.error("You can't argue for yourself.")
        if (!active(ctx).includes(target)) throw ctx.error("They're not in this game.")
        if (which === "own") {
          const d = ownDeal(g, ctx.player)
          if (d?.role !== "truthteller") throw ctx.error("Choose your role first.")
          if (d.assigneePick) throw ctx.error("You've already picked.")
          d.assigneePick = target
        } else if (which === "partner") {
          const d = partnerDeal(g, ctx.player)
          if (!d) throw ctx.error("You don't have a second superlative.")
          if (d.partnerPick) throw ctx.error("You've already picked.")
          d.partnerPick = target
        } else {
          throw ctx.error("Unknown pick.")
        }
        maybeStartRounds(g, ctx)
      },
    },
    vote: {
      phase: ["voting"],
      run(g, ctx, { target }) {
        const r = current(g)
        if (speakers(r).includes(ctx.player)) throw ctx.error("Speakers don't vote.")
        if (!speakers(r).includes(target)) throw ctx.error("Pick one of the two speakers.")
        if (r.votes[ctx.player]) throw ctx.error("Your vote is locked in.")
        r.votes[ctx.player] = target
        maybeReveal(g, ctx)
      },
    },
  },

  // Each phone sees only its own writing and picks, and during a round only
  // its own role and target. Everything comes out at the reveal.
  view(g, me) {
    const v = { phase: g.phase, scores: g.scores, ri: g.ri, total: g.rounds.length || g.deals.length, written: Object.keys(g.superlatives) }
    if (g.phase === "writing") v.mySuperlative = me ? g.superlatives[me] ?? null : null
    if (g.phase === "assigning") {
      const own = me && ownDeal(g, me)
      const partner = me && partnerDeal(g, me)
      v.own = own ? { text: own.text, role: own.role, pick: own.assigneePick } : null
      v.partner = partner ? { text: partner.text, pick: partner.partnerPick } : null
    }
    if ((g.phase === "voting" || g.phase === "reveal") && current(g)) {
      const r = current(g)
      v.round = { text: r.text, speakers: speakers(r), voted: Object.keys(r.votes), myVote: me ? r.votes[me] ?? null : null }
      if (me === r.bluffer) v.round.mine = { role: "bluffer", target: r.bluffTarget }
      if (me === r.truth) v.round.mine = { role: "truthteller", target: r.truthTarget }
      if (g.phase === "reveal") v.round = { ...v.round, ...r }
    }
    v.history = g.rounds.filter(r => r.done)
    return v
  },

  secrets(g) {
    const out = []
    if (g.phase === "writing") for (const [id, value] of Object.entries(g.superlatives)) out.push({ value, visibleTo: [id] })
    return out
  },

  continueWithout() {
    return true
  },

  // Their speaking turns are skipped; the game stops waiting for their
  // writing, picks and votes.
  onLeave(g, id, ctx) {
    if (g.phase === "writing") {
      delete g.superlatives[id]
      if (active(ctx).length && active(ctx).every(x => g.superlatives[x])) deal(g, ctx)
      return
    }
    if (g.phase === "assigning") {
      g.deals = g.deals.filter(d => d.assignee !== id && d.partner !== id)
      maybeStartRounds(g, ctx)
      return
    }
    if (g.phase === "voting") {
      if (speakers(current(g)).includes(id)) { current(g).skipped = true; g.ri++; skipDeadRounds(g, ctx) } else maybeReveal(g, ctx)
    }
  },

  endGame(g) {
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score })) }
  },
}
