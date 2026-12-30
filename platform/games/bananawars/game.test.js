import { describe, it, expect, afterAll } from "vitest"
import { seatedRoom } from "../../tests/harness.js"
import { isWord } from "./dictionary.js"
import { derive, joined, liftProblem, onBoard, rangeOf, stripOf, turned } from "./board.js"
import { countOf, drawWeights, HAND } from "./game.js"
import STARTERS from "../../data/bananawars-starters.json"

// A started game. The starting words are cleared off (unless `starters`), so
// a test can lay out its own board around the center.
function room(b = 1, g = 1, { starters = false, mode = "chaotic" } = {}) {
  const { sim, players } = seatedRoom(b, g, { gameId: "bananawars" })
  expect(players[0].act("setSetting", { key: "mode", value: mode }).ok).toBe(true)
  expect(players[0].act("start").ok).toBe(true)
  const core = players[0].core
  if (!starters) for (const [id] of onBoard(core.s.game.tiles)) delete core.s.game.tiles[id]
  return { sim, players, core, get g() { return core.s.game } }
}

// Finished words on the board, straight into the state: ["CAT", x, y, down].
function finished(r, ...words) {
  for (const [word, x, y, down] of words) {
    ;[...word.toLowerCase()].forEach((l, i) => {
      const [cx, cy] = down ? [x, y + i] : [x + i, y]
      if (!tileAt(r, cx, cy)) r.g.tiles[`t${r.g.made++}`] = { l, x: cx, y: cy }
    })
  }
  derive(r.g.tiles, { isWord })
}
const tileAt = (r, x, y) => onBoard(r.g.tiles).find(([, t]) => t.x === x && t.y === y)?.[0]
const at = (r, x, y) => r.g.tiles[tileAt(r, x, y)]

// Gives a player this letter, in place of one in their hand.
function letter(r, c, l) {
  const id = r.g.hands[c.me].find(t => !r.used?.has(t))
  r.used = (r.used ?? new Set()).add(id)
  r.g.tiles[id].l = l.toLowerCase()
  return id
}
// Plays one letter of a word at a time from a player's hand.
function play(r, c, word, x, y, down = false) {
  let reply
  ;[...word].forEach((l, i) => {
    if (l === ".") return
    reply = c.act("place", { moves: [{ id: letter(r, c, l), x: down ? x : x + i, y: down ? y + i : y }] })
    expect(reply.error ?? null).toBeNull()
  })
  return reply
}
const move = (r, c, from, to) => c.act("place", { moves: [{ id: tileAt(r, ...from) ?? "t0", from, x: to[0], y: to[1] }] })
const back = (r, c, ...spots) => c.act("takeBack", { moves: spots.map(s => ({ id: tileAt(r, ...s), from: s })) })

describe("dictionary", () => {
  it("takes slang and oddities, not acronyms", () => {
    for (const w of ["cat", "qi", "za", "aa", "selfie", "yeet", "YEETS", "noob"]) expect(isWord(w), w).toBe(true)
    for (const w of ["lol", "brb", "omg", "xq", "", "cta"]) expect(isWord(w), w).toBe(false)
  })
})

