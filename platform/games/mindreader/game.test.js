import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { keyOf, nextBase, singular, isGibberish } from "./words.js"
import { parseReply } from "./phrases.js"
// Long enough for any reveal: the check, then every word worst to best.
const revealMs = n => 12_000 + n * 3_500

const g = c => c.view.game
const state = c => c.core.s.game

// A started game with the first word fixed, past the countdown. `judge` says
// which typed words Claude would call phrases, and which are the same word.
function start(n = 3, { settings = {}, base = "sand", phrases = [], same = [], fail = false } = {}) {
  const room = joinedRoom("mindreader", n)
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  room.sim.runTask = (name, { words }) => fail ? null : {
    phrases: words.map((w, i) => (phrases.includes(w.toLowerCase()) ? i : -1)).filter(i => i >= 0),
    same: same.map(s => s.map(w => words.indexOf(w)).filter(i => i >= 0)).filter(s => s.length > 1),
  }
  expect(room.players[0].act("start").ok).toBe(true)
  state(room.players[0]).base = base
  state(room.players[0]).chain = [base]
  room.sim.advance(3000)
  return room
}
const type = (c, ...words) => words.forEach(text => expect(c.act("addWord", { text }), text).toMatchObject({ ok: true }))
const allDone = players => players.forEach(c => c.act("finishTyping"))
function reveal(room) {
  allDone(room.players.filter(c => c.me))
  room.sim.advance(revealMs(50))
}
const pickerOf = room => room.players.find(c => c.me && c.me === g(c).picker)
const chipAt = (c, text) => g(c).chips.findIndex(x => x.text === text)

describe("comparing words", () => {
  it("ignores capitals, spaces, plurals and the base word at the front", () => {
    for (const w of ["castle", "Castles", "sandcastle", "Sand Castle", "sand-castles", " SANDCASTLES "]) expect(keyOf(w, "sand"), w).toBe("castle")
    expect(keyOf("mice", "cat")).toBe(keyOf("mouse", "cat"))
    expect(keyOf("firemen", "truck")).toBe(keyOf("fireman", "truck"))
    expect(keyOf("running", "shoe")).toBe(keyOf("run", "shoe"))
    expect(keyOf("hoping", "x")).toBe("hope")
    expect(keyOf("ice cream cone", "ice cream")).toBe("cone")
    expect(keyOf("couch", "x")).not.toBe(keyOf("sofa", "x"))
    expect(keyOf("asdfgh", "x")).toBe(keyOf("ASDFGH", "x"))
    expect(keyOf("sandy", "sand")).toBe("sandy")
    expect(keyOf("string", "x")).toBe("string")
  })
  it("sees when there's only the base word", () => {
    for (const w of ["sand", "Sand ", "sands"]) expect(keyOf(w, "sand")).toBe("")
  })
  it("makes plurals singular, and leaves other words alone", () => {
    const pairs = { dogs: "dog", berries: "berry", cookies: "cookie", boxes: "box", wolves: "wolf", leaves: "leaf", beaches: "beach", shoes: "shoe", heroes: "hero", running: "running", bus: "bus", glass: "glass", pants: "pants", news: "news", grass: "grass", tennis: "tennis" }
    for (const [a, b] of Object.entries(pairs)) expect(singular(a), a).toBe(b)
  })
  it("turns a pick into the next base word", () => {
    expect(nextBase("dogs", "cat", false)).toBe("dog")
    expect(nextBase("running", "shoe", false)).toBe("running")
    expect(nextBase("sandcastle", "sand", true)).toBe("castle")
    expect(nextBase("sand castles", "sand", false)).toBe("castle")
    expect(nextBase("carpet", "car", false)).toBe("carpet")
    expect(nextBase("Star Wars", "space", false)).toBe("Star War")
    expect(nextBase("t-shirt", "x", false)).toBe("t-shirt")
    expect(nextBase("🏰", "sand", false)).toBe("🏰")
  })
  it("only drops obvious gibberish", () => {
    for (const w of ["sdfkjhg", "aaaaaa", "xxx ggg", "!!!"]) expect(isGibberish(w), w).toBe(true)
    for (const w of ["castle", "casttle", "Beyonce", "rhythm", "hmm ok", "7up"]) expect(isGibberish(w), w).toBe(false)
  })
})

