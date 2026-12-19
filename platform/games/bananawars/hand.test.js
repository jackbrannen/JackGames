import { describe, it, expect } from "vitest"
import { reconcile, dropInHand, handRange, pullFor, rowsFor, tileSize } from "./screens/hand.js"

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

  it("pulls a tile dropped just under another into a column, and says which edges touch", () => {
    const box = boxFor(336, 7)
    let pos = reconcile({}, ids(7), box)
    const under = { t6: { x: pos.t2.x + 3, y: box.T + 4 } }
    expect(pullFor(pos, under, box)).toMatchObject({ other: "t2", id: "t6", side: "bottom" })
    let heard = null
    pos = dropInHand(pos, under, box, got => { heard = got })
    expect(heard).toEqual(["t2", "t6"])
    expect(pos.t6).toEqual({ x: pos.t2.x, y: pos.t2.y + box.T + 1 })
    expect(handRange(pos, "t6", box.T)).toEqual(["t2", "t6"])
    clean(pos, box)
  })

  it("won't join a column onto letters joined side by side, or the other way round", () => {
    const box = boxFor(336, 7)
    let pos = reconcile({}, ids(7), box)
    pos = dropInHand(pos, { t1: { x: pos.t0.x + box.T + 1, y: 0 } }, box)   // t0 t1 side by side
    expect(pullFor(pos, { t6: { x: pos.t0.x + 2, y: box.T + 3 } }, box)?.side).not.toBe("bottom")
    pos = dropInHand(pos, { t5: { x: pos.t3.x, y: box.T + 1 } }, box)        // t3 over t5
    expect(handRange(pos, "t3", box.T)).toEqual(["t3", "t5"])
    expect(pullFor(pos, { t6: { x: pos.t5.x + box.T + 3, y: pos.t5.y } }, box)?.other).not.toBe("t5")
  })

  it("is three rows tall", () => {
    const T = tileSize(336)
    expect(rowsFor(7, 336, T)).toBe(3)
  })

  it("pushes letters joined together as one", () => {
    const box = boxFor(336, 7)
    const y = box.T + 6
    let pos = reconcile({}, ids(7), box)
    pos = dropInHand(pos, { t0: { x: 120, y } }, box)
    pos = dropInHand(pos, { t1: { x: 120 + box.T + 1, y } }, box)
    pos = dropInHand(pos, { t2: { x: 118, y } }, box)            // lands on the T0 end
    expect(pos.t1.x - pos.t0.x).toBeCloseTo(box.T + 1, 0)         // still together
    expect(pos.t0.x).toBeGreaterThan(pos.t2.x)
    clean(pos, box)
  })

  it("bumps what's pushed off the end of a row to the next row", () => {
    const box = boxFor(336, 8)
    let pos = reconcile({}, ids(8), box)                         // a full first row, and t7 below
    const row0 = ids(8).filter(id => pos[id].y < 1)
    expect(row0).toHaveLength(7)
    pos = dropInHand(pos, { t7: { x: 2, y: 0 } }, box)
    expect(pos.t7.y).toBeLessThan(1)
    expect(row0.filter(id => pos[id].y > 1)).toHaveLength(1)    // one bumped down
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
