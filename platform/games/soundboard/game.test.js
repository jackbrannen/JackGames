import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const state = room => room.players[0].core.s.game
const words = (c, n = 5) => Array.from({ length: n }, (_, i) => `${c.profile.username} word ${i + 1}`)
const byId = (room, id) => room.players.find(c => c.me === id)
const sideOf = c => c.view.players.find(p => p.id === c.me).team

function start(boys = 2, girls = 2, settings = {}) {
  const room = seatedRoom(boys, girls, { gameId: "soundboard" })
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

function written(boys = 2, girls = 2, settings = {}) {
  const room = start(boys, girls, settings)
  for (const c of room.players) expect(c.act("submitWords", { words: words(c) }).ok).toBe(true)
  return room
}

// The It picks `n` board words; the side guesses `guess` (word ids).
function turn(room, { n = 1, guess } = {}) {
  const it = byId(room, g(room.players[0]).it)
  const picks = g(room.players[0]).board.slice(0, n).map(w => w.id)
  expect(it.act("lockIn", { ids: picks }).ok).toBe(true)
  room.sim.advance(7_100)
  expect(g(it).phase).toBe("guessing")
  const mate = room.players.find(c => c !== it && sideOf(c) === sideOf(it))
  for (const id of guess ?? picks) expect(mate.act("select", { id }).ok).toBe(true)
  expect(mate.act("submitGuess").ok).toBe(true)
  return { it, mate, picks }
}

const readAll = room => { for (const c of room.players) c.act("ready") }

describe("writing words", () => {
  it("needs 5 different words, none already taken, then deals 9", () => {
    const room = start()
    const [a, b] = room.players
    expect(a.act("submitWords", { words: ["x", "y"] }).error).toBe("Fill in all 5 before submitting.")
    expect(a.act("submitWords", { words: ["x", "y", "z", "q", "X"] }).error).toBe("No duplicates allowed.")
    a.act("submitWords", { words: words(a) })
    expect(b.act("submitWords", { words: ["Zed", "P", "Q", "R", "s"] }).ok).toBe(true)
    const c = room.players[2]
    expect(c.act("submitWords", { words: ["ZED", "1", "2", "3", "4"] }).error).toBe("\"ZED\" was already submitted. Try something else.")
    for (const p of room.players.slice(2)) p.act("submitWords", { words: words(p) })
    expect(g(a).phase).toBe("board")
    expect(g(a).board.filter(Boolean).length).toBe(9)
    expect(g(a).board.every(w => w.value === 1)).toBe(true)
    expect(g(a).poolLeft).toBe(11)
  })

  it("the first turn goes to the First turn setting's side, earliest joiner first", () => {
    const room = written(2, 2, { firstTeam: "boys" })
    expect(g(room.players[0]).turn).toBe("boys")
    expect(g(room.players[0]).it).toBe(room.players[0].me)
  })
})

describe("a turn", () => {
  it("only the It picks 1 to 3 board words, and only they see them", () => {
    const room = written()
    const it = byId(room, g(room.players[0]).it)
    const other = room.players.find(c => c !== it)
    const board = g(it).board.map(w => w.id)
    expect(other.act("lockIn", { ids: [board[0]] }).error).toBe("It's not your turn to pick.")
    expect(it.act("lockIn", { ids: [] }).error).toBe("Pick 1 to 3 words.")
    expect(it.act("lockIn", { ids: board.slice(0, 4) }).error).toBe("Pick 1 to 3 words.")
    expect(it.act("lockIn", { ids: board.slice(0, 2) }).ok).toBe(true)
    expect(g(it).picks).toEqual(board.slice(0, 2))
    for (const c of room.players.filter(c => c !== it)) expect(g(c).picks).toBeUndefined()
    expect(g(it).phase).toBe("countdown")
    room.sim.advance(1_400)
    expect(g(it).phase).toBe("countdown")
    room.sim.advance(100)
    expect(g(it).phase).toBe("sounds")
    room.sim.advance(3_900)
    expect(g(it).phase).toBe("sounds")
    room.sim.advance(100)
    expect(g(it).phase).toBe("guessing")
  })

  it("the Time to make sounds setting gives 4, 7 or 10 seconds", () => {
    const room = written(2, 2, { soundTime: 10 })
    const it = byId(room, g(room.players[0]).it)
    expect(g(it).soundS).toBe(10)
    it.act("lockIn", { ids: [g(it).board[0].id] })
    room.sim.advance(1_500)
    expect(g(it).phase).toBe("sounds")
    room.sim.advance(9_900)
    expect(g(it).phase).toBe("sounds")
    room.sim.advance(100)
    expect(g(it).phase).toBe("guessing")
  })

  it("the side shares one guess of up to 3; the It and the other side can't touch it", () => {
    const room = written()
    const it = byId(room, g(room.players[0]).it)
    const board = g(it).board.map(w => w.id)
    it.act("lockIn", { ids: [board[0]] })
    room.sim.advance(7_000)
    const mate = room.players.find(c => c !== it && sideOf(c) === sideOf(it))
    const foe = room.players.find(c => sideOf(c) !== sideOf(it))
    expect(it.act("select", { id: board[0] }).error).toBe("Your side is guessing.")
    expect(foe.act("select", { id: board[0] }).error).toBe("It's not your side's turn.")
    expect(mate.act("submitGuess").error).toBe("Pick at least 1 word.")
    for (const id of board.slice(0, 3)) mate.act("select", { id })
    expect(mate.act("select", { id: board[3] }).error).toBe("Up to 3 words. Tap one to take it back.")
    expect(g(foe).guess).toEqual(board.slice(0, 3))
    expect(g(foe).board[0].by).toBe(mate.me)
    mate.act("select", { id: board[2] })
    expect(g(foe).guess).toEqual(board.slice(0, 2))
  })

  it("scores by value: found words leave, survivors gain a point, the gaps refill", () => {
    const room = written()
    const team = g(room.players[0]).turn
    const board = g(room.players[0]).board.map(w => w.id)
    // It picks words 0 and 1; the side finds 0, misses 1, wrongly picks 2.
    const it = byId(room, g(room.players[0]).it)
    it.act("lockIn", { ids: [board[0], board[1]] })
    room.sim.advance(7_000)
    const mate = room.players.find(c => c !== it && sideOf(c) === sideOf(it))
    mate.act("select", { id: board[0] })
    mate.act("select", { id: board[2] })
    mate.act("submitGuess")
    const v = g(room.players[0])
    expect(v.phase).toBe("results")
    expect(v.last.total).toBe(1 - 1 - 1)
    // The missed word is still on the board: no phone learns which it was.
    const missedText = state(room).words[board[1]].text
    for (const c of room.players) {
      expect(g(c).last.missed).toEqual([{ value: 1 }])
      expect(JSON.stringify(g(c).last)).not.toContain(missedText)
    }
    expect(v.scores[team]).toBe(-1)
    expect(v.board.map(w => w.id)).not.toContain(board[0])
    expect(v.board.find(w => w.id === board[1]).value).toBe(2)
    expect(v.board[0].value).toBe(1)
    expect(state(room).words[board[0]].scoredBy).toEqual([mate.me])
    // Results close at half the players.
    room.players[0].act("ready")
    expect(g(room.players[0]).phase).toBe("results")
    room.players[1].act("ready")
    expect(g(room.players[0]).phase).toBe("board")
    expect(g(room.players[0]).turn).not.toBe(team)
  })

  it("sides alternate and each side's It rotates", () => {
    const room = written(3, 2, { firstTeam: "boys" })
    const its = []
    for (let i = 0; i < 6; i++) {
      its.push(g(room.players[0]).it)
      turn(room)
      readAll(room)
      if (g(room.players[0]).phase === "topup") for (const c of room.players) c.act("submitTopup", { words: words(c, 3).map(w => `${w} ${i}`) })
    }
    const [b1, b2, b3, g1, g2] = room.players.map(c => c.me)
    expect(its).toEqual([b1, g1, b2, g2, b3, g1])
  })

  it("values stop at 9", () => {
    const room = written()
    const keep = g(room.players[0]).board[8].id
    for (let i = 0; i < 12; i++) {
      turn(room)
      readAll(room)
      if (g(room.players[0]).phase === "topup") for (const c of room.players) c.act("submitTopup", { words: words(c, 3).map(w => `${w} t${i}`) })
      if (room.players[0].view.phase !== "playing") break
    }
    expect(g(room.players[0]).board.find(w => w.id === keep).value).toBe(9)
  })
})

describe("top-up and winning", () => {
  it("a low pool asks everyone for 3 more words before the next turn", () => {
    const room = written()
    for (let i = 0; i < 9 && g(room.players[0]).phase !== "topup"; i++) {
      turn(room)
      readAll(room)
    }
    expect(g(room.players[0]).phase).toBe("topup")
    expect(g(room.players[0]).poolLeft).toBeLessThan(3)
    for (const c of room.players.slice(0, 3)) c.act("submitTopup", { words: words(c, 3).map(w => `${w}!`) })
    expect(g(room.players[0]).phase).toBe("topup")
    room.players[3].act("submitTopup", { words: words(room.players[3], 3).map(w => `${w}!`) })
    expect(g(room.players[0]).phase).toBe("board")
    expect(g(room.players[0]).board.filter(Boolean).length).toBe(9)
  })

  it("the first side to the target wins, and the end screen lists every word", () => {
    const room = written(2, 2, { winScore: 10, firstTeam: "girls" })
    // Girls find their 3 most valuable words every turn; Boys miss.
    for (let i = 0; i < 40 && room.players[0].view.phase === "playing"; i++) {
      const v = g(room.players[0])
      if (v.phase === "topup") { for (const c of room.players) c.act("submitTopup", { words: words(c, 3).map(w => `${w} ${i}`) }); continue }
      if (v.phase === "results") { readAll(room); continue }
      const it = byId(room, v.it)
      const best = [...v.board].filter(Boolean).sort((a, b) => b.value - a.value).slice(0, 3).map(w => w.id)
      const girls = v.turn === "girls"
      it.act("lockIn", { ids: girls ? best : [best[0]] })
      room.sim.advance(7_000)
      const mate = room.players.find(c => c !== it && sideOf(c) === sideOf(it))
      for (const id of girls ? best : [best[1]]) mate.act("select", { id })
      mate.act("submitGuess")
    }
    const v = room.players[0].view
    expect(v.phase).toBe("ended")
    expect(v.game.winner).toBe("girls")
    expect(v.result.teams.girls).toBeGreaterThanOrEqual(10)
    expect(v.game.words.length).toBeGreaterThanOrEqual(20)
  })
})

describe("leaving", () => {
  it("an It who leaves on their turn is skipped, and the other side goes", () => {
    const room = written(3, 3, { firstTeam: "boys" })
    const it = byId(room, g(room.players[0]).it)
    it.act("lockIn", { ids: [g(it).board[0].id] })
    room.players[1].act("remove", { playerId: it.me })
    const v = g(room.players[1])
    expect(v.phase).toBe("board")
    expect(v.turn).toBe("girls")
    expect(v.scores).toEqual({ boys: 0, girls: 0 })
    expect(room.players[1].view.timers).toEqual({})
  })

  it("the top-up carries on without someone who leaves", () => {
    const room = written(3, 3)
    for (let i = 0; i < 40 && g(room.players[0]).phase !== "topup"; i++) { turn(room); readAll(room) }
    expect(g(room.players[0]).phase).toBe("topup")
    for (const c of room.players.slice(0, 5)) c.act("submitTopup", { words: words(c, 3).map(w => `${w}?`) })
    expect(g(room.players[0]).phase).toBe("topup")
    room.players[0].act("remove", { playerId: room.players[5].me })
    expect(g(room.players[0]).phase).toBe("board")
  })

  it("a side dropping below 2 goes back to the lobby; with 3 it carries on", () => {
    const room = written(3, 2)
    room.players[0].act("remove", { playerId: room.players[2].me })
    expect(room.players[0].view.phase).toBe("playing")
    room.players[0].act("remove", { playerId: room.players[1].me })
    expect(room.players[0].view.phase).toBe("lobby")
  })

  it("someone still writing who leaves doesn't hold up the board", () => {
    const room = start(3, 2)
    for (const c of room.players.slice(0, 4)) c.act("submitWords", { words: words(c) })
    room.players[0].act("remove", { playerId: room.players[4 - 2].me })
    expect(g(room.players[0]).phase).toBe("submit")
    const room2 = start(3, 2)
    for (const c of room2.players.filter((_, i) => i !== 1)) c.act("submitWords", { words: words(c) })
    room2.players[0].act("remove", { playerId: room2.players[1].me })
    expect(g(room2.players[0]).phase).toBe("board")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const room = start(2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 3), { winScore: 10 })
      const { sim, players } = room
      let n = 0
      for (let step = 0; step < 800 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const v = g(c)
        if (!v) break
        const ids = v.board.filter(Boolean).map(w => w.id)
        const action = pick(["submitWords", "lockIn", "select", "select", "submitGuess", "ready", "submitTopup", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.02) continue
        const args = {
          submitWords: { words: Array.from({ length: 5 }, () => `w${++n}`) },
          submitTopup: { words: Array.from({ length: 3 }, () => `t${++n}`) },
          lockIn: { ids: ids.slice(0, 1 + Math.floor(rng() * 3)) },
          select: { id: pick(ids) },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 9_000))
        expect(sim.errors).toEqual([])
        const live = players.find(p => p.view?.me)?.view ?? players[0].view
        if (live.phase !== "playing") break
        expect(["submit", "board", "countdown", "sounds", "guessing", "results", "topup"]).toContain(live.game.phase)
        expect(live.game.guess.length).toBeLessThanOrEqual(3)
        if (live.game.phase === "board") expect(live.game.it).toBeTruthy()
        for (const w of live.game.board) if (w) expect(w.value).toBeLessThanOrEqual(9)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start()
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (const c of room.players) twice(c, "submitWords", { words: words(c) })
      const it = byId(room, g(room.players[0]).it)
      const board = g(it).board.map(w => w.id)
      twice(it, "lockIn", { ids: [board[0]] })
      room.sim.advance(7_000)
      const mate = room.players.find(c => c !== it && sideOf(c) === sideOf(it))
      mate.act("select", { id: board[0] })
      twice(mate, "submitGuess")
      for (const c of room.players) twice(c, "ready")
      const st = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
