import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { REACTIONS } from "./game.js"

const g = c => c.view.game
const state = players => players[0].core.s.game

function start(n = 4) {
  const room = joinedRoom("overboard", n)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

function writeAll(players, depthOf = i => (i % 5) + 1) {
  players.forEach((c, i) => {
    const r = c.act("submitQuestion", { question: `Question ${i}?`, hint: `hint ${i}`, depth: depthOf(i) })
    if (!r.ok) throw new Error(r.error)
  })
}

// A full board where nobody has their own: slot i gets the chip of the
// next slot's owner.
function fillBoard(players) {
  const s = state(players)
  const authorChip = id => s.chips.find(c => c.author === id).id
  s.slots.forEach((owner, i) => {
    const chip = authorChip(s.slots[(i + 1) % s.slots.length])
    const r = players[0].act("move", { chip, to: i, from: null })
    if (!r.ok) throw new Error(r.error)
  })
}

const readyAll = players => players.forEach(c => c.act("setReady", { ready: true }))

describe("writing", () => {
  it("needs 4 players", () => {
    expect(joinedRoom("overboard", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
  })

  it("needs a question, a hint and a depth", () => {
    const { players } = start()
    expect(players[0].act("submitQuestion", { question: " ", hint: "x", depth: 2 }).error).toBe("Write your question first.")
    expect(players[0].act("submitQuestion", { question: "Q?", hint: "", depth: 2 }).error).toBe("Add a hint.")
    expect(players[0].act("submitQuestion", { question: "Q?", hint: "x", depth: 6 }).error).toBe("Pick how deep it goes.")
    expect(players[0].act("submitQuestion", { question: "Q?", hint: "x", depth: 2 }).ok).toBe(true)
    expect(players[0].act("submitQuestion", { question: "Q2?", hint: "x", depth: 2 }).error).toBe("Yours is already in.")
  })

  it("keeps each question private until the answering", () => {
    const { players } = start()
    players[0].act("submitQuestion", { question: "Secret question?", hint: "x", depth: 2 })
    expect(JSON.stringify(players[1].view)).not.toContain("Secret question?")
    expect(g(players[0]).mine.question).toBe("Secret question?")
  })

  it("hands out the hints once everyone is in", () => {
    const { players } = start(5)
    writeAll(players)
    const v = g(players[2])
    expect(v.phase).toBe("assigning")
    expect(v.chips).toHaveLength(5)
    expect(v.slots).toEqual(players.map(c => c.me))
    expect(v.board.every(c => c === null)).toBe(true)
  })
})

describe("the board", () => {
  it("never tells a phone who wrote what", () => {
    const { players } = start(4)
    writeAll(players)
    fillBoard(players)
    readyAll(players)
    for (const c of players) {
      expect(JSON.stringify(c.view)).not.toContain('"author"')
    }
  })

  it("refuses your own question, and a swap that would give someone theirs", () => {
    const { players } = start(4)
    writeAll(players)
    const s = state(players)
    const own = s.chips.find(c => c.author === players[1].me).id
    const slot1 = s.slots.indexOf(players[1].me)
    expect(players[0].act("move", { chip: own, to: slot1, from: null }).error).toBe("That's P2's own question.")
    expect(players[1].act("move", { chip: own, to: slot1, from: null }).error).toBe("You can't have your own question.")
    // P2's question on slot 0 (P1's spot), P1's on slot 2. Dragging slot 0's
    // chip onto slot 2 would push P1's question back onto P1's spot.
    const p1chip = s.chips.find(c => c.author === players[0].me).id
    expect(players[0].act("move", { chip: own, to: 0, from: null }).ok).toBe(true)
    expect(players[0].act("move", { chip: p1chip, to: 2, from: null }).ok).toBe(true)
    expect(players[2].act("move", { chip: own, to: 2, from: 0 }).error).toBe("That's P1's own question.")
  })

  it("swaps on a filled spot, and back to the tray", () => {
    const { players } = start(4)
    writeAll(players)
    const s = state(players)
    const a = s.chips.find(c => c.author === players[2].me).id
    const b = s.chips.find(c => c.author === players[3].me).id
    players[0].act("move", { chip: a, to: 0, from: null })
    players[0].act("move", { chip: b, to: 1, from: null })
    expect(players[1].act("move", { chip: a, to: 1, from: 0 }).ok).toBe(true)
    expect(state(players).board.slice(0, 2)).toEqual([b, a])
    expect(players[1].act("move", { chip: a, to: null, from: 1 }).ok).toBe(true)
    expect(state(players).board[1]).toBe(null)
  })

  it("first drop wins when two people grab the same chip", () => {
    const { players } = start(4)
    writeAll(players)
    const chip = state(players).chips.find(c => c.author === players[3].me).id
    expect(players[0].act("move", { chip, to: 0, from: null }).ok).toBe(true)
    expect(players[1].act("move", { chip, to: 1, from: null }).error).toBe("Someone else just moved that one.")
  })

  it("needs a full board to ready, and any change un-readies everyone", () => {
    const { players } = start(4)
    writeAll(players)
    expect(players[0].act("setReady", { ready: true }).error).toBe("Fill every slot first.")
    fillBoard(players)
    players[0].act("setReady", { ready: true })
    players[1].act("setReady", { ready: true })
    expect(g(players[0]).ready).toHaveLength(2)
    expect(players[2].act("move", { chip: state(players).board[0], to: null, from: 0 }).ok).toBe(true)
    expect(g(players[0]).ready).toEqual([])
    expect(g(players[0]).changed).toBe(true)
    expect(g(players[2]).changed).toBe(false)
    expect(players[0].act("setReady", { ready: true }).error).toBe("Fill every slot first.")
  })

  it("starts answering when everyone is ready, shallow to deep", () => {
    const { players } = start(6)
    writeAll(players, i => [5, 1, 3, 1, 2, 4][i])
    fillBoard(players)
    readyAll(players)
    const v = g(players[0])
    expect(v.phase).toBe("answering")
    expect(v.cards.map(c => c.depth)).toEqual([1, 1, 2, 3, 4, 5])
    expect(v.cards[0].reactions).toBeUndefined()
  })
})

describe("answering and the end", () => {
  function answering(n = 4) {
    const room = start(n)
    writeAll(room.players)
    fillBoard(room.players)
    readyAll(room.players)
    return room
  }

  it("adds up reactions and shows them only at the end", () => {
    const { players } = answering(4)
    const target = players[1].me
    players[0].act("react", { counts: { [target]: { "❤️": 3, "💀": 1 } } })
    players[2].act("react", { counts: { [target]: { "❤️": 2, "x": 5 }, nobody: { "👍": 1 } } })
    expect(JSON.stringify(g(players[0]).cards)).not.toContain("❤️")
    players[0].act("ready")
    expect(players[0].view.phase).toBe("playing")
    players[1].act("ready")
    const v = players[0].view
    expect(v.phase).toBe("ended")
    const card = v.game.cards.find(c => c.answerer === target)
    expect(card.reactions).toEqual({ "❤️": 5, "💀": 1 })
  })

  it("ends at half the room", () => {
    const { players } = answering(5)
    players[0].act("ready")
    players[1].act("ready")
    expect(players[0].view.phase).toBe("playing")
    players[2].act("ready")
    expect(players[0].view.phase).toBe("ended")
  })
})

describe("leaving", () => {
  it("deals without someone who leaves while writing", () => {
    const { players } = start(5)
    players.slice(0, 4).forEach((c, i) => c.act("submitQuestion", { question: `Q${i}`, hint: "h", depth: 1 }))
    players[0].act("remove", { playerId: players[4].me })
    expect(g(players[0]).phase).toBe("assigning")
    expect(g(players[0]).chips).toHaveLength(4)
  })

  it("takes their chip and spot off the board", () => {
    const { players } = start(5)
    writeAll(players)
    fillBoard(players)
    players[0].act("setReady", { ready: true })
    players[0].act("remove", { playerId: players[4].me })
    const v = g(players[0])
    expect(v.slots).toHaveLength(4)
    expect(v.chips).toHaveLength(4)
    expect(v.ready).toEqual([])
    const s = state(players)
    for (const [i, chip] of s.board.entries()) if (chip) expect(s.chips.find(c => c.id === chip).author).not.toBe(s.slots[i])
  })

  it("drops their card while answering", () => {
    const { players } = start(5)
    writeAll(players)
    fillBoard(players)
    readyAll(players)
    players[0].act("remove", { playerId: players[4].me })
    expect(g(players[0]).cards).toHaveLength(4)
  })

  it("goes back to the lobby below 4", () => {
    const { players } = start(4)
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
      const { sim, players } = start(4 + Math.floor(rng() * 4))
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const s = state(players)
        const chip = pick(s.chips.length ? s.chips : [{ id: "q1" }]).id
        const action = pick(["submitQuestion", "move", "move", "move", "setReady", "react", "ready"])
        c.act(action, {
          submitQuestion: { question: pick(["Q?", ""]), hint: pick(["h", ""]), depth: pick([1, 3, 5, 9]) },
          move: { chip, to: pick([null, 0, 1, 2, 3, 7]), from: pick([undefined, null, s.board.indexOf(chip)]) },
          setReady: { ready: rng() < 0.8 },
          react: { counts: { [pick(players).me]: { [pick(REACTIONS)]: 1 + Math.floor(rng() * 5) } } },
        }[action] ?? {})
        if (rng() < 0.1) sim.advance(1000)
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        const now = state(players)
        expect(["writing", "assigning", "answering"]).toContain(now.phase)
        if (now.phase === "assigning") {
          for (const [i, ch] of now.board.entries()) if (ch) expect(now.chips.find(q => q.id === ch).author).not.toBe(now.slots[i])
          expect(new Set(now.board.filter(Boolean)).size).toBe(now.board.filter(Boolean).length)
        }
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach((c, i) => twice(c, "submitQuestion", { question: `Q${i}`, hint: "h", depth: 2 }))
      const s = state(players)
      s.slots.forEach((owner, i) => twice(players[0], "move", { chip: s.chips.find(c => c.author === s.slots[(i + 1) % 4]).id, to: i, from: null }))
      players.forEach(c => twice(c, "setReady", { ready: true }))
      const out = JSON.parse(JSON.stringify(players[0].core.s))
      delete out.seq
      return out
    }
    expect(run(2)).toEqual(run(1))
  })
})
