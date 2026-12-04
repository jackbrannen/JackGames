// Drawful: everyone draws their own secret prompt at once. Then, one
// drawing at a time, everyone else writes a fake title for it and votes for
// the one they think is real.
//
// Ported from the live drawful_* SQL (drawful_start_game,
// drawful_submit_drawing, drawful_submit_answer, drawful_submit_vote,
// drawful_mark_ready). Decisions applied (rebuild/AUDIT.md section 9): the
// artist scores for each player who finds the real title, and the drawing
// timer is a lobby setting (default 90 s) with the standard pause (item
// 17.5); results move on at 50%+ ready; the room can continue without
// someone, skipping their drawing, fake and vote (item 19.6). Fixes: the
// answers are shuffled for every drawing (the real one used to come first
// most of the time, AUDIT bug 1), prompts never reach anyone but the
// artist until the results, a fake can't be voted for by its writer, and a
// fake that matches the real title is merged into it, the way Copycats does.
import PROMPTS from "../../data/drawful-prompts.json"

export const DRAW_GRACE_MS = 5000     // time for a drawing sent at zero to arrive
const RECENT_KEY = "drawful-prompts"
const RECENT_KEEP = 150
const PLAYER_SLOT = "[Player]"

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
const artist = g => g.queue[g.di]
const guessers = (g, ctx) => active(ctx).filter(id => id !== artist(g))

function startJudging(g, ctx) {
  g.queue = g.order.filter(id => g.drawings[id] && active(ctx).includes(id))
  g.di = 0
  if (!g.queue.length) { ctx.end(); return }
  startDrawing(g)
}

function startDrawing(g) {
  g.phase = "guessing"
  g.answers = {}
  g.votes = {}
  g.likes = {}
  g.groups = []
}

function nextDrawing(g, ctx) {
  if (g.di + 1 >= g.queue.length) { ctx.end(); return }
  g.di++
  startDrawing(g)
}

function maybeStartJudging(g, ctx) {
  if (active(ctx).every(id => g.drawings[id] !== undefined)) startJudging(g, ctx)
}

function toVoting(g, ctx) {
  const a = artist(g)
  const real = { text: g.prompts[a], authors: [a], real: true }
  const groups = [real]
  for (const [id, ans] of Object.entries(g.answers)) {
    if (key(ans.text) === key(real.text)) { real.authors.push(id); continue }
    const found = groups.find(gr => !gr.real && key(gr.text) === key(ans.text))
    if (found) found.authors.push(id)
    else groups.push({ text: ans.text, authors: [id], real: false })
  }
  g.groups = shuffle(ctx.rng, groups).map((gr, i) => ({ id: `a${i + 1}`, ...gr }))
  g.phase = "voting"
  maybeScore(g, ctx)
}

function maybeVote(g, ctx) {
  if (guessers(g, ctx).every(id => g.answers[id])) toVoting(g, ctx)
}

// 1 for finding the real title, and 1 to its artist for each player who
// did; 1 to a fake's writers for each vote it gets; 1 more to each writer of
// a fake someone else also wrote; 1 for writing the real title as your fake.
function maybeScore(g, ctx) {
  if (!guessers(g, ctx).every(id => g.votes[id])) return
  const a = artist(g)
  const add = (id, n) => { g.scores[id] = (g.scores[id] ?? 0) + n }
  const real = g.groups.find(gr => gr.real)
  const matchers = real.authors.filter(id => id !== a)
  for (const [voter, choice] of Object.entries(g.votes)) {
    const gr = g.groups.find(x => x.id === choice)
    if (gr.real) { add(voter, 1); add(a, 1) } else for (const id of gr.authors) add(id, 1)
  }
  for (const id of matchers) { add(id, 1); add(a, 1) }
  for (const gr of g.groups) if (!gr.real && gr.authors.length > 1) for (const id of gr.authors) add(id, 1)

  const likeCount = gid => Object.values(g.likes).filter(l => l.includes(gid)).length
  for (const gr of g.groups) for (const id of gr.real ? matchers : gr.authors) g.likeTotals[id] = (g.likeTotals[id] ?? 0) + likeCount(gr.id)
  const chosenBy = gid => Object.keys(g.votes).filter(v => g.votes[v] === gid)
  g.last = {
    artist: a,
    image: g.drawings[a],
    real: { text: real.text, voters: chosenBy(real.id), matchers, likes: likeCount(real.id) },
    fakes: g.groups.filter(gr => !gr.real).map(gr => ({ id: gr.id, text: gr.text, authors: gr.authors, bonus: gr.authors.length > 1, voters: chosenBy(gr.id), likes: likeCount(gr.id) })),
  }
  ;(g.past ??= []).push(g.last)
  g.phase = "results"
}

