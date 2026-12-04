// Hearing Voices: a ring of 8 character cards around an emoji. The
// clue-giver is secretly told which character to be, then says the emoji's
// name once in that voice. Their side taps the card they think it was; the
// submitter locks it in. Then a new emoji and a new secret character, same
// 8 cards, until the clock runs out. Teams mode is Boys against Girls with
// set points; Collaborative is everyone together, one turn each, +2 and -1,
// with cross-game high scores.
//
// Ported from the live hv_* SQL (hv_start_game, hv_begin_turn,
// hv_select_card, hv_submit_guess, hv_vote_end_round, hv_end_turn,
// hv_pick_submitter) and the play page (the card pool and the emoji, which
// the old phones picked). Decisions applied (rebuild/AUDIT.md section 9):
// the room can continue without someone, who is skipped as clue-giver
// while the submitter role passes on (item 19.11); Start uses the saved
// settings (AUDIT bug 16). The secret character only reaches the
// clue-giver's phone, as before.
import CARDS from "../../data/hearingvoices-cards.json"
import EMOJIS from "../../data/hearingvoices-emojis.json"

export const SIDES = ["boys", "girls"]
export const SIDE_NAME = { boys: "Boys", girls: "Girls" }
export const SLUGS = Object.keys(CARDS)
export const CARD = CARDS
const POOL = 8
const AVOID_RECENT_CATEGORIES = 2
export const COLLAB = { correct: 2, wrong: -1 }
export const HIGH_SCORES_KEY = "hv:highscores"
const HIGH_SCORES_KEEP = 500

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const isCollab = s => s.mode === "collab"
const active = ctx => ctx.players.filter(p => !p.left)
const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
export const turnOf = g => g.turns[g.ti]

// A new emoji, avoiding the categories of the last couple.
function nextEmoji(g, rng) {
  const avoid = new Set(g.recentCats.slice(-AVOID_RECENT_CATEGORIES))
  const pool = EMOJIS.filter(([, cat]) => !avoid.has(cat))
  const [emoji, cat] = (pool.length ? pool : EMOJIS)[Math.floor(rng() * (pool.length || EMOJIS.length))]
  g.recentCats = [...g.recentCats, cat].slice(-AVOID_RECENT_CATEGORIES)
  g.emoji = emoji
}

// The players who can tap cards this turn (the clue-giver can't).
function guessers(g, ctx) {
  const t = turnOf(g)
  return active(ctx).filter(p => p.id !== t.giver && (g.collab || p.team === t.team)).map(p => p.id)
}

// The submitter: whoever has submitted least, at random among ties.
function pickSubmitter(g, ctx) {
  const ids = guessers(g, ctx)
  const least = Math.min(...ids.map(id => g.submitted[id] ?? 0))
  const pool = ids.filter(id => (g.submitted[id] ?? 0) === least)
  g.submitter = pool[Math.floor(ctx.rng() * pool.length)] ?? null
  if (g.submitter) g.submitted[g.submitter] = (g.submitted[g.submitter] ?? 0) + 1
}

// The turn the room is looking at becomes the next one: new cards, a new
// emoji, a new secret character, a new submitter, and the clue-giver taps Start.
function setUpTurn(g, ctx) {
  g.cards = shuffle(ctx.rng, SLUGS).slice(0, POOL)
  g.correct = g.cards[Math.floor(ctx.rng() * POOL)]
  nextEmoji(g, ctx.rng)
  g.selected = null
  g.selectedBy = null
  g.entries = []
  g.last = null
  pickSubmitter(g, ctx)
  g.phase = "reveal"
}

function endTurn(g, ctx) {
  const t = turnOf(g)
  if (g.entries.length) g.history.push({ n: g.ti + 1, team: t.team, giver: t.giver, entries: g.entries })
  g.ti++
  if (g.ti >= g.turns.length) { finish(g, ctx); return }
  setUpTurn(g, ctx)
}

function finish(g, ctx) {
  g.done = true
  if (g.collab && !ctx.isDummy) {
    const entry = { score: g.score, playerCount: g.playerCount, names: g.names, at: ctx.now }
    ctx.record(HIGH_SCORES_KEY, [entry], HIGH_SCORES_KEEP)
    g.highScores = topFive([...g.highScores, entry], g.playerCount)
    g.myEntryAt = entry.at
  }
  ctx.end()
}

export function topFive(list, playerCount) {
  return list.filter(e => e.playerCount === playerCount).sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 5)
}

