import { describe, it, expect } from "vitest"
import { seatedRoom } from "../../tests/harness.js"

const g = c => c.view.game
const st = room => room.players[0].core.s.game
const byId = (room, id) => room.players.find(c => c.me === id)
const sideOf = c => c.view.players.find(p => p.id === c.me)?.team

function teams(boys = 2, girls = 2, settings = {}) {
  const room = seatedRoom(boys, girls, { gameId: "hearingvoices" })
  for (const [key, value] of Object.entries(settings)) expect(room.players[0].act("setSetting", { key, value }).ok).toBe(true)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

// A Collaborative room: the mode is set before anyone picks a side.
function collabRoom(n = 3, extra = {}) {
  const { sim, players } = joinedRoomWith(n)
  players[0].act("setSetting", { key: "mode", value: "collab" })
  for (const [key, value] of Object.entries(extra)) players[0].act("setSetting", { key, value })
  return { sim, players }
}
function joinedRoomWith(n) {
  // Joining needs a side while the mode is Teams, so join on sides, then switch.
  const half = Math.ceil(n / 2)
  return seatedRoom(half, n - half, { gameId: "hearingvoices" })
}

const giver = room => byId(room, g(room.players[0]).giver)
const submitter = room => byId(room, g(room.players[0]).submitter)

function begin(room) {
  expect(giver(room).act("begin").ok).toBe(true)
}

// The side picks `slug` and the submitter locks it in.
function guess(room, right = true) {
  const sub = submitter(room)
  const correct = st(room).correct
  const slug = right ? correct : st(room).cards.find(c => c !== correct)
  expect(sub.act("select", { slug }).ok).toBe(true)
  expect(sub.act("submit", { nonce: g(sub).nonce }).ok).toBe(true)
}

function timeUp(room) {
  room.sim.advance(room.players[0].view.settings.turnSeconds * 1000)
}

function endRound(room) {
  for (const c of room.players) c.act("ready")
}

describe("teams", () => {
  it("a Boys turn then a Girls turn per round, as many rounds as the bigger side", () => {
    const room = teams(3, 2)
    const v = g(room.players[0])
    expect(v.turnsTotal).toBe(6)
    expect(v.team).toBe("boys")
    expect(v.phase).toBe("reveal")
    expect(sideOf(giver(room))).toBe("boys")
    expect(sideOf(submitter(room))).toBe("boys")
    expect(v.submitter).not.toBe(v.giver)
    expect(v.cards.length).toBe(8)
    expect(new Set(v.cards).size).toBe(8)
  })

  it("only the clue-giver starts, and only they see the secret card", () => {
    const room = teams()
    expect(submitter(room).act("begin").error).toBe("The clue-giver starts the turn.")
    begin(room)
    for (const c of room.players) expect(g(c).correct).toBe(c === giver(room) ? st(room).correct : undefined)
  })

  it("the side taps, only the submitter submits; the other side and the clue-giver can't tap", () => {
    const room = teams(2, 2, { correctPoints: 3, wrongPoints: -2 })
    begin(room)
    const foe = room.players.find(c => sideOf(c) === "girls")
    const slug = st(room).cards[0]
    expect(foe.act("select", { slug }).error).toBe("Don't guess! It's the other side's turn.")
    expect(giver(room).act("select", { slug }).error).toBe("You're doing the voices.")
    const sub = submitter(room)
    expect(sub.act("submit", {}).error).toBe("Pick a card first.")
    guess(room, true)
    expect(g(sub).scores.boys).toBe(3)
    guess(room, false)
    expect(g(sub).scores.boys).toBe(1)
    expect(g(sub).entries.map(e => e.right)).toEqual([true, false])
  })

  it("the secret card changes after every guess; a stale submit does nothing", () => {
    const room = teams()
    begin(room)
    for (let i = 0; i < 10; i++) {
      const before = st(room).correct
      guess(room, i % 2 === 0)
      expect(st(room).correct).not.toBe(before)
    }
    const sub = submitter(room)
    sub.act("select", { slug: st(room).cards[0] })
    expect(sub.act("submit", { nonce: g(sub).nonce - 1 }).ok).toBe(true)
    expect(g(sub).entries.length).toBe(10)
  })

  it("time's up shows the card nobody got; End round is 50%+; then the Girls", () => {
    const room = teams()
    begin(room)
    guess(room)
    timeUp(room)
    const v = g(room.players[0])
    expect(v.phase).toBe("timeup")
    expect(v.pending).toBe(st(room).correct)
    room.players[0].act("ready")
    expect(g(room.players[0]).phase).toBe("timeup")
    room.players[1].act("ready")
    expect(g(room.players[0]).phase).toBe("reveal")
    expect(g(room.players[0]).team).toBe("girls")
    expect(g(room.players[0]).history.length).toBe(1)
  })

  it("plays through to a winner", () => {
    const room = teams()
    for (let t = 0; t < 4; t++) {
      begin(room)
      if (g(room.players[0]).team === "girls") guess(room)
      timeUp(room)
      endRound(room)
    }
    const v = room.players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.teams).toEqual({ boys: 0, girls: 4 })
    expect(room.sim.records).toEqual([])
  })

  it("the submitter role spreads around", () => {
    const room = teams(4, 2)
    const subs = []
    for (let t = 0; t < 8; t++) {
      if (g(room.players[0]).team === "boys") subs.push(g(room.players[0]).submitter)
      begin(room)
      timeUp(room)
      endRound(room)
    }
    expect(new Set(subs).size).toBeGreaterThanOrEqual(3)
  })

  it("a turn length change starts with the next turn; pause holds the clock", () => {
    const room = teams(2, 2, { turnSeconds: 30 })
    begin(room)
    room.players[0].act("setSetting", { key: "turnSeconds", value: 60 })
    room.players[2].act("pause")
    room.sim.advance(100_000)
    expect(g(room.players[0]).phase).toBe("live")
    room.players[3].act("resume")
    room.sim.advance(30_000)
    expect(g(room.players[0]).phase).toBe("timeup")
    endRound(room)
    begin(room)
    room.sim.advance(45_000)
    expect(g(room.players[0]).phase).toBe("live")
  })
})

