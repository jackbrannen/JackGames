// Codenames for two sides, Red and Blue, each with one cluegiver. 25 words:
// the first side has 9 agents, the other 8, plus 7 bystanders and 1 black
// card. A cluegiver gives one word and a number; their side guesses up to
// the number plus one, picking one card at a time on a shared selection.
// Find all your agents to win; the black card loses at once.
//
// Ported from the live codenames_* SQL (submit_codenames_clue,
// submit_codenames_guess, end_codenames_turn, codenames_force_end_clue_phase).
// Decisions applied (rebuild/AUDIT.md section 9): End turn stays (no auto-end
// at n+1) and clues are 1 to 9 (item 17.2); the room can continue without
// someone, a teammate taking over as cluegiver (item 19.3). Card colors stay
// on the cluegivers' phones until revealed (AUDIT secret leaks), and every
// turn change restarts the clue timer (AUDIT bug 9).

import WORDS from "../../data/codenames-words.json"

export const SIDES = ["red", "blue"]
export const SIDE_NAME = { red: "Red", blue: "Blue" }
const other = t => (t === "red" ? "blue" : "red")

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const titleCase = w => w.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase())

const teamOf = (ctx, id) => ctx.players.find(p => p.id === id)?.team
const members = (ctx, team) => ctx.players.filter(p => !p.left && p.team === team).map(p => p.id)
const guessers = (g, ctx) => members(ctx, g.turn).filter(id => id !== g.cluegivers[g.turn])
const left = (g, team) => g.cards.filter(c => c.color === team && !c.revealed).length

function startTurn(g, ctx, team) {
  ctx.applyStaged()
  g.turn = team
  g.phase = "clue"
  g.clue = null
  g.guesses = 0
  g.selected = null
  if (ctx.settings.timer > 0) ctx.timer.start("clue", ctx.settings.timer)
}

function win(g, ctx, team, how) {
  g.winner = team
  g.how = how
  ctx.end()
}

// ── The lobby step: a cluegiver for each side ─────────────────
const cluegiverOk = (players, lobby, team) => players.some(p => p.id === lobby?.cluegivers[team] && p.team === team && !p.left)

