import { describe, it, expect } from "vitest"
import { seatedRoom, Sim, profile } from "../../tests/harness.js"
import { generateCards, buildMatchups, roundCount } from "./game.js"

function rngFrom(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)
const here = players => players.filter(c => c.connId)

// Plays one round to the end, `winnerSide` winning. Returns the winner's team.
function playRound(sim, players, winnerSide = "boys") {
  const any = here(players)[0]
  const { boy, girl } = g(any).matchups[g(any).round - 1]
  expect(g(any).phase).toBe("ready")
  expect(byId(players, boy).act("raceReady").ok).toBe(true)
  expect(byId(players, girl).act("raceReady").ok).toBe(true)
  expect(g(any).phase).toBe("countdown")
  sim.advance(3000)
  expect(g(any).phase).toBe("cards")
  const judge = here(players).find(c => c.me !== boy && c.me !== girl) ?? any
  expect(judge.act("proposeWinner", { winner: winnerSide === "boys" ? boy : girl }).ok).toBe(true)
  expect(g(any).phase).toBe("confirm")
  for (const c of here(players)) {
    if (any.view.phase !== "playing" || g(any).phase !== "confirm") break
    c.act("ready")
  }
}

describe("cards", () => {
  it("deals 3 to 6 cards, at most one reverse, and at least one card that counts", () => {
    const rng = rngFrom(42)
    for (let i = 0; i < 5000; i++) {
      const round = 1 + (i % 12)
      const cards = generateCards(rng, 30, round)
      expect(cards.length).toBeGreaterThanOrEqual(3)
      expect(cards.length).toBeLessThanOrEqual(6)
      const reverse = cards.filter(c => c.type === "reverse").length
      expect(reverse).toBeLessThanOrEqual(1)
      const counting = cards.filter(c => c.type === "letter" && c.red === (reverse === 1))
      expect(counting.length).toBeGreaterThan(0)
    }
  })

  it("builds a schedule where the bigger side plays once, or twice with 6 or fewer", () => {
    const rng = rngFrom(1)
    const four = buildMatchups(rng, ["b1", "b2"], ["g1", "g2"])
    expect(four).toHaveLength(roundCount(2, 2))
    expect(four).toHaveLength(4)
    const seven = buildMatchups(rng, ["b1", "b2", "b3", "b4"], ["g1", "g2", "g3"])
    expect(seven).toHaveLength(4)
    for (const id of ["b1", "b2", "b3", "b4"]) expect(seven.filter(m => m.boy === id)).toHaveLength(1)
  })
})

describe("scripted games", () => {
  for (const [boys, girls] of [[2, 2], [3, 3], [6, 6], [5, 2]]) {
    it(`plays a full game with ${boys} boys and ${girls} girls`, () => {
      const { sim, players } = seatedRoom(boys, girls)
      expect(players[0].act("start").ok).toBe(true)
      const rounds = g(players[0]).matchups.length
      expect(rounds).toBe(roundCount(boys, girls))
      let boysWins = 0
      for (let r = 0; r < rounds; r++) {
        const side = r % 3 === 0 ? "girls" : "boys"
        if (side === "boys") boysWins++
        playRound(sim, players, side)
      }
      const v = players[0].view
      expect(v.phase).toBe("ended")
      expect(v.result.teams).toEqual({ boys: boysWins, girls: rounds - boysWins })
      expect(sim.errors).toEqual([])
    })
  }
})

