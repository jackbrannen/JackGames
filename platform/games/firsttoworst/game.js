// First to Worst: cooperative. Everyone writes 5 things, which are dealt
// round the table so everyone holds 5 written by others. Each player
// privately ranks the 5 they hold, first to worst. Then, round by round, the
// group works on one shared list to reconstruct one player's ranking while
// that player stays quiet. Each word scores 4 points in the right spot, 3 if
// one off, down to 0 if four off: 20 a round. In Would You Rather mode the 5
// are would-you-rathers, the group only guesses the favourite, and a correct
// favourite is Right, a miss Wrong.
//
// Ported from the live ftw_* SQL (ftw_submit_words, ftw_lock_ranking,
// ftw_update_guess_order, ftw_submit_ready, ftw_vote_advance,
// ftw_advance_round). Decisions applied (rebuild/AUDIT.md section 9): opt-out
// is removed and Play Again keeps the mode (item 17.7); the room can continue
// without someone, skipping their ranking round (item 19.8). The shared list
// needs enough of the players guessing ready (the "need to be ready"
// setting, Jack 2026-12-28), and any change clears Ready;
// the reveal moves on at 50%+.

import { READY_SETTING } from "../../worker/room/lobbyRules.js"

export const INTRO_MS = 2000
export const HAND = 5
export const SPOT_POINTS = 4

// Classic: 4 points a word in its spot, 1 fewer for each spot it's off by.
export const wordPoints = (truth, guess, w) => Math.max(0, SPOT_POINTS - Math.abs(truth.indexOf(w) - guess.indexOf(w)))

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
const subject = g => g.rounds[g.ri]
const guessers = (g, ctx) => active(ctx).filter(id => id !== subject(g))
const rankers = (g, ctx) => active(ctx).filter(id => (g.hands[id]?.length ?? 0) >= 2)
const wordView = (g, wid) => ({ id: wid, text: g.words[wid].text })

// Who each of a writer's 5 words goes to: the next players round the table,
// so everyone receives exactly 5 and never their own.
function planFor(order) {
  const n = order.length
  return Object.fromEntries(order.map((id, i) => [id, Array.from({ length: HAND }, (_, k) => order[(i + 1 + (k % (n - 1))) % n])]))
}

function maybeDeal(g, ctx) {
  if (!active(ctx).every(id => g.written[id])) return
  for (const id of g.order) g.hands[id] = []
  for (const w of Object.values(g.words)) if (isActive(ctx, w.to)) g.hands[w.to].push(w.id)
  for (const id of g.order) g.hands[id] = shuffle(ctx.rng, g.hands[id])
  g.phase = "ranking"
  maybeStartGuessing(g, ctx)
}

function maybeStartGuessing(g, ctx) {
  const who = rankers(g, ctx)
  if (!who.every(id => g.rankings[id])) return
  g.rounds = shuffle(ctx.rng, who)
  g.ri = 0
  if (!g.rounds.length) { ctx.end(); return }
  startIntro(g, ctx)
}

function startIntro(g, ctx) {
  g.phase = "intro"
  g.guess = shuffle(ctx.rng, g.hands[subject(g)])
  g.pick = null
  g.ready = []
  g.lastMove = null
  ctx.timer.startMs("intro", INTRO_MS)
}

function nextRound(g, ctx) {
  if (g.ri + 1 >= g.rounds.length) { g.over = true; ctx.end(); return }
  g.ri++
  startIntro(g, ctx)
}

// Enough of the players guessing are ready: score the group's list.
function maybeReveal(g, ctx) {
  if (!ctx.enoughReady(guessers(g, ctx), g.ready)) return
  const s = subject(g)
  const truth = g.rankings[s]
  if (g.mode === "wyr") {
    const right = g.pick === truth[0] ? 1 : 0
    g.right += right
    g.wrong += 1 - right
    g.history.push({ subject: s, truth, guess: [g.pick], right, wrong: 1 - right })
  } else {
    const points = truth.reduce((sum, w) => sum + wordPoints(truth, g.guess, w), 0)
    const max = truth.length * SPOT_POINTS
    g.points += points
    g.max += max
    g.history.push({ subject: s, truth, guess: g.guess.slice(), points, max })
  }
  g.phase = "reveal"
}

