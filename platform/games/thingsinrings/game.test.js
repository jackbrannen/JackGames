import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"
import TIR, { ZONES } from "./game.js"
import { startProblem } from "../../worker/room/lobbyRules.js"

const g = c => c.view.game
const state = players => players[0].core.s.game
const byId = (players, id) => players.find(c => c.me === id)
const RULES = { A: "Red rule", B: "Green rule", C: "Blue rule" }
const HINTS = { A: "Red hint", B: "Green hint", C: "Blue hint" }

// B1 is the Knower; the rest split into Boys and Girls.
function lobby(boys = 2, girls = 2) {
  const room = seatedRoom(boys, girls, { gameId: "thingsinrings" })
  const knower = room.players[0]
  return { ...room, knower, teamPlayers: room.players.slice(1) }
}

function setUp(room, { prefill = [] } = {}) {
  const k = room.knower
  expect(k.act("becomeKnower").ok).toBe(true)
  expect(k.act("setRings", { rules: RULES, hints: HINTS }).ok).toBe(true)
  for (const [zone, text] of prefill) expect(k.act("addPrefill", { zone, text }).ok).toBe(true)
  expect(k.act("setKnowerReady", { ready: true }).ok).toBe(true)
  return room
}

let wordN = 0
const words = n => Array.from({ length: n }, () => `word${++wordN}`)
function writeAll(room) {
  for (const c of room.teamPlayers) expect(c.act("submitWords", { words: words(5) }).ok).toBe(true)
}

function start(boys = 2, girls = 2, opts) {
  const room = setUp(lobby(boys, girls), opts)
  expect(room.players[0].view.phase).toBe("playing")
  writeAll(room)
  expect(state(room.players).phase).toBe("playing")
  return room
}

const activePlayer = room => room.teamPlayers.find(c => state(room.players).teams[c.me] === state(room.players).active)
const handOf = (room, team) => state(room.players).cards.filter(c => c.owner === team && !c.zone)

// The active team guesses its first word into `zone`; the Knower answers `actual`.
function play(room, zone, actual) {
  const s = state(room.players)
  const p = activePlayer(room)
  const card = handOf(room, s.active)[0].id
  expect(p.act("guess", { card, zone }).ok).toBe(true)
  expect(room.knower.act("resolve", { zone: actual }).ok).toBe(true)
  return card
}

describe("the lobby", () => {
  it("needs a Knower who's ready, and someone on each team", () => {
    const room = lobby(2, 1)
    const p = room.players[1]
    expect(p.act("start").error).toBe("One player has to be the Knower.")
    room.knower.act("becomeKnower")
    expect(p.act("start").error).toBe("Waiting for the Knower to set up the rings.")
    expect(room.knower.act("setKnowerReady", { ready: true }).error).toBe("Write the rules first.")
    room.knower.act("setRings", { rules: RULES, hints: HINTS })
    // The Knower is the only girl: Girls have nobody.
    const solo = seatedRoom(2, 1, { gameId: "thingsinrings" })
    solo.players[2].act("becomeKnower")
    solo.players[2].act("setRings", { rules: RULES, hints: HINTS })
    solo.players[2].act("setKnowerReady", { ready: true })
    expect(solo.players[0].view.phase).toBe("lobby")
    expect(solo.players[0].act("start").error).toBe("Girls need 1 more to start.")
  })

  it("starts by itself the moment the Knower is ready", () => {
    const room = setUp(lobby(2, 2))
    for (const c of room.players) expect(c.view.phase).toBe("playing")
    expect(state(room.players).phase).toBe("writing")
    expect(state(room.players).knower).toBe(room.knower.me)
  })

  it("starts when the last missing team player joins", () => {
    const room = seatedRoom(2, 0, { gameId: "thingsinrings" })
    setUp({ ...room, knower: room.players[0] })
    expect(room.players[0].view.phase).toBe("lobby")
    room.players[1].act("setTeam", { team: "girls" })
    expect(room.players[0].view.phase).toBe("lobby")
    const late = room.sim.client({ username: "Late", firstName: "L", lastName: "T" }).connect()
    late.join("boys")
    expect(room.players[0].view.phase).toBe("playing")
  })

  it("keeps the rules on the Knower's phone", () => {
    const room = lobby()
    room.knower.act("becomeKnower")
    room.knower.act("setRings", { rules: RULES, hints: HINTS })
    expect(room.knower.view.lobby.rules).toEqual(RULES)
    for (const c of room.teamPlayers) {
      expect(JSON.stringify(c.view)).not.toContain("Red rule")
      expect(c.view.lobby.hints).toEqual(HINTS)
    }
  })

  it("wipes the old Knower's work on a takeover, and when they leave", () => {
    const room = lobby()
    room.knower.act("becomeKnower")
    room.knower.act("setRings", { rules: RULES, hints: HINTS })
    room.knower.act("addPrefill", { zone: "A", text: "apple" })
    room.players[1].act("becomeKnower")
    expect(room.players[1].view.lobby).toMatchObject({ knower: room.players[1].me, rulesSet: false, prefill: [] })
    room.players[1].act("leave")
    expect(room.players[0].view.lobby.knower).toBe(null)
  })

  it("puts the starter words on the board", () => {
    const room = start(2, 2, { prefill: [["A", "apple"], ["OUTSIDE", "rock"]] })
    const placed = state(room.players).cards.filter(c => c.zone)
    expect(placed.map(c => [c.zone, c.text])).toEqual([["A", "apple"], ["OUTSIDE", "rock"]])
    expect(room.knower.act("addPrefill", { zone: "A", text: "x" }).error).toBe("That can't be done right now.")
  })
})