// A fresh prompt per player; [Player] becomes someone else's first name.
function dealPrompts(rng, players, pool) {
  const prompts = {}
  const picks = shuffle(rng, pool)
  players.forEach((p, i) => {
    let text = picks[i % picks.length]
    if (text.includes(PLAYER_SLOT)) {
      const others = players.filter(q => q.id !== p.id)
      const who = others[Math.floor(rng() * others.length)]
      text = text.replaceAll(PLAYER_SLOT, who.firstName || who.name)
    }
    prompts[p.id] = text
  })
  return prompts
}

export const formatTimer = s => (!s ? "Off" : s < 60 ? `${s}s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60}s` : `${s / 60} min`)

export default {
  id: "drawful",
  name: "Drawful",
  title: ["Drawful"],
  tagline: "Guess prompts based on the drawing",
  theme: {
    bg: "#307977", ink: "#FFFFFF",
    status: "#1C5250", statusInk: "#FFFFFF",
    dark: "#1C5250", onDark: "#FFFFFF", mid: "#245E5C", onMid: "#FFFFFF",
    wl: "#348374", onWl: "#FFFFFF", panel: "#245E5C", onPanel: "#FFFFFF",
    input: "#348374", onInput: "#FFFFFF",
    accent: "#F5E8D8", onAccent: "#000000", btn: "#F5E8D8", btnText: "#000000",
    notifBg: "#0F302F", onNotif: "#FFFFFF",
    nameInk: "#F5E8D8", nameOnMid: "#F5E8D8",
    good: "#1C8C5E",
  },
  players: { min: 4, max: null },
  teams: "none",
  settings: {
    drawSeconds: { type: "choice", label: "Drawing timer", options: [0, 60, 90, 120, 180], default: 90, format: formatTimer, note: "When it runs out, whatever you've drawn is sent." },
  },

  lobbyInfo(players, settings) {
    const n = players.filter(p => !p.left).length
    return `${n} players = ${n} drawings · ${settings.drawSeconds ? `${formatTimer(settings.drawSeconds)} to draw` : "No drawing timer"}`
  },

  // Prompts nobody has drawn recently, in any room.
  async prepare(env, { records }) {
    const recent = new Set((await records.get(RECENT_KEY)).map(key))
    const fresh = PROMPTS.filter(p => !recent.has(key(p)))
    const picks = shuffle(Math.random, fresh.length >= 30 ? fresh : PROMPTS).slice(0, 30)
    await records.push(RECENT_KEY, picks, RECENT_KEEP)
    return { prompts: picks }
  },
  prepareOffline(rng) {
    return { prompts: shuffle(rng, PROMPTS).slice(0, 30) }
  },

  setup({ players, settings, prepared, rng, timer }) {
    const pool = [...new Set([...(prepared?.prompts ?? []), ...shuffle(rng, PROMPTS)])]
    const zero = () => Object.fromEntries(players.map(p => [p.id, 0]))
    if (settings.drawSeconds > 0) timer.startMs("draw", settings.drawSeconds * 1000 + DRAW_GRACE_MS)
    return {
      phase: "drawing", order: players.map(p => p.id), prompts: dealPrompts(rng, players, pool),
      drawings: {}, queue: [], di: 0, scores: zero(), likeTotals: zero(),
      answers: {}, votes: {}, likes: {}, groups: [], last: null, past: [],
    }
  },

  phases: {
    drawing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => g.drawings[id] === undefined),
      // Time's up: anyone whose drawing never arrived is skipped.
      onTimer(g, ctx) {
        for (const id of active(ctx)) if (g.drawings[id] === undefined) g.drawings[id] = null
        startJudging(g, ctx)
      },
    },
    guessing: {
      waitingAmong: (g, ctx) => guessers(g, ctx),
      waitingOn: (g, ctx) => guessers(g, ctx).filter(id => !g.answers[id]),
    },
    voting: {
      waitingAmong: (g, ctx) => guessers(g, ctx),
      waitingOn: (g, ctx) => guessers(g, ctx).filter(id => !g.votes[id]),
    },
    results: {
      advance: "majority",
      onAdvance: nextDrawing,
    },
  },

  actions: {
    submitDrawing: {
      phase: ["drawing"],
      run(g, ctx, { image }) {
        if (g.drawings[ctx.player] !== undefined) throw ctx.error("Your drawing is already in.")
        g.drawings[ctx.player] = ctx.saveImage(image)
        maybeStartJudging(g, ctx)
      },
    },
    submitAnswer: {
      phase: ["guessing"],
      who: (g, id) => artist(g) !== id || "It's your drawing. Watch the fakes come in.",
      run(g, ctx, { text }) {
        const t = String(text ?? "").trim().slice(0, 120)
        if (!t) throw ctx.error("Write a fake title first.")
        if (g.answers[ctx.player]) throw ctx.error("Your answer is already in.")
        g.answers[ctx.player] = { text: t.charAt(0).toUpperCase() + t.slice(1) }
        maybeVote(g, ctx)
      },
    },
    vote: {
      phase: ["voting"],
      who: (g, id) => artist(g) !== id || "It's your drawing. Watch everyone vote.",
      run(g, ctx, { choice }) {
        if (g.votes[ctx.player]) throw ctx.error("Your vote is already in.")
        const gr = g.groups.find(x => x.id === choice)
        if (!gr) throw ctx.error("Pick one of the titles.")
        if (gr.authors.includes(ctx.player)) throw ctx.error("You can't vote for your own answer.")
        g.votes[ctx.player] = choice
        maybeScore(g, ctx)
      },
    },
    like: {
      phase: ["voting"],
      run(g, ctx, { choice }) {
        const gr = g.groups.find(x => x.id === choice)
        if (!gr) throw ctx.error("Pick one of the titles.")
        if (gr.authors.includes(ctx.player)) throw ctx.error("You can't like your own answer.")
        const mine = g.likes[ctx.player] ?? []
        g.likes[ctx.player] = mine.includes(choice) ? mine.filter(x => x !== choice) : [...mine, choice]
      },
    },
  },

  // Your own prompt while drawing; nobody else's until its results. Fakes
  // stay hidden until the vote, and the vote never says which one is real.
  view(g, me) {
    const v = {
      phase: g.phase, scores: g.scores, likeTotals: g.likeTotals, last: g.last, past: g.past ?? [],
      drawn: Object.keys(g.drawings),
      myPrompt: me && g.phase === "drawing" ? g.prompts[me] ?? null : null,
      myDrawing: me ? g.drawings[me] !== undefined : false,
    }
    if (g.phase === "drawing") return v
    const a = artist(g)
    Object.assign(v, {
      di: g.di, total: g.queue.length, artist: a, image: g.drawings[a],
      answered: Object.keys(g.answers),
      myAnswer: me ? g.answers[me]?.text ?? null : null,
      voted: Object.keys(g.votes),
      myVote: me ? g.votes[me] ?? null : null,
    })
    if (g.phase === "guessing" && me && g.answers[me]) {
      v.sameAs = Object.keys(g.answers).filter(id => id !== me && key(g.answers[id].text) === key(g.answers[me].text))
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
    for (const [id, value] of Object.entries(g.prompts)) out.push({ value, visibleTo: [id] })
    return out
  },

  continueWithout() {
    return true
  },

  // Their drawing, fake and vote are skipped.
  onLeave(g, id, ctx) {
    if (g.phase === "drawing") { maybeStartJudging(g, ctx); return }
    const current = artist(g)
    g.queue = g.queue.filter((x, i) => x !== id || i <= g.di)
    if (current === id && g.phase !== "results") {
      ctx.notify("Skipping their drawing.")
      g.queue.splice(g.di, 1)
      if (g.di >= g.queue.length) ctx.end()
      else startDrawing(g)
      return
    }
    if (g.phase === "guessing") { delete g.answers[id]; maybeVote(g, ctx); return }
    if (g.phase === "voting") maybeScore(g, ctx)
  },

  endGame(g) {
    return { players: Object.entries(g.scores).map(([id, score]) => ({ id, score, likes: g.likeTotals[id] ?? 0 })) }
  },
}