export default {
  id: "hearingvoices",
  name: "Hearing Voices",
  title: ["Hearing", "Voices"],
  tagline: "Do a voice; your team guesses who from an emoji clue",
  theme: {
    // Midnight plum with mint buttons (picked 2026-11-01).
    bg: "#24162E", ink: "#FFFFFF",
    status: "#170D1F", statusInk: "#FFFFFF",
    dark: "#170D1F", onDark: "#FFFFFF", mid: "#33213F", onMid: "#FFFFFF",
    wl: "#45305A", onWl: "#FFFFFF", panel: "#33213F", onPanel: "#FFFFFF",
    input: "#45305A", onInput: "#FFFFFF",
    accent: "#4FD1C5", onAccent: "#000000", btn: "#4FD1C5", btnText: "#08201E",
    notifBg: "#100816", onNotif: "#FFFFFF",
    nameInk: "#4FD1C5", nameOnMid: "#4FD1C5",
    good: "#22A55B", bad: "#D9433F", collab: "#2A9D74",
  },
  players: { min: 3, max: null },
  teams: "boysGirls",
  teamMin: 2,
  teamsWhen: s => !isCollab(s),
  settings: {
    mode: { type: "choice", label: "Mode", options: ["teams", "collab"], default: "teams", format: m => (m === "collab" ? "Collaborative" : "Teams") },
    turnSeconds: { type: "choice", label: "Turn length", options: [15, 30, 45, 60], default: 45, midGame: true, next: "turn", format: s => `${s}s` },
    wrongPoints: { type: "choice", label: "Wrong answer", options: [-3, -2, -1, 0], default: -1, note: "Teams mode only", format: n => (n ? `${n}` : "0") },
    correctPoints: { type: "choice", label: "Correct answer", options: [1, 2, 3], default: 2, note: "Teams mode only", format: n => `+${n}` },
  },

  lobbyInfo(players, settings) {
    if (isCollab(settings)) return `Collaborative · ${players.length} turns · ${settings.turnSeconds}s each · +2 / −1`
    const most = Math.max(...SIDES.map(t => players.filter(p => p.team === t).length), 0)
    return `${most} rounds · ${settings.turnSeconds}s each · +${settings.correctPoints} / ${settings.wrongPoints}`
  },

  // The high scores so far, for the Collaborative end screen.
  async prepare(env, { records }) {
    return { highScores: await records.get(HIGH_SCORES_KEY) }
  },
  prepareOffline() {
    return { highScores: [] }
  },

  setup({ players, settings, rng, prepared }) {
    const collab = isCollab(settings)
    let turns
    if (collab) {
      turns = shuffle(rng, players.map(p => p.id)).map(giver => ({ team: null, giver }))
    } else {
      const order = Object.fromEntries(SIDES.map(t => [t, shuffle(rng, players.filter(p => p.team === t).map(p => p.id))]))
      const rounds = Math.max(order.boys.length, order.girls.length)
      turns = []
      for (let r = 0; r < rounds; r++) for (const t of SIDES) turns.push({ team: t, giver: order[t][r % order[t].length] })
    }
    const g = {
      phase: "reveal", collab, turns, ti: 0, submitted: {}, recentCats: [],
      scores: { boys: 0, girls: 0 }, score: 0,
      points: collab ? COLLAB : { correct: settings.correctPoints, wrong: settings.wrongPoints },
      cards: [], correct: null, emoji: null, selected: null, selectedBy: null, submitter: null,
      entries: [], history: [], last: null, nonce: 0,
      playerCount: players.length, names: players.map(p => p.firstName || p.name),
      highScores: collab ? (prepared?.highScores ?? []) : [], myEntryAt: null,
    }
    setUpTurn(g, { rng, players })
    return g
  },

  phases: {
    // "Get ready": the clue-giver taps Start.
    reveal: {
      waitingOn: g => [turnOf(g).giver],
      needs: g => [turnOf(g).giver],
    },
    live: {
      waitingOn: g => (g.submitter ? [g.submitter] : []),
      onTimer(g) { g.phase = "timeup" },
    },
    // Time's up: everyone sees the recap; 50%+ tap Next turn.
    timeup: {
      advance: "majority",
      onAdvance(g, ctx) { endTurn(g, ctx) },
    },
  },

  actions: {
    begin: {
      phase: ["reveal"],
      who: (g, id) => turnOf(g).giver === id || "The clue-giver starts the turn.",
      run(g, ctx) {
        ctx.applyStaged()
        g.phase = "live"
        ctx.timer.start("turn", ctx.settings.turnSeconds)
      },
    },
    select: {
      phase: ["live"],
      run(g, ctx, { slug }) {
        const t = turnOf(g)
        if (ctx.player === t.giver) throw ctx.error("You're doing the voices.")
        if (!g.collab && teamOf(ctx, ctx.player) !== t.team) throw ctx.error("Don't guess! It's the other side's turn.")
        if (!g.cards.includes(slug)) throw ctx.error("Pick one of the cards.")
        if (g.selected === slug) return
        g.selected = slug
        g.selectedBy = ctx.player
      },
    },
    submit: {
      phase: ["live"],
      who: (g, id) => g.submitter === id || "Only the submitter locks in answers.",
      run(g, ctx, { nonce }) {
        if (nonce !== undefined && nonce !== g.nonce) return
        if (!g.selected) throw ctx.error("Pick a card first.")
        const right = g.selected === g.correct
        const points = right ? g.points.correct : g.points.wrong
        if (g.collab) g.score += points
        else g.scores[turnOf(g).team] += points
        g.entries.push({ emoji: g.emoji, slug: g.selected, correct: g.correct, right, by: ctx.player, points })
        g.last = { right, slug: g.selected, points, n: g.entries.length }
        // A different secret character every time, among the same 8 cards.
        const others = g.cards.filter(c => c !== g.correct)
        g.correct = others[Math.floor(ctx.rng() * others.length)]
        nextEmoji(g, ctx.rng)
        g.selected = null
        g.selectedBy = null
        g.nonce++
      },
    },
  },

  view(g, me) {
    const t = turnOf(g) ?? g.turns[g.turns.length - 1]
    const v = {
      phase: g.phase, collab: g.collab, turnNo: Math.min(g.ti + 1, g.turns.length), turnsTotal: g.turns.length,
      team: t.team, giver: t.giver, submitter: g.submitter, cards: g.cards, emoji: g.emoji,
      selected: g.selected, selectedBy: g.selectedBy, scores: g.scores, score: g.score, points: g.points,
      entries: g.entries, history: g.history, last: g.last, nonce: g.nonce,
      highScores: g.done ? g.highScores : [], myEntryAt: g.myEntryAt, playerCount: g.playerCount,
    }
    if (g.phase === "live" && me && me === t.giver) v.correct = g.correct
    // The card nobody got to: shown once time's up.
    if (g.phase === "timeup") v.pending = g.correct
    return v
  },

  // Teams mode: each side keeps 2. Collaborative: the room keeps 3.
  continueWithout(g, id, ctx) {
    if (g.collab) return active(ctx).filter(p => p.id !== id).length >= 3
    const team = teamOf(ctx, id)
    return active(ctx).filter(p => p.team === team && p.id !== id).length >= 2
  },

  // Skipped as clue-giver. In Teams their turns go to a teammate (the one
  // with the fewest), so both sides keep the same number, and a turn in
  // progress starts again with that teammate. In Collaborative their turn is
  // dropped. The submitter role passes to someone else.
  onLeave(g, id, ctx) {
    const wasGiver = turnOf(g)?.giver === id
    const later = i => i > g.ti || (i === g.ti && wasGiver)
    if (wasGiver) {
      ctx.timer.cancel("turn")
      const t = turnOf(g)
      if (g.entries.length) g.history.push({ n: g.ti + 1, team: t.team, giver: t.giver, entries: g.entries })
    }
    if (g.collab) {
      g.turns = g.turns.filter((t, i) => !(later(i) && t.giver === id))
    } else {
      const count = x => g.turns.filter(u => u.giver === x).length
      for (const [i, t] of g.turns.entries()) {
        if (!later(i) || t.giver !== id) continue
        const mates = active(ctx).filter(p => p.team === t.team && p.id !== id).map(p => p.id)
        t.giver = mates.sort((a, b) => count(a) - count(b))[0]
      }
    }
    if (wasGiver) {
      if (g.ti >= g.turns.length) { finish(g, ctx); return }
      ctx.notify(g.collab ? "Their turn is skipped." : `${ctx.players.find(p => p.id === turnOf(g).giver)?.name} does the voices instead.`)
      setUpTurn(g, ctx)
      return
    }
    if (g.submitter === id) pickSubmitter(g, ctx)
    if (g.selectedBy === id) g.selectedBy = null
  },

  endGame(g) {
    if (g.collab) return { coop: { title: `Final score: ${g.score}`, lines: [`${g.playerCount} players, one turn each.`] } }
    return { teams: g.scores }
  },
}