describe("hands and count", () => {
  it("deals 7 each and counts 30 a player", () => {
    const r = room(2, 1)
    expect(r.g.count).toEqual({ boys: 60, girls: 30 })
    for (const c of r.players) expect(r.g.hands[c.me]).toHaveLength(HAND)
  })

  it("follows the Tiles per player setting", () => {
    const { players } = seatedRoom(2, 1, { gameId: "bananawars" })
    expect(players[0].act("setSetting", { key: "perPlayer", value: 11 }).ok).toBe(false)
    expect(players[0].act("setSetting", { key: "perPlayer", value: 10 }).ok).toBe(true)
    expect(players[0].act("start").ok).toBe(true)
    expect(players[0].core.s.game.count).toEqual({ boys: 20, girls: 10 })
    for (const c of players) expect(players[0].core.s.game.hands[c.me]).toHaveLength(HAND)
  })

  it("doesn't refill a hand until it's empty, and the count holds until Done", () => {
    const r = room()
    const [b] = r.players
    play(r, b, "CAT", 0, 0)
    expect(r.g.hands[b.me]).toHaveLength(HAND - 3)
    expect(r.g.count.boys).toBe(30)
  })

  it("deals 7 new tiles once a hand is played out and its words are submitted", () => {
    const r = room()
    const [b] = r.players
    play(r, b, "PLAYING", 0, 0)
    expect(r.g.hands[b.me]).toHaveLength(0)
    expect(b.view.game.draw).toBe(23)
    expect(b.act("done").ok).toBe(true)
    expect(r.g.hands[b.me]).toHaveLength(HAND)
    expect(r.g.count.boys).toBe(23)
  })

  it("holds the new tiles back while any of your letters are in a word that isn't one", () => {
    const r = room()
    const [b] = r.players
    play(r, b, "PLAYIN", 0, 0)
    play(r, b, "Q", 0, 1)
    b.act("done")                                      // PQ isn't a word, and PLAYIN shares its P
    expect(r.g.hands[b.me]).toHaveLength(0)
  })

  it("doesn't hold you up for a teammate's words", () => {
    const r = room(2, 1)
    const [b1, b2] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b2, "XQ", 0, 1, true)                      // never going to be a word
    play(r, b1, "PLAYING", 10, 0)
    for (const [i] of [..."PLAYING"].entries()) at(r, 10 + i, 0).by = b1.me
    expect(r.g.hands[b1.me]).toHaveLength(0)
    const ids = rangeOf(r.g.tiles, tileAt(r, 10, 0), { team: "boys" })
    const moves = ids.map(id => { const t = r.g.tiles[id]; return { id, from: [t.x, t.y], x: t.x - 8, y: t.y - 1 } })
    expect(b2.act("place", { moves }).ok).toBe(true)   // PLAYING over CAT's T: PT isn't a word
    expect(at(r, 2, -1).by).toBe(b1.me)                // still the one who wrote it
    expect(r.g.hands[b1.me]).toHaveLength(0)
  })

  it("deals only what the team has left to draw", () => {
    const r = room()
    const [b] = r.players
    r.g.draw.boys = 2
    play(r, b, "PLAYING", 0, 0)
    b.act("done")
    expect(r.g.hands[b.me]).toHaveLength(2)
  })

  it("trades a hand tile for three, up two", () => {
    const r = room()
    const [b] = r.players
    const id = r.g.hands[b.me][0]
    const reply = b.act("trade", { move: { id } })
    expect(reply.data.got).toHaveLength(3)
    expect(r.g.hands[b.me]).toHaveLength(9)
    expect(r.g.count.boys).toBe(32)
    expect(r.g.tiles[id]).toBeUndefined()
  })

  it("shows teammates' hands and hides the other side's", () => {
    const r = room(2, 1)
    const [b1, b2, g1] = r.players
    expect(Object.keys(b1.view.game.hands).sort()).toEqual([b1.me, b2.me].sort())
    expect(Object.keys(g1.view.game.hands)).toEqual([g1.me])
  })
})

describe("building", () => {
  it("locks a word until Done, then frees it", () => {
    const r = room()
    const [b, g] = r.players
    play(r, b, "CAT", 0, 0)
    expect(at(r, 1, 0)).toMatchObject({ s: "locked", o: "boys" })
    expect(back(r, g, [2, 0]).ok).toBe(false)
    const reply = b.act("done")
    expect(reply.data.freed).toHaveLength(3)
    expect(r.g.count.boys).toBe(27)
    expect(at(r, 1, 0)).toEqual({ l: "a", x: 1, y: 0, s: "free" })
  })

  it("keeps an invalid word and frees the valid ones", () => {
    const r = room()
    const [b] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "OP", 2, 1, true)         // TOP
    play(r, b, "XQ", 0, 1, true)         // CXQ
    const reply = b.act("done")
    expect(reply.data.wrong).toEqual(["cxq"])
    expect(at(r, 2, 1).s).toBe("free")
    expect(at(r, 0, 1).s).toBe("locked")
    expect(b.view.game.bad).toHaveLength(3)
    expect(r.g.count.boys).toBe(28)
  })

  it("checks words made by accident", () => {
    const r = room()
    const [b] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "XI", 0, 1)               // also CX and AI
    expect(b.act("done").data.freed).toHaveLength(0)
  })

  it("needs two letters for a word", () => {
    const r = room()
    const [b] = r.players
    play(r, b, "A", 0, 0)
    expect(b.act("done").data).toMatchObject({ freed: [], alone: true })
  })

  it("lets a teammate move or take back an unfinished word's letters, but not the other team", () => {
    const r = room(2, 1)
    const [b1, b2, g1] = r.players
    play(r, b1, "CAT", 0, 0)
    expect(back(r, g1, [2, 0]).error).toContain("locked")
    expect(move(r, b2, [2, 0], [1, 1]).ok).toBe(true)
    expect(back(r, b2, [1, 1]).ok).toBe(true)
  })

  it("lets a teammate add to a word, but not the other team", () => {
    const r = room(2, 1)
    const [b1, b2, g] = r.players
    play(r, b1, "CA", 0, 0)
    play(r, b2, "T", 2, 0)
    expect(g.act("place", { moves: [{ id: letter(r, g, "s"), x: 3, y: 0 }] }).error).toContain("still building")
    expect(b2.act("done").data.freed).toHaveLength(3)
  })

  it("gives a spot to whoever gets there first", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "S", 3, 0)
    const before = r.g.hands[g.me].length
    expect(g.act("place", { moves: [{ id: letter(r, g, "s"), x: 3, y: 0 }] }).ok).toBe(false)
    expect(r.g.hands[g.me]).toHaveLength(before)
  })

  it("refuses a tile that has already moved", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CATS", 0, 0])
    const id = tileAt(r, 3, 0)
    expect(b.act("takeBack", { moves: [{ id, from: [3, 0] }] }).ok).toBe(true)
    expect(g.act("takeBack", { moves: [{ id, from: [3, 0] }] }).error).toContain("first")
  })
})

