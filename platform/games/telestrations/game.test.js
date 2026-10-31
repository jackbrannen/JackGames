import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { STEP_GRACE_MS } from "./game.js"

const g = c => c.view.game
const IMG = "data:image/jpeg;base64,/9j/AAAA"

function start(n = 4, settings = { stepSeconds: 0 }) {
  const room = joinedRoom("telestrations", n)
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

const step = (c, text = `S ${c.me}`) => g(c).mine.type === "drawing"
  ? c.act("submitDrawing", { image: IMG, round: g(c).round })
  : c.act("submitText", { text, round: g(c).round })
const playRound = players => players.forEach(c => { if (g(c).mine && !g(c).mine.added) expect(step(c).ok).toBe(true) })

describe("playing", () => {
  it("needs 4 to 12 players and starts the step timer at 2 minutes", () => {
    expect(joinedRoom("telestrations", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
    expect(joinedRoom("telestrations", 13).players[0].act("start").error).toBe("Too many players. The most is 12.")
    const { players } = start(4, {})
    expect(players[0].view.timers.step.totalMs).toBe(120_000 + STEP_GRACE_MS)
  })

  it("alternates sentences and drawings, everyone touching every chain once", () => {
    const { players } = start(5)
    const touched = new Map(players.map(c => [c.me, new Set()]))
    for (let r = 0; r < 5; r++) {
      for (const c of players) {
        expect(g(c).mine.type).toBe(r % 2 ? "drawing" : "text")
        touched.get(c.me).add(g(c).mine.owner)
      }
      playRound(players)
    }
    for (const set of touched.values()) expect(set.size).toBe(5)
    expect(g(players[0]).phase).toBe("reveal")
  })

  it("shows only the step before yours, and refuses the wrong kind of step", () => {
    const { players } = start(4)
    players.forEach((c, i) => c.act("submitText", { text: `Sentence ${i}`, round: 0 }))
    for (const c of players) {
      const owner = g(c).mine.owner
      expect(g(c).mine.prev.text).toBe(c.core.s.game.c.chains[owner][0].text)
      for (const other of players) if (other.me !== owner && other !== c) expect(JSON.stringify(other.view)).not.toContain(g(c).mine.prev.text)
    }
    expect(players[0].act("submitText", { text: "no", round: 1 }).error).toBe("This step is a drawing.")
    expect(players[0].act("submitDrawing", { image: IMG, round: 0 }).error).toBe("Your step is already in.")
    expect(players[0].act("submitDrawing", { image: IMG, round: 1 }).ok).toBe(true)
  })

  it("when a step is missed, the next player on that chain does it instead", () => {
    const { sim, players } = start(4, { stepSeconds: 60 })
    players.slice(0, 3).forEach(c => step(c))
    sim.advance(60_000 + STEP_GRACE_MS)
    expect(g(players[0]).round).toBe(1)
    const missed = players[3].me
    const next = players.find(c => g(c).mine.owner === missed)
    expect(g(next).mine.type).toBe("text")
    expect(g(next).mine.prev).toBeNull()
    for (const c of players) if (c !== next) expect(g(c).mine.type).toBe("drawing")
  })

  it("someone who leaves is skipped the same way", () => {
    const { players } = start(5)
    playRound(players)
    players[0].act("remove", { playerId: players[4].me })
    const rest = players.slice(0, 4)
    for (let r = 1; r < 5; r++) playRound(rest)
    expect(g(players[0]).phase).toBe("reveal")
    for (const ch of Object.values(players[0].core.s.game.c.chains)) {
      ch.forEach((e, i) => { if (i) expect(e.type).not.toBe(ch[i - 1].type) })
    }
  })
})

describe("random ideas", () => {
  it("sometimes offers another player's first name, never your own, each once", () => {
    const { players } = start(4)
    const names = new Set(players.map(c => c.view.players.find(p => p.id === c.me).firstName))
    const mine = players[0].view.players.find(p => p.id === players[0].me).firstName
    const got = []
    for (let i = 0; i < 80; i++) {
      const idea = players[0].act("idea").data.idea
      if (names.has(idea)) got.push(idea)
    }
    expect(got.length).toBe(3)
    expect(new Set(got).size).toBe(3)
    expect(got).not.toContain(mine)
  })
})

describe("reveal", () => {
  it("is shown step by step by its owner, by anyone once they're away, then ends with every chain", () => {
    const { sim, players } = start(4)
    for (let r = 0; r < 4; r++) playRound(players)
    for (let ci = 0; ci < 4; ci++) {
      const owner = players.find(c => c.me === g(c).presenter)
      const other = players.find(c => c !== owner)
      expect(other.act("showNext", { at: g(other).at }).error).toBe("It's their telestration to show.")
      if (ci === 1) {
        owner.disconnect()
        sim.advance(16_000)
        for (let s = 0; s < 5; s++) expect(other.act("showNext", { at: g(other).at }).ok).toBe(true)
        owner.connect()
        continue
      }
      const at = g(owner).at
      owner.act("showNext", { at })
      owner.act("showNext", { at })
      expect(g(other).steps).toHaveLength(1)
      for (let s = 1; s < 5; s++) owner.act("showNext", { at: g(owner).at })
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.chains).toHaveLength(4)
    expect(v.result.chains[0].steps.map(s => s.type)).toEqual(["text", "drawing", "text", "drawing"])
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const { sim, players } = start(4 + Math.floor(rng() * 4), { stepSeconds: pick([0, 60]) })
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["submitText", "submitText", "submitDrawing", "submitDrawing", "showNext", "showNext", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.05) continue
        const args = {
          submitText: { text: pick(["a cat", ""]), round: g(c)?.round },
          submitDrawing: { image: pick([IMG, "x"]), round: g(c)?.round },
          showNext: { at: pick([g(c)?.at, "0:-1"]) },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 70_000))
        expect(sim.errors).toEqual([])
        const v = players.find(p => p.view.me)?.view ?? players[0].view
        if (v.phase !== "playing") break
        expect(["playing", "reveal"]).toContain(v.game.phase)
        if (v.game.phase === "playing" && !v.pause) expect(v.waiting.some(w => !w.done)).toBe(true)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (let r = 0; r < 4; r++) {
        for (const c of players) {
          if (g(c).mine.type === "drawing") twice(c, "submitDrawing", { image: IMG, round: r })
          else twice(c, "submitText", { text: "hi", round: r })
        }
      }
      for (let i = 0; i < 6; i++) {
        const owner = players.find(c => c.me === g(c).presenter)
        twice(owner, "showNext", { at: g(owner).at })
      }
      const st = JSON.parse(JSON.stringify(players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