describe("Claude's reply", () => {
  const words = ["castle", "sandpaper", "stick", "bite off more than you can chew", "wetting", "wetter"]
  it("counts a word only when its whole phrase is written out", () => {
    const reply = p => parseReply(JSON.stringify({ phrases: p, same: [] }), "sand", words).phrases
    expect(reply(["sand castle", "sandpaper"])).toEqual([0, 1])
    expect(reply(["Sandcastle", "sand paper"])).toEqual([0, 1])
    expect(reply(["bite off more than you can chew", "castle", "stick", "sand dollar", 4])).toEqual([])
  })
  it("finds the words it groups, and ignores anything after the first object", () => {
    expect(parseReply('Sure: {"phrases":[],"same":[["wetting","sand wetter"],["nope","stick"]]}\nActually {"phrases":["sand stick"]}', "sand", words)).toEqual({ phrases: [], same: [[4, 5]] })
    expect(() => parseReply("no idea", "sand", words)).toThrow()
    expect(() => parseReply("{}", "sand", words)).toThrow()
  })
})

describe("typing", () => {
  it("needs 3 to 10 players, and hides the word until the countdown ends", () => {
    expect(joinedRoom("mindreader", 2).players[0].act("start").error).toBe("Need 1 more player to start.")
    expect(joinedRoom("mindreader", 11).players[0].act("start").error).toBe("Too many players. The most is 10.")
    const { sim, players } = joinedRoom("mindreader", 3)
    players[0].act("start")
    expect(g(players[0]).base).toBeNull()
    expect(players[0].act("addWord", { text: "x" }).error).toBe("Wait for the word.")
    sim.advance(3000)
    expect(g(players[0]).base).toBeTruthy()
    expect(g(players[0]).total).toBe(4)
  })
  it("keeps words private and refuses repeats and the base word", () => {
    const { players: [a, b] } = start()
    type(a, "castle")
    expect(g(a).mine).toEqual(["castle"])
    expect(JSON.stringify(b.view)).not.toContain("castle")
    expect(a.act("addWord", { text: "Sandcastles" }).error).toBe("You already have that one.")
    expect(a.act("addWord", { text: "sand" }).error).toBe("That's the base word. Add something to it.")
    expect(a.act("addWord", { text: "  " }).error).toBe("Type a word first.")
    a.act("finishTyping")
    expect(a.act("addWord", { text: "dune" }).error).toBe("You've already tapped Done.")
  })
  it("ends the moment the clock runs out", () => {
    const { sim, players: [a] } = start(3, { settings: { seconds: 10 } })
    type(a, "castle")
    sim.advance(9_900)
    expect(g(a).phase).toBe("typing")
    sim.advance(100)
    expect(g(a).phase).toBe("reveal")
  })
  it("a typing time changed mid-game starts next round", () => {
    const room = start()
    const [a] = room.players
    a.act("setSetting", { key: "seconds", value: 45 })
    expect(a.view.settings.seconds).toBe(20)
    type(a, "castle")
    reveal(room)
    pickerOf(room).act("pickWord", { chip: 0 })
    expect(a.view.settings.seconds).toBe(45)
  })
})

