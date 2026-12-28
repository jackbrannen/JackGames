// Overboard: everyone writes one question with a short hint and a depth.
// The room drags the anonymous hints onto players on one shared board
// (nobody gets their own), then everyone answers out loud, shallow to deep,
// while the others react. No scores, no winner. Spec: Overboard/ui-text.md.
//
// Ported from the live ob_* SQL (ob_submit_question, ob_set_board,
// ob_set_ready, ob_end_game) and the play page. Decisions applied
// (rebuild/AUDIT.md section 9): ending the game is a 50%+ vote instead of
// one person's double confirm (item 5); the room can continue without
// someone, whose card is dropped (item 19.14). Who wrote which question
// never reaches a phone (AUDIT bug 1): chips carry their own ids, not the
// author's.
import { moveChip } from "../../worker/room/board.js"
import { READY_SETTING } from "../../worker/room/lobbyRules.js"

export const DEPTHS = ["Splash pad", "Shallow end", "Diving team", "Fishing trip", "Ocean floor"]
export const REACTIONS = ["👍", "❤️", "💀", "😵‍💫", "🤦‍♂️", "🤮"]
const MAX_PRESSES = 500

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const active = ctx => ctx.players.filter(p => !p.left).map(p => p.id)
const chipOf = (g, id) => g.chips.find(c => c.id === id)

// Everyone's in: hand out the hints. Slots are in join order, chips shuffled.
function maybeDeal(g, ctx) {
  const ids = active(ctx)
  if (!ids.length || !ids.every(id => g.questions[id])) return
  g.chips = shuffle(ctx.rng, ids).map((author, i) => ({ id: `q${i + 1}`, author, ...g.questions[author] }))
  g.slots = ids
  g.board = ids.map(() => null)
  g.ready = []
  g.changed = []
  g.phase = "assigning"
}

// A changed board un-readies everyone, and tells them why.
function boardChanged(g) {
  g.changed = [...new Set([...g.changed, ...g.ready])]
  g.ready = []
}

// Shallow to deep, random within a depth, fixed from here on.
function startAnswering(g, ctx) {
  const cards = g.slots.map((answerer, i) => ({ answerer, chip: g.board[i] }))
  g.order = shuffle(ctx.rng, cards).sort((a, b) => chipOf(g, a.chip).depth - chipOf(g, b.chip).depth)
  g.reactions = {}
  g.phase = "answering"
}

// Enough players are ready, with every spot filled.
function maybeAnswer(g, ctx) {
  if (g.board.every(c => c != null) && ctx.enoughReady(active(ctx), g.ready)) startAnswering(g, ctx)
}

