import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { DRAW_GRACE_MS } from "./game.js"

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)
const IMG = "data:image/jpeg;base64,/9j/AAAA"

function start(n = 4, settings = {}) {
  const room = joinedRoom("drawful", n)
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

const drawAll = players => players.forEach(c => expect(c.act("submitDrawing", { image: IMG }).ok).toBe(true))
const artistOf = players => byId(players, g(players[0]).artist)
const guessersOf = players => players.filter(c => c.me !== g(players[0]).artist)
const promptOf = (players, c) => c.core.s.game.prompts[c.me]
const groupId = (c, text) => g(c).groups.find(gr => gr.text.toLowerCase() === text.toLowerCase()).id

function fakeAll(players, fakes) {
  guessersOf(players).forEach((c, i) => expect(c.act("submitAnswer", { text: fakes[i] }).ok).toBe(true))
}

describe("drawing", () => {
  it("needs 4 players and deals everyone a prompt only they can see", () => {
    expect(joinedRoom("drawful", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
    const { players } = start(5)
    const prompts = players.map(c => g(c).myPrompt)
    expect(new Set(prompts).size).toBe(5)
    for (const c of players) {
      for (const other of players) if (other !== c) expect(JSON.stringify(other.view)).not.toContain(`"${g(c).myPrompt}"`)
      expect(g(c).myPrompt).not.toContain("[Player]")
    }
  })

  it("stores drawings beside the state, refuses a second one and bad images", () => {
    const { sim, players } = start(4)
    expect(players[0].act("submitDrawing", { image: "javascript:alert(1)" }).error).toBe("That drawing couldn't be sent. Try again.")
    expect(players[0].act("submitDrawing", { image: IMG }).ok).toBe(true)
    expect(players[0].act("submitDrawing", { image: IMG }).error).toBe("Your drawing is already in.")
    const id = players[0].core.s.game.drawings[players[0].me]
    expect(sim.images.get(id)).toBe(IMG)
    expect(JSON.stringify(players[0].core.s)).not.toContain(IMG)
    players.slice(1).forEach(c => c.act("submitDrawing", { image: IMG }))
    expect(g(players[0]).phase).toBe("guessing")
    expect(g(players[0]).total).toBe(4)
  })

  it("with the timer, skips whoever's drawing never arrived", () => {
    const { sim, players } = start(5, { drawSeconds: 60 })
    players.slice(0, 3).forEach(c => c.act("submitDrawing", { image: IMG }))
    sim.advance(60_000)
    expect(g(players[0]).phase).toBe("drawing")
    sim.advance(DRAW_GRACE_MS)
    expect(g(players[0]).phase).toBe("guessing")
    expect(g(players[0]).total).toBe(3)
  })

  it("pauses the drawing timer", () => {
    const { sim, players } = start(4, { drawSeconds: 60 })
    sim.advance(30_000)
    players[1].act("pause")
    sim.advance(120_000)
    expect(g(players[0]).phase).toBe("drawing")
    players[2].act("resume")
    sim.advance(30_000 + DRAW_GRACE_MS)
    expect(players[0].view.phase).toBe("ended")
  })
})

describe("a drawing", () => {
  it("hides the fakes, mixes the real title in at random and keeps the artist out of the vote", () => {
    const { players } = start(5)
    drawAll(players)
    const a = artistOf(players)
    expect(a.act("submitAnswer", { text: "Mine" }).error).toBe("It's your drawing. Watch the fakes come in.")
    const [f0, f1, f2, f3] = guessersOf(players)
    f0.act("submitAnswer", { text: "a cat" })
    expect(JSON.stringify(f1.view.game)).not.toContain("A cat")
    expect(g(a).answered).toEqual([f0.me])
    f1.act("submitAnswer", { text: "A CAT" })
    expect(g(f1).sameAs).toEqual([f0.me])
    f2.act("submitAnswer", { text: promptOf(players, a).toUpperCase() })
    f3.act("submitAnswer", { text: "A dog" })
    expect(g(a).phase).toBe("voting")
    expect(g(a).groups).toHaveLength(3)
    expect(JSON.stringify(g(a).groups)).not.toContain("real")
    expect(a.act("vote", { choice: g(a).groups[0].id }).error).toBe("It's your drawing. Watch everyone vote.")
  })

  it("puts the real title first only about as often as chance", () => {
    let first = 0
    for (let seed = 1; seed <= 40; seed++) {
      const { players } = start(4, {})
      players[0].core.s.rng = seed * 7919
      drawAll(players)
      fakeAll(players, ["x", "y", "z"])
      if (g(players[0]).groups[0].text === promptOf(players, artistOf(players))) first++
    }
    expect(first).toBeLessThan(25)
  })

  it("scores the real title for its finders and the artist, fake votes, twins and matching the real title", () => {
    const { players } = start(6)
    drawAll(players)
    const a = artistOf(players)
    const real = promptOf(players, a)
    const [f0, f1, f2, f3, f4] = guessersOf(players)
    fakeAll(players, ["Pizza", "pizza", real, "Soup", "Rice"])
    expect(f2.act("vote", { choice: groupId(f2, real) }).error).toBe("You can't vote for your own answer.")
    f0.act("vote", { choice: groupId(f0, real) })     // +1 f0, +1 artist
    f1.act("vote", { choice: groupId(f1, "soup") })   // +1 f3
    f2.act("vote", { choice: groupId(f2, "pizza") })  // +1 f0, +1 f1
    f3.act("vote", { choice: groupId(f3, "pizza") })  // +1 f0, +1 f1
    f4.act("vote", { choice: groupId(f4, real) })     // +1 f4, +1 artist
    expect(g(a).phase).toBe("results")
    const s = g(a).scores
    expect(s[f0.me]).toBe(1 + 2 + 1)  // found it, 2 votes on pizza, twin bonus
    expect(s[f1.me]).toBe(2 + 1)
    expect(s[f2.me]).toBe(1)          // wrote the real title
    expect(s[f3.me]).toBe(1)
    expect(s[f4.me]).toBe(1)
    expect(s[a.me]).toBe(3)           // two finders and one match
    const last = g(a).last
    expect(last.real.text).toBe(real)
    expect(last.real.voters.sort()).toEqual([f0.me, f4.me].sort())
    expect(last.real.matchers).toEqual([f2.me])
  })

  it("judges every drawing, moves on at 50%+ ready and ends with likes", () => {
    const { players } = start(4)
    drawAll(players)
    for (let r = 0; r < 4; r++) {
      expect(g(players[0]).di).toBe(r)
      fakeAll(players, ["x", "y", "z"])
      const [f0] = guessersOf(players)
      f0.act("like", { choice: g(f0).groups.find(gr => !gr.mine).id })
      for (const c of guessersOf(players)) c.act("vote", { choice: g(c).groups.find(gr => !gr.mine).id })
      expect(g(players[0]).phase).toBe("results")
      players[0].act("ready")
      expect(g(players[0]).phase).toBe("results")
      players[1].act("ready")
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.players).toHaveLength(4)
    expect(v.result.players.reduce((n, p) => n + p.likes, 0)).toBe(4)
  })
})

describe("leaving", () => {
  it("while drawing: their drawing is skipped", () => {
    const { players } = start(5)
    players.slice(0, 4).forEach(c => c.act("submitDrawing", { image: IMG }))
    players[0].act("remove", { playerId: players[4].me })
    expect(g(players[0]).phase).toBe("guessing")
    expect(g(players[0]).total).toBe(4)
  })

  it("skips the drawing when its artist leaves, and a guesser's fake and vote", () => {
    const { players } = start(7)
    drawAll(players)
    const a = artistOf(players)
    const rest = players.filter(c => c !== a)
    rest[0].act("remove", { playerId: a.me })
    expect(g(rest[0]).total).toBe(6)
    expect(g(rest[0]).artist).not.toBe(a.me)
    const obs = artistOf(rest)
    const guessers = guessersOf(rest)
    guessers.slice(0, 4).forEach((c, i) => c.act("submitAnswer", { text: `f${i}` }))
    obs.act("remove", { playerId: guessers[4].me })
    expect(g(obs).phase).toBe("voting")
    guessers.slice(0, 3).forEach(c => c.act("vote", { choice: g(c).groups.find(gr => !gr.mine).id }))
    obs.act("remove", { playerId: guessers[3].me })
    expect(g(obs).phase).toBe("results")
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
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(4 + Math.floor(rng() * 4), { drawSeconds: pick([0, 60]) })
      for (let step = 0; step < 500 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const ids = (g(c)?.groups ?? []).map(gr => gr.id)
        const action = pick(["submitDrawing", "submitAnswer", "submitAnswer", "vote", "like", "ready", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.05) continue
        const args = {
          submitDrawing: { image: pick([IMG, "nope"]) },
          submitAnswer: { text: pick(["same", "Same", "other", ""]) },
          vote: { choice: pick([...ids, "bogus"]) },
          like: { choice: pick([...ids, "bogus"]) },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 70_000))
        expect(sim.errors).toEqual([])
        const v = players.find(p => p.view.me)?.view ?? players[0].view
        if (v.phase !== "playing") break
        expect(["drawing", "guessing", "voting", "results"]).toContain(v.game.phase)
        if (!v.pause) expect(v.waiting.length + (v.gate ? 1 : 0)).toBeGreaterThan(0)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach(c => twice(c, "submitDrawing", { image: IMG }))
      for (let r = 0; r < 2; r++) {
        guessersOf(players).forEach((c, i) => twice(c, "submitAnswer", { text: `t${i}` }))
        for (const c of guessersOf(players)) twice(c, "vote", { choice: g(c).groups.find(gr => !gr.mine).id })
        for (const c of players) twice(c, "ready")
      }
      const st = JSON.parse(JSON.stringify(players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