describe("protection", () => {
  it("protects the only way back to the center, and nothing else", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0], ["CAR", 0, 0, true])
    play(r, b, "OP", 2, 1, true)
    expect([0, 1, 2].map(x => at(r, x, 0).s)).toEqual(["prot", "prot", "prot"])
    expect(at(r, 0, 2).s).toBe("free")
    expect(back(r, g, [1, 0]).error).toContain("holding")
    expect(back(r, g, [0, 2]).ok).toBe(true)
  })

  it("protects one of two equal ways back", () => {
    const r = room()
    const [b] = r.players
    // A ring: CAT across, CAB and TAB down, closed by BOB.
    finished(r, ["CAT", 0, 0], ["CAB", 0, 0, true], ["TAB", 2, 0, true], ["BOB", 0, 2])
    play(r, b, "S", 3, 2)
    expect([at(r, 1, 0).s, at(r, 1, 2).s].sort()).toEqual(["free", "prot"])
    const held = at(r, 1, 0).s === "prot" ? [1, 0] : [1, 2]
    expect(back(r, b, held).error).toBeTruthy()
    expect(at(r, 2, 2).s).toBe("prot")
    expect(at(r, 0, 0).s).toBe("prot")
  })

  it("holds a letter a word is being built through", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "M", 1, -1)
    play(r, b, "D", 1, 1)
    expect(at(r, 1, 0)).toMatchObject({ s: "prot", pt: "boys" })
    expect(move(r, g, [1, 0], [5, 5]).ok).toBe(false)
  })

  it("keeps the center tile while anything is built off it", () => {
    const r = room()
    finished(r, ["CAT", 0, 0])
    expect(back(r, r.players[0], [0, 0]).error).toContain("holding")
  })
})

