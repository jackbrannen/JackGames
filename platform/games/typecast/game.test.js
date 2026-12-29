import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const state = players => players[0].core.s.game
const byId = (players, id) => players.find(c => c.me === id)

function start(n = 4) {
  const room = joinedRoom("typecast", n)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// Each caster puts their first words on their names, in order.
function castAll(players, pick = (words, i) => words[i]) {
  for (const c of players) {
    const m = g(c).mine
    m.slots.forEach((_, i) => {
      const r = c.act("castMove", { chip: `w:${pick(m.words, i)}`, to: i, from: null })
      if (!r.ok) throw new Error(r.error)
    })
    expect(c.act("submitCasting").ok).toBe(true)
  }
}

// The guessers place the pool; `right` copies the caster's picks exactly.
function guessBoard(players, right = true) {
  const s = state(players)
  const b = s.boards[s.order[s.gi]]
  const guesser = players.find(c => c.me !== s.order[s.gi])
  const words = right ? b.cast : [...b.cast.slice(1), b.cast[0]]
  words.forEach((w, i) => {
    const r = guesser.act("guessMove", { chip: `w:${w}`, to: i, from: b.guess.indexOf(w) === -1 ? null : b.guess.indexOf(w) })
    if (!r.ok) throw new Error(r.error)
  })
  for (const c of players) if (c.me !== s.order[s.gi]) c.act("setReady", { ready: true })
}

describe("the roster", () => {
  it("needs 3 players", () => {
    expect(joinedRoom("typecast", 2).players[0].act("start").error).toBe("Need 1 more player to start.")
  })

  it("with 3 players, lets the room add a 4th name, then no more", () => {
    const { players } = start(3)
    expect(g(players[0]).phase).toBe("roster")
    expect(players[0].act("addName", { name: "P2" }).error).toBe("P2 is already on the list.")
    expect(players[0].act("addName", { name: "Grandma" }).ok).toBe(true)
    expect(players[1].act("addName", { name: "Batman" }).error).toBe("A game can have at most 4 names.")
    const id = g(players[0]).names[0].id
    expect(players[2].act("removeName", { id }).ok).toBe(true)
    expect(g(players[0]).names).toEqual([])
    players[1].act("addName", { name: "Batman" })
    expect(players[1].act("lockRoster").ok).toBe(true)
    const v = g(players[0])
    expect(v.phase).toBe("casting")
    expect(v.mine.slots).toHaveLength(4)
    expect(v.mine.slots.some(s => s.includes("Batman"))).toBe(true)
    expect(v.mine.words).toHaveLength(8)
  })

  it("with 4 or more, goes straight to casting", () => {
    const { players } = start(4)
    expect(g(players[0]).phase).toBe("casting")
  })
})

describe("casting", () => {
  it("puts everyone on every board at 4, yourself included", () => {
    const { players } = start(4)
    for (const c of players) expect([...g(c).mine.slots].sort()).toEqual(players.map(p => p.me).sort())
  })

  it("caps boards at 4 names with more players, everyone cast onto equally", () => {
    const { players } = start(7)
    const s = state(players)
    const counts = {}
    for (const b of Object.values(s.boards)) {
      expect(b.slots).toHaveLength(4)
      expect(b.words).toHaveLength(8)
      for (const id of b.slots) counts[id] = (counts[id] ?? 0) + 1
    }
    expect(Object.values(counts).every(n => n === 4)).toBe(true)
  })

  it("never deals the same word twice, and keeps your words to yourself", () => {
    const { players } = start(5)
    const all = Object.values(state(players).boards).flatMap(b => b.words)
    expect(new Set(all).size).toBe(all.length)
    const mine = g(players[0]).mine.words
    for (const c of players.slice(1)) for (const w of mine) expect(JSON.stringify(c.view)).not.toContain(`"${w}"`)
  })

  it("needs every name filled to submit, and starts guessing once all are in", () => {
    const { players } = start(4)
    expect(players[0].act("submitCasting").error).toBe("Cast a word onto each name first.")
    castAll(players)
    const v = g(players[0])
    expect(v.phase).toBe("guessing")
    expect(v.pool).toHaveLength(4)
    expect(v.guess.every(w => w === null)).toBe(true)
  })
})

describe("swapping words", () => {
  it("trades up to 4 words for new ones in the same places, and clears them off names", () => {
    const { players } = start(4)
    const [a] = players
    const before = g(a).mine.words
    a.act("castMove", { chip: `w:${before[0]}`, to: 0, from: null })
    a.act("castMove", { chip: `w:${before[5]}`, to: 1, from: null })
    const dealt = new Set(Object.values(state(players).boards).flatMap(b => b.words))
    expect(a.act("swapWords", { words: [before[0], before[2], before[3]] }).ok).toBe(true)
    const m = g(a).mine
    expect(m.words).toHaveLength(8)
    for (const i of [1, 4, 5, 6, 7]) expect(m.words[i]).toBe(before[i])
    expect([m.words[0], m.words[2], m.words[3]]).toEqual(m.swapped)
    for (const w of m.swapped) expect(dealt.has(w)).toBe(false)
    expect(m.cast).toEqual([null, before[5], null, null])
    for (const c of players.slice(1)) for (const w of m.swapped) expect(JSON.stringify(c.view)).not.toContain(`"${w}"`)
  })

  it("only works once, for 1 to 4 of your own words, before you submit", () => {
    const { players } = start(4)
    const [a, b] = players
    const words = g(a).mine.words
    expect(a.act("swapWords", { words: [] }).error).toBe("Pick the words to swap first.")
    expect(a.act("swapWords", { words: [g(b).mine.words[0]] }).error).toBe("Pick the words to swap first.")
    expect(a.act("swapWords", { words: words.slice(0, 5) }).error).toBe("You can swap up to 4 words.")
    expect(a.act("swapWords", { words: words.slice(0, 4) }).ok).toBe(true)
    expect(a.act("swapWords", { words: [g(a).mine.words[0]] }).error).toBe("You already swapped your words.")
    castAll(players.slice(1, 2))
    expect(b.act("swapWords", { words: ["x"] }).error).toBe("Your casting is in.")
  })
})

describe("guessing", () => {
  it("doesn't show anyone the caster's picks until the reveal", () => {
    const { players } = start(4)
    castAll(players)
    for (const c of players) expect(g(c).cast).toBeUndefined()
  })

  it("lets only the guessers move, and a change un-readies everyone", () => {
    const { players } = start(4)
    castAll(players)
    const s = state(players)
    const caster = byId(players, s.order[0])
    const others = players.filter(c => c !== caster)
    const pool = g(caster).pool
    expect(caster.act("guessMove", { chip: `w:${pool[0]}`, to: 0, from: null }).error).toBe("It's your board: watch them guess.")
    pool.forEach((w, i) => others[0].act("guessMove", { chip: `w:${w}`, to: i, from: null }))
    others[0].act("setReady", { ready: true })
    others[1].act("guessMove", { chip: `w:${pool[0]}`, to: null, from: 0 })
    expect(g(others[0]).ready).toEqual([])
    expect(g(others[0]).changed).toBe(true)
    expect(others[0].act("setReady", { ready: true }).error).toBe("Place every word first.")
  })

  it("scores each match once, then moves on at half the room", () => {
    const { players } = start(4)
    castAll(players)
    guessBoard(players, true)
    let v = g(players[0])
    expect(v.phase).toBe("reveal")
    expect(v.correct).toBe(4)
    expect(v.score).toBe(4)
    players[0].act("ready")
    players[1].act("ready")
    players[1].act("ready")
    v = g(players[0])
    expect(v.phase).toBe("guessing")
    expect(v.gi).toBe(1)
    expect(v.score).toBe(4)
  })

  it("plays every board and ends with a rating", () => {
    const { players } = start(4)
    castAll(players)
    for (let i = 0; i < 4; i++) {
      guessBoard(players, i < 2)
      players[0].act("ready")
      players[1].act("ready")
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.coop.lines[0]).toBe("The group matched 8 of 16.")
    expect(v.result.coop.title).toBe("Getting to know each other.")
  })
})

describe("leaving", () => {
  it("skips the board of someone who leaves while casting", () => {
    const { players } = start(5)
    castAll(players.slice(0, 4))
    players[0].act("remove", { playerId: players[4].me })
    const v = g(players[0])
    expect(v.phase).toBe("guessing")
    expect(v.total).toBe(4)
  })

  it("skips the caster's board if they leave mid-guess", () => {
    const { players } = start(5)
    castAll(players)
    const s = state(players)
    const caster = s.order[0]
    players.find(c => c.me !== caster).act("remove", { playerId: caster })
    expect(state(players).gi).toBe(1)
    expect(g(players.find(c => c.me !== caster)).phase).toBe("guessing")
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
      const { sim, players } = start(3 + Math.floor(rng() * 4))
      for (let step = 0; step < 800 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const s = state(players)
        const mine = s.boards[c.me]
        const b = s.phase === "guessing" || s.phase === "reveal" ? s.boards[s.order[s.gi]] : null
        const action = pick(["addName", "removeName", "lockRoster", "castMove", "castMove", "swapWords", "submitCasting", "guessMove", "guessMove", "setReady", "ready"])
        c.act(action, {
          addName: { name: pick(["Zed", "", "P1"]) },
          removeName: { id: s.names[0]?.id },
          castMove: { chip: `w:${pick(mine?.words ?? ["x"])}`, to: pick([null, 0, 1, 2, 3, 5]) },
          swapWords: { words: (mine?.words ?? []).slice(0, 1 + Math.floor(rng() * 5)) },
          guessMove: { chip: `w:${pick(b?.pool ?? ["x"])}`, to: pick([null, 0, 1, 2, 3]) },
          setReady: { ready: rng() < 0.8 },
        }[action] ?? {})
        if (rng() < 0.1) sim.advance(1000)
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        const now = state(players)
        expect(["roster", "casting", "guessing", "reveal"]).toContain(now.phase)
        expect(now.score).toBeGreaterThanOrEqual(s.score)
        if (now.phase === "guessing") {
          const nb = now.boards[now.order[now.gi]]
          const placed = nb.guess.filter(Boolean)
          expect(new Set(placed).size).toBe(placed.length)
          for (const w of placed) expect(nb.pool).toContain(w)
        }
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (const c of players) {
        const m = g(c).mine
        m.slots.forEach((_, i) => twice(c, "castMove", { chip: `w:${m.words[i]}`, to: i, from: null }))
        twice(c, "submitCasting", {})
      }
      const s = state(players)
      const b = s.boards[s.order[0]]
      const guesser = players.find(c => c.me !== s.order[0])
      b.pool.forEach((w, i) => twice(guesser, "guessMove", { chip: `w:${w}`, to: i, from: null }))
      for (const c of players) if (c.me !== s.order[0]) twice(c, "setReady", { ready: true })
      twice(players[0], "ready", {})
      const out = JSON.parse(JSON.stringify(players[0].core.s))
      delete out.seq
      return out
    }
    expect(run(2)).toEqual(run(1))
  })
})
