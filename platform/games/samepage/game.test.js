import { describe, it, expect } from "vitest"
import { joinedRoom, Sim, profile } from "../../tests/harness.js"
import { SHRUG, ANSWER_GRACE_MS } from "./game.js"

const g = c => c.view.game
const answerAll = (players, texts = i => ["apple", "banana", "cherry"]) => players.forEach((c, i) => c.act("submitAnswers", { texts: texts(i) }))

function start(n, settings = {}) {
  const room = joinedRoom("samepage", n)
  for (const [key, value] of Object.entries(settings)) {
    const r = room.players[0].act("setSetting", { key, value })
    if (!r.ok) throw new Error(r.error)
  }
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

describe("lobby", () => {
  it("starts with 2 players (AUDIT 9.2), not 1", () => {
    const { players } = joinedRoom("samepage", 1)
    expect(players[0].act("start").error).toBe("Need 1 more player to start.")
    const room = joinedRoom("samepage", 2)
    expect(room.players[0].act("start").ok).toBe(true)
  })

  it("caps the target at 3 per player and pulls it down when someone leaves", () => {
    const { players } = joinedRoom("samepage", 3)
    expect(players[0].act("setSetting", { key: "target", value: 9 }).ok).toBe(true)
    expect(players[0].act("setSetting", { key: "target", value: 10 }).error).toBe("Pick a number from 2 to 9.")
    players[2].act("leave")
    expect(players[0].view.settings.target).toBe(6)
  })

  it("keeps rounds between 4 and 12", () => {
    const { players } = joinedRoom("samepage", 2)
    expect(players[0].act("setSetting", { key: "rounds", value: 3 }).ok).toBe(false)
    expect(players[0].act("setSetting", { key: "rounds", value: 12 }).ok).toBe(true)
  })
})

describe("a round", () => {
  it("keeps answers private until everyone is in, then reveals them all", () => {
    const { players } = start(3)
    players[0].act("submitAnswers", { texts: ["zebra", SHRUG, "zinc"] })
    expect(g(players[1]).answers).toEqual({})
    expect(JSON.stringify(players[1].view)).not.toContain("zebra")
    expect(g(players[0]).answers[players[0].me]).toEqual(["zebra", SHRUG, "zinc"])
    expect(g(players[1]).submitted).toEqual([players[0].me])
    expect(players[0].view.waiting.filter(w => !w.done).map(w => w.id)).toEqual([players[1].me, players[2].me])
    players[1].act("submitAnswers", { texts: ["a", "b", "c"] })
    players[2].act("submitAnswers", { texts: ["a", "b", "c"] })
    expect(g(players[1]).phase).toBe("reveal")
    expect(g(players[1]).answers[players[0].me][0]).toBe("zebra")
  })

  it("won't take blanks or a second submission", () => {
    const { players } = start(2)
    expect(players[0].act("submitAnswers", { texts: ["a", "", "c"] }).error).toBe("Fill in all 3, or shrug the ones you can't answer.")
    expect(players[0].act("submitAnswers", { texts: ["a", "b", "c"] }).ok).toBe(true)
    expect(players[0].act("submitAnswers", { texts: ["x", "y", "z"] }).error).toBe("Your answers are already in.")
  })

  it("counts matches with no 1, capped at the real answers", () => {
    const { players } = start(3)
    answerAll(players, i => ["cat", i === 0 ? SHRUG : "dog", SHRUG])
    const set = (index, value) => players[1].act("setMatchCount", { index, value })
    set(0, 1)
    expect(g(players[0]).counts[0]).toBe(0)
    set(0, 5)
    expect(g(players[0]).counts[0]).toBe(3)
    set(1, 3)
    expect(g(players[0]).counts[1]).toBe(2)
    set(2, 2)
    expect(g(players[0]).counts[2]).toBe(0)
  })
})

describe("banking", () => {
  it("banks the surplus, spends it on a shortfall, and wins after the last round", () => {
    const { players } = start(3, { rounds: 4, target: 3 })
    const round = counts => {
      answerAll(players)
      counts.forEach((v, i) => players[0].act("setMatchCount", { index: i, value: v }))
      players[2].act("resolveRound")
    }
    round([3, 3, 0])
    expect(g(players[0]).bank).toBe(3)
    round([0, 0, 0])
    expect(g(players[0]).bank).toBe(0)
    round([3, 0, 0])
    round([2, 2, 0])
    expect(players[0].view.phase).toBe("ended")
    expect(players[0].view.result.coop).toMatchObject({ win: true, title: "On the same page!" })
    expect(players[0].view.result.coop.lines).toEqual(["You matched your way through all 4 rounds.", "1 match left in the bank."])
  })

  it("loses when the bank can't cover the shortfall", () => {
    const { players } = start(2, { target: 4 })
    answerAll(players)
    players[0].act("setMatchCount", { index: 0, value: 2 })
    players[0].act("resolveRound")
    expect(players[0].view.result.coop).toMatchObject({ win: false, title: "Out of sync.", lines: ["You made it 1 of 8 rounds."] })
  })

  it("deals 3 new prompts each round, not repeating within a game", () => {
    const { players } = start(2, { rounds: 12, target: 2 })
    const seen = []
    for (let r = 0; r < 12; r++) {
      seen.push(...g(players[0]).prompts.map(p => p.text))
      answerAll(players)
      players[0].act("setMatchCount", { index: 0, value: 2 })
      players[0].act("resolveRound")
    }
    expect(new Set(seen).size).toBe(36)
  })
})

describe("timer", () => {
  it("shrugs anyone who hasn't answered when time runs out, a moment after the shown deadline", () => {
    const { sim, players } = start(3, { timer: 60 })
    players[0].act("submitAnswers", { texts: ["a", "b", "c"] })
    sim.advance(60_000)
    expect(g(players[0]).phase).toBe("answering")
    players[1].act("submitAnswers", { texts: ["late", "b", "c"] })
    sim.advance(ANSWER_GRACE_MS)
    expect(g(players[0]).phase).toBe("reveal")
    expect(g(players[0]).answers[players[1].me][0]).toBe("late")
    expect(g(players[0]).answers[players[2].me]).toEqual([SHRUG, SHRUG, SHRUG])
  })

  it("stages a mid-game timer change for the next round", () => {
    const { players } = start(2)
    expect(players[0].act("setSetting", { key: "rounds", value: 5 }).error).toBe("Settings can only change in the lobby.")
    expect(players[0].act("setSetting", { key: "timer", value: 90 }).ok).toBe(true)
    expect(players[0].view.staged).toEqual({ timer: 90 })
    expect(players[0].view.timers.answer).toBeUndefined()
    answerAll(players)
    players[0].act("setMatchCount", { index: 0, value: 2 })
    players[0].act("resolveRound")
    expect(players[0].view.settings.timer).toBe(90)
    expect(players[0].view.staged).toEqual({})
    expect(players[0].view.timers.answer.totalMs).toBe(90_000 + ANSWER_GRACE_MS)
  })

  it("pauses the timer for everyone", () => {
    const { sim, players } = start(2, { timer: 60 })
    sim.advance(10_000)
    players[1].act("pause")
    sim.advance(600_000)
    expect(g(players[0]).phase).toBe("answering")
    players[0].act("resume")
    sim.advance(52_000)
    expect(g(players[0]).phase).toBe("reveal")
  })
})

describe("leaving", () => {
  it("drops their answers, reveals if everyone else is in, and lowers the target", () => {
    const { players } = start(3, { target: 9 })
    players[0].act("submitAnswers", { texts: ["a", "b", "c"] })
    players[1].act("submitAnswers", { texts: ["a", "b", "c"] })
    players[0].act("remove", { playerId: players[2].me })
    expect(g(players[0]).phase).toBe("reveal")
    expect(g(players[0]).target).toBe(6)
  })

  it("goes back to the lobby below 2 players", () => {
    const { players } = start(2)
    players[0].act("remove", { playerId: players[1].me })
    expect(players[0].view.phase).toBe("lobby")
    expect(players[0].view.notice).toMatch(/Not enough players/)
  })

  it("waits for a player who stepped away and offers the vote", () => {
    const { sim, players } = start(3)
    players[0].act("submitAnswers", { texts: ["a", "b", "c"] })
    players[1].act("submitAnswers", { texts: ["a", "b", "c"] })
    players[2].disconnect()
    sim.advance(16_000)
    expect(players[0].view.stuck).toEqual([players[2].me])
    players[0].act("openVote", { kind: "stuck" })
    players[0].act("castVote", { choice: "continue" })
    players[1].act("castVote", { choice: "continue" })
    expect(g(players[0]).phase).toBe("reveal")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(2 + Math.floor(rng() * 5), { timer: pick([0, 60]) })
      for (let step = 0; step < 300 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["submitAnswers", "setMatchCount", "resolveRound", "pause", "resume", "setSetting"])
        const args = {
          submitAnswers: { texts: [pick(["x", "y", SHRUG]), pick(["x", ""]), "z"] },
          setMatchCount: { index: Math.floor(rng() * 3), value: Math.floor(rng() * 8) },
          setSetting: { key: "timer", value: pick([0, 60, 90]) },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.2) sim.advance(Math.floor(rng() * 70_000))
        expect(sim.errors).toEqual([])
        const v = players[0].view
        if (v.phase !== "playing") break
        expect(["answering", "reveal"]).toContain(v.game.phase)
        expect(v.game.bank).toBeGreaterThanOrEqual(0)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(3)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (let r = 0; r < 3; r++) {
        players.forEach(c => twice(c, "submitAnswers", { texts: ["a", "b", "c"] }))
        twice(players[0], "setMatchCount", { index: 0, value: 3 })
        twice(players[1], "resolveRound")
      }
      const s = JSON.parse(JSON.stringify(players[0].core.s))
      delete s.seq
      return s
    }
    expect(run(2)).toEqual(run(1))
  })
})