describe("writing", () => {
  it("needs 5 different new words from everyone on a team", () => {
    const room = setUp(lobby())
    const p = room.teamPlayers[0]
    expect(p.act("submitWords", { words: ["a", "b"] }).error).toBe("Write all 5 words.")
    expect(p.act("submitWords", { words: ["a", "b", "c", "d", ""] }).error).toBe("Write all 5 words.")
    expect(p.act("submitWords", { words: ["a", "b", "c", "d", "A"] }).error).toBe('You wrote "A" twice.')
    expect(p.act("submitWords", { words: ["a", "b", "c", "d", "e"] }).ok).toBe(true)
    expect(room.teamPlayers[1].act("submitWords", { words: ["f", "g", "h", "i", "B"] }).error).toBe('"B" was already submitted. Try something else.')
    expect(room.knower.act("submitWords", { words: ["v", "w", "x", "y", "z"] }).error).toBe("The Knower doesn't write words.")
  })

  it("deals equal hands of up to 6 from the whole pool", () => {
    const room = start(3, 2)
    const s = state(room.players)
    expect(handOf(room, "boys")).toHaveLength(6)
    expect(handOf(room, "girls")).toHaveLength(6)
    expect(s.cards.filter(c => !c.owner && !c.zone)).toHaveLength(20 - 12)
    const small = start(2, 1)
    expect(handOf(small, "boys")).toHaveLength(5)
    expect(handOf(small, "girls")).toHaveLength(5)
  })

  it("never shows the face-down pool, or the rules, to the teams", () => {
    const room = start()
    const pool = state(room.players).cards.filter(c => !c.owner && !c.zone).map(c => c.text)
    for (const c of room.teamPlayers) {
      const json = JSON.stringify(c.view)
      for (const w of pool) if (!g(c).mine.includes(w)) expect(json).not.toContain(`"${w}"`)
      expect(json).not.toContain("Red rule")
    }
    expect(g(room.knower).rules).toEqual(RULES)
  })
})

