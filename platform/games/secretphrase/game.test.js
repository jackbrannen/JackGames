import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const state = players => players[0].core.s.game
const byId = (players, id) => players.find(c => c.me === id)

function start(boys = 2, girls = 2, seconds = 20) {
  const room = seatedRoom(boys, girls, { gameId: "secretphrase" })
  if (seconds !== 20) room.players[0].act("setSetting", { key: "answerSeconds", value: seconds })
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// Plays the answering part of the current turn: both answers time out, the
// lockout passes, the guesser reveals.
function answerTurn({ sim, players }) {
  const t = state(players).turns[state(players).ti]
  byId(players, t.primary).act("startAnswer")
  sim.advance(25_000)
  byId(players, t.secondary).act("startAnswer")
  sim.advance(25_000)
  sim.advance(3_000)
  expect(byId(players, t.guesser).act("revealPhrase").ok).toBe(true)
  return t
}

describe("the turn order", () => {
  it("needs 2 on each side", () => {
    const { players } = seatedRoom(3, 1, { gameId: "secretphrase" })
    expect(players[0].act("start").error).toBe("Girls need 1 more to start.")
  })

  it("gives the bigger side each job exactly once, and fills the smaller side fairly", () => {
    const { players } = start(4, 2)
    const s = state(players)
    expect(s.turns).toHaveLength(8)
    const boys = players.slice(0, 4).map(c => c.me)
    const girls = players.slice(4).map(c => c.me)
    for (const role of ["primary", "secondary"]) {
      for (const id of boys) expect(s.turns.filter(t => t[role] === id)).toHaveLength(1)
      for (const id of girls) expect(s.turns.filter(t => t[role] === id)).toHaveLength(2)
    }
    for (const id of boys) expect(s.turns.filter(t => t.guesser === id)).toHaveLength(1)
    for (const id of girls) expect(s.turns.filter(t => t.guesser === id)).toHaveLength(2)
    for (const t of s.turns) {
      expect(t.primary).not.toBe(t.secondary)
      const mine = t.team === "boys" ? boys : girls
      expect(mine).toContain(t.primary)
      expect(mine).toContain(t.secondary)
      expect(mine).not.toContain(t.guesser)
    }
    // Sides alternate.
    for (let i = 1; i < s.turns.length; i++) expect(s.turns[i].team).not.toBe(s.turns[i - 1].team)
  })

  it("has a different phrase for every turn", () => {
    const { players } = start(3, 3)
    const s = state(players)
    expect(new Set(s.phrases.slice(0, s.turns.length)).size).toBe(s.turns.length)
  })
})

describe("who sees the phrase", () => {
  it("hides it from each answerer until they start, and from the guessing side", () => {
    const room = start(3, 3)
    const { players, sim } = room
    const s = state(players)
    const t = s.turns[0]
    const phrase = s.phrases[0]
    const sees = c => g(c).phrase === phrase
    const phraseSide = players.filter(c => c.view.players.find(p => p.id === c.me).team === t.team)
    const guessSide = players.filter(c => !phraseSide.includes(c))
    const others = phraseSide.filter(c => c.me !== t.primary && c.me !== t.secondary)
    expect(sees(byId(players, t.primary))).toBe(false)
    expect(sees(byId(players, t.secondary))).toBe(false)
    expect(others.every(sees)).toBe(true)
    expect(guessSide.some(sees)).toBe(false)
    expect(JSON.stringify(guessSide[0].view)).not.toContain(phrase)

    byId(players, t.primary).act("startAnswer")
    expect(sees(byId(players, t.primary))).toBe(true)
    expect(sees(byId(players, t.secondary))).toBe(false)
    sim.advance(21_000)
    expect(g(players[0]).step).toBe("primaryDone")
    byId(players, t.secondary).act("startAnswer")
    expect(sees(byId(players, t.secondary))).toBe(true)
    expect(guessSide.some(sees)).toBe(false)
    sim.advance(21_000)
    expect(g(players[0]).step).toBe("secondaryDone")
    expect(byId(players, t.guesser).act("revealPhrase").error).toBe("Wait for both answers first.")
    sim.advance(3_000)
    expect(byId(players, t.primary).act("revealPhrase").error).toBe("Only this turn's official guesser can do that.")
    byId(players, t.guesser).act("revealPhrase")
    expect(players.every(sees)).toBe(true)
  })
})

describe("answering", () => {
  it("only lets the right answerer start, in order", () => {
    const { players } = start()
    const t = state(players).turns[0]
    expect(byId(players, t.secondary).act("startAnswer").error).toBe("It's not your turn to answer.")
    expect(byId(players, t.guesser).act("startAnswer").error).toBe("It's not your turn to answer.")
    expect(byId(players, t.primary).act("startAnswer").ok).toBe(true)
    expect(players[0].view.timers.answer).toBeTruthy()
  })

  it("lets either answerer end the answer early", () => {
    const { players } = start()
    const t = state(players).turns[0]
    byId(players, t.primary).act("startAnswer")
    expect(byId(players, t.guesser).act("endAnswer").error).toBe("Only this turn's answerers can do that.")
    expect(byId(players, t.secondary).act("endAnswer").ok).toBe(true)
    expect(g(players[0]).step).toBe("primaryDone")
    expect(players[0].view.timers.answer).toBeUndefined()
  })

  it("uses the answer time setting, and a mid-game change from the next turn", () => {
    const room = start(2, 2, 10)
    const { players, sim } = room
    const t = state(players).turns[0]
    byId(players, t.primary).act("startAnswer")
    expect(players[0].view.timers.answer.totalMs).toBe(10_000)
    players[0].act("setSetting", { key: "answerSeconds", value: 45 })
    sim.advance(11_000)
    byId(players, t.secondary).act("startAnswer")
    expect(players[0].view.timers.answer.totalMs).toBe(10_000)
  })

  it("pauses the answer timer", () => {
    const { players, sim } = start()
    const t = state(players).turns[0]
    byId(players, t.primary).act("startAnswer")
    expect(byId(players, t.guesser).act("pause").ok).toBe(true)
    sim.advance(60_000)
    expect(g(players[0]).step).toBe("primary")
    players[1].act("resume")
    sim.advance(21_000)
    expect(g(players[0]).step).toBe("primaryDone")
  })
})

describe("voting", () => {
  it("scores the guessing side once on a Correct majority", () => {
    const room = start(2, 2)
    const { players } = room
    const t = answerTurn(room)
    players[0].act("vote", { correct: true })
    expect(g(players[0]).phase).toBe("confirm")
    players[1].act("vote", { correct: true })
    expect(g(players[0]).phase).toBe("result")
    expect(g(players[0]).outcome).toBe(true)
    const guessing = t.team === "boys" ? "girls" : "boys"
    expect(g(players[0]).scores[guessing]).toBe(1)
    expect(players[2].act("vote", { correct: true }).error).toBe("That can't be done right now.")
    expect(g(players[0]).scores[guessing]).toBe(1)
  })

  it("lets votes change, and Incorrect needs more than half", () => {
    const room = start(3, 3)
    const { players } = room
    answerTurn(room)
    players[0].act("vote", { correct: false })
    players[1].act("vote", { correct: false })
    players[0].act("vote", { correct: true })
    players[2].act("vote", { correct: false })
    players[3].act("vote", { correct: false })
    expect(g(players[0]).phase).toBe("confirm")
    players[4].act("vote", { correct: false })
    expect(g(players[0]).phase).toBe("result")
    expect(g(players[0]).outcome).toBe(false)
    expect(Object.values(g(players[0]).scores)).toEqual([0, 0])
  })

  it("plays every turn and ends with team scores", () => {
    const room = start(2, 2)
    const { players } = room
    for (let i = 0; i < 4; i++) {
      answerTurn(room)
      players[0].act("vote", { correct: i % 2 === 0 })
      players[1].act("vote", { correct: i % 2 === 0 })
      players[2].act("vote", { correct: i % 2 === 0 })
      players[0].act("ready")
      players[1].act("ready")
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.teams.boys + v.result.teams.girls).toBe(2)
  })
})

describe("leaving", () => {
  it("passes their jobs to a teammate", () => {
    const { players } = start(3, 3)
    const s = state(players)
    const t = s.turns[0]
    const leaver = t.primary
    players.find(c => c.me !== leaver).act("remove", { playerId: leaver })
    const after = state(players)
    expect(players[0].view.phase).toBe("playing")
    for (const x of after.turns) expect([x.primary, x.secondary, x.guesser]).not.toContain(leaver)
    for (const x of after.turns) expect(x.primary).not.toBe(x.secondary)
  })

  it("goes back to the lobby when a side drops below 2", () => {
    const { players } = start(2, 3)
    players[2].act("remove", { playerId: players[0].me })
    expect(players[2].view.phase).toBe("lobby")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let x = seed
      const rng = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 3))
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["startAnswer", "startAnswer", "endAnswer", "revealPhrase", "vote", "vote", "ready", "pause", "resume"])
        const before = { ...state(players).scores }
        c.act(action, { vote: { correct: rng() < 0.5 } }[action] ?? {})
        if (rng() < 0.3) sim.advance(Math.floor(rng() * 25_000))
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        const s = state(players)
        expect(["answering", "confirm", "result"]).toContain(s.phase)
        expect(s.scores.boys).toBeGreaterThanOrEqual(before.boys)
        expect(s.scores.girls).toBeGreaterThanOrEqual(before.girls)
        expect(s.scores.boys + s.scores.girls).toBeLessThanOrEqual(s.ti + 1)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start(2, 2)
      const { players, sim } = room
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      const t = state(players).turns[0]
      twice(byId(players, t.primary), "startAnswer", {})
      twice(byId(players, t.primary), "endAnswer", {})
      twice(byId(players, t.secondary), "startAnswer", {})
      sim.advance(25_000)
      sim.advance(3_000)
      twice(byId(players, t.guesser), "revealPhrase", {})
      twice(players[0], "vote", { correct: true })
      twice(players[1], "vote", { correct: true })
      twice(players[0], "ready", {})
      const out = JSON.parse(JSON.stringify(players[0].core.s))
      delete out.seq
      return out
    }
    expect(run(2)).toEqual(run(1))
  })
})
