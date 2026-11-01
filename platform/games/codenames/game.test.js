import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const sideOf = c => c.view.players.find(p => p.id === c.me).team

// Red players first, then Blue; the first of each side is the cluegiver.
function lobby(red = 2, blue = 2, settings = {}) {
  const room = seatedRoom(red, blue, { gameId: "codenames", teams: "redBlue" })
  const { players } = room
  for (const [key, value] of Object.entries(settings)) expect(players[0].act("setSetting", { key, value }).ok).toBe(true)
  room.red = players.slice(0, red)
  room.blue = players.slice(red)
  return room
}

function start(red = 2, blue = 2, settings = {}) {
  const room = lobby(red, blue, settings)
  room.red[0].act("setCluegiver", { playerId: room.red[0].me })
  room.blue[1].act("setCluegiver", { playerId: room.blue[0].me })
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// The key, as only a cluegiver sees it.
const cardsOf = (room, color) => g(room.red[0]).cards.filter(c => c.color === color && !c.revealed)

function guess(c, card) {
  expect(c.act("select", { card }).ok).toBe(true)
  return c.act("submitGuess", { card })
}

describe("the lobby", () => {
  it("needs 2 a side and a cluegiver each, picked by anyone on that side", () => {
    expect(seatedRoom(3, 1, { gameId: "codenames", teams: "redBlue" }).players[0].act("start").error).toBe("Blue needs 1 more to start.")
    const room = lobby(2, 3)
    expect(room.red[0].act("start").error).toBe("Red needs a cluegiver.")
    expect(room.red[0].act("setCluegiver", { playerId: room.blue[0].me }).error).toBe("Pick someone on your side.")
    room.red[1].act("setCluegiver", { playerId: room.red[0].me })
    expect(room.red[0].view.lobby.cluegivers.red).toBe(room.red[0].me)
    room.red[0].act("setCluegiver", { playerId: room.red[0].me })
    expect(room.red[0].view.lobby.cluegivers.red).toBeNull()
    room.red[0].act("setCluegiver", { playerId: room.red[1].me })
    expect(room.red[0].act("start").error).toBe("Blue needs a cluegiver.")
    // A cluegiver who switches sides no longer counts.
    room.blue[0].act("setCluegiver", { playerId: room.blue[0].me })
    room.blue[0].act("setTeam", { team: "red" })
    expect(room.red[0].act("start").error).toBe("Blue needs a cluegiver.")
  })
})

describe("the board", () => {
  it("deals 9 to the first side, 8, 7 bystanders and a black card, seen only by cluegivers", () => {
    const room = start(2, 2, { firstTeam: "blue" })
    const cards = g(room.red[0]).cards
    const count = col => cards.filter(c => c.color === col).length
    expect([count("blue"), count("red"), count("tan"), count("black")]).toEqual([9, 8, 7, 1])
    expect(g(room.blue[0]).cards.every(c => c.color)).toBe(true)
    expect(g(room.red[1]).cards.every(c => c.color === null)).toBe(true)
    expect(g(room.red[1]).turn).toBe("blue")
    expect(g(room.red[1]).left).toEqual({ red: 8, blue: 9 })
  })
})

describe("a turn", () => {
  it("checks the clue, then lets the side guess up to the number plus one", () => {
    const room = start()
    const [cg, guesser] = room.red
    const board = g(cg).cards
    expect(guesser.act("giveClue", { word: "fish", number: 1 }).error).toBe("Only the cluegiver gives the clue.")
    expect(cg.act("giveClue", { word: board[0].word, number: 1 }).error).toBe("You can't use a word from the board.")
    expect(cg.act("giveClue", { word: "ice-cream", number: 1 }).error).toBe("Clues are letters and spaces only, up to 30.")
    expect(cg.act("giveClue", { word: "fish", number: 0 }).error).toBe("Pick a number from 1 to 9.")
    expect(cg.act("giveClue", { word: "fish", number: 1 }).ok).toBe(true)
    expect(g(guesser).clue).toEqual({ word: "FISH", number: 1 })
    expect(cg.act("select", { card: 0 }).error).toBe("Your side is guessing. No hints!")
    expect(room.blue[1].act("select", { card: 0 }).error).toBe("It's not your side's turn.")
    const reds = cardsOf(room, "red")
    expect(guesser.act("submitGuess", { card: reds[0].id }).error).toBe("Pick a card first.")
    // The shared selection shows on everyone's board.
    guesser.act("select", { card: reds[0].id })
    expect(g(room.blue[1]).selected).toBe(reds[0].id)
    guesser.act("submitGuess", { card: reds[0].id })
    expect(guess(guesser, reds[1].id).ok).toBe(true)
    expect(g(guesser).guesses).toBe(2)
    expect(guesser.act("select", { card: reds[2].id }).error).toBe("All guesses used. End the turn.")
    expect(g(guesser).cards.find(c => c.id === reds[0].id).color).toBe("red")
    guesser.act("endTurn")
    expect(g(guesser).turn).toBe("blue")
    expect(g(guesser).phase).toBe("clue")
  })

  it("a bystander or the other side's card passes the turn", () => {
    const room = start()
    room.red[0].act("giveClue", { word: "fish", number: 3 })
    guess(room.red[1], cardsOf(room, "tan")[0].id)
    expect(g(room.red[1]).turn).toBe("blue")
    room.blue[0].act("giveClue", { word: "bird", number: 2 })
    guess(room.blue[1], cardsOf(room, "red")[0].id)
    expect(g(room.red[1]).turn).toBe("red")
    expect(g(room.red[1]).left.red).toBe(8)
  })

  it("the black card loses at once", () => {
    const room = start()
    room.red[0].act("giveClue", { word: "fish", number: 3 })
    guess(room.red[1], cardsOf(room, "black")[0].id)
    const v = room.red[1].view
    expect(v.phase).toBe("ended")
    expect(v.result.coop.title).toBe("Blue wins!")
    expect(v.result.coop.lines[0]).toBe(`Red found the black card: ${v.game.lastReveal.word}.`)
    expect(v.game.cards.every(c => c.color)).toBe(true)
  })

  it("finding every agent wins, and so does the other side picking your last one", () => {
    const room = start()
    const [rc, rg] = room.red
    const [bc, bg] = room.blue
    while (room.players[0].view.phase === "playing") {
      const reds = cardsOf(room, "red")
      rc.act("giveClue", { word: "fish", number: 9 })
      for (const c of reds.slice(0, 5)) if (room.players[0].view.phase === "playing") guess(rg, c.id)
      if (room.players[0].view.phase !== "playing") break
      rg.act("endTurn")
      bc.act("giveClue", { word: "bird", number: 1 })
      bg.act("endTurn")
    }
    expect(room.players[0].view.result.coop.title).toBe("Red wins!")

    const room2 = start()
    room2.red[0].act("giveClue", { word: "fish", number: 9 })
    const blues = cardsOf(room2, "blue")
    for (const c of blues.slice(0, 7)) {
      guess(room2.red[1], c.id)
      room2.blue[0].act("giveClue", { word: "bird", number: 1 })
      room2.blue[1].act("endTurn")
      room2.red[0].act("giveClue", { word: "fish", number: 9 })
    }
    guess(room2.red[1], blues[7].id)
    expect(room2.players[0].view.result.coop.title).toBe("Blue wins!")
  })

  it("the clue timer passes the turn, restarts for each turn, and pauses", () => {
    const room = start(2, 2, { timer: 60 })
    room.sim.advance(59_000)
    expect(g(room.red[0]).turn).toBe("red")
    room.sim.advance(1_000)
    expect(g(room.red[0]).turn).toBe("blue")
    // A wrong guess passes the turn with a fresh clock.
    room.blue[0].act("giveClue", { word: "bird", number: 1 })
    room.sim.advance(50_000)
    guess(room.blue[1], cardsOf(room, "tan")[0].id)
    room.sim.advance(30_000)
    expect(g(room.red[0]).turn).toBe("red")
    room.red[1].act("pause")
    room.sim.advance(120_000)
    expect(g(room.red[0]).turn).toBe("red")
    room.red[1].act("resume")
    room.sim.advance(30_000)
    expect(g(room.red[0]).turn).toBe("blue")
  })
})

describe("leaving", () => {
  it("a teammate takes over as cluegiver", () => {
    const room = start(3, 2)
    room.red[1].act("remove", { playerId: room.red[0].me })
    expect(g(room.red[1]).cluegivers.red).toBe(room.red[1].me)
    expect(g(room.red[1]).cards.every(c => c.color)).toBe(true)
    expect(room.red[1].act("giveClue", { word: "fish", number: 1 }).ok).toBe(true)
  })

  it("goes back to the lobby when a side would drop below 2", () => {
    const room = start(3, 2)
    room.red[0].act("remove", { playerId: room.blue[1].me })
    expect(room.red[0].view.phase).toBe("lobby")
    expect(room.red[0].view.lobby.cluegivers).toEqual({ red: null, blue: null })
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
      for (let step = 0; step < 500 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["giveClue", "select", "select", "submitGuess", "endTurn", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.03) continue
        const card = Math.floor(rng() * 26)
        const args = {
          giveClue: { word: pick(["fish", "two words", "bad-clue"]), number: Math.floor(rng() * 11) },
          select: { card },
          submitGuess: { card: rng() < 0.7 ? g(c)?.selected : card },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.1) sim.advance(Math.floor(rng() * 70_000))
        expect(sim.errors).toEqual([])
        const v = players.find(p => p.view.me)?.view ?? players[0].view
        if (v.phase !== "playing") break
        expect(["clue", "guess"]).toContain(v.game.phase)
        expect(v.game.cluegivers[v.game.turn]).toBeTruthy()
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start()
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      const reds = cardsOf(room, "red")
      twice(room.red[0], "giveClue", { word: "fish", number: 2 })
      room.red[1].act("select", { card: reds[0].id })
      twice(room.red[1], "submitGuess", { card: reds[0].id })
      twice(room.red[1], "endTurn")
      twice(room.blue[0], "giveClue", { word: "bird", number: 1 })
      twice(room.blue[1], "endTurn")
      const st = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