describe("rules", () => {
  it("won't start below 4 players or 2 per side", () => {
    const { players } = seatedRoom(3, 1)
    const r = players[0].act("start")
    expect(r.ok).toBe(false)
    expect(r.error).toBe("Girls need 1 more to start.")
  })

  it("only the two players can tap Ready, and only the other one can answer New Letters", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const { boy, girl } = g(players[0]).matchups[0]
    const watcher = players.find(c => c.me !== boy && c.me !== girl)
    expect(watcher.act("raceReady").ok).toBe(false)
    byId(players, boy).act("raceReady")
    byId(players, girl).act("raceReady")
    sim.advance(3000)
    expect(byId(players, boy).act("requestNewLetters").ok).toBe(true)
    expect(byId(players, boy).act("answerNewLetters", { accept: true }).ok).toBe(false)
    expect(watcher.act("answerNewLetters", { accept: true }).ok).toBe(false)
    const before = JSON.stringify(g(players[0]).cards)
    expect(byId(players, girl).act("answerNewLetters", { accept: true }).ok).toBe(true)
    expect(g(players[0]).phase).toBe("countdown")
    expect(g(players[0]).redeal).toBe(true)
    sim.advance(3000)
    expect(g(players[0]).phase).toBe("cards")
    expect(JSON.stringify(g(players[0]).cards)).not.toBe(before)
  })

  it("needs 50%+ of the players who are here to confirm a winner, and No is counted the same way", () => {
    const { sim, players } = seatedRoom(3, 3)
    players[0].act("start")
    const { boy, girl } = g(players[0]).matchups[0]
    byId(players, boy).act("raceReady")
    byId(players, girl).act("raceReady")
    sim.advance(3000)
    const others = players.filter(c => c.me !== boy)
    others[0].act("proposeWinner", { winner: boy })
    others[1].act("decline")
    others[2].act("decline")
    expect(g(players[0]).phase).toBe("confirm")
    expect(players[0].view.gate).toMatchObject({ done: 1, declined: 2, needed: 3 })
    others[3].act("decline")
    expect(g(players[0]).phase).toBe("cards")
    expect(g(players[0]).scores.boys).toBe(0)
    others[0].act("proposeWinner", { winner: boy })
    others[1].act("ready")
    expect(g(players[0]).phase).toBe("confirm")
    expect(players[0].view.gate).toMatchObject({ done: 2, needed: 3 })
    others[2].act("ready")
    expect(g(players[0]).round).toBe(2)
    expect(g(players[0]).scores.boys).toBe(1)
  })

  it("lets anyone fix the scores during and after the game, never below 0", () => {
    const { players } = seatedRoom(2, 2)
    players[0].act("start")
    expect(players[1].act("adjustScore", { team: "girls", delta: -1 }).ok).toBe(true)
    expect(g(players[0]).scores.girls).toBe(0)
    players[1].act("adjustScore", { team: "girls", delta: 1 })
    expect(g(players[0]).scores.girls).toBe(1)
  })
})

describe("fuzz", () => {
  const ACTIONS = ["raceReady", "ready", "requestNewLetters", "answerNewLetters", "proposeWinner", "decline", "adjustScore", "pause", "resume"]
  for (let seed = 1; seed <= 40; seed++) {
    it(`random play, seed ${seed}`, () => {
      const rng = rngFrom(seed)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const boys = 2 + Math.floor(rng() * 4)
      const girls = 2 + Math.floor(rng() * 4)
      const { sim, players } = seatedRoom(boys, girls, { seed })
      players[0].act("start")
      let lastScores = { boys: 0, girls: 0 }
      for (let step = 0; step < 400 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(ACTIONS)
        const game = g(players[0])
        const m = game.matchups[game.round - 1]
        const args = {
          answerNewLetters: { accept: rng() < 0.5 },
          proposeWinner: { winner: rng() < 0.5 ? m?.boy : m?.girl },
          adjustScore: { team: rng() < 0.5 ? "boys" : "girls", delta: rng() < 0.5 ? 1 : -1 },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.2) sim.advance(Math.floor(rng() * 4000))
        const v = players[0].view
        expect(sim.errors).toEqual([])
        if (v.phase !== "playing") break
        expect(["ready", "countdown", "cards", "confirm"]).toContain(v.game.phase)
        if (action !== "adjustScore") {
          expect(v.game.scores.boys).toBeGreaterThanOrEqual(lastScores.boys)
          expect(v.game.scores.girls).toBeGreaterThanOrEqual(lastScores.girls)
        }
        lastScores = { ...v.game.scores }
      }
    })
  }
})

describe("duplicates", () => {
  it("sending every action twice gives the same game as sending it once", () => {
    function run(times) {
      const { sim, players } = seatedRoom(3, 2, { seed: 5 })
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      twice(players[0], "start")
      for (let r = 0; r < 3; r++) {
        const game = g(players[0])
        const { boy, girl } = game.matchups[game.round - 1]
        twice(byId(players, boy), "raceReady")
        twice(byId(players, girl), "raceReady")
        sim.advance(3000)
        const judge = players.find(c => c.me !== boy && c.me !== girl)
        twice(judge, "proposeWinner", { winner: boy })
        for (const c of players) twice(c, "ready")
      }
      const s = JSON.parse(JSON.stringify(players[0].core.s))
      delete s.seq
      return s
    }
    expect(run(2)).toEqual(run(1))
  })
})