describe("scoring", () => {
  it("is a point per other player, doubled for a phrase, and 2 for a phrase alone", () => {
    const room = start(4, { phrases: ["castle", "sand castle", "dollar"] })
    const [a, b, c, d] = room.players
    type(a, "castle", "beach")
    type(b, "sand castle", "beaches")
    type(c, "castle", "dollar")
    type(d, "dune")
    allDone(room.players)
    expect(g(a).phase).toBe("reveal")
    expect(g(a).chips[0]).toMatchObject({ by: a.me, text: "castle", k: 0, phrase: true, n: 2, pts: 4 })
    room.sim.advance(revealMs(7))
    expect(g(a).phase).toBe("pick")
    expect(g(a).scores).toEqual({ [a.me]: 4 + 1, [b.me]: 4 + 1, [c.me]: 4 + 2, [d.me]: 0 })
  })
  it("reveals each different word once, fewest points first, a match after a real term worth the same", () => {
    const room = start(4, { phrases: ["dollar", "castle"] })
    const [a, b, c, d] = room.players
    type(a, "castle", "beach", "dune")
    type(b, "castle", "beach", "toes")
    type(c, "castle", "dollar")
    type(d, "castle")
    allDone(room.players)
    const text = k => g(a).chips.find(x => x.k === k).text
    expect(g(a).startAt).not.toBeNull()
    expect(g(a).order.map(o => text(o.k))).toEqual(["dune", "toes", "dollar", "beach", "castle"])
    const at = g(a).order.map(o => o.at)
    expect(at).toEqual([...at].sort((x, y) => x - y))
    room.sim.advance(revealMs(8))
    expect(g(a).phase).toBe("pick")
  })
  it("merges forms Claude calls the same word, and only scores your better one", () => {
    const room = start(3, { base: "bed", phrases: ["bedwetter"], same: [["bedwetter", "bedwetting"]] })
    const [a, b] = room.players
    type(a, "bedwetter", "bedwetting")
    type(b, "bedwetting")
    reveal(room)
    expect(g(a).scores[a.me]).toBe(2)
    expect(g(a).scores[b.me]).toBe(1)
  })
  it("doesn't merge unrelated words, whatever Claude says", () => {
    const room = start(3, { base: "snow", same: [["ball", "boots", "flake", "man", "maid"]] })
    const [a, b, c] = room.players
    type(a, "ball", "maid"); type(b, "boots", "man"); type(c, "flake")
    reveal(room)
    expect(Object.values(g(a).scores)).toEqual([0, 0, 0])
  })
  it("asks Claude once for a word typed with and without the base word", () => {
    const room = start(3, { phrases: ["castle"] })
    const [a, b, c] = room.players
    type(a, "castle"); type(b, "Sandcastle"); type(c, "sand castle", "dunes", "dune buggy")
    reveal(room)
    expect(room.sim.tasks[0].input.words).toEqual(["castle", "dunes", "dune buggy"])
    expect(g(a).chips.filter(x => x.phrase).map(x => x.pts)).toEqual([4, 4, 4])
  })
  it("never sends gibberish to Claude, but identical gibberish still matches", () => {
    const room = start()
    const [a, b] = room.players
    type(a, "sdfkjhg", "castle")
    type(b, "sdfkjhg")
    reveal(room)
    expect(room.sim.tasks[0].input).toEqual({ base: "sand", words: ["castle"] })
    expect(g(a).scores[a.me]).toBe(1)
  })
  it("scores on matches alone when the check fails or never comes back", () => {
    for (const hold of [false, true]) {
      const room = start(3, { fail: true })
      room.sim.holdTasks = hold
      const [a, b] = room.players
      type(a, "castle")
      type(b, "castle")
      allDone(room.players)
      // A check that never answers holds the reveal back for its 10 seconds.
      room.sim.advance(1_000)
      expect(g(a).startAt == null).toBe(hold)
      room.sim.advance(10_000 + revealMs(2))
      expect(g(a)).toMatchObject({ phase: "pick", failed: true, scores: { [a.me]: 1, [b.me]: 1 } })
    }
  })
  it("ignores an answer from a round that's over", () => {
    const room = start()
    room.sim.holdTasks = true
    type(room.players[0], "castle")
    allDone(room.players)
    room.sim.advance(13_000)
    pickerOf(room).act("pickWord", { chip: 0 })
    const [t] = room.sim.tasks
    const before = JSON.stringify(state(room.players[0]))
    room.sim.apply(t.core, t.core.taskDone(t.id, { phrases: [0], same: [] }))
    expect(JSON.stringify(state(room.players[0]))).toBe(before)
  })
})

