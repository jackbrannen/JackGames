// The clue-writing lobby step shared by Fishbowl and Reverse Charades:
// each joined player writes clues for the bowl, then taps I'm ready, which
// locks their clues. The game can start once enough players are
// ready with at least the minimum. Clues stay private to their writer until the game.
//
// The game's settings name the limits: minClues, and maxClues (0 = no limit).
// Ported from the old lobbies (AddClueForm, the "Someone already submitted
// this clue!" check, the banned list, ready locks your clues). An added clue
// can be removed, not edited (Jack, 2026-10-30: typing into one looked like
// it hadn't been submitted).

import { readyNeeded } from "./lobbyRules.js"

const BANNED = ["hitler", "taylor swift"]
export const CLUE_MAX_CHARS = 150

const cleanClue = t => String(t ?? "").trim().replace(/\s+/g, " ").slice(0, CLUE_MAX_CHARS)
const same = (a, b) => a.toLowerCase() === b.toLowerCase()

export function clueLobbySetup() {
  return { clues: {}, ready: {}, nextId: 1 }
}

// Back to the lobby: everyone keeps their clues and is un-readied.
export function clueLobbyReset(L) {
  return { clues: L.clues, ready: {}, nextId: L.nextId }
}

export function clueLobbyView(L, me, settings) {
  return {
    mine: me ? L.clues[me] ?? [] : [],
    counts: Object.fromEntries(Object.entries(L.clues).map(([id, list]) => [id, list.length])),
    ready: Object.keys(L.ready).filter(id => L.ready[id]),
    minClues: settings.minClues,
    maxClues: settings.maxClues,
  }
}

// Enough players ready (the "need to be ready" setting), each with at least
// the minimum. The rest play too, with whatever clues they've added.
export function clueStartCheck(players, lobby, settings) {
  if (!lobby) return null
  const set = players.filter(p => lobby.ready.includes(p.id) && (lobby.counts[p.id] ?? 0) >= lobby.minClues).length
  const left = readyNeeded(settings?.readyShare, players.length, players.length) - set
  if (left <= 0) return null
  if (left < players.length - set) return `Waiting for ${left} more ${left === 1 ? "player" : "players"} to be ready.`
  const short = players.find(p => (lobby.counts[p.id] ?? 0) < lobby.minClues)
  if (short) return `${short.name} needs ${lobby.minClues - (lobby.counts[short.id] ?? 0)} more clue${lobby.minClues - (lobby.counts[short.id] ?? 0) === 1 ? "" : "s"}.`
  const notReady = players.find(p => !lobby.ready.includes(p.id))
  if (notReady) return `Waiting for ${notReady.name} to be ready.`
  return null
}

export function clueLobbyLeave(L, id) {
  delete L.clues[id]
  delete L.ready[id]
}

function check(L, ctx, text, exceptId = null) {
  const t = cleanClue(text)
  if (!t) throw ctx.error("Type a clue first.")
  if (BANNED.some(b => t.toLowerCase().includes(b))) throw ctx.error("Good clues only, please.")
  for (const list of Object.values(L.clues)) {
    if (list.some(c => c.id !== exceptId && same(c.text, t))) throw ctx.error("Someone already submitted this clue!")
  }
  return t
}

function mine(L, ctx) {
  if (L.ready[ctx.player]) throw ctx.error("Your clues are locked. Un-ready to edit them.")
  return (L.clues[ctx.player] ??= [])
}

export const clueLobbyActions = {
  addClue: {
    roomPhase: ["lobby"],
    run(L, ctx, { text }) {
      const list = mine(L, ctx)
      const max = ctx.settings.maxClues
      if (max > 0 && list.length >= max) throw ctx.error(`Maximum of ${max} clues reached.`)
      list.push({ id: `c${L.nextId++}`, text: check(L, ctx, text) })
    },
  },
  removeClue: {
    roomPhase: ["lobby"],
    run(L, ctx, { id }) {
      const list = mine(L, ctx)
      const i = list.findIndex(x => x.id === id)
      if (i !== -1) list.splice(i, 1)
    },
  },
  setClueReady: {
    roomPhase: ["lobby"],
    run(L, ctx, { ready }) {
      if (ready) {
        const n = (L.clues[ctx.player] ?? []).length
        if (n < ctx.settings.minClues) throw ctx.error("Enter your clues before marking yourself ready.")
        L.ready[ctx.player] = true
      } else {
        delete L.ready[ctx.player]
      }
    },
  },
}

// Every clue, flattened, for the game's setup.
export function bowlFrom(L, players) {
  const ids = new Set(players.map(p => p.id))
  return Object.entries(L.clues).filter(([id]) => ids.has(id)).flatMap(([by, list]) => list.map(c => ({ id: c.id, text: c.text, by })))
}
