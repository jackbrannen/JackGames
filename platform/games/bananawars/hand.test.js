import { describe, it, expect } from "vitest"
import { reconcile, dropInHand, handRange, rowsFor, tileSize } from "./screens/hand.js"

const boxFor = (width, n) => { const T = tileSize(width); return { width, T, height: rowsFor(n, width, T) * (T + 6) } }
const clean = (pos, box) => {
  const all = Object.values(pos)
  for (const p of all) {
    expect(p.x).toBeGreaterThanOrEqual(-0.5)
    expect(p.y).toBeGreaterThanOrEqual(-0.5)
    expect(p.x).toBeLessThanOrEqual(box.width - box.T + 0.5)
    expect(p.y).toBeLessThanOrEqual(box.height - box.T + 0.5)
  }
  all.forEach((a, i) => all.slice(i + 1).forEach(b => expect(Math.abs(a.x - b.x) >= box.T - 0.5 || Math.abs(a.y - b.y) >= box.T - 0.5).toBe(true)))
}
const ids = n => Array.from({ length: n }, (_, i) => `t${i}`)

describe("hand", () => {
  it("fits 7 tiles in a row on a narrow phone, none joined", () => {
    const box = boxFor(336, 7)
    const pos = reconcile({}, ids(7), box)
    expect(new Set(Object.values(pos).map(p => p.y)).size).toBe(1)
    expect(handRange(pos, "t3", box.T)).toEqual(["t3"])
  })

  it("pulls a tile dropped near another into line, and a second tap takes both", () => {
    const box = boxFor(336, 7)
    let pos = reconcile({}, ids(7), box)
    pos = dropInHand(pos, { t6: { x: 0, y: box.T + 6 } }, box)
    pos = dropInHand(pos, { t0: { x: box.T + 8, y: box.T + 12 } }, box)
    expect(handRange(pos, "t6", box.T)).toEqual(["t6", "t0"])
    clean(pos, box)
  })

  it("makes room for a tile dropped between two", () => {
    const box = boxFor(336, 7)
    const y = box.T + 6
    let pos = reconcile({}, ids(7), box)
    pos = dropInHand(pos, { t0: { x: 80, y } }, box)
    pos = dropInHand(pos, { t1: { x: 80 + box.T, y } }, box)
    pos = dropInHand(pos, { t2: { x: 80 + box.T / 2, y } }, box)
    expect(handRange(pos, "t2", box.T)).toEqual(["t0", "t2", "t1"])
  })

  it("never overlaps tiles or loses one off the edge", () => {
    let n = 11
    const rnd = k => { n = (n * 48271) % 2147483647; return n % k }
    for (const width of [296, 336, 366, 592]) {
      let hand = ids(7)
      let pos = {}
      for (let i = 0; i < 300; i++) {
        if (rnd(6) === 0 && hand.length < 22) hand = [...hand, `n${i}`]
        else if (rnd(6) === 0) hand = hand.slice(1)
        const box = boxFor(width, hand.length)
        pos = reconcile(pos, hand, box)
        const id = hand[rnd(hand.length)]
        if (id) pos = dropInHand(pos, { [id]: { x: rnd(width), y: rnd(box.height) } }, box)
        expect(Object.keys(pos).sort()).toEqual([...hand].sort())
        clean(pos, box)
      }
    }
  })
})
