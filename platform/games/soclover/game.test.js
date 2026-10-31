import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { CARDS, NO_CLUE } from "./game.js"

const g = c => c.view.game
const state = players => players[0].core.s.game
const byId = (players, id) => players.find(c => c.me === id)

function start(n = 3, settings = {}) {
  const room = joinedRoom("soclover", n)
  for (const [key, value] of Object.entries(settings)) room.players[0].act("setSetting", { key, value })
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// A board in dealt order, unturned, with clues nobody would use as keywords.
const keyOf = dealt => dealt.map(card => ({ card, rot: 0 }))
const CLUES = ["zzalpha", "zzbeta", "zzgamma", "zzdelta"]
function submitAll(players, skip = []) {
  for (const c of players) {
    if (skip.includes(c)) continue
    const r = c.act("submitBoard", { key: keyOf(g(c).mine.dealt), clues: CLUES })
    if (!r.ok) throw new Error(r.error)
  }
}

const owner = players => state(players).order[state(players).bi]
const solverOf = players => players.find(c => c.me !== owner(players))
const answer = players => state(players).boards[owner(players)].key

// Puts every card where the answer says, turned right (or wrong on purpose).
function solve(players, wrong = []) {
  const s = state(players)
  const key = answer(players)
  const c = solverOf(players)
  key.forEach((k, i) => {
    if (s.guess.locked[i]) return
    const r = c.act("moveCard", { card: k.card, to: i })
    if (!r.ok) throw new Error(r.error)
    const at = state(players).guess.slots[i]
    const want = wrong.includes(i) ? (k.rot + 1) % 4 : k.rot
    for (let t = 0; t < 4 && at.rot !== want; t++) c.act("rotateCard", { card: k.card })
  })
}

describe("writing", () => {
  it("needs 2 players", () => {
    expect(joinedRoom("soclover", 1).players[0].act("start").error).toBe("Need 1 more player to start.")
  })

  it("deals 4 different cards each, and keeps them private", () => {
    const { players } = start(4)
    const s = state(players)
    const all = s.order.flatMap(id => s.boards[id].dealt)
    expect(new Set(all).size).toBe(16)
    for (const c of players) {
      expect(g(c).mine.dealt).toEqual(s.boards[c.me].dealt)
      for (const other of players) if (other !== c) expect(JSON.stringify(g(c))).not.toContain(JSON.stringify(s.boards[other.me].dealt))
    }
  })

  it("checks the board and the clues", () => {
    const { players } = start(2)
    const c = players[0]
    const dealt = g(c).mine.dealt
    expect(c.act("submitBoard", { key: keyOf(dealt).slice(0, 3), clues: CLUES }).error).toBe("Fill all 4 slots.")
    expect(c.act("submitBoard", { key: keyOf(g(players[1]).mine.dealt), clues: CLUES }).error).toBe("Use your own 4 cards.")
    expect(c.act("submitBoard", { key: keyOf(dealt), clues: ["a", "b", "", "d"] }).error).toBe("Write all 4 clues.")
    const keyword = CARDS[dealt[2]][1]
    expect(c.act("submitBoard", { key: keyOf(dealt), clues: ["a", "b", keyword.toUpperCase(), "d"] }).error).toBe(`"${keyword.toUpperCase()}" is one of your keywords. Pick a different clue.`)
    expect(c.act("submitBoard", { key: keyOf(dealt), clues: CLUES }).ok).toBe(true)
    expect(c.act("submitBoard", { key: keyOf(dealt), clues: CLUES }).error).toBe("Yours is already in.")
  })

  it("starts solving once every board is in, and never shows the answer early", () => {
    const { players } = start(3)
    submitAll(players)
    const s = state(players)
    expect(s.phase).toBe("guessing")
    expect(s.guess.pool).toHaveLength(4)
    for (const c of players) {
      const v = g(c).board
      expect(v.clues).toEqual(CLUES)
      if (c.me === owner(players)) expect(v.key).toEqual(answer(players))
      else expect(v.key).toBeUndefined()
    }
  })

  it("on the timer, blanks the late boards and skips them", () => {
    const { players, sim } = start(3, { clueSeconds: 60 })
    sim.advance(61_000)
    expect(state(players).phase).toBe("writing")
    submitAll(players.slice(0, 1))
    const s = state(players)
    expect(s.phase).toBe("guessing")
    expect(owner(players)).toBe(players[0].me)
    expect(s.boards[players[1].me].clues).toEqual([NO_CLUE, NO_CLUE, NO_CLUE, NO_CLUE])
  })
})

// Every solver taps Ready; returns the last reply.
function readyAll(players, ready = true) {
  let last = null
  for (const c of players) if (c.me !== owner(players)) last = c.act("setReady", { ready })
  return last
}

describe("solving", () => {
  it("lets everyone but the author move and turn cards", () => {
    const { players } = start(3)
    submitAll(players)
    const author = byId(players, owner(players))
    const card = state(players).guess.pool[0].card
    expect(author.act("moveCard", { card, to: 0 }).error).toBe("It's your board. Watch the others solve it.")
    const [a, b] = players.filter(c => c !== author)
    expect(a.act("moveCard", { card, to: 0, from: null }).ok).toBe(true)
    expect(b.act("moveCard", { card, to: 1, from: null }).error).toBe("Someone else just moved that one.")
    expect(b.act("moveCard", { card, to: 1, from: 0 }).ok).toBe(true)
    const other = state(players).guess.pool[0].card
    expect(a.act("moveCard", { card: other, to: 1, from: null }).ok).toBe(true)
    expect(state(players).guess.slots[1].card).toBe(other)
    expect(state(players).guess.pool.map(p => p.card)).toContain(card)
    const rot = state(players).guess.slots[1].rot
    b.act("rotateCard", { card: other })
    expect(state(players).guess.slots[1].rot).toBe((rot + 1) % 4)
    expect(g(author).board.slots[1].card).toBe(other)
  })

  it("scores 5 for a perfect first try", () => {
    const { players } = start(3)
    submitAll(players)
    solve(players)
    expect(readyAll(players).ok).toBe(true)
    expect(state(players).phase).toBe("complete")
    expect(g(players[0]).board.points).toBe(5)
    for (const c of players) expect(g(c).board.key).toEqual(answer(players))
  })

  it("locks the right cards for a second try, and adds the points up", () => {
    const { players } = start(3)
    submitAll(players)
    solve(players, [1, 3])
    expect(readyAll(players).ok).toBe(true)
    expect(state(players).phase).toBe("scored")
    expect(g(players[0]).board.correct).toEqual([true, false, true, false])
    expect(solverOf(players).act("secondAttempt").ok).toBe(true)
    const s = state(players)
    expect(s.guess.attempt).toBe(2)
    expect(s.guess.slots.map(Boolean)).toEqual([true, false, true, false])
    expect(s.guess.pool).toHaveLength(2)
    expect(solverOf(players).act("moveCard", { card: s.guess.slots[0].card, to: null }).error).toBe("That one's locked in.")
    solve(players, [3])
    readyAll(players)
    expect(state(players).phase).toBe("complete")
    expect(state(players).boards[owner(players)].points).toBe(3)
  })

  it("needs all 4 slots before Ready", () => {
    const { players } = start(2)
    submitAll(players)
    expect(solverOf(players).act("setReady", { ready: true }).error).toBe("Fill all 4 slots first.")
  })

  it("scores only once every solver is ready, and any change un-readies everyone", () => {
    const { players } = start(3)
    submitAll(players)
    solve(players)
    const [a, b] = players.filter(c => c.me !== owner(players))
    a.act("setReady", { ready: true })
    expect(state(players).phase).toBe("guessing")
    expect(state(players).guess.ready).toEqual([a.me])
    const card = state(players).guess.slots[0].card
    b.act("rotateCard", { card })
    expect(state(players).guess.ready).toEqual([])
    b.act("rotateCard", { card }); b.act("rotateCard", { card }); b.act("rotateCard", { card })
    a.act("setReady", { ready: true })
    b.act("setReady", { ready: true })
    expect(state(players).phase).toBe("complete")
  })

  it("gives a board two tries at most, even when the first gets nothing right", () => {
    const { players } = start(3)
    submitAll(players)
    solve(players, [0, 1, 2, 3])
    readyAll(players)
    expect(state(players).phase).toBe("scored")
    expect(g(players[0]).board.correct).toEqual([false, false, false, false])
    solverOf(players).act("secondAttempt")
    expect(state(players).guess.attempt).toBe(2)
    solve(players, [0, 1, 2, 3])
    readyAll(players)
    expect(state(players).phase).toBe("complete")
  })
})

describe("whole games", () => {
  for (const n of [2, 4, 7]) {
    it(`solves all ${n} boards and totals the score`, () => {
      const { players } = start(n)
      submitAll(players)
      for (let b = 0; b < n; b++) {
        solve(players)
        readyAll(players)
        for (const c of players) c.act("ready")
      }
      expect(players[0].view.phase).toBe("ended")
      const res = players[0].view.result
      expect(res.coop.title).toBe(`${n * 5} points`)
      expect(res.coop.lines[0]).toBe(`Out of ${n * 5} possible.`)
      expect(res.boards).toHaveLength(n)
    })
  }
})

describe("leaving", () => {
  it("skips the board of someone who leaves", () => {
    const { players } = start(4)
    submitAll(players)
    const author = byId(players, owner(players))
    const bi = state(players).bi
    author.act("leave")
    const rest = players.filter(c => c !== author)
    expect(state(rest).bi).toBe(bi + 1)
    expect(state(rest).phase).toBe("guessing")
    expect(state(rest).order[state(rest).bi]).not.toBe(author.me)
  })

  it("stops waiting for a writer who leaves", () => {
    const { players } = start(3)
    submitAll(players, [players[2]])
    players[0].act("remove", { playerId: players[2].me })
    expect(state(players).phase).toBe("guessing")
  })

  it("goes back to the lobby below 2", () => {
    const { players } = start(2)
    players[0].act("leave")
    expect(players[1].view.phase).toBe("lobby")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let x = seed
      const rng = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(2 + Math.floor(rng() * 4), { clueSeconds: pick([0, 60]) })
      for (let step = 0; step < 700 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const s = state(players)
        const cards = s.guess ? [...s.guess.slots.filter(Boolean), ...s.guess.pool].map(e => e.card) : [0]
        const action = pick(["submitBoard", "moveCard", "moveCard", "moveCard", "rotateCard", "setReady", "setReady", "secondAttempt", "ready"])
        const mine = s.boards[c.me]
        c.act(action, {
          submitBoard: { key: mine ? keyOf(rng() < 0.9 ? mine.dealt : [1, 2, 3, 4]) : [], clues: rng() < 0.9 ? CLUES : ["", "", "", ""] },
          moveCard: { card: pick(cards), to: pick([null, 0, 1, 2, 3]), from: rng() < 0.5 ? undefined : pick([null, 0, 1, 2, 3]) },
          rotateCard: { card: pick(cards) },
        }[action] ?? {})
        if (rng() < 0.05) sim.advance(61_000)
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        const now = state(players)
        expect(["writing", "guessing", "scored", "complete"]).toContain(now.phase)
        if (now.guess) {
          const on = [...now.guess.slots.filter(Boolean), ...now.guess.pool].map(e => e.card)
          expect(new Set(on).size).toBe(on.length)
          expect(on.length).toBe(4)
        }
        const total = now.order.reduce((a, id) => a + (now.boards[id].points ?? 0), 0)
        expect(total).toBeLessThanOrEqual(now.order.length * 5)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(3)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (const c of players) twice(c, "submitBoard", { key: keyOf(g(c).mine.dealt), clues: CLUES })
      for (let b = 0; b < 3; b++) {
        const key = answer(players)
        const s = solverOf(players)
        key.forEach((k, i) => twice(s, "moveCard", { card: k.card, to: i, from: undefined }))
        for (const c of players) if (c.me !== owner(players)) twice(c, "setReady", { ready: true })
        if (state(players).phase === "scored") {
          twice(s, "secondAttempt", {})
          key.forEach((k, i) => { if (!state(players).guess.locked[i]) twice(s, "moveCard", { card: k.card, to: i }) })
          for (const c of players) if (c.me !== owner(players)) twice(c, "setReady", { ready: true })
        }
        for (const c of players) twice(c, "ready", {})
      }
      const out = JSON.parse(JSON.stringify(players[0].core.s))
      delete out.seq
      return out
    }
    expect(run(2)).toEqual(run(1))
  })
})
