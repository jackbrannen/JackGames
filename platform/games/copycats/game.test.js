import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { ANSWER_GRACE_MS } from "./game.js"

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)

function start(n = 4, settings = {}) {
  const room = joinedRoom("copycats", n)
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

function writeAll(players) {
  players.forEach((c, i) => expect(c.act("submitQuestion", { text: `Question ${i + 1}?` }).ok).toBe(true))
}

const targetOf = players => byId(players, g(players[0]).target)
const fakersOf = players => players.filter(c => c.me !== g(players[0]).target)
const groupId = (c, text) => g(c).groups.find(gr => gr.text.toLowerCase() === text.toLowerCase()).id

// The target answers `real`, the fakers `fakes` in order.
function answerAll(players, real, fakes) {
  expect(targetOf(players).act("submitAnswer", { text: real }).ok).toBe(true)
  fakersOf(players).forEach((c, i) => expect(c.act("submitAnswer", { text: fakes[i] }).ok).toBe(true))
}

describe("writing", () => {
  it("needs 4 players, and gives everyone one person to ask round a ring", () => {
    expect(joinedRoom("copycats", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
    const { players } = start(5)
    const targets = players.map(c => g(c).myTarget)
    expect(new Set(targets).size).toBe(5)
    for (const c of players) expect(g(c).myTarget).not.toBe(c.me)
    players[0].act("submitQuestion", { text: "Secret Q?" })
    expect(JSON.stringify(players[1].view)).not.toContain("Secret Q?")
    expect(players[0].act("submitQuestion", { text: "Again?" }).error).toBe("Your question is already in.")
    players.slice(1).forEach((c, i) => c.act("submitQuestion", { text: `Q${i}?` }))
    expect(g(players[0]).phase).toBe("answering")
    expect(g(players[0]).total).toBe(5)
    const asker = byId(players, g(players[0]).asker)
    expect(g(asker).question).toBe(asker === players[0] ? "Secret Q?" : asker.core.s.game.questions[asker.me])
  })

  it("with the timer, sends what's in once time's up and 2 are in, skipping rounds with no question", () => {
    const { sim, players } = start(5, { timer: 30 })
    players[0].act("submitQuestion", { text: "One?" })
    sim.advance(30_000 + ANSWER_GRACE_MS)
    expect(g(players[0]).phase).toBe("writing")
    players[1].act("submitQuestion", { text: "Two?" })
    expect(g(players[0]).phase).toBe("answering")
    expect(g(players[0]).total).toBe(2)
  })
})

describe("a round", () => {
  it("the target answers, fakes stay hidden, and the target watches them come in", () => {
    const { players } = start(5)
    writeAll(players)
    const t = targetOf(players)
    const [f0, f1, f2, f3] = fakersOf(players)
    expect(t.act("vote", { choice: "a1" }).error).toBe("That can't be done right now.")
    f0.act("submitAnswer", { text: "Pizza" })
    expect(JSON.stringify(f1.view.game)).not.toContain("Pizza")
    expect(JSON.stringify(t.view.game)).not.toContain("Pizza")
    t.act("submitAnswer", { text: "Tacos" })
    expect(g(t).incoming).toEqual(["Pizza"])
    expect(JSON.stringify(f0.view.game)).not.toContain("Tacos")
    f1.act("submitAnswer", { text: " pizza " })
    expect(g(f1).sameAs).toEqual([f0.me])
    f2.act("submitAnswer", { text: "tacos" })
    expect(g(f2).sameAs).toEqual([])
    expect(g(t).phase).toBe("answering")
    f3.act("submitAnswer", { text: "Soup" })
    expect(g(t).phase).toBe("voting")
    // The fake that matches the real answer is merged into it.
    expect(g(t).groups.map(gr => gr.text).sort()).toEqual(["Pizza", "Soup", "Tacos"])
  })

  it("scores 2 for the real answer, 1 per vote on a fake, a bonus for twin fakes and 2 for matching the real one", () => {
    const { players } = start(6)
    writeAll(players)
    const t = targetOf(players)
    const [f0, f1, f2, f3, f4] = fakersOf(players)
    answerAll(players, "Tacos", ["Pizza", "pizza", "TACOS", "Soup", "Rice"])
    expect(t.act("vote", { choice: groupId(t, "pizza") }).error).toBe("It's your answer they're looking for. Stay quiet!")
    expect(f2.act("vote", { choice: groupId(f2, "tacos") }).error).toBe("You can't vote for your own answer.")
    f0.act("vote", { choice: groupId(f0, "tacos") })   // +2 f0
    f1.act("vote", { choice: groupId(f1, "soup") })    // +1 f3
    f2.act("vote", { choice: groupId(f2, "pizza") })   // +1 f0, +1 f1
    f3.act("vote", { choice: groupId(f3, "pizza") })   // +1 f0, +1 f1
    expect(g(t).groups.find(gr => gr.text === "Pizza").votes).toBe(2)
    expect(g(f0).groups[0].votes).toBeUndefined()
    expect(f0.act("vote", { choice: groupId(f0, "soup") }).error).toBe("Your vote is already in.")
    f4.act("vote", { choice: groupId(f4, "tacos") })   // +2 f4
    expect(g(t).phase).toBe("results")
    const s = g(t).scores
    expect(s[f0.me]).toBe(2 + 2 + 1)  // found it, 2 votes on pizza, twin bonus
    expect(s[f1.me]).toBe(2 + 1)      // 2 votes on pizza, twin bonus
    expect(s[f2.me]).toBe(2)          // matched the real answer
    expect(s[f3.me]).toBe(1)
    expect(s[f4.me]).toBe(2)
    expect(s[t.me]).toBe(0)
    const last = g(t).last
    expect(last.real.voters.sort()).toEqual([f0.me, f4.me].sort())
    expect(last.real.matchers).toEqual([f2.me])
  })

  it("never counts blank, timed-out answers as matches", () => {
    const { sim, players } = start(5, { timer: 30 })
    writeAll(players)
    const t = targetOf(players)
    const [f0, f1] = fakersOf(players)
    t.act("submitAnswer", { text: "Real" })
    f0.act("submitAnswer", { text: "one" })
    f1.act("submitAnswer", { text: "two" })
    sim.advance(30_000 + ANSWER_GRACE_MS)
    expect(g(t).phase).toBe("voting")
    expect(g(t).groups).toHaveLength(3)
    for (const c of fakersOf(players)) c.act("vote", { choice: g(c).groups.find(gr => !gr.mine).id })
    const s = g(t).scores
    const skipped = fakersOf(players).slice(2)
    for (const c of skipped) expect(s[c.me]).toBe(g(t).last.real.voters.includes(c.me) ? 2 : 0)
    expect(g(t).last.skipped.sort()).toEqual(skipped.map(c => c.me).sort())
  })

  it("waits for the target even after time's up", () => {
    const { sim, players } = start(4, { timer: 30 })
    writeAll(players)
    fakersOf(players).forEach((c, i) => c.act("submitAnswer", { text: `f${i}` }))
    sim.advance(60_000)
    expect(g(players[0]).phase).toBe("answering")
    expect(players[0].view.waiting.find(w => !w.done).id).toBe(g(players[0]).target)
    targetOf(players).act("submitAnswer", { text: "real" })
    expect(g(players[0]).phase).toBe("voting")
  })

  it("hides who wrote what in anonymous mode", () => {
    const { players } = start(4, { anonymous: true })
    writeAll(players)
    answerAll(players, "Real", ["a", "A", "real"])
    for (const c of fakersOf(players)) c.act("vote", { choice: g(c).groups.find(gr => !gr.mine).id })
    const last = g(players[0]).last
    expect(last.fakes[0].authors).toEqual([])
    expect(last.fakes[0].bonus).toBe(true)
    expect(last.real.matchers).toEqual([])
    expect(last.real.matchCount).toBe(1)
  })

  it("plays one round per question, moves on at 50%+ ready and ends with likes", () => {
    const { players } = start(4)
    writeAll(players)
    for (let r = 0; r < 4; r++) {
      expect(g(players[0]).ri).toBe(r)
      answerAll(players, "real", ["x", "y", "z"])
      const [f0] = fakersOf(players)
      f0.act("like", { choice: g(f0).groups.find(gr => !gr.mine).id })
      for (const c of fakersOf(players)) c.act("vote", { choice: g(c).groups.find(gr => !gr.mine).id })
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
  it("while writing: whoever asked the leaver asks the leaver's target instead", () => {
    const { players } = start(5)
    const leaver = players[2]
    const theirTarget = g(leaver).myTarget
    const before = players.find(c => g(c).myTarget === leaver.me)
    before.act("submitQuestion", { text: "For the leaver?" })
    players.find(c => c !== leaver && c !== before).act("remove", { playerId: leaver.me })
    expect(g(before).myTarget).toBe(theirTarget)
    expect(g(before).myQuestion).toBeNull()
    for (const c of players) if (c !== leaver && !g(c).myQuestion) c.act("submitQuestion", { text: "Q?" })
    expect(g(players[0]).phase).toBe("answering")
    expect(g(players[0]).total).toBe(4)
  })

  it("while writing, after writing: their question stands and their round is skipped", () => {
    const { players } = start(5)
    const leaver = players[2]
    leaver.act("submitQuestion", { text: "Left behind?" })
    const before = players.find(c => g(c).myTarget === leaver.me)
    players[0 === 2 ? 1 : 0].act("remove", { playerId: leaver.me })
    expect(g(before).myTarget).toBeNull()
    for (const c of players) if (c !== leaver && c !== before && !g(c).myQuestion) c.act("submitQuestion", { text: "Q?" })
    expect(g(players[0]).phase).toBe("answering")
    expect(g(players[0]).total).toBe(4)
  })

  it("skips the round when its target leaves, and a faker's answer and vote", () => {
    const { players } = start(7)
    writeAll(players)
    const t = targetOf(players)
    const rest = players.filter(c => c !== t)
    rest[0].act("remove", { playerId: t.me })
    expect(g(rest[0]).ri).toBe(0)
    expect(g(rest[0]).total).toBe(6)
    expect(g(rest[0]).target).not.toBe(t.me)
    const t2 = targetOf(rest)
    const fakers = rest.filter(c => c !== t2)
    t2.act("submitAnswer", { text: "real" })
    fakers.slice(0, 4).forEach((c, i) => c.act("submitAnswer", { text: `f${i}` }))
    t2.act("remove", { playerId: fakers[4].me })
    expect(g(t2).phase).toBe("voting")
    fakers.slice(0, 3).forEach(c => c.act("vote", { choice: g(c).groups.find(gr => !gr.mine).id }))
    t2.act("remove", { playerId: fakers[3].me })
    expect(g(t2).phase).toBe("results")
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
      const { sim, players } = start(4 + Math.floor(rng() * 4), { timer: pick([0, 30]) })
      for (let step = 0; step < 500 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const ids = (g(c).groups ?? []).map(gr => gr.id)
        const action = pick(["submitQuestion", "submitAnswer", "submitAnswer", "vote", "like", "ready", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.05) continue
        const args = {
          submitQuestion: { text: pick(["q?", ""]) },
          submitAnswer: { text: pick(["same", "Same", "other", ""]) },
          vote: { choice: pick([...ids, "bogus"]) },
          like: { choice: pick([...ids, "bogus"]) },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 40_000))
        expect(sim.errors).toEqual([])
        const v = players.find(p => p.view.me)?.view ?? players[0].view
        if (v.phase !== "playing") break
        expect(["writing", "answering", "voting", "results"]).toContain(v.game.phase)
        if (v.game.phase !== "writing" && !v.pause) expect(v.waiting.length + (v.gate ? 1 : 0)).toBeGreaterThan(0)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach((c, i) => twice(c, "submitQuestion", { text: `Q${i}?` }))
      for (let r = 0; r < 2; r++) {
        twice(targetOf(players), "submitAnswer", { text: "real" })
        fakersOf(players).forEach((c, i) => twice(c, "submitAnswer", { text: `t${i}` }))
        for (const c of fakersOf(players)) twice(c, "vote", { choice: g(c).groups.find(gr => !gr.mine).id })
        for (const c of players) twice(c, "ready")
      }
      const st = JSON.parse(JSON.stringify(players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