describe("islands and broken words", () => {
  it("doesn't count a letter that's still in a finished word the other way as broken", () => {
    const r = room()
    const [b] = r.players
    finished(r, ["POND", 0, 0, true], ["DRY", 0, 3])
    expect(back(r, b, [2, 3]).ok).toBe(true)           // DR is left: the D is still in POND
    expect(at(r, 0, 3).s).not.toBe("frag")
    expect(at(r, 1, 3)).toMatchObject({ s: "frag", f: "boys" })
  })

  it("makes the team that cuts tiles off responsible", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0], ["TOP", 2, 0, true])
    expect(back(r, b, [2, 0]).ok).toBe(true)           // T holds O-P on
    expect(at(r, 2, 1)).toMatchObject({ s: "island", o: "boys" })
    expect(r.g.count.boys).toBe(30 + 1 + 2 + 2)        // the T, O-P, and the broken C-A
    expect(at(r, 0, 0)).toMatchObject({ s: "frag", f: "boys" })
    expect(b.act("done").error).toContain("island")
    play(r, g, "B", 0, -1)
  })

  it("hands every island over when one tile is grabbed", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "DOG", 10, 10)
    play(r, b, "PIG", 20, 20)
    expect(r.g.count).toEqual({ boys: 30, girls: 30 })
    expect(back(r, g, [10, 10]).ok).toBe(true)
    expect(at(r, 21, 20)).toMatchObject({ s: "island", o: "girls" })
    expect(r.g.count).toEqual({ boys: 24, girls: 36 })
  })

  it("locks nothing new while the team holds an island, and locks it after", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "DO", 10, 10)
    play(r, b, "OP", 2, 1, true)
    expect(at(r, 2, 1).s).toBe("open")
    expect(back(r, b, [10, 10], [11, 10]).ok).toBe(true)
    expect(at(r, 2, 1).s).toBe("locked")
    play(r, b, "DO", 10, 10)
    play(r, b, "S", 3, 0)
    expect(at(r, 2, 1).s).toBe("locked")               // built before the island
    expect(back(r, g, [3, 0]).ok).toBe(true)           // sniped
  })

  it("turns an island into a locked word once it connects", () => {
    const r = room()
    const [b] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "OP", 8, 8, true)
    const ids = rangeOf(r.g.tiles, tileAt(r, 8, 8), { team: "boys", me: b.me })
    expect(ids).toHaveLength(2)
    const moves = ids.map(id => { const t = r.g.tiles[id]; return { id, from: [t.x, t.y], x: t.x - 6, y: t.y - 7 } })
    expect(b.act("place", { moves }).ok).toBe(true)
    expect(at(r, 2, 1).s).toBe("locked")
    expect(b.act("done").data.freed).toHaveLength(2)
  })

  it("trades an island tile, but not a finished one", () => {
    const r = room()
    const [b] = r.players
    finished(r, ["CATS", 0, 0])
    play(r, b, "Q", 9, 9)
    expect(b.act("trade", { move: { id: tileAt(r, 3, 0), from: [3, 0] } }).ok).toBe(false)
    expect(b.act("trade", { move: { id: tileAt(r, 9, 9), from: [9, 9] } }).ok).toBe(true)
    expect(r.g.count.boys).toBe(32)
  })

  it("passes a broken word to a team that builds onto it, and frees it when fixed", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CARTS", 0, 0], ["CAB", 0, 0, true], ["TOE", 3, 0, true], ["BORE", 0, 2])
    expect(back(r, b, [2, 0]).ok).toBe(true)           // CA TS
    expect(at(r, 4, 0)).toMatchObject({ s: "frag", f: "boys" })   // the S: the T is still in TOE
    expect(at(r, 3, 0).s).not.toBe("frag")
    expect(b.act("done").error).toContain("broke")
    play(r, g, "A", 5, 0)                              // TSA: still broken, now the girls'
    expect(at(r, 4, 0).f).toBe("girls")
    expect(back(r, g, [5, 0]).ok).toBe(true)
    play(r, g, "R", 2, 0)
    expect(at(r, 4, 0).f).toBeUndefined()
    expect(g.act("done").data.freed).toHaveLength(1)
  })
})

describe("ending", () => {
  it("is won by the first team to finish every tile", () => {
    const r = room()
    const [b] = r.players
    r.g.draw.boys = 0
    r.g.hands[b.me] = r.g.hands[b.me].slice(0, 3)
    play(r, b, "CAT", 0, 0)
    expect(b.view.phase).toBe("playing")
    b.act("done")
    expect(b.view.phase).toBe("ended")
    expect(b.view.result.winner).toBe("boys")
  })

  it("puts a leaver's hand back with their team, and ends without a side", () => {
    const r = room(2, 1)
    const [b1, b2, g] = r.players
    b1.act("leave")
    expect(r.g.count.boys).toBe(60)
    expect(Object.keys(r.g.hands)).toEqual([b2.me, g.me])
    g.act("leave")
    expect(b2.view.phase).toBe("lobby")
  })
})