export default {
  id: "codenames",
  name: "Codenames",
  title: ["Code", "Names"],
  goodBanner: "#1A6B1A", badBanner: "#7A1A1A",   // the old game's result banner
  tagline: "Give one-word clues to find your agents",
  theme: {
    bg: "#C0B298", ink: "#1A1008",
    status: "#1A1008", statusInk: "#FFFFFF",
    dark: "#1A1008", onDark: "#FFFFFF", mid: "#2E1E0F", onMid: "#FFFFFF",
    wl: "#4A3015", onWl: "#FFFFFF", panel: "#A69A84", onPanel: "#1A1008",
    input: "#F2EAD8", onInput: "#1A1008",
    accent: "#FBDF54", onAccent: "#000000", btn: "#1A1008", btnText: "#FFFFFF",
    notifBg: "#100C05", onNotif: "#FFFFFF",
    nameInk: "#4A3015", nameOnMid: "#FBDF54",
    card: "#F2EAD8", tan: "#C4924A", black: "#111111",
  },
  teamColors: { red: "#CC2222", blue: "#1E50B5" },
  players: { min: 4, max: null },
  teams: "redBlue",
  teamMin: 2,
  settings: {
    firstTeam: { type: "choice", label: "First turn", options: ["red", "blue"], default: "red", format: t => SIDE_NAME[t] },
    timer: { type: "choice", label: "Clue timer", options: [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600], default: 0, midGame: true, next: "turn", format: s => (s ? `${s / 60} min` : "Off") },
  },

  lobbyInfo(players, settings) {
    return `${SIDE_NAME[settings.firstTeam]} goes first · ${settings.timer ? `${settings.timer / 60} min to give a clue` : "No clue timer"}`
  },

  lobbySetup() {
    return { cluegivers: { red: null, blue: null } }
  },

  lobbyView(L) {
    return { cluegivers: L.cluegivers }
  },

  startCheck(players, lobby) {
    for (const t of SIDES) if (!cluegiverOk(players, lobby, t)) return `${SIDE_NAME[t]} needs a cluegiver.`
    return null
  },

  onLobbyLeave(L, id) {
    for (const t of SIDES) if (L.cluegivers[t] === id) L.cluegivers[t] = null
  },

  setup({ players, settings, rng, lobby, timer, applyStaged }) {
    const first = settings.firstTeam
    const colors = [...Array(9).fill(first), ...Array(8).fill(other(first)), ...Array(7).fill("tan"), "black"]
    const words = shuffle(rng, WORDS).slice(0, 25)
    const dealt = shuffle(rng, colors)
    const g = {
      phase: "clue", turn: first, first,
      cards: words.map((word, i) => ({ id: i, word, color: dealt[i], revealed: false })),
      cluegivers: { ...lobby.cluegivers }, clue: null, guesses: 0, selected: null,
      history: [], winner: null, how: null,
    }
    startTurn(g, { applyStaged, settings, timer }, first)
    return g
  },

  phases: {
    clue: {
      waitingOn: g => [g.cluegivers[g.turn]],
      onTimer(g, ctx) {
        ctx.notify(`Time's up. Play passes to ${SIDE_NAME[other(g.turn)]}.`)
        startTurn(g, ctx, other(g.turn))
      },
    },
    guess: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: (g, ctx) => guessers(g, ctx),
      waitingOn: (g, ctx) => guessers(g, ctx),
    },
  },

  actions: {
    setCluegiver: {
      roomPhase: ["lobby"],
      run(L, ctx, { playerId }) {
        const team = teamOf(ctx, ctx.player)
        if (!team) throw ctx.error("Pick a side first.")
        if (teamOf(ctx, playerId) !== team) throw ctx.error("Pick someone on your side.")
        L.cluegivers[team] = L.cluegivers[team] === playerId && cluegiverOk(ctx.players, L, team) ? null : playerId
      },
    },
    giveClue: {
      phase: ["clue"],
      who: (g, id) => g.cluegivers[g.turn] === id || "Only the cluegiver gives the clue.",
      run(g, ctx, { word, number }) {
        const w = String(word ?? "").trim().replace(/\s+/g, " ").toUpperCase()
        if (!w) throw ctx.error("Write a clue first.")
        if (w.length > 30 || !/^[A-Z ]+$/.test(w)) throw ctx.error("Clues are letters and spaces only, up to 30.")
        if (g.cards.some(c => !c.revealed && c.word === w)) throw ctx.error("You can't use a word from the board.")
        const n = Number(number)
        if (!Number.isInteger(n) || n < 1 || n > 9) throw ctx.error("Pick a number from 1 to 9.")
        g.clue = { word: w, number: n }
        g.phase = "guess"
        g.guesses = 0
        g.selected = null
        g.history.push({ team: g.turn, clue: w, number: n, reveals: [] })
      },
    },
    // The team's one shared selection: everyone on the side sees it.
    select: {
      phase: ["guess"],
      who: (g, id) => g.cluegivers[g.turn] !== id || "Your side is guessing. No hints!",
      run(g, ctx, { card }) {
        if (teamOf(ctx, ctx.player) !== g.turn) throw ctx.error("It's not your side's turn.")
        const c = g.cards[card]
        if (!c || c.revealed) throw ctx.error("Pick a card that's still face down.")
        if (g.guesses >= g.clue.number + 1) throw ctx.error("All guesses used. End the turn.")
        g.selected = g.selected === card ? null : card
      },
    },
    submitGuess: {
      phase: ["guess"],
      who: (g, id) => g.cluegivers[g.turn] !== id || "Your side is guessing. No hints!",
      run(g, ctx, { card }) {
        if (teamOf(ctx, ctx.player) !== g.turn) throw ctx.error("It's not your side's turn.")
        if (g.selected == null || g.selected !== card) throw ctx.error("Pick a card first.")
        if (g.guesses >= g.clue.number + 1) throw ctx.error("All guesses used. End the turn.")
        const c = g.cards[card]
        c.revealed = true
        c.by = ctx.player
        g.selected = null
        g.history[g.history.length - 1].reveals.push({ card, color: c.color })
        const team = g.turn
        const word = titleCase(c.word)
        // Every phone shows a Correct / Incorrect banner for it (Play.jsx).
        g.lastReveal = { n: (g.lastReveal?.n ?? 0) + 1, word, color: c.color, team }
        if (c.color === "black") { win(g, ctx, other(team), "black"); return }
        if (c.color === team) {
          if (!left(g, team)) { win(g, ctx, team, "agents"); return }
          g.guesses++
          return
        }
        if (c.color === other(team) && !left(g, other(team))) { win(g, ctx, other(team), "agents"); return }
        startTurn(g, ctx, other(team))
      },
    },
    endTurn: {
      phase: ["guess"],
      who: (g, id) => g.cluegivers[g.turn] !== id || "Your side ends the turn.",
      run(g, ctx) {
        if (teamOf(ctx, ctx.player) !== g.turn) throw ctx.error("It's not your side's turn.")
        startTurn(g, ctx, other(g.turn))
      },
    },
  },

  // Colors show on a card once it's revealed; the cluegivers see them all.
  // Everyone sees the whole board when the game is over.
  view(g, me) {
    const seesAll = !!g.winner || (!!me && SIDES.some(t => g.cluegivers[t] === me))
    return {
      phase: g.phase, turn: g.turn, first: g.first, cluegivers: g.cluegivers, clue: g.clue, guesses: g.guesses,
      selected: g.selected, history: g.history, winner: g.winner, how: g.how, lastReveal: g.lastReveal ?? null,
      left: { red: left(g, "red"), blue: left(g, "blue") },
      cards: g.cards.map(c => ({ id: c.id, word: c.word, revealed: c.revealed, color: c.revealed || seesAll ? c.color : null })),
    }
  },

  secrets(g) {
    // A card's color as its own field, e.g. {"id":3,...,"color":"red"} vs null.
    return g.cards.filter(c => !c.revealed).map(c => ({ value: `${c.word}","revealed":false,"color":"${c.color}`, visibleTo: SIDES.map(t => g.cluegivers[t]) }))
  },

  // Each side needs its cluegiver and at least one guesser.
  continueWithout(g, id, ctx) {
    const team = teamOf(ctx, id)
    return members(ctx, team).filter(x => x !== id).length >= 2
  },

  // A teammate takes over as cluegiver.
  onLeave(g, id, ctx) {
    for (const t of SIDES) {
      if (g.cluegivers[t] !== id) continue
      const next = members(ctx, t).find(x => x !== id)
      g.cluegivers[t] = next
      ctx.notify(`${ctx.players.find(p => p.id === next).name} is now ${SIDE_NAME[t]}'s cluegiver.`)
    }
  },

  endGame(g) {
    const w = SIDE_NAME[g.winner]
    const loser = SIDE_NAME[other(g.winner)]
    // The end note names the card that ended it (it used to be a toast).
    const r = g.lastReveal
    const line = g.how === "black" ? `${loser} found the black card${r ? `: ${r.word}` : ""}.`
      : r && r.team !== g.winner ? `${loser} turned over ${w}'s last agent${r ? `: ${r.word}` : ""}.`
      : `${w} found all their agents.`
    return { coop: { title: `${w} wins!`, lines: [line] } }
  },
}