export default {
  id: "overboard",
  name: "Overboard",
  title: ["Overboard"],
  tagline: "Everyone writes a question. Nobody answers their own.",
  theme: {
    bg: "#0D1621", ink: "#FFFFFF",
    status: "#131F2F", statusInk: "#FFFFFF",
    dark: "#131F2F", onDark: "#FFFFFF", mid: "#1B293C", onMid: "#FFFFFF",
    wl: "#2A3B51", onWl: "#FFFFFF", panel: "#1B293C", onPanel: "#FFFFFF",
    input: "#2A3B51", onInput: "#FFFFFF",
    accent: "#25D1F4", onAccent: "#000000", btn: "#25D1F4", btnText: "#0A1729",
    notifBg: "#0D1621", onNotif: "#FFFFFF",
    nameInk: "#25D1F4", nameOnMid: "#25D1F4",
  },
  players: { min: 4, max: null },
  teams: "none",
  settings: { readyShare: READY_SETTING },

  lobbyInfo() {
    return "Everyone writes one question"
  },

  setup() {
    return { phase: "writing", questions: {}, chips: [], slots: [], board: [], ready: [], changed: [], order: [], reactions: {}, over: false }
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.questions[id]),
    },
    assigning: {
      waitingAmong: (g, ctx) => active(ctx),
      waitingOn: (g, ctx) => active(ctx).filter(id => !g.ready.includes(id)),
      onReady: maybeAnswer,
    },
    answering: {
      advance: "majority",
      onAdvance(g, ctx) {
        g.over = true
        ctx.end()
      },
    },
  },

  actions: {
    submitQuestion: {
      phase: ["writing"],
      run(g, ctx, { question, hint, depth }) {
        const q = String(question ?? "").trim().slice(0, 280)
        const h = String(hint ?? "").trim().slice(0, 40)
        if (!q) throw ctx.error("Write your question first.")
        if (!h) throw ctx.error("Add a hint.")
        if (!(Number.isInteger(depth) && depth >= 1 && depth <= DEPTHS.length)) throw ctx.error("Pick how deep it goes.")
        if (g.questions[ctx.player]) throw ctx.error("Yours is already in.")
        g.questions[ctx.player] = { question: q, hint: h, depth }
        maybeDeal(g, ctx)
      },
    },
    move: {
      phase: ["assigning"],
      run(g, ctx, { chip, to, from }) {
        const nameOf = id => ctx.players.find(p => p.id === id)?.name ?? "someone"
        let next
        try {
          next = moveChip(g.board, { chip, to: to ?? null, from }, {
            chips: g.chips.map(c => c.id),
            refuse: (c, slot) => {
              if (chipOf(g, c).author !== g.slots[slot]) return null
              return slot === g.slots.indexOf(ctx.player) ? "You can't have your own question." : `That's ${nameOf(g.slots[slot])}'s own question.`
            },
          })
        } catch (e) {
          throw ctx.error(e.message)
        }
        if (next.every((c, i) => c === g.board[i])) return
        g.board = next
        boardChanged(g)
      },
    },
    setReady: {
      phase: ["assigning"],
      run(g, ctx, { ready }) {
        if (!ready) {
          g.ready = g.ready.filter(id => id !== ctx.player)
          return
        }
        if (g.board.some(c => c == null)) throw ctx.error("Fill every slot first.")
        if (!g.ready.includes(ctx.player)) g.ready.push(ctx.player)
        g.changed = g.changed.filter(id => id !== ctx.player)
        maybeAnswer(g, ctx)
      },
    },
    // Reaction presses, batched by the phone every few seconds. The floating
    // emoji ride on live messages; this only keeps the tally for the end.
    react: {
      phase: ["answering"],
      run(g, ctx, { counts }) {
        if (!counts || typeof counts !== "object") throw ctx.error("Nothing to add.")
        for (const [answerer, byEmoji] of Object.entries(counts)) {
          if (!g.order.some(c => c.answerer === answerer) || !byEmoji || typeof byEmoji !== "object") continue
          for (const [emoji, n] of Object.entries(byEmoji)) {
            if (!REACTIONS.includes(emoji) || !Number.isInteger(n) || n < 1) continue
            const row = (g.reactions[answerer] ??= {})
            row[emoji] = Math.min((row[emoji] ?? 0) + Math.min(n, MAX_PRESSES), 1_000_000)
          }
        }
      },
    },
  },

  // Chips and cards never say who wrote them. Questions stay private until
  // the answering starts; tallies show only at the end.
  view(g, me) {
    const v = { phase: g.phase, submitted: Object.keys(g.questions) }
    if (g.phase === "writing") v.mine = me ? g.questions[me] ?? null : null
    if (g.phase === "assigning") {
      v.chips = g.chips.map(c => ({ id: c.id, hint: c.hint, depth: c.depth }))
      v.slots = g.slots
      v.board = g.board
      v.ready = g.ready
      v.changed = !!me && g.changed.includes(me)
    }
    if (g.phase === "answering") {
      v.cards = g.order.map(c => {
        const q = chipOf(g, c.chip)
        return { answerer: c.answerer, question: q.question, depth: q.depth, reactions: g.over ? g.reactions[c.answerer] ?? {} : undefined }
      })
    }
    return v
  },

  secrets(g) {
    return Object.entries(g.questions).flatMap(([id, q]) => g.phase === "writing" ? [{ value: q.question, visibleTo: [id] }] : [])
  },

  continueWithout() {
    return true
  },

  // Their question and their slot come off the board; their card is dropped.
  onLeave(g, id, ctx) {
    if (g.phase === "writing") {
      delete g.questions[id]
      maybeDeal(g, ctx)
      return
    }
    if (g.phase === "assigning") {
      const chip = g.chips.find(c => c.author === id)?.id
      const slot = g.slots.indexOf(id)
      g.chips = g.chips.filter(c => c.id !== chip)
      g.board = g.board.map(c => (c === chip ? null : c)).filter((_, i) => i !== slot)
      g.slots = g.slots.filter(s => s !== id)
      g.ready = g.ready.filter(r => r !== id)
      g.changed = g.changed.filter(r => r !== id)
      boardChanged(g)
      return
    }
    if (g.phase === "answering") {
      g.order = g.order.filter(c => c.answerer !== id)
      delete g.reactions[id]
    }
  },

  endGame() {
    return {}
  },
}