describe("collaborative", () => {
  it("needs 3, no sides; one turn each; anyone but the clue-giver taps", () => {
    const { players, sim } = collabRoom(3)
    expect(players[0].view.players.length).toBe(3)
    expect(players[0].act("start").ok).toBe(true)
    const room = { players, sim }
    const v = g(players[0])
    expect(v.collab).toBe(true)
    expect(v.turnsTotal).toBe(3)
    begin(room)
    guess(room, true)
    guess(room, false)
    expect(g(players[0]).score).toBe(1)
  })

  it("the final score goes on the high scores (not for a Dummy Game)", () => {
    const { players, sim } = collabRoom(4)
    players[0].act("start")
    const room = { players, sim }
    for (let t = 0; t < 4; t++) {
      begin(room)
      guess(room)
      timeUp(room)
      endRound(room)
    }
    const v = players[0].view
    expect(v.phase).toBe("ended")
    expect(v.result.coop.title).toBe("Final score: 8")
    expect(sim.records.length).toBe(1)
    expect(sim.records[0].key).toBe("hv:highscores")
    expect(sim.records[0].items[0]).toMatchObject({ score: 8, playerCount: 4 })
    expect(v.game.highScores[0].score).toBe(8)
    expect(v.game.myEntryAt).toBe(v.game.highScores[0].at)
  })

  it("switching modes: 4 players need 2 a side in Teams, 3 is enough together", () => {
    const room = seatedRoom(3, 0, { gameId: "hearingvoices" })
    expect(room.players[0].act("start").error).toBe("Girls need 2 more to start.")
    room.players[0].act("setSetting", { key: "mode", value: "collab" })
    expect(room.players[0].act("start").ok).toBe(true)
  })
})

describe("leaving", () => {
  it("Teams: a clue-giver who leaves is replaced by a teammate, turn counts stay even", () => {
    const room = teams(3, 3)
    const gv = giver(room)
    begin(room)
    guess(room)
    room.players[3].act("remove", { playerId: gv.me })
    const v = g(room.players[3])
    expect(v.phase).toBe("reveal")
    expect(v.team).toBe("boys")
    expect(v.giver).not.toBe(gv.me)
    expect(st(room).turns.filter(t => t.team === "boys").length).toBe(3)
    expect(st(room).turns.every(t => t.giver !== gv.me)).toBe(true)
    expect(v.history.length).toBe(1)
  })

  it("Collaborative: a clue-giver who leaves loses their turn", () => {
    const { players, sim } = collabRoom(4)
    players[0].act("start")
    const room = { players, sim }
    const gv = giver(room)
    const other = players.find(c => c !== gv)
    other.act("remove", { playerId: gv.me })
    expect(g(other).turnsTotal).toBe(3)
    expect(g(other).turnNo).toBe(1)
    expect(g(other).giver).not.toBe(gv.me)
  })

  it("a submitter who leaves is replaced", () => {
    const room = teams(3, 2)
    begin(room)
    const sub = submitter(room)
    room.players[3].act("remove", { playerId: sub.me })
    const next = submitter(room)
    expect(next).not.toBe(sub)
    expect(sideOf(next)).toBe("boys")
    expect(next.me).not.toBe(g(room.players[3]).giver)
  })

  it("Teams: a side dropping below 2 goes back to the lobby", () => {
    const room = teams(2, 3)
    room.players[3].act("remove", { playerId: room.players[0].me })
    expect(room.players[3].view.phase).toBe("lobby")
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const isCollab = rng() < 0.4
      const room = isCollab ? collabRoom(3 + Math.floor(rng() * 3), { turnSeconds: 15 }) : seatedRoom(2 + Math.floor(rng() * 2), 2 + Math.floor(rng() * 2), { gameId: "hearingvoices" })
      if (!isCollab) room.players[0].act("setSetting", { key: "turnSeconds", value: 15 })
      expect(room.players[0].act("start").ok).toBe(true)
      const { sim, players } = room
      for (let step = 0; step < 700 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const v = g(c)
        if (!v) break
        const action = pick(["begin", "select", "select", "submit", "ready", "pause", "resume", "remove"])
        if (action === "remove" && rng() > 0.02) continue
        const args = {
          select: { slug: pick(v.cards) },
          submit: { nonce: rng() < 0.8 ? v.nonce : v.nonce - 1 },
          remove: { playerId: pick(players).me },
        }[action] ?? {}
        c.act(action, args)
        if (rng() < 0.15) sim.advance(Math.floor(rng() * 20_000))
        expect(sim.errors).toEqual([])
        const live = players.find(p => p.view?.me)?.view ?? players[0].view
        if (live.phase !== "playing") break
        expect(["reveal", "live", "timeup"]).toContain(live.game.phase)
        expect(live.game.giver).toBeTruthy()
        expect(live.game.submitter).toBeTruthy()
        expect(live.game.submitter).not.toBe(live.game.giver)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = teams()
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      twice(giver(room), "begin")
      const sub = submitter(room)
      const nonce = g(sub).nonce
      twice(sub, "select", { slug: st(room).correct })
      twice(sub, "submit", { nonce })
      room.sim.advance(45_000)
      for (const c of room.players) twice(c, "ready")
      const state = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete state.seq
      return state
    }
    expect(run(2)).toEqual(run(1))
  })
})
