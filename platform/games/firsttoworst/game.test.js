import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { INTRO_MS, wordPoints } from "./game.js"

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)

function start(n = 4, settings = {}) {
  const room = joinedRoom("firsttoworst", n)
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

const fiveFor = i => [1, 2, 3, 4, 5].map(k => `p${i}w${k}`)
function writeAll(players) {
  players.forEach((c, i) => expect(c.act("submitWords", { words: fiveFor(i) }).ok).toBe(true))
}
// Everyone ranks in the order they were dealt.
function rankAll(players) {
  for (const c of players) expect(c.act("lockRanking", { order: g(c).myHand.map(w => w.id) }).ok).toBe(true)
}
const subjectOf = players => byId(players, g(players[0]).subject)
const guessersOf = players => players.filter(c => c.me !== g(players[0]).subject)

function toGuessing(room) {
  writeAll(room.players)
  rankAll(room.players)
  expect(g(room.players[0]).phase).toBe("intro")
  room.sim.advance(INTRO_MS)
  expect(g(room.players[0]).phase).toBe("guessing")
}

describe("writing and dealing", () => {
  it("needs 3 players and checks every word", () => {
    expect(joinedRoom("firsttoworst", 2).players[0].act("start").error).toBe("Need 1 more player to start.")
    const { players } = start(3)
    const [a, b] = players
    expect(a.act("submitWords", { words: ["x", "y", "", "z", "w"] }).error).toBe("Fill in all 5 before submitting.")
    expect(a.act("submitWords", { words: ["x", "X", "y", "z", "w"] }).error).toBe("No duplicates allowed.")
    a.act("submitWords", { words: ["Cats", "b", "c", "d", "e"] })
    expect(b.act("submitWords", { words: ["cats", "f", "g", "h", "i"] }).error).toBe("cats was already submitted. Try something else.")
    const idea = b.act("idea").data.idea
    expect(b.act("submitWords", { words: [idea, "f", "g", "h", "i"] }).error).toBe(`${idea} is a random idea. Come up with something original!`)
    // Only the ideas shown on your own phone count.
    expect(players[2].act("submitWords", { words: [idea, "j", "k", "l", "m"] }).ok).toBe(true)
    expect(JSON.stringify(b.view)).not.toContain("Cats")
  })

  it("deals so everyone holds exactly 5, none their own, and says who each word is for", () => {
    for (const n of [3, 4, 7, 12]) {
      const { players } = start(n)
      for (const c of players) {
        const plan = g(c).myPlan
        expect(plan).toHaveLength(5)
        expect(plan).not.toContain(c.me)
      }
      writeAll(players)
      expect(g(players[0]).phase).toBe("ranking")
      players.forEach((c, i) => {
        const hand = g(c).myHand
        expect(hand).toHaveLength(5)
        for (const w of hand) expect(w.text.startsWith(`p${i}w`)).toBe(false)
      })
      // My hand is private.
      expect(JSON.stringify(players[1].view)).not.toContain(`"${g(players[0]).myHand[0].text}"`)
    }
  })

  it("Random words doesn't tell writers who gets what", () => {
    const { players } = start(4, { distribution: "random" })
    expect(g(players[0]).myPlan).toBeNull()
  })
})

describe("guessing", () => {
  it("scores the shared list: Right for each word in its spot", () => {
    const room = start(4)
    toGuessing(room)
    const { players } = room
    const s = subjectOf(players)
    const [x, y] = guessersOf(players)
    const truth = s.core.s.game.rankings[s.me]
    expect(s.act("move", { word: g(x).guess[0], to: 1 }).error).toBe("Stay quiet! It's your ranking they're guessing.")
    expect(JSON.stringify(x.view)).not.toContain(JSON.stringify(truth))
    // Drag each word into its true spot.
    for (let i = 0; i < truth.length; i++) {
      const at = g(x).guess.indexOf(truth[i])
      expect(y.act("move", { word: truth[i], to: i, at }).ok).toBe(true)
    }
    expect(g(x).guess).toEqual(truth)
    // Drag the top word to the bottom: everything else shifts up, 0 right.
    y.act("move", { word: truth[0], to: 4, at: 0 })
    expect(g(x).guess).toEqual([...truth.slice(1), truth[0]])
    expect(x.act("move", { word: truth[0], to: 0, at: 0 }).error).toBe("Someone else just moved that one.")
    expect(x.act("move", { word: truth[0], to: 5, at: 4 }).error).toBe("That's not a spot on the list.")
    // Back in order, then swap the last two: 3 in place (4 each), 2 one off (3 each).
    y.act("move", { word: truth[0], to: 0, at: 4 })
    y.act("move", { word: truth[4], to: 3, at: 4 })
    for (const c of guessersOf(players)) c.act("setReady", { ready: true })
    expect(g(s).phase).toBe("reveal")
    expect(g(s).points).toBe(18)
    expect(g(s).max).toBe(20)
    expect(g(s).last.points).toBe(18)
    expect(g(s).last.truth.map(w => w.id)).toEqual(truth)
  })

  it("scores 4 down to 0 by how far off each word is", () => {
    const t = ["a", "b", "c", "d", "e"]
    expect(t.map(w => wordPoints(t, ["e", "d", "c", "b", "a"], w))).toEqual([0, 2, 4, 2, 0])
    expect(t.map(w => wordPoints(t, ["b", "c", "d", "e", "a"], w))).toEqual([0, 3, 3, 3, 3])
  })

  it("Classic ends with the total out of 20 a round and a line for its quarter", () => {
    const room = start(4)
    writeAll(room.players)
    rankAll(room.players)
    const { players, sim } = room
    for (let r = 0; r < 4; r++) {
      sim.advance(INTRO_MS)
      const s = subjectOf(players)
      const truth = s.core.s.game.rankings[s.me]
      const [x] = guessersOf(players)
      // Rounds 0 and 1 perfect (20 each), rounds 2 and 3 reversed (8 each).
      const want = r < 2 ? truth : truth.slice().reverse()
      for (let i = 0; i < want.length; i++) x.act("move", { word: want[i], to: i, at: g(x).guess.indexOf(want[i]) })
      for (const c of guessersOf(players)) c.act("setReady", { ready: true })
      players[0].act("ready")
      players[1].act("ready")
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.coop.title).toBe("56 / 80 points")
    expect(v.result.coop.lines[0]).toBe("Solid. You know each other pretty well.")
  })

  it("any change clears everyone's Ready", () => {
    const room = start(4)
    toGuessing(room)
    room.players[0].act("setSetting", { key: "readyShare", value: 1 })
    const [x, y, z] = guessersOf(room.players)
    x.act("setReady", { ready: true })
    y.act("setReady", { ready: true })
    z.act("move", { word: g(z).guess[0], to: 2, at: 0 })
    expect(g(x).ready).toEqual([])
    expect(g(x).lastMove.by).toBe(z.me)
  })

  it("the reveal moves on at 50%+, the game ends after every round, and Play Again keeps the mode", () => {
    const room = start(4, { mode: "wyr" })
    writeAll(room.players)
    rankAll(room.players)
    const { players, sim } = room
    for (let r = 0; r < 4; r++) {
      sim.advance(INTRO_MS)
      const s = subjectOf(players)
      const fav = s.core.s.game.rankings[s.me][0]
      const [x] = guessersOf(players)
      expect(x.act("setReady", { ready: true }).error).toBe("Pick one first.")
      x.act("pick", { word: r % 2 ? fav : g(x).items.find(w => w.id !== fav).id })
      for (const c of guessersOf(players)) c.act("setReady", { ready: true })
      expect(g(s).phase).toBe("reveal")
      players[0].act("ready")
      players[1].act("ready")
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.coop.title).toBe("Right 2 · Wrong 2")
    expect(v.result.coop.lines[0]).toBe("Exactly even: 2 right, 2 wrong.")
    expect(v.game.allWords).toHaveLength(4)
    players[0].act("playAgain")
    const next = sim.rooms.get("NEXTROOM1")
    expect(next.s.settings.mode).toBe("wyr")
  })
})

describe("leaving", () => {
  it("while writing: words meant for them are never dealt", () => {
    const { players } = start(5)
    players.slice(0, 4).forEach((c, i) => c.act("submitWords", { words: fiveFor(i) }))
    players[0].act("remove", { playerId: players[4].me })
    expect(g(players[0]).phase).toBe("ranking")
    const total = players.slice(0, 4).reduce((n, c) => n + g(c).myHand.length, 0)
    expect(total).toBeLessThan(20)
  })

  it("skips the round of a subject who leaves", () => {
    const room = start(5)
    toGuessing(room)
    const s = subjectOf(room.players)
    const rest = room.players.filter(c => c !== s)
    rest[0].act("remove", { playerId: s.me })
    expect(g(rest[0]).phase).toBe("intro")
    expect(g(rest[0]).total).toBe(4)
    expect(g(rest[0]).subject).not.toBe(s.me)
  })

  it("a guesser leaving can complete the Ready", () => {
    const room = start(5)
    toGuessing(room)
    const [a, b, c, d] = guessersOf(room.players)
    a.act("setReady", { ready: true })
    b.act("setReady", { ready: true })
    c.act("setReady", { ready: true })
    a.act("remove", { playerId: d.me })
    expect(g(a).phase).toBe("reveal")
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
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(3 + Math.floor(rng() * 5), { mode: pick(["classic", "wyr"]) })
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const game = g(c)
        if (!game) break
        const ids = (game.items ?? game.myHand ?? []).map(w => w.id)
        const action = pick(["submitWords", "lockRanking", "move", "move", "pick", "setReady", "ready", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.05) continue
        const args = {
          submitWords: { words: pick([[1, 2, 3, 4, 5].map(k => `s${step}w${k}`), ["a", "a", "b", "c", "d"]]) },
          lockRanking: { order: rng() < 0.8 ? ids : ids.slice(1) },
          move: { word: pick([...ids, "bogus"]), to: Math.floor(rng() * 6), at: rng() < 0.5 ? undefined : Math.floor(rng() * 5) },
          pick: { word: pick([...ids, "bogus"]) },
          setReady: { ready: rng() < 0.8 },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.2) sim.advance(Math.floor(rng() * 5000))
        expect(sim.errors).toEqual([])
        const v = players.find(p => p.view.me)?.view ?? players[0].view
        if (v.phase !== "playing") break
        expect(["writing", "ranking", "intro", "guessing", "reveal"]).toContain(v.game.phase)
        expect(v.game.right + v.game.wrong).toBeGreaterThanOrEqual(0)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start(4)
      const { players, sim } = room
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach((c, i) => twice(c, "submitWords", { words: fiveFor(i) }))
      for (const c of players) twice(c, "lockRanking", { order: g(c).myHand.map(w => w.id) })
      for (let r = 0; r < 2; r++) {
        sim.advance(INTRO_MS)
        const [x] = guessersOf(players)
        twice(x, "move", { word: g(x).guess[1], to: 0, at: 1 })
        for (const c of guessersOf(players)) twice(c, "setReady", { ready: true })
        for (const c of players) twice(c, "ready")
      }
      const st = JSON.parse(JSON.stringify(players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
