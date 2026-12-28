import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const st = room => room.players[0].core.s.game
const byId = (room, id) => room.players.find(c => c.me === id)
const turnPlayer = room => byId(room, g(room.players[0]).turnPlayer)

function lobby(boys = 2, girls = 2, settings = {}) {
  const room = seatedRoom(boys, girls, { gameId: "fishbowl" })
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  return room
}

function writeAll(room, n = 3) {
  for (const c of room.players) {
    for (let i = 0; i < n; i++) expect(c.act("addClue", { text: `${c.profile.username} clue ${i}` }).ok).toBe(true)
    expect(c.act("setClueReady", { ready: true }).ok).toBe(true)
  }
}

function start(boys = 2, girls = 2, settings = {}, n = 3) {
  const room = lobby(boys, girls, settings)
  writeAll(room, n)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// The turn player gets `count` clues (or all that are left).
function guess(room, count = 99) {
  const p = turnPlayer(room)
  for (let i = 0; i < count && g(p)?.clue; i++) expect(p.act("correct", { clue: g(p).clue.id }).ok).toBe(true)
}

describe("the clue lobby", () => {
  it("needs the minimum, refuses duplicates and banned words, caps at the maximum", () => {
    const room = lobby(2, 2, { minClues: 2, maxClues: 3 })
    const [a, b] = room.players
    expect(a.act("addClue", { text: "  " }).error).toBe("Type a clue first.")
    expect(a.act("addClue", { text: "Taylor Swift" }).error).toBe("Good clues only, please.")
    a.act("addClue", { text: "The Moon" })
    expect(b.act("addClue", { text: "the moon" }).error).toBe("Someone already submitted this clue!")
    expect(a.act("setClueReady", { ready: true }).error).toBe("Enter your clues before marking yourself ready.")
    a.act("addClue", { text: "Pizza" })
    a.act("addClue", { text: "Paris" })
    expect(a.act("addClue", { text: "Rome" }).error).toBe("Maximum of 3 clues reached.")
    expect(a.view.lobby.mine.map(c => c.text)).toEqual(["The Moon", "Pizza", "Paris"])
    expect(b.view.lobby.mine).toEqual([])
    expect(b.view.lobby.counts[a.me]).toBe(3)
    expect(JSON.stringify(b.view)).not.toContain("Pizza")
  })

  it("ready locks your clues; set to everyone, all ready starts it", () => {
    const room = lobby()
    room.players[0].act("setSetting", { key: "readyShare", value: 1 })
    const [a] = room.players
    a.act("addClue", { text: "One" }); a.act("addClue", { text: "Two" }); a.act("addClue", { text: "Three" })
    a.act("setClueReady", { ready: true })
    expect(a.act("addClue", { text: "Four" }).error).toBe("Your clues are locked. Un-ready to edit them.")
    expect(a.act("removeClue", { id: a.view.lobby.mine[0].id }).error).toBe("Your clues are locked. Un-ready to edit them.")
    expect(a.act("start").error).toBe("B2 needs 3 more clues.")
    a.act("setClueReady", { ready: false })
    expect(a.act("removeClue", { id: a.view.lobby.mine[0].id }).ok).toBe(true)
    a.act("addClue", { text: "Uno" })
    for (const c of room.players.slice(1)) for (let i = 0; i < 3; i++) c.act("addClue", { text: `${c.me} ${i}` })
    for (const c of room.players.slice(1)) c.act("setClueReady", { ready: true })
    expect(a.act("start").error).toBe("Waiting for B1 to be ready.")
    a.act("setClueReady", { ready: true })
    expect(a.act("start").ok).toBe(true)
    expect(st(room).clues.length).toBe(12)
  })

  it("starts once the usual number are ready, and the rest play with the clues they've added", () => {
    const room = lobby()
    const [a, b, c, d] = room.players
    for (const p of [a, b, c]) {
      for (let i = 0; i < 3; i++) p.act("addClue", { text: `${p.me} ${i}` })
      if (p !== c) p.act("setClueReady", { ready: true })
    }
    d.act("addClue", { text: "Only one" })
    expect(a.act("start").error).toBe("Waiting for 1 more player to be ready.")
    c.act("setClueReady", { ready: true })
    expect(a.act("start").ok).toBe(true)
    expect(st(room).clues.length).toBe(10)
  })

  it("back to the lobby keeps everyone's clues, un-readied", () => {
    const room = start()
    room.players[0].act("openVote", { kind: "menu" })
    for (const c of room.players) c.act("castVote", { choice: "lobby" })
    expect(room.players[0].view.phase).toBe("lobby")
    expect(room.players[0].view.lobby.mine.length).toBe(3)
    expect(room.players[0].view.lobby.ready).toEqual([])
  })
})

describe("turns", () => {
  it("the First turn side's earliest joiner starts; only they see the clue", () => {
    const room = start(2, 2, { firstTeam: "boys" })
    expect(g(room.players[0]).turnPlayer).toBe(room.players[0].me)
    const [b1, b2] = room.players
    expect(b2.act("startTurn").error).toBe("It's not your turn.")
    b1.act("startTurn")
    expect(g(b1).clue.text).toBeTruthy()
    for (const c of room.players.slice(1)) expect(g(c).clue).toBeNull()
    expect(JSON.stringify(b2.view)).not.toContain(g(b1).clue.text)
  })

  it("correct scores for the side and draws the next; a stale tap does nothing", () => {
    const room = start(2, 2, { firstTeam: "girls" })
    const p = turnPlayer(room)
    p.act("startTurn")
    const first = g(p).clue.id
    p.act("correct", { clue: first })
    expect(g(p).scores.girls).toBe(1)
    expect(g(p).clue.id).not.toBe(first)
    p.act("correct", { clue: first })
    expect(g(p).scores.girls).toBe(1)
  })

  it("skips: limited, can cost a point, and never the last clue", () => {
    const room = start(2, 2, { skipLimit: 1, skipPenalty: -1, firstTeam: "boys" })
    const p = turnPlayer(room)
    p.act("startTurn")
    expect(p.act("skip", { clue: g(p).clue.id }).ok).toBe(true)
    expect(g(p).scores.boys).toBe(-1)
    expect(p.act("skip", { clue: g(p).clue.id }).error).toBe("You've used your skip this turn.")
    guess(room, g(p).left - 1)
    const room2 = start(2, 2, { skipLimit: 0 })
    const q = turnPlayer(room2)
    q.act("startTurn")
    guess(room2, 11)
    expect(q.act("skip", { clue: g(q).clue.id }).error).toBe("It's the last clue. No skipping!")
  })

  it("time running out passes the turn to the other side, in join order", () => {
    const room = start(2, 3, { firstTeam: "boys", turnSeconds: 30 })
    const order = []
    for (let i = 0; i < 6; i++) {
      order.push(g(room.players[0]).turnPlayer)
      turnPlayer(room).act("startTurn")
      room.sim.advance(30_000)
    }
    const [b1, b2, g1, g2, g3] = room.players.map(c => c.me)
    expect(order).toEqual([b1, g1, b2, g2, b1, g3])
    expect(g(room.players[0]).turnPlayer).toBe(b2)
    expect(g(room.players[0]).upNext).toEqual([g1, b1, g2])
  })

  it("pass turn hands it to the next teammate before it starts", () => {
    const room = start(3, 2, { firstTeam: "boys" })
    const [b1, b2] = room.players
    b1.act("passTurn")
    expect(g(b1).turnPlayer).toBe(b2.me)
    b2.act("startTurn")
    expect(b2.act("passTurn").error).toBe("That can't be done right now.")
  })

  it("only the clue-giver pauses during their turn; anyone resumes; the clock holds", () => {
    const room = start(2, 2, { turnSeconds: 30 })
    const p = turnPlayer(room)
    const other = room.players.find(c => c !== p)
    p.act("startTurn")
    expect(other.act("pause").error).toBe("Only the player giving clues can pause.")
    p.act("pause")
    room.sim.advance(60_000)
    expect(g(p).phase).toBe("turn")
    other.act("resume")
    room.sim.advance(30_000)
    expect(g(p).phase).toBe("ready")
  })

  it("end early hands the turn on", () => {
    const room = start()
    const p = turnPlayer(room)
    p.act("startTurn")
    p.act("endEarly")
    expect(g(p).phase).toBe("ready")
    expect(g(p).turnPlayer).not.toBe(p.me)
  })
})

describe("rounds", () => {
  it("an empty bowl with 3s+ left carries the same player into the next round", () => {
    const room = start(2, 2, { turnSeconds: 60 })
    const p = turnPlayer(room)
    p.act("startTurn")
    room.sim.advance(20_000)
    guess(room)
    const v = g(p)
    expect(v.round).toBe(2)
    expect(v.roundStart).toBe(true)
    expect(v.phase).toBe("ready")
    expect(v.turnPlayer).toBe(p.me)
    expect(v.bank).toBe(40_000)
    expect(v.left).toBe(12)
    expect(p.act("passTurn").error).toBe("You're carrying on your turn. Start it when you're ready.")
    p.act("startTurn")
    room.sim.advance(39_000)
    expect(g(p).phase).toBe("turn")
    room.sim.advance(1_000)
    expect(g(p).phase).toBe("ready")
    expect(g(p).turnPlayer).not.toBe(p.me)
  })

  it("an empty bowl with under 3s left ends the turn too", () => {
    const room = start(2, 2, { turnSeconds: 30 })
    const p = turnPlayer(room)
    p.act("startTurn")
    room.sim.advance(28_000)
    guess(room)
    expect(g(p).round).toBe(2)
    expect(g(p).turnPlayer).not.toBe(p.me)
    expect(g(p).bank).toBeNull()
  })

  it("after the last round the most points wins, and every clue shows", () => {
    const room = start(2, 2, { rounds: 2, firstTeam: "girls" })
    for (let i = 0; i < 6 && room.players[0].view.phase === "playing"; i++) {
      turnPlayer(room).act("startTurn")
      guess(room)
    }
    const v = room.players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.teams.girls + v.result.teams.boys).toBe(24)
    expect(v.game.clues.length).toBe(12)
  })

  it("a Turn length change starts with the next fresh turn", () => {
    const room = start(2, 2, { turnSeconds: 30 })
    turnPlayer(room).act("startTurn")
    room.players[0].act("setSetting", { key: "turnSeconds", value: 60 })
    room.sim.advance(30_000)
    turnPlayer(room).act("startTurn")
    room.sim.advance(45_000)
    expect(g(room.players[0]).phase).toBe("turn")
  })
})

