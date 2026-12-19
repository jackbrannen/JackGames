import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)
const state = players => players[0].core.s.game
const round = players => state(players).rounds[state(players).ri]

function start(n = 5) {
  const room = joinedRoom("faker", n)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}
const writeAll = players => players.forEach((c, i) => expect(c.act("submitTake", { text: `Take ${i}` }).ok).toBe(true))
const sideAll = (players, side = () => "agree") => players.forEach((c, i) => expect(c.act("side", { side: side(i) }).ok).toBe(true))
// Spots the faker, or, as the faker, taps Okay.
const spot = (c, r) => (c.me === r.faker ? c.act("okay") : c.act("accuse", { target: r.faker }))

describe("writing", () => {
  it("needs 4 players", () => {
    expect(joinedRoom("faker", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
  })

  it("keeps each take private until everyone is in, then starts round 1 without a name", () => {
    const { players } = start(4)
    players[0].act("submitTake", { text: "Pineapple belongs on pizza" })
    expect(g(players[0]).myTake).toBe("Pineapple belongs on pizza")
    expect(JSON.stringify(players[1].view)).not.toContain("Pineapple")
    writeAll(players.slice(1))
    expect(g(players[1]).phase).toBe("voting")
    expect(g(players[1]).round.author).toBeUndefined()
    expect(g(players[1]).total).toBe(4)
  })
})

describe("a round", () => {
  it("picks one faker after everyone votes, who alone argues the other side", () => {
    const { players } = start(5)
    writeAll(players)
    sideAll(players, i => (i < 3 ? "agree" : "disagree"))
    expect(g(players[0]).phase).toBe("arguing")
    const r = round(players)
    for (const c of players) {
      const mine = r.sides[c.me]
      expect(g(c).round.faker).toBe(c.me === r.faker)
      expect(g(c).round.myStance).toBe(c.me === r.faker ? (mine === "agree" ? "disagree" : "agree") : mine)
    }
  })

  it("scores a point for each spotter and one for the faker per player fooled", () => {
    const { players } = start(5)
    writeAll(players)
    sideAll(players)
    const r = round(players)
    const others = players.filter(c => c.me !== r.faker)
    const innocent = others[0].me
    expect(others[0].act("accuse", { target: others[0].me }).error).toBe("Pick someone other than yourself.")
    byId(players, r.faker).act("okay")
    others.forEach((c, i) => c.act("accuse", { target: i < 2 ? r.faker : (c.me === innocent ? others[1].me : innocent) }))
    expect(g(players[0]).phase).toBe("reveal")
    const s = g(players[0]).scores
    expect(s[others[0].me]).toBe(1)
    expect(s[others[1].me]).toBe(1)
    expect(s[others[2].me]).toBe(0)
    expect(s[r.faker]).toBe(2)
    expect(g(players[0]).round.faker).toBe(r.faker)
    expect(g(players[0]).round.author).toBeTruthy()
  })

  it("gives the faker Okay instead of a vote, and nobody else can tell", () => {
    const { players } = start(4)
    writeAll(players)
    sideAll(players)
    const r = round(players)
    const faker = byId(players, r.faker)
    const others = players.filter(c => c !== faker)
    expect(faker.act("accuse", { target: others[0].me }).error).toBe("The faker doesn't vote.")
    expect(others[0].act("okay").error).toBe("Vote for who you think the faker is.")
    const pending = () => others[0].view.waiting.filter(w => !w.done).map(w => w.id)
    expect(pending()).toContain(faker.me)
    others.forEach(c => c.act("accuse", { target: r.faker }))
    expect(g(faker).phase).toBe("arguing")
    expect(pending()).toEqual([faker.me])
    expect(JSON.stringify(g(others[0]))).not.toContain(`"okay"`)
    faker.act("okay")
    expect(g(faker).phase).toBe("reveal")
    expect(Object.keys(round(players).accuse)).not.toContain(faker.me)
  })

  it("plays one round per take, each take once, then ends with a recap", () => {
    const { players } = start(4)
    writeAll(players)
    const seen = new Set()
    for (let i = 0; i < 4; i++) {
      seen.add(round(players).author)
      sideAll(players)
      const r = round(players)
      for (const c of players) spot(c, r)
      for (const c of players.slice(0, 2)) c.act("ready")
    }
    expect(seen.size).toBe(4)
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.players).toHaveLength(4)
    expect(v.game.history).toHaveLength(4)
  })

  it("can end early from the reveal after everyone is asked", () => {
    const { players } = start(4)
    writeAll(players)
    sideAll(players)
    const r = round(players)
    for (const c of players) spot(c, r)
    expect(players[1].act("requestConfirm", { kind: "action", action: "endEarly" }).ok).toBe(true)
    expect(players[2].view.proposal?.action).toBe("endEarly")
    players[2].act("answerConfirm", { yes: true })
    expect(players[0].view.phase).toBe("ended")
    expect(players[0].view.game.history).toHaveLength(1)
  })
})

describe("leaving", () => {
  it("tosses a leaver's take and stops waiting on them", () => {
    const { players } = start(5)
    writeAll(players)
    const queued = state(players).queue.filter(id => state(players).takes[id])
    const leaver = byId(players, queued[queued.length - 1])
    players.find(c => c !== leaver).act("remove", { playerId: leaver.me })
    expect(state(players).takes[leaver.me]).toBeUndefined()
    const left = players.filter(c => c !== leaver)
    expect(g(left[0]).total).toBe(4)
    sideAll(left)
    expect(g(left[0]).phase).toBe("arguing")
  })

  it("ends the round without points when the faker leaves", () => {
    const { players } = start(5)
    writeAll(players)
    sideAll(players)
    const r = round(players)
    const faker = byId(players, r.faker)
    players.find(c => c !== faker).act("remove", { playerId: faker.me })
    expect(state(players).rounds[0].skipped).toBe(true)
    expect(g(players.find(c => c !== faker)).phase).toBe("voting")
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
        const action = pick(["submitTake", "side", "accuse", "okay", "ready", "pause", "resume"])
        c.act(action, { submitTake: { text: pick(["Hot", ""]) }, side: { side: pick(["agree", "disagree", "x"]) }, accuse: { target: pick(players).me } }[action] ?? {})
        if (rng() < 0.1) sim.advance(1000)
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        expect(["writing", "voting", "arguing", "reveal"]).toContain(g(players[0]).phase)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(5)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach((c, i) => twice(c, "submitTake", { text: `Take ${i}` }))
      players.forEach(c => twice(c, "side", { side: "agree" }))
      const r = round(players)
      for (const c of players) c.me === r.faker ? twice(c, "okay") : twice(c, "accuse", { target: r.faker })
      const s = JSON.parse(JSON.stringify(players[0].core.s))
      delete s.seq
      return s
    }
    expect(run(2)).toEqual(run(1))
  })
})