describe("the chain", () => {
  it("everyone picks once a lap in the same order, then the game ends", () => {
    const room = start(3, { settings: { laps: 2 } })
    const [a] = room.players
    const picked = []
    expect(g(a).total).toBe(7)
    for (let r = 0; r < 7; r++) {
      type(a, `thing${r}`)
      reveal(room)
      if (r === 6) break
      expect(g(a).phase).toBe("pick")
      const p = pickerOf(room)
      picked.push(p.me)
      const other = room.players.find(c => c !== p)
      expect(other.act("pickWord", { chip: 0 }).error).toBe("It isn't your turn to pick.")
      expect(p.act("pickWord", { chip: 9 }).error).toBe("Pick one of the words.")
      expect(p.act("pickWord", { chip: 0 }).ok).toBe(true)
      expect(g(a).pickedBy).toBe(p.me)
      room.sim.advance(3000)
      expect(g(a).base).toBe(`thing${r}`)
    }
    expect(new Set(picked.slice(0, 3)).size).toBe(3)
    expect(picked.slice(3)).toEqual(picked.slice(0, 3))
    expect(g(a).phase).toBe("wrap")
    room.players.slice(0, 2).forEach(c => c.act("ready"))
    expect(a.view.phase).toBe("ended")
    expect(g(a).chain).toHaveLength(7)
    expect(g(a).past).toHaveLength(7)
    expect(g(a).past[6].words).toEqual([{ by: a.me, text: "thing6", n: 0, pts: 0, phrase: false }])
    expect(a.view.result.players).toHaveLength(3)
  })
  it("picks a random word when nobody typed, using up the turn", () => {
    const room = start()
    const [a, b] = room.players
    allDone(room.players)
    expect(g(a).phase).toBe("wrap")
    a.act("ready"); b.act("ready")
    expect(g(a)).toMatchObject({ phase: "typing", ri: 1, pickedBy: null })
  })
})

describe("leaving", () => {
  it("drops their picks, keeps their words, and passes a pick on", () => {
    const room = start(4)
    const [a] = room.players
    room.players.forEach((c, i) => type(c, i < 2 ? "castle" : `word${i}`))
    reveal(room)
    const p = pickerOf(room)
    const total = g(a).total
    p.act("leave")
    const left = room.players.find(c => c.me)
    expect(g(left)).toMatchObject({ phase: "pick", total: total - 1 })
    expect(g(left).chips).toHaveLength(4)
    expect(pickerOf(room)).toBeTruthy()
  })
  it("at any moment leaves a game that can still finish", () => {
    for (const when of ["countdown", "typing", "reveal", "pick", "wrap"]) {
      const room = start(4)
      const quitter = room.players[3]
      const others = room.players.slice(0, 3)
      for (let r = 0; r < 12 && others[0].view.phase === "playing"; r++) {
        const at = phase => { if (when === phase && quitter.me) quitter.act("leave") }
        if (r > 0) { at("countdown"); room.sim.advance(3000) }
        at("typing")
        if (r !== 1) type(others[0], `thing${r}`)
        allDone(room.players.filter(c => c.me))
        at("reveal")
        room.sim.advance(revealMs(5))
        at(g(others[0]).phase)
        if (g(others[0]).phase === "pick") pickerOf(room).act("pickWord", { chip: 0 })
        else others.forEach(c => others[0].view.phase === "playing" && g(c).phase === "wrap" && c.act("ready"))
      }
      expect(others[0].view.phase, when).toBe("ended")
      expect(room.sim.errors).toEqual([])
    }
  })
})