// Any change to the shared list clears everyone's Ready.
function changed(g, ctx, word) {
  g.ready = []
  g.lastMove = { by: ctx.player, word, n: (g.lastMove?.n ?? 0) + 1 }
}

const THING = { random: "thing", good: "good thing", bad: "bad thing" }
export const thingWord = (theme, n = 1) => `${THING[theme]}${n === 1 ? "" : "s"}`

export default {
  id: "firsttoworst",
  name: "First to Worst",
  title: ["First", "to Worst"],
  tagline: "Rank 5 things, then the group guesses your order",
  theme: {
    bg: "#004F45", ink: "#FFFFFF",
    status: "#003638", statusInk: "#FFFFFF",
    dark: "#003638", onDark: "#FFFFFF", mid: "#00423F", onMid: "#FFFFFF",
    wl: "#006648", onWl: "#FFFFFF", panel: "#00423F", onPanel: "#FFFFFF",
    input: "#006648", onInput: "#FFFFFF",
    accent: "#F3E8CF", onAccent: "#000000", btn: "#F3E8CF", btnText: "#1C2A22",
    notifBg: "#001E1C", onNotif: "#FFFFFF",
    nameInk: "#F3E8CF", nameOnMid: "#F3E8CF",
    good: "#12BAAA", bright: "#007A56",
  },
  players: { min: 3, max: 12 },
  teams: "none",
  settings: {
    mode: { type: "choice", label: "Mode", options: ["classic", "wyr"], default: "classic", format: v => (v === "wyr" ? "Would you rather" : "Classic"), note: "Would you rather (a.k.a. Justin mode): write 5 would-you-rathers, and each player only picks a favorite." },
    theme: { type: "choice", label: "Theme", options: ["random", "good", "bad"], default: "random", format: v => ({ random: "Anything", good: "Good things", bad: "Bad things" })[v], note: "Classic mode only." },
    distribution: { type: "choice", label: "Word distribution", options: ["personal", "random"], default: "personal", format: v => (v === "personal" ? "Personal" : "Random"), note: "Personal tells you who each of your words is for." },
    readyShare: READY_SETTING,
  },

  lobbyInfo(players, settings) {
    const mode = settings.mode === "wyr" ? "Would you rather" : `Classic · ${{ random: "Anything", good: "Good things", bad: "Bad things" }[settings.theme]}`
    return `${mode} · ${settings.distribution === "personal" ? "Personal" : "Random"} words`
  },

  setup({ players, settings, rng }) {
    const order = shuffle(rng, players.map(p => p.id))
    return {
      phase: "writing", mode: settings.mode, theme: settings.theme, dist: settings.distribution,
      order, plan: planFor(order), words: {}, written: {}, nextWord: 1,
      hands: {}, rankings: {}, rounds: [], ri: 0,
      guess: [], pick: null, ready: [], lastMove: null,
      right: 0, wrong: 0, points: 0, max: 0, history: [], over: false,
    }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.written[id]),
    },
    ranking: {
      waitingAmong: (g, ctx) => rankers(g, ctx),
      waitingOn: (g, ctx) => rankers(g, ctx).filter(id => !g.rankings[id]),
    },
    intro: {
      onTimer(g) { g.phase = "guessing" },
    },
    guessing: {
      waitingAmong: (g, ctx) => guessers(g, ctx),
      waitingOn: (g, ctx) => guessers(g, ctx).filter(id => !g.ready.includes(id)),
      onReady: maybeReveal,
    },
    // The reveal: 50%+ of the players who are here tap Next round.
    reveal: {
      advance: "majority",
      onAdvance: nextRound,
    },
  },

  actions: {
    submitWords: {
      phase: ["writing"],
      run(g, ctx, { words }) {
        if (g.written[ctx.player]) throw ctx.error("Your words are already in.")
        const max = g.mode === "wyr" ? 140 : 60
        const list = Array.isArray(words) ? words.slice(0, HAND).map(w => String(w ?? "").trim().slice(0, max)) : []
        if (list.length < HAND || list.some(w => !w)) throw ctx.error(`Fill in all ${HAND} before submitting.`)
        const lower = list.map(w => w.toLowerCase())
        if (new Set(lower).size < HAND) throw ctx.error("No duplicates allowed.")
        const taken = list.find(w => Object.values(g.words).some(x => x.text.toLowerCase() === w.toLowerCase()))
        if (taken) throw ctx.error(`${taken} was already submitted. Try something else.`)
        if (!ctx.isDummy) {
          const shown = new Set(ctx.shownIdeas().map(i => i.toLowerCase()))
          const copied = list.find(w => shown.has(w.toLowerCase()))
          if (copied) throw ctx.error(`${copied} is a random idea. Come up with something original!`)
        }
        list.forEach((text, k) => {
          const id = `w${g.nextWord++}`
          g.words[id] = { id, text, by: ctx.player, to: g.plan[ctx.player][k] }
        })
        g.written[ctx.player] = true
        maybeDeal(g, ctx)
      },
    },
    lockRanking: {
      phase: ["ranking"],
      run(g, ctx, { order }) {
        const hand = g.hands[ctx.player] ?? []
        if (hand.length < 2) throw ctx.error("You've nothing to rank this game.")
        if (g.rankings[ctx.player]) throw ctx.error("Your ranking is already locked in.")
        if (!Array.isArray(order) || order.length !== hand.length || new Set(order).size !== hand.length || !order.every(w => hand.includes(w))) {
          throw ctx.error("Rank all of your words.")
        }
        g.rankings[ctx.player] = order.slice()
        maybeStartGuessing(g, ctx)
      },
    },
    // Classic: drag a word to a new spot on the shared list. `at` is where
    // this phone saw it; if it has moved since, someone else got there first.
    move: {
      phase: ["guessing"],
      who: (g, id) => subject(g) !== id || "Stay quiet! It's your ranking they're guessing.",
      run(g, ctx, { word, to, at }) {
        if (g.mode === "wyr") throw ctx.error("Pick a favorite instead.")
        const i = g.guess.indexOf(word)
        if (i === -1) throw ctx.error("That word isn't on the list.")
        if (at !== undefined && at !== i) throw ctx.error("Someone else just moved that one.")
        if (!Number.isInteger(to) || to < 0 || to >= g.guess.length) throw ctx.error("That's not a spot on the list.")
        if (to === i) return
        g.guess.splice(i, 1)
        g.guess.splice(to, 0, word)
        changed(g, ctx, word)
      },
    },
    // Would You Rather: the group's one shared pick.
    pick: {
      phase: ["guessing"],
      who: (g, id) => subject(g) !== id || "Stay quiet! It's your favorite they're guessing.",
      run(g, ctx, { word }) {
        if (g.mode !== "wyr") throw ctx.error("Move the words instead.")
        if (!g.guess.includes(word)) throw ctx.error("That isn't one of the choices.")
        if (g.pick === word) return
        g.pick = word
        changed(g, ctx, word)
      },
    },
    setReady: {
      phase: ["guessing"],
      who: (g, id) => subject(g) !== id || "Stay quiet! It's your ranking they're guessing.",
      run(g, ctx, { ready = true }) {
        if (ready && g.mode === "wyr" && !g.pick) throw ctx.error("Pick one first.")
        g.ready = g.ready.filter(id => id !== ctx.player)
        if (ready) g.ready.push(ctx.player)
        maybeReveal(g, ctx)
      },
    },
  },

  // Words stay with their writer until they're dealt, a hand with its holder
  // until their round, and a ranking with its ranker until the reveal.
  view(g, me) {
    const v = {
      phase: g.phase, mode: g.mode, theme: g.theme, dist: g.dist,
      right: g.right, wrong: g.wrong, points: g.points, max: g.max, ri: g.ri, total: g.rounds.length,
      written: Object.keys(g.written), ranked: Object.keys(g.rankings),
    }
    if (g.phase === "writing" && me) {
      v.myPlan = g.dist === "personal" ? g.plan[me] ?? null : null
      v.myWords = Object.values(g.words).filter(w => w.by === me).map(w => w.text)
    }
    if (g.phase === "ranking" && me) {
      v.myHand = (g.hands[me] ?? []).map(w => wordView(g, w))
      v.myRanking = g.rankings[me] ?? null
    }
    if (["intro", "guessing", "reveal"].includes(g.phase)) {
      v.subject = subject(g)
      v.items = g.hands[subject(g)].map(w => wordView(g, w))
      v.guess = g.guess
      v.pick = g.pick
      v.ready = g.ready
      v.lastMove = g.lastMove
    }
    if (g.phase === "reveal") {
      const h = g.history[g.history.length - 1]
      v.last = { ...h, truth: h.truth.map(w => ({ ...wordView(g, w), by: g.words[w].by })) }
    }
    if (g.over) v.past = g.history.map(h => ({ ...h, truth: h.truth.map(w => ({ ...wordView(g, w), by: g.words[w].by })) }))
    if (g.over) v.allWords = g.order.map(id => ({ by: id, words: Object.values(g.words).filter(w => w.by === id).map(w => w.text) })).filter(x => x.words.length)
    return v
  },

  secrets(g) {
    const out = []
    if (g.phase === "writing") for (const w of Object.values(g.words)) out.push({ value: w.text, visibleTo: [w.by] })
    if (g.phase === "ranking") for (const [id, hand] of Object.entries(g.hands)) for (const w of hand) out.push({ value: g.words[w].text, visibleTo: [id, g.words[w].by] })
    return out
  },

  continueWithout() {
    return true
  },

  // Their ranking round is skipped. Words they wrote stay in play; words
  // meant for them are never dealt.
  onLeave(g, id, ctx) {
    if (g.phase === "writing") { maybeDeal(g, ctx); return }
    if (g.phase === "ranking") { maybeStartGuessing(g, ctx); return }
    const later = g.rounds.slice(g.ri + 1).filter(x => x !== id)
    g.rounds = [...g.rounds.slice(0, g.ri + 1), ...later]
    if (subject(g) === id && g.phase !== "reveal") {
      ctx.notify("Skipping their round.")
      g.rounds.splice(g.ri, 1)
      if (g.ri >= g.rounds.length) { g.over = true; ctx.end() }
      else startIntro(g, ctx)
      return
    }
    if (g.phase === "guessing") { g.ready = g.ready.filter(x => x !== id); maybeReveal(g, ctx) }
  },

  endGame(g) {
    if (g.mode !== "wyr") {
      const { points, max } = g
      const share = max ? points / max : 0
      const line = share <= 0.25 ? "The words had you stumped."
        : share <= 0.5 ? "Not bad. There's more to learn about each other."
        : share <= 0.75 ? "Solid. You know each other pretty well."
        : "You know each other really well."
      return { coop: { title: `${points} / ${max} points`, lines: [line] } }
    }
    const { right, wrong } = g
    const line = right === wrong
      ? `Exactly even: ${right} right, ${wrong} wrong.`
      : right > wrong ? "You got more right than wrong. You know each other well." : "More wrong than right. The words had you stumped."
    return { coop: { title: `Right ${right} · Wrong ${wrong}`, lines: [line] } }
  },
}