// Random play from two phones a side, checking the board after every move.
// SEED=13 (and so on) tries another 12 games.
const FROM = Number(process.env.SEED ?? 1)
describe("fuzz", () => {
  let done = 0, undone = 0
  afterAll(() => { expect(done).toBeGreaterThan(0); expect(undone).toBeGreaterThan(100) })
  for (let seed = FROM; seed < FROM + 12; seed++) {
    it(`holds together, seed ${seed}`, () => {
      const { sim, players } = seatedRoom(2, 2, { gameId: "bananawars", seed })
      const peaceful = seed % 2 === 0
      players[0].act("setSetting", { key: "mode", value: peaceful ? "peaceful" : "chaotic" })
      players[0].act("start")
      const starters = JSON.stringify(onBoard(players[0].core.s.game.tiles).map(([id, t]) => [id, t.l, t.x, t.y]))
      const core = players[0].core
      let n = seed * 7919
      const rnd = k => { n = (n * 48271) % 2147483647; return n % k }
      for (let i = 0; i < 700; i++) {
        const g = core.s.game
        const c = players[rnd(4)]
        const hand = g.hands[c.me]
        const board = onBoard(g.tiles)
        const spot = () => {
          if (!board.length || rnd(80) === 0) return [rnd(9) - 4, rnd(9) - 4]
          const [, t] = board[rnd(board.length)]
          return [[1, 0], [0, 1], [-1, 0], [0, -1]][rnd(4)].map((d, k) => d + (k ? t.y : t.x))
        }
        const kind = rnd(10)
        const pick = board.length ? board[rnd(board.length)] : null
        const before = JSON.stringify(g)
        let reply
        if (kind < 5 && hand.length) {
          const [x, y] = spot()
          reply = c.act("place", { moves: [{ id: hand[rnd(hand.length)], x, y }] })
        } else if (kind < 7 && pick) {
          const [x, y] = spot()
          const ids = rangeOf(g.tiles, pick[0], { team: g.team[c.me], me: c.me })
          reply = c.act("place", { moves: ids.map(id => { const t = g.tiles[id]; return { id, from: [t.x, t.y], x: t.x + x - pick[1].x, y: t.y + y - pick[1].y } }) })
        } else if (kind === 7 && pick) reply = c.act("takeBack", { moves: [{ id: pick[0], from: [pick[1].x, pick[1].y] }] })
        else if (kind === 8 && pick) reply = c.act("trade", { move: { id: pick[0], from: [pick[1].x, pick[1].y] } })
        else {
          // Rewrites unfinished letters now and then so some words are real.
          for (const [, t] of onBoard(core.s.game.tiles)) if (t.o && rnd(2)) t.l = "aeos"[rnd(4)]
          reply = c.act("done")
          if (reply.ok) done += reply.data.freed.length
        }
        if (reply && !reply.ok && kind < 9) expect(JSON.stringify(core.s.game)).toBe(before)
        // Undoing a move right away puts every tile back, whoever had it.
        const spots = s => JSON.stringify([Object.entries(s.tiles).map(([id, t]) => [id, t.l, t.x, t.y, t.o, t.own, t.by]).sort(), Object.values(s.hands).map(h => h.slice().sort())])
        if (reply?.ok && kind < 8 && spots(core.s.game) !== spots(JSON.parse(before)) && rnd(2)) {
          expect(c.act("undo").error ?? null).toBeNull()
          expect(spots(core.s.game)).toBe(spots(JSON.parse(before)))
          undone++
        }
        if (core.s.phase !== "playing") break

        const s = core.s.game
        const on = onBoard(s.tiles)
        expect(new Set(on.map(([, t]) => `${t.x},${t.y}`)).size).toBe(on.length)
        const held = Object.values(s.hands).flat()
        expect(held.length + on.length).toBe(Object.keys(s.tiles).length)
        for (const id of held) expect(s.tiles[id]).toEqual({ l: s.tiles[id].l })
        const main = joined(s.tiles)
        for (const [id, t] of on) {
          if (t.s === "locked" || t.s === "open") expect(main.has(id)).toBe(true)
          if (!main.has(id)) expect(t).toMatchObject({ s: "island", o: expect.any(String) })
          if (peaceful) {
            expect(t.s).not.toBe("open")
            // The two teams' tiles never touch.
            for (const [dx, dy] of [[1, 0], [0, 1]]) {
              const n = on.find(([, v]) => v.x === t.x + dx && v.y === t.y + dy)?.[1]
              const whose = v => v.o ?? v.own ?? v.f
              if (n && whose(t) && whose(n)) expect(whose(n)).toBe(whose(t))
            }
          }
          if (t.s === "prot") expect(liftProblem(s.tiles, [id], { team: "boys", me: "x" })).not.toBeNull()
        }
        for (const team of ["boys", "girls"]) expect(s.count[team]).toBe(countOf(s, team))
        expect(JSON.stringify(on.filter(([, t]) => t.start).map(([id, t]) => [id, t.l, t.x, t.y]))).toBe(starters)
      }
      expect(sim.errors).toEqual([])
    })
  }
})

