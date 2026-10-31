import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const st = room => room.players[0].core.s.game
const byId = (room, id) => room.players.find(c => c.me === id)
const sideOf = c => c.view.players.find(p => p.id === c.me).team

function start(boys = 2, girls = 2, settings = {}, n = 4) {
  const room = seatedRoom(boys, girls, { gameId: "reversecharades" })
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  for (const c of room.players) {
    for (let i = 0; i < n; i++) expect(c.act("addClue", { text: `${c.profile.username} clue ${i}` }).ok).toBe(true)
    expect(c.act("setClueReady", { ready: true }).ok).toBe(true)
  }
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

const guesser = room => byId(room, g(room.players[0]).guesser)
const controller = room => byId(room, g(room.players[0]).controller)

function begin(room) {
  expect(guesser(room).act("startTurn").ok).toBe(true)
}

function score(room, count = 99) {
  const c = controller(room)
  for (let i = 0; i < count && room.players[0].view.phase === "playing" && g(c)?.clue; i++) c.act("correct", { clue: g(c).clue.id })
}

describe("turns", () => {
  it("Boys go first; the earliest Boy guesses and a teammate controls", () => {
    const room = start(3, 2)
    const v = g(room.players[0])
    expect(v.team).toBe("boys")
    expect(v.guesser).toBe(room.players[0].me)
    expect([room.players[1].me, room.players[2].me]).toContain(v.controller)
    expect(v.phase).toBe("start")
  })

  it("the clue reaches the playing side except the guesser, once the turn starts", () => {
    const room = start(3, 2)
    for (const c of room.players) expect(g(c).clue).toBeNull()
    expect(room.players[1].act("startTurn").error).toBe("The guesser starts the turn.")
    begin(room)
    const text = st(room).clues.find(c => c.id === st(room).clue).text
    for (const c of room.players) {
      const sees = sideOf(c) === "boys" && c.me !== g(c).guesser
      expect(g(c).clue?.text ?? null).toBe(sees ? text : null)
      if (!sees) expect(JSON.stringify(c.view)).not.toContain(`"${text}"`)
    }
  })

  it("only the controller marks clues; a stale tap does nothing", () => {
    const room = start()
    begin(room)
    const c = controller(room)
    const clue = g(c).clue.id
    expect(guesser(room).act("correct", { clue }).error).toBe("Only the controller marks clues.")
    c.act("correct", { clue })
    expect(g(c).scores.boys).toBe(1)
    c.act("correct", { clue })
    expect(g(c).scores.boys).toBe(1)
    expect(g(c).got).toBe(1)
  })

  it("skips: limited, penalty never below 0, never the last clue", () => {
    const room = start(2, 2, { skipLimit: 2, skipPenalty: -1 })
    begin(room)
    const c = controller(room)
    c.act("correct", { clue: g(c).clue.id })
    c.act("skip", { clue: g(c).clue.id })
    expect(g(c).scores.boys).toBe(0)
    c.act("skip", { clue: g(c).clue.id })
    expect(g(c).scores.boys).toBe(0)
    expect(c.act("skip", { clue: g(c).clue.id }).error).toBe("You've used your 2 skips this turn.")
    const room2 = start(2, 2, { skipLimit: 0, minClues: 1 }, 1)
    begin(room2)
    score(room2, 3)
    const c2 = controller(room2)
    expect(c2.act("skip", { clue: g(c2).clue.id }).error).toBe("It's the last clue. No skipping!")
  })

  it("time runs out or End early: the other side's next guesser is up", () => {
    const room = start(2, 3, { turnSeconds: 30 })
    begin(room)
    room.sim.advance(30_000)
    expect(g(room.players[0]).team).toBe("girls")
    expect(g(room.players[0]).guesser).toBe(room.players[2].me)
    expect(g(room.players[0]).last).toEqual({ team: "boys", got: 0, skips: 0 })
    begin(room)
    const foe = room.players[0]
    expect(foe.act("endEarly").error).toBe("Only the playing side can end the turn.")
    controller(room).act("endEarly")
    expect(g(room.players[0]).guesser).toBe(room.players[1].me)
    begin(room)
    room.sim.advance(30_000)
    expect(g(room.players[0]).guesser).toBe(room.players[3].me)
  })

  it("only the playing side pauses; the clock holds", () => {
    const room = start(2, 2, { turnSeconds: 30 })
    begin(room)
    expect(room.players[2].act("pause").error).toBe("Only the playing side can pause.")
    room.players[1].act("pause")
    room.sim.advance(90_000)
    expect(g(room.players[0]).phase).toBe("playing")
    room.players[3].act("resume")
    room.sim.advance(30_000)
    expect(g(room.players[0]).phase).toBe("start")
  })

  it("one pass through the bowl: the last clue ends the game", () => {
    const room = start(2, 2, { minClues: 2 }, 2)
    for (let i = 0; i < 10 && room.players[0].view.phase === "playing"; i++) {
      begin(room)
      score(room, 3)
      if (room.players[0].view.phase === "playing") controller(room).act("endEarly")
    }
    const v = room.players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.teams.boys + v.result.teams.girls).toBe(8)
    expect(v.game.clues.length).toBe(8)
    expect(v.game.turns.boys).toBe(2)
    expect(v.game.turns.girls).toBe(1)
  })
})

describe("leaving", () => {
  it("a guesser who leaves is skipped; a controller who leaves is replaced", () => {
    const room = start(3, 3)
    begin(room)
    const ctl = controller(room)
    room.players[3].act("remove", { playerId: ctl.me })
    const next = controller(room)
    expect(next).not.toBe(ctl)
    expect(sideOf(next)).toBe("boys")
    expect(next.me).not.toBe(g(room.players[3]).guesser)
    expect(next.act("correct", { clue: g(next).clue.id }).ok).toBe(true)
    room.players[3].act("remove", { playerId: guesser(room).me })
    expect(room.players[3].view.phase).toBe("lobby")
  })

  it("the guesser leaving passes the turn to the other side", () => {
    const room = start(3, 3)
    room.players[3].act("remove", { playerId: guesser(room).me })
    expect(g(room.players[3]).team).toBe("girls")
    expect(g(room.players[3]).phase).toBe("start")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const room = start(2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 3), { skipLimit: pick([0, 1, 3]), turnSeconds: 30, minClues: 1 }, 1 + Math.floor(rng() * 3))
      const { sim, players } = room
      for (let step = 0; step < 900 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["startTurn", "correct", "correct", "skip", "endEarly", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.02) continue
        const args = {
          correct: { clue: g(c)?.clue?.id ?? "x" },
          skip: { clue: g(c)?.clue?.id ?? "x" },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 35_000))
        expect(sim.errors).toEqual([])
        const live = players.find(p => p.view?.me)?.view ?? players[0].view
        if (live.phase !== "playing") break
        expect(["start", "playing"]).toContain(live.game.phase)
        expect(live.game.guesser).toBeTruthy()
        expect(live.game.controller).toBeTruthy()
        expect(live.game.controller).not.toBe(live.game.guesser)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start()
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      twice(guesser(room), "startTurn")
      const c = controller(room)
      twice(c, "correct", { clue: g(c).clue.id })
      twice(c, "skip", { clue: g(c).clue.id })
      twice(c, "endEarly")
      const state = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete state.seq
      return state
    }
    expect(run(2)).toEqual(run(1))
  })
})