describe("leaving", () => {
  it("someone whose turn it is leaves: the other side goes; their clues stay", () => {
    const room = start(3, 3, { firstTeam: "boys" })
    const p = turnPlayer(room)
    p.act("startTurn")
    room.players[1].act("remove", { playerId: p.me })
    expect(g(room.players[1]).phase).toBe("ready")
    expect(byId(room, g(room.players[1]).turnPlayer).profile.username.startsWith("G")).toBe(true)
    expect(g(room.players[1]).left).toBe(18)
    expect(room.players[1].view.timers).toEqual({})
  })

  it("a side dropping below 2 goes back to the lobby", () => {
    const room = start(2, 3)
    room.players[2].act("remove", { playerId: room.players[0].me })
    expect(room.players[2].view.phase).toBe("lobby")
  })

  it("the turn order skips someone who left", () => {
    const room = start(3, 2, { firstTeam: "boys", turnSeconds: 30 })
    const [b1, b2, b3, g1, g2] = room.players
    b1.act("startTurn")
    room.sim.advance(30_000)
    g1.act("remove", { playerId: b2.me })
    g1.act("startTurn")
    room.sim.advance(30_000)
    expect(g(g1).turnPlayer).toBe(b3.me)
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const room = start(2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 3), { rounds: pick([1, 2, 3]), skipLimit: pick([0, 1, 3]), turnSeconds: 30, minClues: 1 }, 1 + Math.floor(rng() * 3))
      const { sim, players } = room
      for (let step = 0; step < 900 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["startTurn", "correct", "correct", "correct", "skip", "endEarly", "passTurn", "pause", "resume", "remove"])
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
        expect(["ready", "turn"]).toContain(live.game.phase)
        expect(live.game.turnPlayer).toBeTruthy()
        expect(live.game.left).toBeGreaterThan(0)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start()
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      const p = turnPlayer(room)
      twice(p, "startTurn")
      const clue = g(p).clue.id
      twice(p, "correct", { clue })
      twice(p, "skip", { clue: g(p).clue.id })
      twice(p, "endEarly")
      const state = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete state.seq
      return state
    }
    expect(run(2)).toEqual(run(1))
  })
})
