import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const st = room => room.players[0].core.s.game
const byId = (room, id) => room.players.find(c => c.me === id)
const sideOf = c => c.view.players.find(p => p.id === c.me).team
const other = t => (t === "boys" ? "girls" : "boys")

function start(boys = 2, girls = 2, settings = {}) {
  const room = seatedRoom(boys, girls, { gameId: "decrypto" })
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

const encryptor = room => byId(room, g(room.players[0]).encryptor)
const guesserOf = (room, team) => room.players.find(c => sideOf(c) === team && c.me !== g(room.players[0]).encryptor)

function clue(room) {
  expect(encryptor(room).act("submitClues", { clues: ["one", "two", "three"] }).ok).toBe(true)
}

// Drags `digits` onto the 3 slots of `c`'s side, then locks it in.
function place(c, digits) {
  digits.forEach((d, i) => expect(c.act("move", { chip: String(d), to: i }).ok).toBe(true))
  return c.act("lockIn")
}

// A whole turn: `decode` and `intercept` say whether each guess is right.
function turn(room, { decode = true, intercept = false } = {}) {
  const team = g(room.players[0]).turnTeam
  const code = st(room).code
  const wrong = [code[1], code[0], code[2]]
  clue(room)
  place(guesserOf(room, team), decode ? code : wrong)
  if (g(room.players[0]).turn >= 3) place(guesserOf(room, other(team)), intercept ? code : wrong)
  expect(g(room.players[0]).phase).toBe("reveal")
  for (const c of room.players) c.act("ready")
}

describe("secrets", () => {
  it("each side sees only its own keywords, and only the Encryptor the code", () => {
    const room = start()
    const enc = encryptor(room)
    const k = st(room).keywords
    for (const c of room.players) {
      const v = g(c)
      expect(Object.keys(v.keywords)).toEqual([sideOf(c)])
      expect(v.keywords[sideOf(c)]).toEqual(k[sideOf(c)])
      expect(v.code).toEqual(c === enc ? st(room).code : null)
    }
    const code = st(room).code
    expect(new Set(code).size).toBe(3)
    expect(code.every(d => d >= 1 && d <= 4)).toBe(true)
  })

  it("a side's board never reaches the other side", () => {
    const room = start()
    turn(room)
    turn(room)
    clue(room)
    const team = g(room.players[0]).turnTeam
    const c = guesserOf(room, team)
    c.act("move", { chip: "4", to: 0 })
    for (const p of room.players) expect(g(p).board).toEqual(sideOf(p) === team ? ["4", null, null] : [null, null, null])
  })
})

describe("a turn", () => {
  it("only the Encryptor clues, with all 3 filled", () => {
    const room = start()
    const enc = encryptor(room)
    const mate = room.players.find(c => c !== enc)
    expect(mate.act("submitClues", { clues: ["a", "b", "c"] }).error).toBe("Only the Encryptor writes the clues.")
    expect(enc.act("submitClues", { clues: ["a", " ", "c"] }).error).toBe("Write all 3 clues.")
    clue(room)
    expect(g(mate).clues).toEqual(["one", "two", "three"])
    expect(g(mate).phase).toBe("guess")
  })

  it("round 1: only the clueing side decodes; the Encryptor and the other side can't touch it", () => {
    const room = start()
    const team = g(room.players[0]).turnTeam
    clue(room)
    const enc = encryptor(room)
    const foe = room.players.find(c => sideOf(c) !== team)
    expect(enc.act("move", { chip: "1", to: 0 }).error).toBe("Your side is decoding your clues.")
    expect(foe.act("move", { chip: "1", to: 0 }).error).toBe("No intercepting in round 1. Just listen.")
    const mate = guesserOf(room, team)
    expect(mate.act("lockIn").error).toBe("Pick all 3 digits.")
    place(mate, st(room).code)
    expect(g(mate).phase).toBe("reveal")
    expect(g(mate).outcome.decoded).toBe(true)
  })

  it("a wrong decode is a Miscommunication; from round 2 a right intercept is an Interception", () => {
    const room = start()
    const first = g(room.players[0]).turnTeam
    turn(room, { decode: false })
    expect(g(room.players[0]).miscomms[first]).toBe(1)
    turn(room)
    // Round 2: the other side intercepts.
    expect(g(room.players[0]).turn).toBe(3)
    turn(room, { intercept: true })
    expect(g(room.players[0]).intercepts[other(first)]).toBe(1)
  })

  it("the board swaps and refuses stale drops", () => {
    const room = start()
    clue(room)
    const mate = guesserOf(room, g(room.players[0]).turnTeam)
    mate.act("move", { chip: "1", to: 0 })
    mate.act("move", { chip: "2", to: 1 })
    mate.act("move", { chip: "1", to: 1, from: 0 })
    expect(g(mate).board).toEqual(["2", "1", null])
    expect(mate.act("move", { chip: "1", to: 2, from: 0 }).error).toBe("Someone else just moved that one.")
  })

  it("Next round is 50%+; the Encryptor rotates within each side", () => {
    const room = start(3, 2)
    const encs = []
    for (let i = 0; i < 6; i++) {
      encs.push(g(room.players[0]).encryptor)
      const team = g(room.players[0]).turnTeam
      const code = st(room).code
      clue(room)
      place(guesserOf(room, team), code)
      if (g(room.players[0]).turn >= 3) place(guesserOf(room, other(team)), [code[1], code[0], code[2]])
      room.players[0].act("ready")
      expect(g(room.players[0]).phase).toBe("reveal")
      room.players[1].act("ready")
      room.players[2].act("ready")
    }
    const order = st(room).order
    const first = st(room).history[0].team
    const expected = [0, 1, 2, 3, 4, 5].map(i => {
      const t = i % 2 === 0 ? first : other(first)
      return order[t][Math.floor(i / 2) % order[t].length]
    })
    expect(encs).toEqual(expected)
  })
})

describe("winning", () => {
  it("two Miscommunications loses", () => {
    const room = start()
    const first = g(room.players[0]).turnTeam
    turn(room, { decode: false })
    turn(room)
    clue(room)
    const code = st(room).code
    place(guesserOf(room, first), [code[2], code[1], code[0]])
    place(guesserOf(room, other(first)), [code[2], code[1], code[0]])
    expect(g(room.players[0]).winner).toEqual({ team: other(first), why: "miscomms" })
    for (const c of room.players) c.act("ready")
    expect(room.players[0].view.phase).toBe("ended")
    // Everything shows at the end.
    expect(Object.keys(g(room.players[0]).keywords).sort()).toEqual(["boys", "girls"])
  })

  it("two Interceptions wins", () => {
    const room = start()
    const first = g(room.players[0]).turnTeam
    turn(room)
    turn(room)
    turn(room, { intercept: true })
    turn(room)
    turn(room, { intercept: true })
    expect(room.players[0].view.phase).toBe("ended")
    expect(g(room.players[0]).winner).toEqual({ team: other(first), why: "intercepts" })
  })

  it("after 8 rounds: most Interceptions, then fewest Miscommunications, else a tie", () => {
    const room = start()
    const first = g(room.players[0]).turnTeam
    for (let i = 0; i < 16; i++) turn(room, { decode: !(i === 4) })
    expect(room.players[0].view.phase).toBe("ended")
    expect(g(room.players[0]).winner).toEqual({ team: other(first), why: "rounds" })
    const room2 = start()
    for (let i = 0; i < 16; i++) turn(room2)
    expect(g(room2.players[0]).winner).toEqual({ team: "tie", why: "rounds" })
  })
})

describe("the clue timer", () => {
  it("time running out is a Miscommunication with no guessing; pause holds it", () => {
    const room = start(2, 2, { timer: 60 })
    const first = g(room.players[0]).turnTeam
    room.players[0].act("pause")
    room.sim.advance(120_000)
    expect(g(room.players[0]).phase).toBe("clue")
    room.players[0].act("resume")
    room.sim.advance(60_000)
    const v = g(room.players[0])
    expect(v.phase).toBe("reveal")
    expect(v.outcome.timedOut).toBe(true)
    expect(v.miscomms[first]).toBe(1)
    expect(v.history[0].clues).toBeNull()
  })

  it("a timer change from the menu starts with the next turn", () => {
    const room = start()
    expect(room.players[0].act("setSetting", { key: "timer", value: 60 }).ok).toBe(true)
    room.sim.advance(120_000)
    expect(g(room.players[0]).phase).toBe("clue")
    turn(room)
    room.sim.advance(60_000)
    expect(g(room.players[0]).outcome.timedOut).toBe(true)
  })
})

describe("leaving", () => {
  it("the Encryptor role passes to a teammate", () => {
    const room = start(3, 3)
    const enc = encryptor(room)
    const team = sideOf(enc)
    const other1 = room.players.find(c => c !== enc)
    other1.act("remove", { playerId: enc.me })
    const next = byId(room, g(other1).encryptor)
    expect(sideOf(next)).toBe(team)
    expect(next).not.toBe(enc)
    expect(next.act("submitClues", { clues: ["x", "y", "z"] }).ok).toBe(true)
  })

  it("a side dropping below 2 goes back to the lobby", () => {
    const room = start(2, 3)
    room.players[2].act("remove", { playerId: room.players[0].me })
    expect(room.players[2].view.phase).toBe("lobby")
  })

  it("a guesser who leaves doesn't hold up the lock", () => {
    const room = start(3, 3)
    const team = g(room.players[0]).turnTeam
    clue(room)
    const mates = room.players.filter(c => sideOf(c) === team && c.me !== g(room.players[0]).encryptor)
    place(mates[0], st(room).code)
    expect(g(room.players[0]).phase).toBe("reveal")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const room = start(2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 3), { timer: pick([0, 60]) })
      const { sim, players } = room
      for (let step = 0; step < 800 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["submitClues", "move", "move", "move", "lockIn", "ready", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.02) continue
        const args = {
          submitClues: { clues: [pick(["a", ""]), "b", "c"] },
          move: { chip: pick(["1", "2", "3", "4", "5"]), to: pick([0, 1, 2, null, 3]) },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.1) sim.advance(Math.floor(rng() * 70_000))
        expect(sim.errors).toEqual([])
        const live = players.find(p => p.view?.me)?.view ?? players[0].view
        if (live.phase !== "playing") break
        expect(["clue", "guess", "reveal"]).toContain(live.game.phase)
        expect(live.game.encryptor).toBeTruthy()
        expect(live.game.turn).toBeLessThanOrEqual(16)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start()
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      const team = g(room.players[0]).turnTeam
      twice(encryptor(room), "submitClues", { clues: ["a", "b", "c"] })
      const mate = guesserOf(room, team)
      const code = st(room).code
      code.forEach((d, i) => twice(mate, "move", { chip: String(d), to: i }))
      twice(mate, "lockIn")
      for (const c of room.players) twice(c, "ready")
      const state = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete state.seq
      return state
    }
    expect(run(2)).toEqual(run(1))
  })
})
