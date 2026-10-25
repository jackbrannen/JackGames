import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { ANSWER_GRACE_MS } from "./game.js"

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)

function start(n = 4, timer = 0) {
  const room = joinedRoom("gameofwhat", n)
  if (timer) room.players[0].act("setSetting", { key: "timer", value: timer })
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

function writeAll(players) {
  players.forEach((c, i) => expect(c.act("submitQuestion", { text: `Question ${i + 1}?` }).ok).toBe(true))
}

const author = players => byId(players, g(players[0]).question.author)
const nonAuthors = players => players.filter(c => c.me !== g(players[0]).question.author)

// Answers by index into non-authors; returns the voting groups as I see them.
function answerAll(players, texts) {
  nonAuthors(players).forEach((c, i) => expect(c.act("submitAnswer", { text: texts[i] }).ok).toBe(true))
}

function groupId(c, text) {
  return g(c).groups.find(gr => gr.text.toLowerCase() === text.toLowerCase()).id
}

describe("writing", () => {
  it("needs 4 players, starts once everyone has written a question, in a shuffled order", () => {
    expect(joinedRoom("gameofwhat", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
    const { players } = start(4)
    expect(g(players[0]).phase).toBe("writing")
    players[0].act("submitQuestion", { text: "Secret Q?" })
    expect(JSON.stringify(players[1].view)).not.toContain("Secret Q?")
    expect(players[0].act("submitQuestion", { text: "Again?" }).error).toBe("Your question is already in.")
    players.slice(1).forEach((c, i) => c.act("submitQuestion", { text: `Q${i}?` }))
    expect(g(players[0]).phase).toBe("answering")
    expect(g(players[0]).total).toBe(4)
  })
})

describe("a question", () => {
  it("hides answers until voting, merges identical ones, and scores votes plus the match bonus", () => {
    const { players } = start(5)
    writeAll(players)
    const a = author(players)
    const others = nonAuthors(players)
    expect(a.act("submitAnswer", { text: "mine" }).error).toBe("It's your question. Sit back while the others answer.")
    others[0].act("submitAnswer", { text: "Pizza" })
    expect(JSON.stringify(others[1].view.game)).not.toContain("Pizza")
    others[1].act("submitAnswer", { text: " pizza " })
    expect(g(others[1]).sameAs).toEqual([others[0].me])
    others[2].act("submitAnswer", { text: "Tacos" })
    others[3].act("submitAnswer", { text: "Soup" })
    expect(g(a).phase).toBe("voting")
    expect(g(a).groups.map(gr => gr.text).sort()).toEqual(["Pizza", "Soup", "Tacos"])
    expect(JSON.stringify(g(a).groups)).not.toContain(others[0].me)

    expect(others[0].act("vote", { choice: groupId(others[0], "pizza") }).error).toBe("You can't vote for your own answer.")
    a.act("vote", { choice: groupId(a, "pizza") })
    others[0].act("vote", { choice: groupId(others[0], "tacos") })
    others[1].act("vote", { choice: "nota" })
    others[2].act("vote", { choice: groupId(others[2], "pizza") })
    expect(g(a).phase).toBe("voting")
    others[3].act("vote", { choice: groupId(others[3], "pizza") })
    expect(g(a).phase).toBe("results")
    const s = g(a).scores
    expect(s[others[0].me]).toBe(4)  // 3 votes + matched bonus
    expect(s[others[1].me]).toBe(4)
    expect(s[others[2].me]).toBe(1)
    expect(s[others[3].me]).toBe(0)
    expect(s[a.me]).toBe(0)
    expect(g(a).last.nota).toEqual([others[1].me])
  })

  it("lets only the author and real answerers vote, once", () => {
    const { sim, players } = start(5, 30)
    writeAll(players)
    const others = nonAuthors(players)
    others[0].act("submitAnswer", { text: "one" })
    others[1].act("submitAnswer", { text: "two" })
    sim.advance(30_000 + ANSWER_GRACE_MS)
    expect(g(players[0]).phase).toBe("voting")
    expect(others[2].act("vote", { choice: "nota" }).error).toBe("Only the question's author and the players who answered vote.")
    others[0].act("vote", { choice: groupId(others[0], "two") })
    expect(others[0].act("vote", { choice: "nota" }).error).toBe("Your vote is already in.")
  })

  it("after time's up, waits until 2 real answers are in, then skips the rest", () => {
    const { sim, players } = start(5, 30)
    writeAll(players)
    const others = nonAuthors(players)
    others[0].act("submitAnswer", { text: "one" })
    sim.advance(40_000)
    expect(g(players[0]).phase).toBe("answering")
    others[1].act("submitAnswer", { text: "two" })
    expect(g(players[0]).phase).toBe("voting")
    expect(g(players[0]).groups).toHaveLength(2)
  })

  it("moves on when 50%+ of the players here tap Next Question, and ends after the last", () => {
    const { players } = start(4)
    writeAll(players)
    for (let q = 0; q < 4; q++) {
      answerAll(players, ["a", "b", "c"])
      for (const c of players) {
        const opts = g(c).groups.filter(gr => !gr.mine)
        c.act("vote", { choice: opts[0].id })
      }
      expect(g(players[0]).phase).toBe("results")
      players[0].act("ready")
      expect(g(players[0]).phase).toBe("results")
      players[1].act("ready")
      if (q < 3) expect(g(players[0]).qi).toBe(q + 1)
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.players).toHaveLength(4)
    expect(v.result.players.reduce((n, p) => n + p.score, 0)).toBe(16)
  })

  it("counts likes per writer, separately from votes", () => {
    const { players } = start(4)
    writeAll(players)
    answerAll(players, ["x", "y", "z"])
    const [p0, p1] = nonAuthors(players)
    const yId = groupId(p0, "y")
    expect(p1.act("like", { choice: yId }).error).toBe("You can't like your own answer.")
    p0.act("like", { choice: yId })
    author(players).act("like", { choice: yId })
    p0.act("like", { choice: yId })
    p0.act("like", { choice: yId })
    expect(g(p0).groups.find(gr => gr.id === yId).likes).toBe(2)
    for (const c of players) c.act("vote", { choice: "nota" })
    expect(g(p0).likeTotals[p1.me]).toBe(2)
  })
})

describe("leaving", () => {
  it("skips a leaver's answer and vote", () => {
    const { players } = start(5)
    writeAll(players)
    const others = nonAuthors(players)
    others.slice(0, 3).forEach((c, i) => c.act("submitAnswer", { text: `t${i}` }))
    players.find(c => c !== others[3]).act("remove", { playerId: others[3].me })
    expect(g(players[0]).phase).toBe("voting")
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
      const { sim, players } = start(4 + Math.floor(rng() * 4), pick([0, 30]))
      for (let step = 0; step < 400 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const game = g(c)
        const ids = (game.groups ?? []).map(gr => gr.id)
        const action = pick(["submitQuestion", "submitAnswer", "vote", "like", "ready", "pause", "resume"])
        const args = {
          submitQuestion: { text: pick(["q?", ""]) },
          submitAnswer: { text: pick(["same", "Same", "other", ""]) },
          vote: { choice: pick([...ids, "nota", "bogus"]) },
          like: { choice: pick([...ids, "bogus"]) },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 40_000))
        expect(sim.errors).toEqual([])
        const v = players[0].view
        if (v.phase !== "playing") break
        expect(["writing", "answering", "voting", "results"]).toContain(v.game.phase)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach((c, i) => twice(c, "submitQuestion", { text: `Q${i}?` }))
      for (let q = 0; q < 2; q++) {
        nonAuthors(players).forEach((c, i) => twice(c, "submitAnswer", { text: `t${i}` }))
        for (const c of players) twice(c, "vote", { choice: "nota" })
        for (const c of players) twice(c, "ready")
      }
      const st = JSON.parse(JSON.stringify(players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
