import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { generateLetters } from "./game.js"

const g = c => c.view.game
const state = players => players[0].core.s.game
const byId = (players, id) => players.find(c => c.me === id)
const earthlingsOf = players => state(players).rotation[state(players).ri]
const earthling = players => byId(players, earthlingsOf(players)[0])
const alienIds = players => players.map(c => c.me).filter(id => !earthlingsOf(players).includes(id))

function start(n = 4, opts = {}) {
  const room = joinedRoom("whatonearth", n)
  if (opts.seconds !== undefined) room.players[0].act("setSetting", { key: "turnSeconds", value: opts.seconds })
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// The round's Earthling taps Ready and the intro runs out.
function toPlaying({ sim, players }) {
  expect(earthling(players).act("begin").ok).toBe(true)
  sim.advance(3_000)
  expect(state(players).phase).toBe("playing")
}

describe("setup", () => {
  it("needs 3 players, and 3 plays together", () => {
    expect(joinedRoom("whatonearth", 2).players[0].act("start").error).toBe("Need 1 more player to start.")
    const { players } = start(3)
    expect(state(players).coop).toBe(true)
    expect(state(start(4).players).coop).toBe(false)
  })

  it("makes everyone an Earthling exactly twice, with two different partners", () => {
    const { players } = start(6)
    const s = state(players)
    expect(s.rotation).toHaveLength(6)
    for (const c of players) {
      const mine = s.rotation.filter(p => p.includes(c.me))
      expect(mine).toHaveLength(2)
      const partners = mine.map(p => p.find(x => x !== c.me))
      expect(new Set(partners).size).toBe(2)
    }
  })

  it("deals 1, 2 and then 4 blanks, never side by side", () => {
    let x = 7
    const rng = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
    for (let i = 0; i < 200; i++) {
      for (const [attempt, blanks] of [[1, 1], [2, 2], [3, 4]]) {
        const l = generateLetters(rng, attempt)
        expect(l.length).toBeGreaterThanOrEqual(7)
        expect(l.length).toBeLessThanOrEqual(10)
        expect([...l].filter(c => c === "_")).toHaveLength(blanks)
        expect(l).not.toContain("__")
        expect(l).not.toMatch(/[JQXZ]/)
      }
    }
  })
})

describe("a round", () => {
  it("only lets the Earthlings start it", () => {
    const { players } = start()
    const alien = byId(players, alienIds(players)[0])
    expect(alien.act("begin").error).toBe("Only this round's Earthlings can do that.")
    expect(earthling(players).act("begin").ok).toBe(true)
    expect(g(players[0]).phase).toBe("intro")
  })

  it("shows the word only to the Earthlings, and only while they play", () => {
    const room = start()
    const { players } = room
    const s = state(players)
    const word = s.words[s.wi]
    for (const c of players) expect(JSON.stringify(c.view)).not.toContain(`"${word}"`)
    toPlaying(room)
    for (const c of players) {
      const sees = earthlingsOf(players).includes(c.me)
      expect(JSON.stringify(c.view).includes(`"${word}"`)).toBe(sees)
    }
    expect(g(earthling(players)).letters).toMatch(/^[A-Z_]{7,10}$/)
  })

  it("scores 3, 2 or 1 to both Earthlings and the Alien who got it", () => {
    for (const attempt of [1, 2, 3]) {
      const room = start(4)
      const { players } = room
      toPlaying(room)
      for (let a = 1; a < attempt; a++) {
        expect(earthling(players).act("award", { alien: null }).ok).toBe(true)
        expect(state(players).phase).toBe("intro")
        room.sim.advance(3_000)
      }
      expect(state(players).attempt).toBe(attempt)
      const [e1, e2] = earthlingsOf(players)
      const alien = alienIds(players)[0]
      const other = alienIds(players)[1]
      expect(earthling(players).act("award", { alien }).ok).toBe(true)
      const s = state(players)
      expect(s.scores[e1]).toBe(4 - attempt)
      expect(s.scores[e2]).toBe(4 - attempt)
      expect(s.scores[alien]).toBe(4 - attempt)
      expect(s.scores[other]).toBe(0)
      expect(s.phase).toBe("ready")
      expect(s.ri).toBe(1)
      expect(g(players[0]).last).toMatchObject({ alien, points: 4 - attempt })
    }
  })

  it("refuses an Earthling as the one who guessed it", () => {
    const room = start()
    toPlaying(room)
    const [e1, e2] = earthlingsOf(room.players)
    expect(byId(room.players, e1).act("award", { alien: e2 }).error).toBe("Pick one of the Aliens.")
  })

  it("moves on after three misses with no points", () => {
    const room = start()
    const { players, sim } = room
    toPlaying(room)
    for (let a = 1; a <= 3; a++) {
      sim.advance(31_000)
      expect(state(players).timeUp).toBe(true)
      expect(earthling(players).act("award", { alien: null }).ok).toBe(true)
      if (a < 3) sim.advance(3_000)
    }
    const s = state(players)
    expect(s.ri).toBe(1)
    expect(Object.values(s.scores).every(v => v === 0)).toBe(true)
    expect(s.last.alien).toBe(null)
  })

  it("ends an attempt early, and with the timer off waits for the Earthlings", () => {
    const room = start(4, { seconds: 0 })
    toPlaying(room)
    const { players, sim } = room
    expect(players[0].view.timers.attempt).toBeUndefined()
    sim.advance(600_000)
    expect(state(players).timeUp).toBe(false)
    expect(earthling(players).act("endEarly").ok).toBe(true)
    expect(state(players).timeUp).toBe(true)
  })

  it("swaps the word once, on the first attempt only, with a fresh clock", () => {
    const room = start()
    const { players, sim } = room
    toPlaying(room)
    const before = state(players).words[state(players).wi]
    sim.advance(20_000)
    expect(earthling(players).act("newWord").ok).toBe(true)
    const after = state(players).words[state(players).wi]
    expect(after).not.toBe(before)
    expect(players[0].view.timers.attempt.endsAt - sim.t).toBe(30_000)
    expect(earthling(players).act("newWord").error).toBe("You've already had a new word this round.")
    earthling(players).act("award", { alien: null })
    sim.advance(3_000)
    expect(state(players).words[state(players).wi]).toBe(after)
  })

  it("lets only the Earthlings pause, and anyone resume", () => {
    const room = start()
    toPlaying(room)
    const alien = byId(room.players, alienIds(room.players)[0])
    expect(alien.act("pause").error).toBe("Only the Earthlings can pause.")
    expect(earthling(room.players).act("pause").ok).toBe(true)
    expect(alien.act("resume").ok).toBe(true)
  })

  it("stages a timer change for the next attempt", () => {
    const room = start()
    const { players, sim } = room
    toPlaying(room)
    players[0].act("setSetting", { key: "turnSeconds", value: 60 })
    expect(players[0].view.timers.attempt.totalMs).toBe(30_000)
    earthling(players).act("award", { alien: null })
    sim.advance(3_000)
    expect(players[0].view.timers.attempt.totalMs).toBe(60_000)
  })
})

describe("whole games", () => {
  for (const n of [3, 4, 6, 12]) {
    it(`plays ${n} rounds with ${n} players`, () => {
      const room = start(n)
      const { players, sim } = room
      let expected = 0
      for (let r = 0; r < n; r++) {
        toPlaying(room)
        const alien = alienIds(players)[r % (n - 2)]
        expect(earthling(players).act("award", { alien }).ok).toBe(true)
        expected += 3
      }
      expect(players[0].view.phase).toBe("ended")
      const res = players[0].view.result
      if (n === 3) {
        expect(res.coop.title).toBe("A perfect score!")
        expect(res.coop.lines[0]).toBe("9 out of 9 points, together.")
      } else {
        expect(res.players.reduce((a, r) => a + r.score, 0)).toBe(expected * 3)
      }
      expect(sim.errors).toEqual([])
    })
  }
})

describe("leaving", () => {
  it("carries on without an Alien", () => {
    const room = start(5)
    toPlaying(room)
    const alien = alienIds(room.players)[0]
    earthling(room.players).act("remove", { playerId: alien })
    expect(room.players[0].view.phase).toBe("playing")
    expect(state(room.players).phase).toBe("playing")
  })

  it("lets an Earthling's partner carry on alone", () => {
    const room = start(5)
    toPlaying(room)
    const [e1, e2] = earthlingsOf(room.players)
    byId(room.players, e1).act("leave")
    expect(earthlingsOf(room.players)).toEqual([e2])
    expect(state(room.players).phase).toBe("playing")
    for (const pair of state(room.players).rotation) expect(pair).not.toContain(e1)
    expect(byId(room.players, e2).act("award", { alien: alienIds(room.players)[0] }).ok).toBe(true)
  })

  it("skips a round whose Earthlings have both gone", () => {
    const room = start(6)
    toPlaying(room)
    const [e1, e2] = earthlingsOf(room.players)
    const rest = room.players.filter(c => c.me !== e1 && c.me !== e2)
    rest[0].act("remove", { playerId: e1 })
    rest[0].act("remove", { playerId: e2 })
    const s = state(room.players)
    expect(s.phase).toBe("ready")
    expect(s.rotation[s.ri]).not.toContain(e1)
    expect(s.rotation[s.ri].length).toBeGreaterThan(0)
    expect(room.players[0].view.timers.attempt).toBeUndefined()
  })

  it("goes back to the lobby below 3", () => {
    const { players } = start(3)
    players[0].act("remove", { playerId: players[1].me })
    expect(players[0].view.phase).toBe("lobby")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let x = seed
      const rng = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(3 + Math.floor(rng() * 5))
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players.filter(p => p.connId))
        const s = state(players)
        const action = pick(["begin", "award", "award", "endEarly", "newWord", "adjustScore", "pause", "resume", "leave"])
        if (action === "leave" && rng() < 0.9) continue
        const total = Object.values(s.scores).reduce((a, b) => a + b, 0)
        c.act(action, {
          award: { alien: pick([null, ...players.map(p => p.me)]) },
          adjustScore: { playerId: pick(players.map(p => p.me)), delta: pick([1, -1]) },
        }[action] ?? {})
        if (rng() < 0.3) sim.advance(pick([1000, 3000, 31_000]))
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing" || !players.some(p => p.connId && p.me)) break
        const now = state(players)
        expect(["ready", "intro", "playing"]).toContain(now.phase)
        expect(now.rotation[now.ri].length).toBeGreaterThan(0)
        if (action !== "adjustScore") expect(Object.values(now.scores).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(total - (action === "leave" ? 99 : 0))
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start(4)
      const { players, sim } = room
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (let r = 0; r < 4; r++) {
        twice(earthling(players), "begin", {})
        sim.advance(3_000)
        if (r === 0) twice(earthling(players), "newWord", {})
        if (r === 1) { twice(earthling(players), "endEarly", {}); twice(earthling(players), "award", { alien: null }); sim.advance(3_000) }
        twice(earthling(players), "award", { alien: alienIds(players)[0] })
      }
      const out = JSON.parse(JSON.stringify(players[0].core.s))
      delete out.seq
      return out
    }
    expect(run(2)).toEqual(run(1))
  })
})
