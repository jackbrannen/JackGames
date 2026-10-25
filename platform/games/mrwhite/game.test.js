import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import def, { REVEAL_MS } from "./game.js"

const g = c => c.view.game

function start(n = 5) {
  const room = joinedRoom("mrwhite", n)
  expect(room.players[0].act("start").ok).toBe(true)
  const s = room.players[0].core.s.game
  const mw = room.players.find(c => c.me === s.mrWhite)
  const rest = room.players.filter(c => c !== mw)
  return { ...room, s, mw, rest }
}

const statementsDone = players => players.forEach(c => { if (c.view.game.phase === "statements") c.act("ready") })

function eliminate(sim, c) {
  expect(c.act("eliminateMe").ok).toBe(true)
  sim.advance(REVEAL_MS)
}

describe("setup and secrets", () => {
  it("needs 4 to 12 players", () => {
    expect(joinedRoom("mrwhite", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
    expect(joinedRoom("mrwhite", 13).players[0].act("start").error).toBe("Too many players. The most is 12.")
  })

  it("gives each phone only its own word, and never says who Mr. White is", () => {
    const { s, mw, rest, players } = start(6)
    expect(g(mw).myWord).toBe(s.impostor)
    for (const c of rest) expect(g(c).myWord).toBe(s.correct)
    for (const c of players) {
      const json = JSON.stringify(c.view)
      expect(json).not.toContain('"mrWhite"')
      expect(json).not.toContain(`"${c === mw ? s.correct : s.impostor}"`)
    }
    for (const { value, visibleTo } of def.secrets(s)) {
      for (const c of players) if (!visibleTo.includes(c.me)) expect(JSON.stringify(c.view)).not.toContain(`"${value}"`)
    }
  })
})

describe("starting twice", () => {
  // The live game once dealt two different pairs when two phones tapped Start
  // together: early phones kept the first word, the rest got the second.
  it("deals exactly one pair, however many Starts and late results arrive", () => {
    const { sim, players } = joinedRoom("mrwhite", 6)
    sim.holdPrepare = true
    for (const c of players) expect(c.act("start").ok).toBe(true)
    expect(sim.heldPrepares).toHaveLength(1)
    sim.advance(31_000)
    players[1].act("start")
    expect(sim.heldPrepares).toHaveLength(2)
    const core = players[0].core
    sim.apply(core, core.prepared({ correct: "surgeon", impostor: "dentist" }))
    sim.apply(core, core.prepared({ correct: "tooth", impostor: "gum" }))
    const s = core.s.game
    expect([s.correct, s.impostor]).toEqual(["surgeon", "dentist"])
    for (const c of players) expect(g(c).myWord).toBe(c.me === s.mrWhite ? "dentist" : "surgeon")
    expect(JSON.stringify(players.map(c => c.view))).not.toContain("tooth")
  })
})

describe("rounds", () => {
  it("moves on at 50%+ of the players still in, and eliminated players don't vote", () => {
    const { sim, rest, mw, players } = start(5)
    rest[0].act("ready")
    rest[1].act("ready")
    expect(g(mw).phase).toBe("statements")
    rest[2].act("ready")
    expect(g(mw).phase).toBe("discussion")
    eliminate(sim, rest[0])
    expect(g(mw).phase).toBe("reveal")
    expect(g(mw).lastOut).toBe(rest[0].me)
    expect(rest[0].act("ready").error).toBe("You've been eliminated, so you don't vote.")
    rest[1].act("ready")
    rest[2].act("ready")
    expect(g(mw).phase).toBe("statements")
    expect(g(mw).round).toBe(2)
    expect(players[0].view.gate.counted).toBe(4)
  })

  it("keeps the verdict hidden during the 3-second reveal", () => {
    const { sim, rest, mw } = start(5)
    statementsDone([...rest, mw])
    rest[0].act("eliminateMe")
    expect(g(mw).phase).toBe("revealing")
    expect(g(mw).lastOut).toBe(null)
    sim.advance(REVEAL_MS)
    expect(g(mw).lastOut).toBe(rest[0].me)
  })

  it("Mr. White wins by surviving to 2 players", () => {
    const { sim, rest, mw, players } = start(4)
    statementsDone(players)
    eliminate(sim, rest[0])
    rest[1].act("ready")
    rest[2].act("ready")
    statementsDone(players)
    eliminate(sim, rest[1])
    expect(players[0].view.phase).toBe("ended")
    expect(g(mw).how).toBe("survived")
    expect(g(mw).winner).toBe("mrwhite")
    expect(g(rest[0]).correct).toBeTruthy()
  })
})

describe("caught", () => {
  it("gives a caught Mr. White one guess, and the group's No means the group wins", () => {
    const { sim, rest, mw, players } = start(5)
    statementsDone(players)
    eliminate(sim, mw)
    expect(g(rest[0]).phase).toBe("guess")
    expect(g(rest[0]).mrWhite).toBe(mw.me)
    expect(rest[0].act("guessWord", { text: "x" }).error).toBe("Only Mr. White guesses.")
    mw.act("guessWord", { text: "nope" })
    expect(g(rest[0]).phase).toBe("judge")
    expect(mw.act("ready").error).toBe("The others decide whether your guess counts.")
    rest[0].act("decline")
    expect(g(rest[0]).phase).toBe("judge")
    rest[1].act("decline")
    expect(players[0].view.phase).toBe("ended")
    expect(g(mw)).toMatchObject({ winner: "group", how: "caught", guess: "nope" })
  })

  it("a correct guess steals the win", () => {
    const { sim, rest, mw, players, s } = start(4)
    statementsDone(players)
    eliminate(sim, mw)
    mw.act("guessWord", { text: s.correct })
    rest[0].act("ready")
    rest[1].act("ready")
    expect(g(mw)).toMatchObject({ winner: "mrwhite", how: "guessed" })
  })
})

describe("leaving", () => {
  it("continuing without Mr. White reveals them and ends the game", () => {
    const { rest, mw } = start(5)
    const id = mw.me
    rest[0].act("remove", { playerId: id })
    expect(rest[0].view.phase).toBe("ended")
    expect(g(rest[0])).toMatchObject({ winner: "group", how: "left", mrWhite: id })
  })

  it("continuing without someone else says they weren't Mr. White and plays on", () => {
    const { rest } = start(5)
    rest[0].act("remove", { playerId: rest[1].me })
    expect(rest[0].view.phase).toBe("playing")
    expect(rest[0].notes.some(n => n.text?.endsWith("was not Mr. White."))).toBe(true)
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let x = seed
      const rng = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(4 + Math.floor(rng() * 6))
      for (let step = 0; step < 300 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["ready", "decline", "eliminateMe", "guessWord", "pause", "resume"])
        c.act(action, action === "guessWord" ? { text: pick(["a", ""]) } : {})
        if (rng() < 0.3) sim.advance(Math.floor(rng() * 5000))
        expect(sim.errors).toEqual([])
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { sim, players, rest } = start(5)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach(c => twice(c, "ready"))
      twice(rest[0], "eliminateMe")
      sim.advance(REVEAL_MS)
      players.forEach(c => twice(c, "ready"))
      const s = JSON.parse(JSON.stringify(players[0].core.s))
      delete s.seq
      return s
    }
    expect(run(2)).toEqual(run(1))
  })
})
