import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { DRAW_GRACE_MS } from "./game.js"

const g = c => c.view.game
const IMG = "data:image/jpeg;base64,/9j/AAAA"
const STRIP = "data:image/jpeg;base64,/9j/BBBB"

function start(n = 4, settings = {}) {
  const room = joinedRoom("exquisitecorpse", n)
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

const layer = (fold = 0.8) => ({ image: IMG, strip: STRIP, fold })
const send = (c, args = layer()) => c.act("submitLayer", { round: g(c).round, ...args })
const drawRound = players => players.forEach(c => { if (g(c).mine && !g(c).mine.added) expect(send(c).ok).toBe(true) })

describe("drawing", () => {
  it("needs 4 to 12 players", () => {
    expect(joinedRoom("exquisitecorpse", 3).players[0].act("start").error).toBe("Need 1 more player to start.")
    expect(joinedRoom("exquisitecorpse", 13).players[0].act("start").error).toBe("Too many players. The most is 12.")
  })

  it("starts everyone on their own drawing, then passes them so everyone adds to every one", () => {
    const { players } = start(5)
    for (const c of players) {
      expect(g(c).mine.owner).toBe(c.me)
      expect(g(c).mine.peek).toBeNull()
    }
    const touched = new Map(players.map(c => [c.me, new Set()]))
    for (let r = 0; r < 5; r++) {
      expect(g(players[0]).round).toBe(r)
      expect(new Set(players.map(c => g(c).mine.owner)).size).toBe(5)
      for (const c of players) touched.get(c.me).add(g(c).mine.owner)
      drawRound(players)
    }
    for (const set of touched.values()) expect(set.size).toBe(5)
    expect(g(players[0]).phase).toBe("reveal")
  })

  it("shows the next player only the strip below the fold, never a whole layer", () => {
    const { sim, players } = start(4)
    players.forEach((c, i) => send(c, { image: IMG, strip: `data:image/jpeg;base64,S${i}`, fold: 0.6 }))
    for (const c of players) {
      const owner = g(c).mine.owner
      expect(owner).not.toBe(c.me)
      const ownerLayer = c.core.s.game.c.chains[owner][0]
      expect(g(c).mine.peek).toEqual({ strip: ownerLayer.strip, ratio: 1 - 0.6 })
      expect(JSON.stringify(c.view)).not.toContain(ownerLayer.image)
      expect(sim.images.get(ownerLayer.strip)).toBe(`data:image/jpeg;base64,S${players.findIndex(p => p.me === owner)}`)
    }
  })

  it("refuses a second layer and a fold outside the line's range, and needs no fold on the last round", () => {
    const { players } = start(4)
    expect(send(players[0], layer(0.2)).error).toBe("Set your fold line first.")
    expect(send(players[0], layer()).ok).toBe(true)
    expect(send(players[0], layer()).error).toBe("Your layer is already in.")
    drawRound(players)
    drawRound(players)
    drawRound(players)
    expect(g(players[0]).round).toBe(3)
    expect(send(players[0], { image: IMG }).ok).toBe(true)
  })

  it("with the timer, skips whoever's layer never arrived", () => {
    const { sim, players } = start(4, { drawSeconds: 60 })
    players.slice(0, 3).forEach(c => send(c, layer()))
    sim.advance(60_000 + DRAW_GRACE_MS)
    expect(g(players[0]).round).toBe(1)
    const missed = players[3].me
    expect(players[0].core.s.game.c.chains[missed]).toHaveLength(0)
    const starter = players.find(c => g(c).mine.owner === missed)
    expect(g(starter).mine.peek).toBeNull()
  })
})

describe("reveal", () => {
  function toReveal(n = 4) {
    const room = start(n)
    for (let r = 0; r < n; r++) drawRound(room.players)
    return room
  }

  it("is shown layer by layer by its owner, then the next drawing, then the end", () => {
    const { players } = toReveal(4)
    const order = players[0].core.s.game.c.order
    expect(order).toHaveLength(4)
    for (let ci = 0; ci < 4; ci++) {
      const owner = players.find(c => c.me === g(c).presenter)
      expect(owner.me).toBe(order[ci])
      const other = players.find(c => c !== owner)
      expect(other.act("showNext", { at: g(other).at }).error).toBe("It's their drawing to show.")
      for (let s = 0; s < 4; s++) {
        expect(owner.act("showNext", { at: g(owner).at }).ok).toBe(true)
        expect(g(other).layers).toHaveLength(s + 1)
      }
      expect(g(other).allShown).toBe(true)
      expect(owner.act("showNext", { at: g(owner).at }).ok).toBe(true)
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.chains).toHaveLength(4)
    expect(v.result.chains[0].layers).toHaveLength(4)
    expect(v.result.chains[0].layers[1].peek).toBeCloseTo(0.2)
  })

  it("lets anyone show it once its owner has stepped away or left", () => {
    const { sim, players } = toReveal(5)
    const owner = players.find(c => c.me === g(c).presenter)
    const other = players.find(c => c !== owner)
    owner.disconnect()
    sim.advance(16_000)
    expect(other.act("showNext", { at: g(other).at }).ok).toBe(true)
    owner.connect()
    expect(other.act("showNext", { at: g(other).at }).error).toBe("It's their drawing to show.")
    other.act("remove", { playerId: owner.me })
    expect(other.act("showNext", { at: g(other).at }).ok).toBe(true)
  })
})

describe("leaving", () => {
  it("skips their layers and keeps going", () => {
    const { players } = start(5)
    const leaver = players[4]
    players.slice(0, 4).forEach(c => send(c, layer()))
    players[0].act("remove", { playerId: leaver.me })
    expect(g(players[0]).round).toBe(1)
    const rest = players.slice(0, 4)
    for (let r = 1; r < 5; r++) drawRound(rest)
    expect(g(players[0]).phase).toBe("reveal")
    const chains = players[0].core.s.game.c.chains
    expect(Object.values(chains).reduce((n, ch) => n + ch.length, 0)).toBe(4 * 5)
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
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const action = pick(["submitLayer", "submitLayer", "submitLayer", "showNext", "showNext", "pause", "resume", "remove"])
        const at = g(c)?.at
        if (action === "remove" && rng() > 0.05) continue
        const args = {
          submitLayer: pick([layer(), layer(0.55), { image: "x" }, {}]),
          remove: { playerId: pick(players).me },
          showNext: { at: pick([at, "0:-1"]) },
        }[action] ?? {}
        c.act(action, action === "submitLayer" ? { round: g(c)?.round, ...args } : args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 70_000))
        expect(sim.errors).toEqual([])
        const v = players.find(p => p.view.me)?.view ?? players[0].view
        if (v.phase !== "playing") break
        expect(["drawing", "reveal"]).toContain(v.game.phase)
        if (v.game.phase === "drawing" && !v.pause) expect(v.waiting.some(w => !w.done)).toBe(true)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const { players } = start(4)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (let r = 0; r < 4; r++) for (const c of players) twice(c, "submitLayer", { ...layer(), round: r })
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