describe("a turn", () => {
  it("lets only the active team pick and place, and only the Knower resolve", () => {
    const room = start()
    const s = state(room.players)
    const waiting = room.teamPlayers.find(c => s.teams[c.me] !== s.active)
    const card = handOf(room, s.active)[0].id
    expect(waiting.act("select", { card, zone: "A" }).error).toBe("It's not your team's turn.")
    expect(activePlayer(room).act("select", { card, zone: "AB" }).ok).toBe(true)
    expect(g(waiting).sel).toMatchObject({ card, zone: "AB" })
    expect(activePlayer(room).act("guess", { card, zone: "NA" }).error).toBe("Pick a zone.")
    expect(activePlayer(room).act("guess", { card, zone: "AB" }).ok).toBe(true)
    expect(activePlayer(room).act("resolve", { zone: "AB" }).error).toBe("Only the Knower can do that.")
    expect(room.knower.act("resolve", { zone: "AB" }).ok).toBe(true)
    expect(state(room.players).decision).toBe(true)
  })

  it("on a right guess the team keeps going, and then a miss costs 2", () => {
    const room = start()
    const team = state(room.players).active
    const before = handOf(room, team).length
    play(room, "A", "A")
    expect(handOf(room, team)).toHaveLength(before - 1)
    expect(activePlayer(room).act("keepGoing", { go: true }).ok).toBe(true)
    expect(state(room.players).attempt).toBe(2)
    play(room, "A", "B")
    expect(handOf(room, team)).toHaveLength(before - 2 + 2)
    expect(state(room.players).active).not.toBe(team)
    expect(state(room.players).last).toMatchObject({ correct: false, penalty: 2 })
  })

  it("passes the turn on a first miss, with one penalty word", () => {
    const room = start()
    const team = state(room.players).active
    const before = handOf(room, team).length
    play(room, "A", "C")
    expect(handOf(room, team)).toHaveLength(before)
    expect(state(room.players).active).not.toBe(team)
    expect(state(room.players).round).toBe(2)
  })

  it("stopping passes the turn", () => {
    const room = start()
    const team = state(room.players).active
    play(room, "A", "A")
    activePlayer(room).act("keepGoing", { go: false })
    expect(state(room.players).active).not.toBe(team)
    expect(state(room.players).attempt).toBe(1)
  })

  it("has no N/A: the Knower must pick a real zone", () => {
    const room = start()
    const s = state(room.players)
    const card = handOf(room, s.active)[0].id
    activePlayer(room).act("guess", { card, zone: "A" })
    expect(room.knower.act("resolve", { zone: "NA" }).error).toBe("Pick a zone.")
  })

  it("never makes the Knower pick a side", () => {
    const players = [{ id: "k", name: "Kai", team: null }, { id: "a", name: "A", team: "boys" }, { id: "b", name: "B", team: "girls" }]
    const lobby = { knower: "k", ready: true }
    expect(startProblem(TIR, players, lobby, {})).toBe(null)
    expect(startProblem(TIR, players, { knower: "a", ready: true }, {})).toBe("Kai needs to pick a side.")
  })
})

describe("winning", () => {
  // Hands of 1 make the endings quick.
  function quick() {
    const room = start()
    for (const t of ["boys", "girls"]) room.knower.act("setHandSize", { team: t, size: 1 })
    return room
  }

  it("the team that went second wins outright by emptying first", () => {
    const room = quick()
    const first = state(room.players).active
    play(room, "A", "B")
    play(room, "A", "A")
    expect(room.players[0].view.phase).toBe("ended")
    expect(room.players[0].view.result.winners).toEqual([first === "boys" ? "girls" : "boys"])
    expect(g(room.teamPlayers[0]).rules).toEqual(RULES)
  })

  it("gives the other team one turn to tie", () => {
    const room = quick()
    const first = state(room.players).active
    play(room, "A", "A")
    expect(state(room.players).firstEmpty).toBe(first)
    expect(room.players[0].view.phase).toBe("playing")
    play(room, "B", "B")
    expect(room.players[0].view.result.winners).toEqual([first, first === "boys" ? "girls" : "boys"])
  })

  it("the first team wins if the other misses its last turn", () => {
    const room = quick()
    const first = state(room.players).active
    play(room, "A", "A")
    play(room, "B", "C")
    expect(room.players[0].view.result.winners).toEqual([first])
  })
})

describe("running low", () => {
  it("asks for 3 more words each when the pool runs dry, then pays what's owed", () => {
    const room = start(2, 1)
    // 15 words, 5 each dealt: 5 left in the pool. Empty it.
    const s = state(room.players)
    for (const c of s.cards) if (!c.owner && !c.zone) c.zone = "OUTSIDE"
    const team = s.active
    const before = handOf(room, team).length
    play(room, "A", "B")
    expect(state(room.players).phase).toBe("replenish")
    for (const c of room.teamPlayers) expect(c.act("submitMore", { words: words(3) }).ok).toBe(true)
    expect(state(room.players).phase).toBe("playing")
    expect(handOf(room, team)).toHaveLength(before)
    expect(state(room.players).active).not.toBe(team)
  })
})