describe("your own unfinished word", () => {
  it("can be cut in two: the loose end becomes your island", () => {
    const r = room()
    const [b, g1] = r.players
    play(r, b, "CATS", 0, 0)
    expect(back(r, b, [2, 0]).ok).toBe(true)
    expect(at(r, 3, 0)).toMatchObject({ s: "island", o: "boys" })
    expect(b.act("done").error).toContain("Fix your island first")
  })
  it("but the other team's can't be cut", () => {
    const r = room()
    const [b, g1] = r.players
    play(r, b, "CATS", 0, 0)
    expect(back(r, g1, [2, 0]).error).toBeTruthy()
  })
})

describe("protected paths", () => {
  // Center C, then X and Y to its right. A girls' word hangs off X; a boys'
  // word hangs off Y, so X holds both and Y holds only the boys'.
  const lay = (girlsAt, boysAt) => {
    const tiles = {
      c: { l: "c", x: 0, y: 0 }, x: { l: "a", x: 1, y: 0 }, y: { l: "t", x: 2, y: 0 },
      g: { l: "s", x: 1, y: 1, o: "girls", by: "p1", at: girlsAt },
      k: { l: "k", x: 2, y: -1, o: "boys", by: "p2", at: boysAt },
    }
    derive(tiles, { isWord: () => true })
    return tiles
  }
  it("shows the shared path in the color of the newest word", () => {
    const t = lay(1, 2)
    expect([t.x.pt, t.y.pt]).toEqual(["boys", "boys"])
  })
  it("keeps the older team's color where the newer word doesn't pass", () => {
    const t = lay(2, 1)
    expect([t.x.pt, t.y.pt]).toEqual(["girls", "boys"])
  })
})

describe("helpful draws", () => {
  const share = (w, ls) => [...ls].reduce((s, l) => s + w[l], 0) / Object.values(w).reduce((s, n) => s + n, 0)
  it("leans toward vowels when the hand has few", () => {
    expect(share(drawWeights([..."rstnkl"]), "aeiou")).toBeGreaterThan(share(drawWeights([]), "aeiou") * 1.5)
  })
  it("leans toward consonants when the hand is mostly vowels", () => {
    expect(share(drawWeights([..."aeioe"]), "aeiou")).toBeLessThan(share(drawWeights([]), "aeiou") * 0.6)
  })
  it("rarely repeats a letter you already have", () => {
    expect(drawWeights([..."ee"]).e).toBeLessThan(drawWeights([]).e * 0.2)
  })
  it("brings a U for a Q", () => {
    expect(drawWeights([..."qrst"]).u).toBeGreaterThan(drawWeights([..."rst"]).u * 5)
  })
  it("doesn't pile on awkward letters", () => {
    expect(drawWeights([..."zae"]).x).toBeLessThan(drawWeights([..."tae"]).x * 0.4)
  })
  it("deals a fresh hand with a sensible mix", () => {
    let vowels = 0, n = 0
    for (let seed = 1; seed <= 40; seed++) {
      const { players } = seatedRoom(2, 2, { gameId: "bananawars", seed })
      players[0].act("start")
      const g = players[0].core.s.game
      for (const id of Object.values(g.hands).flat()) { n++; if ("aeiou".includes(g.tiles[id].l)) vowels++ }
    }
    expect(n).toBeGreaterThan(0)
    expect(vowels / n).toBeGreaterThan(0.3)
    expect(vowels / n).toBeLessThan(0.55)
  })
})

describe("end screen recap", () => {
  it("keeps each submitted word with its team, and each player's letters and swaps", () => {
    const r = room()
    const [b, g] = r.players
    play(r, b, "CAT", 0, 0)
    expect(b.act("done").ok).toBe(true)
    expect(r.g.words).toEqual([{ w: "cat", team: "boys", by: [b.me] }])
    expect(r.g.stats[b.id ?? b.me]).toMatchObject({ letters: 3, swaps: 0 })
    const id = r.g.hands[g.id ?? g.me][0]
    expect(g.act("trade", { move: { id } }).ok).toBe(true)
    expect(r.g.stats[g.id ?? g.me]).toMatchObject({ letters: 0, swaps: 1 })
  })
})

