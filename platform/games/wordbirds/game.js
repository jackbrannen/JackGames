// Word Birds: Boys vs Girls. Each round one boy and one girl race to shout a
// word that fits the cards; the room judges. Rules text: rules.md.
//
// Card generation and the matchup schedule are ported from
// WordBirdsCF/worker/src/GameRoom.js (itself a port of the live wb_* SQL).
// Decisions applied (rebuild/AUDIT.md section 9): the round winner is
// confirmed by 50%+ of the players who are here (item 5), with No counted the
// same way (Jack, 2026-10-18), and the room can continue without someone as
// long as each team keeps 1 player (item 19.24).

const RARE_LETTERS = ["Q", "Z", "X", "J", "K"]

function buildLetterPool() {
  const pool = []
  for (const l of RARE_LETTERS) pool.push(l)
  for (const l of ["E", "A", "R", "I", "O", "T", "N", "S"]) for (let i = 0; i < 8; i++) pool.push(l)
  for (const l of ["B", "C", "D", "F", "G", "H", "L", "M", "P", "U", "V", "W", "Y"]) for (let i = 0; i < 4; i++) pool.push(l)
  return pool
}
const LETTER_POOL = buildLetterPool()

// 3–6 cards, weighted toward more cards as rounds go on (fully weighted by
// round 8). At most one rare letter among the cards that count. A reverse
// card flips which letters count: only the red ones.
export function generateCards(rng, reverseChance, roundNumber) {
  const t = Math.min(1, Math.max(0, (roundNumber - 1) / 7))
  const w3 = 10 - 9 * t, w4 = 6 - 5 * t, w5 = 3 - 2 * t, w6 = 1
  const r = rng() * (w3 + w4 + w5 + w6)
  const count = r < w3 ? 3 : r < w3 + w4 ? 4 : r < w3 + w4 + w5 ? 5 : 6

  const reverseSlot = rng() * 100 < reverseChance ? Math.floor(rng() * count) : null
  const needRed = reverseSlot !== null
  const values = new Array(count).fill("")
  const reds = new Array(count).fill(false)
  const used = []
  let requiredCount = 0
  let requiredRare = 0

  for (let i = 0; i < count; i++) {
    if (i === reverseSlot) continue
    let letter, isRed
    for (let tries = 1; ; tries++) {
      letter = LETTER_POOL[Math.floor(rng() * LETTER_POOL.length)]
      isRed = requiredCount >= 3 ? !needRed : rng() < 0.3
      const dup = used.includes(letter)
      const rareBlock = isRed === needRed && RARE_LETTERS.includes(letter) && requiredRare >= 1
      if (tries > 20 || (!dup && !rareBlock)) break
    }
    used.push(letter)
    values[i] = letter
    reds[i] = isRed
    if (isRed === needRed) {
      requiredCount++
      if (RARE_LETTERS.includes(letter)) requiredRare++
    }
  }
  if (requiredCount === 0) {
    const i = values.findIndex((_, j) => j !== reverseSlot)
    reds[i] = needRed
  }
  return values.map((value, i) => (i === reverseSlot ? { type: "reverse" } : { type: "letter", value, red: reds[i] }))
}

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Every player on the larger team competes once (twice each with 6 or fewer
// players); the smaller team cycles through its players to fill the slots.
export function buildMatchups(rng, boys, girls) {
  const bigIsBoys = boys.length >= girls.length
  const big = bigIsBoys ? boys : girls
  const small = bigIsBoys ? girls : boys
  const passes = boys.length + girls.length <= 6 ? 2 : 1
  const total = big.length * passes
  let bigSeq = []
  for (let i = 0; i < passes; i++) bigSeq = bigSeq.concat(shuffle(rng, big))
  const smallShuffled = shuffle(rng, small)
  return bigSeq.map((id, j) => {
    const other = smallShuffled[j % small.length]
    return bigIsBoys ? { boy: id, girl: other } : { boy: other, girl: id }
  }).slice(0, total)
}

export function roundCount(boys, girls) {
  return Math.max(boys, girls) * (boys + girls <= 6 ? 2 : 1)
}

function current(g) {
  return g.matchups[g.round - 1] ?? { boy: null, girl: null }
}
function competitors(g) {
  const { boy, girl } = current(g)
  return [boy, girl].filter(Boolean)
}
function isCompetitor(g, id) {
  return competitors(g).includes(id)
}

function startRound(g, ctx) {
  g.cards = generateCards(ctx.rng, g.reverseChance, g.round)
  g.phase = "ready"
  g.ready = []
  g.redealBy = null
  g.redeal = false
  g.redeals = 0
  g.proposal = null
}

function nextRound(g, ctx) {
  if (g.round >= g.matchups.length) { ctx.end(); return }
  g.round++
  g.reverseChance = Math.min(g.reverseChance + 5, 30)
  startRound(g, ctx)
}

export default {
  id: "wordbirds",
  name: "Word Birds",
  title: ["Word", "Birds"],
  tagline: "Shout a word using every card on the table",
  theme: {
    bg: "#FEE471", ink: "#221A12",
    status: "#221A12", statusInk: "#FFFFFF",
    dark: "#221A12", onDark: "#FFFFFF", mid: "#3A2E1B", onMid: "#FFFFFF",
    wl: "#5A4A32", onWl: "#FFFFFF", panel: "#FFFFFF", onPanel: "#221A12",
    input: "#FFFFFF", onInput: "#221A12",
    accent: "#FBDF54", onAccent: "#000000", btn: "#221A12", btnText: "#FFF8ED",
    notifBg: "#1C140B", onNotif: "#FFFFFF",
    nameInk: "#945D00", nameOnMid: "#FBDF54",
  },
  players: { min: 4, max: null, continueMin: 2 },
  teams: "boysGirls",
  teamMin: 2,
  settings: {},

  lobbyInfo(players) {
    const boys = players.filter(p => p.team === "boys").length
    const girls = players.filter(p => p.team === "girls").length
    return `Best of ${roundCount(boys, girls)} rounds`
  },

  setup({ players, rng }) {
    const boys = players.filter(p => p.team === "boys").map(p => p.id)
    const girls = players.filter(p => p.team === "girls").map(p => p.id)
    const g = {
      round: 1,
      matchups: buildMatchups(rng, boys, girls),
      reverseChance: 10,
      scores: { boys: 0, girls: 0 },
      past: [],
    }
    startRound(g, { rng })
    return g
  },

  phases: {
    // Both competitors tap Ready.
    ready: {
      waitingAmong: g => competitors(g),
      waitingOn: g => competitors(g).filter(id => !g.ready.includes(id)),
      needs: g => competitors(g),
    },
    // 3-second countdown before the cards show.
    countdown: {
      needs: g => competitors(g),
      onTimer(g) { g.phase = "cards" },
    },
    // The race. Anyone can call Round Done.
    cards: {
      needs: g => competitors(g),
    },
    // Someone proposed a winner. Agree and No are both counted; whichever
    // gets 50%+ of the players who are here first decides it.
    confirm: {
      advance: "majority",
      preReady: g => [g.proposal.by],
      onAdvance(g, ctx) {
        g.scores[g.proposal.team]++
        const { boy, girl } = current(g)
        ;(g.past ??= []).push({ boy, girl, winner: g.proposal.winner, team: g.proposal.team, by: g.proposal.by, cards: g.cards, redeals: g.redeals ?? 0 })
        nextRound(g, ctx)
      },
      onDecline(g) {
        g.proposal = null
        g.phase = "cards"
      },
    },
  },

  actions: {
    raceReady: {
      phase: ["ready"],
      who: (g, id) => isCompetitor(g, id) || "Only this round's two players can tap Ready.",
      run(g, ctx) {
        if (!g.ready.includes(ctx.player)) g.ready.push(ctx.player)
        if (competitors(g).every(id => g.ready.includes(id))) {
          g.phase = "countdown"
          g.redeal = false
          ctx.timer.start("countdown", 3)
        }
      },
    },
    requestNewLetters: {
      phase: ["cards"],
      who: (g, id) => isCompetitor(g, id) || "Only this round's two players can ask for new letters.",
      run(g, ctx) {
        if (g.redealBy) throw ctx.error("New letters have already been asked for.")
        g.redealBy = ctx.player
      },
    },
    answerNewLetters: {
      phase: ["cards"],
      who: (g, id) => (isCompetitor(g, id) && g.redealBy && g.redealBy !== id) || "Only the other player can answer.",
      run(g, ctx, { accept }) {
        g.redealBy = null
        if (!accept) return
        g.cards = generateCards(ctx.rng, g.reverseChance, g.round)
        g.phase = "countdown"
        g.redeal = true
        g.redeals = (g.redeals ?? 0) + 1
        ctx.timer.start("countdown", 3)
      },
    },
    proposeWinner: {
      phase: ["cards"],
      run(g, ctx, { winner }) {
        const { boy, girl } = current(g)
        if (winner !== boy && winner !== girl) throw ctx.error("Pick one of this round's two players.")
        g.redealBy = null
        g.proposal = { by: ctx.player, winner, team: winner === boy ? "boys" : "girls" }
        g.phase = "confirm"
      },
    },
    adjustScore: {
      roomPhase: ["playing", "ended"],
      whilePaused: true,
      run(g, ctx, { team, delta }) {
        if (team !== "boys" && team !== "girls") throw ctx.error("Unknown team.")
        if (delta !== 1 && delta !== -1) throw ctx.error("Scores change by 1 at a time.")
        g.scores[team] = Math.max(0, g.scores[team] + delta)
      },
    },
  },

  view(g) {
    return g
  },

  // Each team has to keep at least 1 player (AUDIT section 9, item 19.24).
  continueWithout(g, id, ctx) {
    const p = ctx.players.find(q => q.id === id)
    return ctx.players.some(q => !q.left && q.id !== id && q.team === p?.team)
  },

  // Their remaining matchups are skipped.
  onLeave(g, id, ctx) {
    const idx = g.round - 1
    const wasCurrent = isCompetitor(g, id)
    g.matchups = g.matchups.filter((m, i) => i < idx || (m.boy !== id && m.girl !== id))
    if (!wasCurrent) return
    if (idx >= g.matchups.length) { ctx.end(); return }
    startRound(g, ctx)
  },

  endGame(g) {
    return { teams: { boys: g.scores.boys, girls: g.scores.girls } }
  },
}