describe("leaving and stepping away", () => {
  // Plays every legal move from any state until the game ends or returns to
  // the lobby. Fails if nothing can move it (a stuck game).
  function drive(sim, players) {
    for (let step = 0; step < 200; step++) {
      const v = here(players)[0]?.view
      if (!v || v.phase !== "playing") return v?.phase
      if (v.stuck.length) {
        // What a real room does: open the vote and carry on without them.
        const voters = here(players)
        voters[0].act("openVote", { kind: "stuck" })
        const choice = voters[0].view.vote.choices.includes("continue") ? "continue" : "lobby"
        for (const c of voters) if (c.view.vote) c.act("castVote", { choice })
        continue
      }
      if (v.pause) { here(players)[0].act("resume"); continue }
      const game = v.game
      const { boy, girl } = game.matchups[game.round - 1]
      if (game.phase === "ready") for (const id of [boy, girl]) byId(players, id)?.act("raceReady")
      else if (game.phase === "countdown") sim.advance(3000)
      else if (game.phase === "cards") here(players)[0].act("proposeWinner", { winner: boy })
      else if (game.phase === "confirm") for (const c of here(players)) c.act("ready")
    }
    throw new Error("game never finished")
  }

  function toPhase(sim, players, target) {
    for (let i = 0; i < 20; i++) {
      const game = g(players[0])
      if (game.phase === target) return
      const { boy, girl } = game.matchups[game.round - 1]
      if (game.phase === "ready") for (const id of [boy, girl]) byId(players, id).act("raceReady")
      else if (game.phase === "countdown") sim.advance(3000)
      else if (game.phase === "cards") players.find(c => c.me !== boy).act("proposeWinner", { winner: boy })
    }
  }

  for (const phase of ["ready", "countdown", "cards", "confirm"]) {
    for (const who of ["boy", "girl", "watcher"]) {
      it(`a ${who} leaving during ${phase} never leaves the game stuck`, () => {
        const { sim, players } = seatedRoom(3, 3)
        players[0].act("start")
        toPhase(sim, players, phase)
        const { boy, girl } = g(players[0]).matchups[g(players[0]).round - 1]
        const id = who === "boy" ? boy : who === "girl" ? girl : players.find(c => c.me !== boy && c.me !== girl).me
        const leaver = byId(players, id)
        const remover = players.find(c => c !== leaver)
        expect(remover.act("remove", { playerId: id }).ok).toBe(true)
        expect(leaver.me).toBe(null)
        const end = drive(sim, players.filter(c => c !== leaver))
        expect(["ended", "lobby"]).toContain(end)
        expect(sim.errors).toEqual([])
      })

      it(`a ${who} stepping away during ${phase} shows the Options bar, and a vote can continue`, () => {
        const { sim, players } = seatedRoom(3, 3)
        players[0].act("start")
        toPhase(sim, players, phase)
        const { boy, girl } = g(players[0]).matchups[g(players[0]).round - 1]
        const id = who === "boy" ? boy : who === "girl" ? girl : players.find(c => c.me !== boy && c.me !== girl).me
        const leaver = byId(players, id)
        leaver.disconnect()
        sim.advance(16_000)
        const rest = players.filter(c => c !== leaver)
        const v = rest[0].view
        expect(v.players.find(p => p.id === id).presence).toBe("away")
        if (v.phase === "playing" && v.stuck.length) {
          expect(v.stuck).toEqual([id])
          rest[0].act("openVote", { kind: "stuck" })
          expect(rest[0].view.vote.choices).toContain("continue")
          for (const c of rest) if (rest[0].view.vote) c.act("castVote", { choice: "continue" })
          expect(rest[0].view.players.find(p => p.id === id).presence).toBe("left")
        }
        const end = drive(sim, rest)
        expect(["ended", "lobby"]).toContain(end)
        expect(sim.errors).toEqual([])
      })
    }
  }

  it("goes back to the lobby when a side would be left empty", () => {
    const sim = new Sim()
    const ps = ["B1", "B2", "G1", "G2"].map(n => sim.client(profile(n)).connect())
    ps.forEach((c, i) => c.join(i < 2 ? "boys" : "girls"))
    ps[0].act("start")
    ps[0].act("remove", { playerId: ps[2].me })
    expect(ps[0].view.phase).toBe("playing")
    ps[0].act("remove", { playerId: ps[3].me })
    expect(ps[0].view.phase).toBe("lobby")
    expect(ps[0].view.notice).toMatch(/can't continue without them/)
    expect(ps[0].view.players.map(p => p.name)).toEqual(["B1", "B2"])
  })
})