describe("starting words", () => {
  it("are all real words of 10 letters or more", () => {
    expect(STARTERS.filter(w => !isWord(w) || w.length < 10)).toEqual([])
  })

  it("lays two of them crossing on the center, different ones each game", () => {
    const seen = new Set()
    for (let seed = 1; seed <= 40; seed++) {
      const { players } = seatedRoom(1, 1, { gameId: "bananawars", seed })
      players[0].act("start")
      const tiles = onBoard(players[0].core.s.game.tiles).map(([, t]) => t)
      const word = (along, across) => tiles.filter(t => t[across] === 0).sort((a, b) => a[along] - b[along]).map(t => t.l).join("")
      const [a, b] = [word("x", "y"), word("y", "x")]
      expect(STARTERS).toContain(a)
      expect(STARTERS).toContain(b)
      expect(a).not.toBe(b)
      expect(tiles).toHaveLength(a.length + b.length - 1)
      expect(tiles.every(t => t.start && t.s === "start")).toBe(true)
      seen.add(a)
    }
    expect(seen.size).toBeGreaterThan(20)
  })

  it("can't be moved, and either team can build on them right away", () => {
    const r = room(1, 1, { starters: true })
    const [b, g] = r.players
    expect(move(r, b, [0, 0], [0, 30]).error).toContain("stay put")
    expect(back(r, g, [1, 0]).error).toContain("stay put")
    const end = onBoard(r.g.tiles).filter(([, t]) => t.y === 0).sort((p, q) => p[1].x - q[1].x)
    play(r, b, "O", end[0][1].x, 1)
    play(r, g, "O", end.at(-1)[1].x, 1)
    expect(at(r, end[0][1].x, 1)).toMatchObject({ s: "locked", o: "boys" })
    expect(at(r, end[0][1].x, 0).s).toBe("start")
    expect(r.g.count).toEqual({ boys: 30, girls: 30 })
  })

  it("aren't picked up with a word built on them", () => {
    const tiles = { a: { l: "c", x: 0, y: 0, start: true }, b: { l: "a", x: 0, y: 1 }, c: { l: "t", x: 0, y: 2 } }
    expect(rangeOf(tiles, "c", { team: "boys" }).sort()).toEqual(["b", "c"])
  })
})

describe("undo", () => {
  it("steps back through your own moves, one at a time", () => {
    const r = room(2, 1)
    const [b1, b2] = r.players
    play(r, b1, "CAT", 0, 0)
    play(r, b2, "S", 3, 0)
    expect(move(r, b1, [2, 0], [1, 1]).ok).toBe(true)
    expect(b1.act("undo").ok).toBe(true)
    expect(at(r, 2, 0).l).toBe("t")
    expect(b1.act("undo").ok).toBe(true)
    expect(tileAt(r, 2, 0)).toBeUndefined()
    expect(r.g.hands[b1.me]).toHaveLength(HAND - 2)
    expect(b1.act("undo").ok).toBe(true)
    expect(b1.act("undo").ok).toBe(true)
    expect(b1.view.game.undo).toBe(false)
    expect(b1.act("undo").error).toContain("nothing to undo")
    expect(b2.view.game.undo).toBe(true)
  })

  it("puts a letter pulled out of a finished word back as finished", () => {
    const r = room()
    const [b] = r.players
    finished(r, ["CAT", 0, 0], ["TOP", 2, 0, true])
    expect(back(r, b, [2, 0]).ok).toBe(true)
    expect(r.g.count.boys).toBeGreaterThan(30)
    expect(b.act("undo").ok).toBe(true)
    expect(r.g.count.boys).toBe(30)
    expect(onBoard(r.g.tiles).every(([, t]) => t.s === "free")).toBe(true)
  })

  it("gives an island back to the team it was taken from", () => {
    const r = room()
    const [b, g] = r.players
    finished(r, ["CAT", 0, 0])
    play(r, b, "DOG", 10, 10)
    expect(back(r, g, [10, 10]).ok).toBe(true)
    expect(g.act("undo").ok).toBe(true)
    expect(at(r, 11, 10)).toMatchObject({ s: "island", o: "boys" })
    expect(r.g.count).toEqual({ boys: 30, girls: 30 })
  })

  it("can't undo what's been submitted or what someone else has moved", () => {
    const r = room(2, 1)
    const [b1, b2] = r.players
    play(r, b1, "CAT", 0, 0)
    expect(b1.act("done").ok).toBe(true)
    expect(b1.view.game.undo).toBe(false)
    play(r, b1, "S", 3, 0)
    expect(back(r, b2, [3, 0]).ok).toBe(true)
    expect(b1.view.game.undo).toBe(false)
  })
})

