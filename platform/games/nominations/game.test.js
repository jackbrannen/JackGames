import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const byId = (players, id) => players.find(c => c.me === id)

function start(n = 6) {
  const room = joinedRoom("nominations", n)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

function writeAll(players) {
  players.forEach((c, i) => expect(c.act("submitSuperlative", { text: `Most likely to ${i}` }).ok).toBe(true))
}

// roles: player index -> "truthteller" | "bluffer"
function pickAll(players, roleFor = () => "truthteller") {
  players.forEach((c, i) => {
    const r = c.act("chooseRole", { role: roleFor(i) })
    if (!r.ok) throw new Error(r.error)
  })
  for (const c of players) {
    const others = players.filter(o => o !== c).map(o => o.me)
    if (g(c).phase !== "assigning") break
    if (g(c).own?.role === "truthteller" && !g(c).own.pick) c.act("pickTarget", { which: "own", target: others[0] })
    if (g(c).phase === "assigning" && g(c).partner && !g(c).partner.pick) c.act("pickTarget", { which: "partner", target: others[1] })
  }
}

const round = players => players[0].core.s.game.rounds[players[0].core.s.game.ri]

describe("writing and the deal", () => {
  it("needs 6 players", () => {
    expect(joinedRoom("nominations", 5).players[0].act("start").error).toBe("Need 1 more player to start.")
  })

  it("deals everyone someone else's superlative, and 2 speaking slots each", () => {
    const { players } = start(7)
    writeAll(players)
    const deals = players[0].core.s.game.deals
    expect(deals).toHaveLength(7)
    for (const d of deals) expect(d.author).not.toBe(d.assignee)
    for (const c of players) {
      expect(deals.filter(d => d.assignee === c.me)).toHaveLength(1)
      expect(deals.filter(d => d.partner === c.me)).toHaveLength(1)
      expect(g(c).own.text).not.toBe(players[0].core.s.game.superlatives[c.me])
    }
  })

  it("starts round 1 on its own once everyone has picked", () => {
    const { players } = start(6)
    writeAll(players)
    expect(g(players[0]).phase).toBe("assigning")
    pickAll(players, i => (i % 2 ? "bluffer" : "truthteller"))
    expect(g(players[0]).phase).toBe("voting")
    expect(g(players[0]).total).toBe(6)
  })
})

describe("rounds", () => {
  it("shows each speaker only their own role, and voters neither", () => {
    const { players } = start(6)
    writeAll(players)
    pickAll(players)
    const r = round(players)
    const bluffer = byId(players, r.bluffer)
    const truth = byId(players, r.truth)
    expect(g(bluffer).round.mine).toEqual({ role: "bluffer", target: r.bluffTarget })
    expect(g(truth).round.mine).toEqual({ role: "truthteller", target: r.truthTarget })
    for (const c of players.filter(c => c !== bluffer && c !== truth)) {
      expect(g(c).round.mine).toBeUndefined()
      expect(JSON.stringify(g(c).round)).not.toContain('"bluffer"')
    }
  })

  it("scores voters +1, the truth-teller +1 per spotter, the bluffer +2 per fooled", () => {
    const { players } = start(6)
    writeAll(players)
    pickAll(players)
    const r = round(players)
    const voters = players.filter(c => c.me !== r.bluffer && c.me !== r.truth)
    expect(byId(players, r.bluffer).act("vote", { target: r.truth }).error).toBe("Speakers don't vote.")
    voters.forEach((c, i) => c.act("vote", { target: i < 3 ? r.bluffer : r.truth }))
    expect(g(players[0]).phase).toBe("reveal")
    const s = g(players[0]).scores
    expect(s[r.truth]).toBe(3)
    expect(s[r.bluffer]).toBe(2)
    expect(voters.slice(0, 3).every(c => s[c.me] === 1)).toBe(true)
    expect(s[voters[3].me]).toBe(0)
    expect(g(players[0]).round.bluffer).toBe(r.bluffer)
  })

  it("plays every round and ends with everyone ranked", () => {
    const { players } = start(6)
    writeAll(players)
    pickAll(players)
    for (let i = 0; i < 6; i++) {
      const r = round(players)
      for (const c of players) if (c.me !== r.bluffer && c.me !== r.truth) c.act("vote", { target: r.bluffer })
      for (const c of players.slice(0, 3)) c.act("ready")
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.players).toHaveLength(6)
    expect(v.game.history).toHaveLength(6)
  })
})

describe("leaving", () => {
  it("skips the speaking turns of someone the room continues without", () => {
    const { players } = start(7)
    writeAll(players)
    pickAll(players)
    const r = round(players)
    const speaker = byId(players, r.truth)
    const remover = players.find(c => c !== speaker)
    remover.act("remove", { playerId: speaker.me })
    const s = players[0].core.s.game
    expect(s.rounds[0].skipped).toBe(true)
    expect(s.ri).toBeGreaterThan(0)
    expect([r.truth].some(id => [s.rounds[s.ri].truth, s.rounds[s.ri].bluffer].includes(id))).toBe(false)
  })

  it("goes back to the lobby below 6", () => {
    const { players } = start(6)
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
      const { sim, players } = start(6 + Math.floor(rng() * 4))
      for (let step = 0; step < 500 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const target = pick(players).me
        const action = pick(["submitSuperlative", "chooseRole", "pickTarget", "vote", "ready", "pause", "resume"])
        c.act(action, {
          submitSuperlative: { text: pick(["Best x", ""]) },
          chooseRole: { role: pick(["truthteller", "bluffer", "x"]) },
          pickTarget: { which: pick(["own", "partner"]), target },
          vote: { target },
        }[action] ?? {})
        if (rng() < 0.1) sim.advance(1000)
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        expect(["writing", "assigning", "voting", "reveal"]).toContain(g(players[0]).phase)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(6)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      players.forEach((c, i) => twice(c, "submitSuperlative", { text: `Best ${i}` }))
      players.forEach(c => twice(c, "chooseRole", { role: "bluffer" }))
      for (const c of players) {
        const t = players.find(o => o !== c).me
        twice(c, "pickTarget", { which: "partner", target: t })
      }
      const r = round(players)
      for (const c of players) if (c.me !== r.bluffer && c.me !== r.truth) twice(c, "vote", { target: r.bluffer })
      const s = JSON.parse(JSON.stringify(players[0].core.s))
      delete s.seq
      return s
    }
    expect(run(2)).toEqual(run(1))
  })
})