describe("the Knower's tools", () => {
  it("changes a team's hand size and moves placed words", () => {
    const room = start()
    expect(room.teamPlayers[0].act("setHandSize", { team: "boys", size: 2 }).error).toBe("Only the Knower can do that.")
    room.knower.act("setHandSize", { team: "boys", size: 2 })
    expect(handOf(room, "boys")).toHaveLength(2)
    room.knower.act("setHandSize", { team: "boys", size: 4 })
    expect(handOf(room, "boys")).toHaveLength(4)
    const card = play(room, "A", "A")
    expect(room.knower.act("moveWord", { card, zone: "ABC" }).ok).toBe(true)
    expect(state(room.players).cards.find(c => c.id === card).zone).toBe("ABC")
  })
})

describe("leaving", () => {
  it("carries on without a team player while their team has someone", () => {
    const room = start(3, 2)
    const boy = room.teamPlayers.find(c => state(room.players).teams[c.me] === "boys")
    room.knower.act("remove", { playerId: boy.me })
    expect(room.knower.view.phase).toBe("playing")
  })

  it("goes back to the lobby without the Knower, or with an empty team", () => {
    const room = start()
    room.teamPlayers[0].act("remove", { playerId: room.knower.me })
    expect(room.players[1].view.phase).toBe("lobby")
    expect(room.players[1].view.lobby.knower).toBe(null)
    const r2 = start(2, 1)
    const girl = r2.teamPlayers.find(c => state(r2.players).teams[c.me] === "girls")
    r2.knower.act("remove", { playerId: girl.me })
    expect(r2.knower.view.phase).toBe("lobby")
  })

  it("deals once the last writer leaves", () => {
    const room = setUp(lobby(3, 2))
    room.teamPlayers.slice(0, 3).forEach(c => c.act("submitWords", { words: words(5) }))
    room.knower.act("remove", { playerId: room.teamPlayers[3].me })
    expect(state(room.players).phase).toBe("playing")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let x = seed
      const rng = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const room = start(2 + Math.floor(rng() * 3), 1 + Math.floor(rng() * 3))
      const { players, sim } = room
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const s = state(players)
        const myHand = s.active ? handOf(room, s.active) : []
        const action = pick(["select", "guess", "guess", "resolve", "resolve", "keepGoing", "submitMore", "setHandSize", "moveWord"])
        c.act(action, {
          select: { card: pick([null, ...myHand.map(h => h.id)]), zone: pick([null, ...ZONES]) },
          guess: { card: pick(myHand.map(h => h.id).concat(["c999"])), zone: pick([...ZONES, "NA"]) },
          resolve: { zone: pick([...ZONES, "NA", "NA"]) },
          keepGoing: { go: rng() < 0.5 },
          submitMore: { words: words(3) },
          setHandSize: { team: pick(["boys", "girls"]), size: Math.floor(rng() * 4) },
          moveWord: { card: pick(s.cards).id, zone: pick(ZONES) },
        }[action] ?? {})
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        const now = state(players)
        expect(["playing", "replenish"]).toContain(now.phase)
        const ids = now.cards.map(c => c.id)
        expect(new Set(ids).size).toBe(ids.length)
        for (const card of now.cards) expect(card.zone && card.owner).toBeFalsy()
        if (now.pending) expect(now.cards.find(c => c.id === now.pending.card).owner).toBe(now.active)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      wordN = 0
      const room = setUp(lobby())
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      room.teamPlayers.forEach((c, i) => twice(c, "submitWords", { words: [1, 2, 3, 4, 5].map(n => `w${i}-${n}`) }))
      for (const [zone, actual, go] of [["A", "A", true], ["B", "C", null], ["AB", "BC", null], ["C", "C", false]]) {
        const s = state(room.players)
        const card = handOf(room, s.active)[0].id
        twice(activePlayer(room), "guess", { card, zone })
        twice(room.knower, "resolve", { zone: actual })
        if (go !== null) twice(activePlayer(room), "keepGoing", { go })
      }
      const out = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete out.seq
      return out
    }
    expect(run(2)).toEqual(run(1))
  })
})