describe("turning a strip", () => {
  const tiles = { a: { l: "c", x: 0, y: 1 }, b: { l: "a", x: 1, y: 1 }, c: { l: "t", x: 2, y: 1 }, d: { l: "s", x: 9, y: 1 }, e: { l: "o", x: 1, y: 2 } }
  it("only takes one straight, unbroken line of two or more", () => {
    expect(stripOf(tiles, ["c", "a", "b"])).toEqual({ ids: ["a", "b", "c"], across: true })
    expect(stripOf(tiles, ["b", "e"])).toEqual({ ids: ["b", "e"], across: false })
    for (const ids of [["a"], ["a", "b", "d"], ["a", "b", "e"], ["a", "gone"]]) expect(stripOf(tiles, ids)).toBeNull()
  })
  it("goes down and back across, always reading the right way", () => {
    const down = turned(tiles, stripOf(tiles, ["a", "b", "c"]), 0)
    expect(down).toEqual([["a", 0, 1], ["b", 0, 2], ["c", 0, 3]])
    const now = Object.fromEntries(down.map(([id, x, y]) => [id, { x, y }]))
    expect(turned(now, stripOf(now, ["a", "b", "c"]), 0)).toEqual([["a", 0, 1], ["b", 1, 1], ["c", 2, 1]])
  })
})

describe("Peaceful Mode", () => {
  const peaceful = (b = 1, g = 1) => room(b, g, { mode: "peaceful" })
  it("is the default", () => {
    const { players } = seatedRoom(1, 1, { gameId: "bananawars" })
    players[0].act("start")
    expect(players[0].view.game.peaceful).toBe(true)
  })
  it("keeps a finished word its team's, out of the other team's reach", () => {
    const r = peaceful()
    const [b, g] = r.players
    r.g.tiles.t900 = { l: "c", x: 0, y: 0, start: true }
    play(r, b, "AT", 1, 0)
    expect(b.act("done").data.freed).toHaveLength(2)
    expect(at(r, 2, 0)).toMatchObject({ own: "boys", s: "free" })
    expect(r.g.count.boys).toBe(28)
    expect(back(r, g, [2, 0]).error).toContain("other team's word")
    expect(g.act("place", { moves: [{ id: letter(r, g, "s"), x: 3, y: 0 }] }).error).toContain("touches the other team's word")
    expect(g.act("place", { moves: [{ id: letter(r, g, "o"), x: 2, y: 1 }] }).ok).toBe(false)
    play(r, g, "OB", 0, 1, true)                       // off the starting word's own letter: but O sits under A
  })
  it("lets the team that finished it move it or build on it", () => {
    const r = peaceful(2, 1)
    const [b1, b2] = r.players
    r.g.tiles.t900 = { l: "c", x: 0, y: 0, start: true }
    play(r, b1, "ATS", 1, 0)
    b1.act("done")
    expect(back(r, b2, [3, 0]).ok).toBe(true)
    play(r, b2, "S", 3, 0)
    expect(b2.act("done").data.freed).toHaveLength(1)
    expect(at(r, 3, 0).own).toBe("boys")
  })
  it("doesn't let islands or new words be taken", () => {
    const r = peaceful()
    const [b, g] = r.players
    r.g.tiles.t900 = { l: "c", x: 0, y: 0, start: true }
    play(r, b, "DO", 10, 10)
    play(r, b, "AT", 1, 0)
    expect(at(r, 1, 0).s).toBe("locked")
    expect(back(r, g, [10, 10]).error).toContain("other team's word")
    expect(back(r, g, [2, 0]).ok).toBe(false)
  })
})

describe("who wrote what", () => {
  it("credits a word to everyone who put a letter in it", () => {
    const r = room(2, 1)
    const [b1, b2] = r.players
    play(r, b1, "CA", 0, 0)
    play(r, b2, "T", 2, 0)
    play(r, b1, "OW", 0, 1, true)
    b1.act("done")
    expect(r.g.words.map(w => [w.w, w.by.length])).toEqual(expect.arrayContaining([["cat", 2], ["cow", 1]]))
    expect(r.g.words.find(w => w.w === "cow").by).toEqual([b1.me])
  })
})
