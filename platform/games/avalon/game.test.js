import { describe, it, expect } from "vitest"
import { joinedRoom } from "../../tests/harness.js"
import { QUEST_SIZES } from "./game.js"

const g = c => c.view.game
const roleOf = (room, c) => room.players[0].core.s.game.roles[c.me]
const byId = (room, id) => room.players.find(c => c.me === id)
const evil = (room, c) => ["assassin", "minion"].includes(roleOf(room, c))

function start(n = 5) {
  const room = joinedRoom("avalon", n)
  expect(room.players[0].act("start").ok).toBe(true)
  return room
}

function allReady(room) {
  for (const c of room.players) c.act("ready")
}

// The leader proposes `ids` (or the first players that fit) and records a vote.
function propose(room, ids) {
  const leader = byId(room, g(room.players[0]).leader)
  const size = g(leader).sizes[g(leader).quest - 1]
  const pick = ids ?? g(leader).seats.slice(0, size)
  expect(leader.act("propose", { ids: pick }).ok).toBe(true)
  return { leader, pick }
}

// One quest: everyone on it plays `card` if they can (good can't fail).
function quest(room, card, ids) {
  const { leader, pick } = propose(room, ids)
  expect(leader.act("recordVote", { approved: true }).ok).toBe(true)
  for (const id of pick) byId(room, id).act("playCard", { card })
  expect(g(room.players[0]).phase).toBe("result")
  for (const c of room.players) c.act("ready")
}

const goodIds = room => room.players.filter(c => !evil(room, c)).map(c => c.me)
const evilIds = room => room.players.filter(c => evil(room, c)).map(c => c.me)

describe("the deal", () => {
  for (const [n, good, bad] of [[5, 3, 2], [6, 4, 2], [7, 4, 3], [8, 5, 3], [9, 6, 3], [10, 6, 4]]) {
    it(`${n} players: ${good} good, ${bad} evil, one Merlin and one Assassin`, () => {
      const room = start(n)
      const roles = Object.values(room.players[0].core.s.game.roles)
      expect(roles.filter(r => r === "merlin" || r === "loyal").length).toBe(good)
      expect(roles.filter(r => r === "assassin" || r === "minion").length).toBe(bad)
      expect(roles.filter(r => r === "merlin").length).toBe(1)
      expect(roles.filter(r => r === "assassin").length).toBe(1)
      expect(g(room.players[0]).sizes).toEqual(QUEST_SIZES[n])
    })
  }

  it("needs 5 to 10 players", () => {
    expect(joinedRoom("avalon", 4).players[0].act("start").error).toBe("Need 1 more player to start.")
    expect(joinedRoom("avalon", 11).players[0].act("start").error).toBe("Too many players. The most is 10.")
  })

  it("evil sees evil, Merlin sees evil, loyal servants see nobody", () => {
    const room = start(7)
    const bad = evilIds(room).sort()
    for (const c of room.players) {
      const known = g(c).known.map(k => k.id).sort()
      const r = roleOf(room, c)
      if (r === "merlin") expect(known).toEqual(bad)
      else if (r === "loyal") expect(known).toEqual([])
      else expect(known).toEqual(bad.filter(id => id !== c.me))
      expect(g(c).myCard.role).toBe(r)
    }
  })

  it("set to everyone, all must be ready before the first proposal", () => {
    const room = start(5)
    room.players[0].act("setSetting", { key: "readyShare", value: 1 })
    for (const c of room.players.slice(0, 4)) c.act("ready")
    expect(g(room.players[0]).phase).toBe("reveal")
    room.players[4].act("ready")
    expect(g(room.players[0]).phase).toBe("propose")
  })
})

describe("proposing and voting", () => {
  it("only the leader proposes, with exactly the quest's size", () => {
    const room = start(5)
    allReady(room)
    const leader = byId(room, g(room.players[0]).leader)
    const other = room.players.find(c => c !== leader)
    expect(other.act("propose", { ids: [] }).error).toBe("Only the leader proposes the team.")
    expect(leader.act("propose", { ids: g(leader).seats.slice(0, 3) }).error).toBe("Pick 2 players.")
    expect(leader.act("propose", { ids: [leader.me, leader.me] }).error).toBe("Pick 2 players.")
    expect(leader.act("propose", { ids: g(leader).seats.slice(0, 2) }).ok).toBe(true)
    expect(other.act("recordVote", { approved: true }).error).toBe("Only the leader enters the vote.")
  })

  it("a rejection passes the leader on; five in a row and evil wins", () => {
    const room = start(5)
    allReady(room)
    const seats = g(room.players[0]).seats
    for (let i = 0; i < 4; i++) {
      expect(g(room.players[0]).leader).toBe(seats[i])
      const { leader } = propose(room)
      leader.act("recordVote", { approved: false })
      expect(g(room.players[0]).rejects).toBe(i + 1)
    }
    const { leader } = propose(room)
    leader.act("recordVote", { approved: false })
    expect(room.players[0].view.phase).toBe("ended")
    expect(g(room.players[0]).winner).toBe("evil")
    expect(g(room.players[0]).how).toBe("rejects")
  })

  it("the reject count resets after a quest, and the leader moves on", () => {
    const room = start(5)
    allReady(room)
    const seats = g(room.players[0]).seats
    const { leader } = propose(room)
    leader.act("recordVote", { approved: false })
    quest(room, "success")
    expect(g(room.players[0]).rejects).toBe(0)
    expect(g(room.players[0]).leader).toBe(seats[2])
    expect(g(room.players[0]).quest).toBe(2)
  })
})

describe("quests", () => {
  it("good can only play success; one fail fails it; who played what stays hidden", () => {
    const room = start(5)
    allReady(room)
    const bad = evilIds(room)[0]
    const good = goodIds(room)[0]
    const { leader } = propose(room, [bad, good])
    leader.act("recordVote", { approved: true })
    expect(byId(room, room.players.find(c => c.me !== bad && c.me !== good).me).act("playCard", { card: "fail" }).error).toBe("You're not on this quest.")
    byId(room, good).act("playCard", { card: "fail" })
    expect(g(room.players[0]).played).toEqual([good])
    byId(room, bad).act("playCard", { card: "fail" })
    const v = g(room.players[0])
    expect(v.results).toEqual(["fail"])
    expect(v.reveal.map(c => c.type).sort()).toEqual(["fail", "success"])
    expect(JSON.stringify(room.players.map(c => c.view))).not.toContain(`"${bad}":"fail"`)
  })

  it("quest 4 with 7 or more players needs two fails", () => {
    const room = start(7)
    allReady(room)
    const bad = evilIds(room)
    const good = goodIds(room)
    quest(room, "success", [good[0], good[1]])
    quest(room, "fail", [bad[0], good[0], good[1]])
    quest(room, "success", [good[0], good[1], good[2]])
    // Quest 4: 4 players, one fail.
    quest(room, "fail", [bad[0], good[0], good[1], good[2]])
    expect(g(room.players[0]).results[3]).toBe("success")
  })

  it("the result moves on at half the players ready", () => {
    const room = start(6)
    allReady(room)
    const { leader, pick } = propose(room)
    leader.act("recordVote", { approved: true })
    for (const id of pick) byId(room, id).act("playCard", { card: "success" })
    room.players[0].act("ready")
    room.players[1].act("ready")
    expect(g(room.players[0]).phase).toBe("result")
    room.players[2].act("ready")
    expect(g(room.players[0]).phase).toBe("propose")
  })
})

describe("the ending", () => {
  it("three fails and evil wins", () => {
    const room = start(5)
    allReady(room)
    const bad = evilIds(room)
    const good = goodIds(room)
    quest(room, "fail", [bad[0], good[0]])
    quest(room, "fail", [bad[0], good[0], good[1]])
    quest(room, "fail", [bad[0], good[0]])
    expect(room.players[0].view.phase).toBe("ended")
    expect(g(room.players[0]).winner).toBe("evil")
    // Everyone sees every card at the end.
    expect(g(room.players[0]).known.length).toBe(5)
  })

  function toAssassin(room) {
    allReady(room)
    const good = goodIds(room)
    quest(room, "success", [good[0], good[1]])
    quest(room, "success", [good[0], good[1], good[2]])
    quest(room, "success", [good[0], good[1]])
    expect(g(room.players[0]).phase).toBe("servants")
    const assassin = room.players.find(c => roleOf(room, c) === "assassin")
    expect(room.players.find(c => c !== assassin).act("proceed").error).toBe("Only the Assassin moves on.")
    assassin.act("proceed")
    return assassin
  }

  it("three successes, then the Assassin misses Merlin and good wins", () => {
    const room = start(5)
    const assassin = toAssassin(room)
    const loyal = room.players.find(c => roleOf(room, c) === "loyal")
    expect(assassin.act("assassinate", { target: evilIds(room).find(id => id !== assassin.me) }).error).toBe("Pick one of the good players.")
    assassin.act("assassinate", { target: loyal.me })
    expect(g(room.players[0]).winner).toBe("good")
  })

  it("the Assassin names Merlin and evil wins", () => {
    const room = start(5)
    const assassin = toAssassin(room)
    const merlin = room.players.find(c => roleOf(room, c) === "merlin")
    assassin.act("assassinate", { target: merlin.me })
    expect(g(room.players[0]).winner).toBe("evil")
    expect(g(room.players[0]).how).toBe("merlin")
  })
})

describe("leaving", () => {
  it("goes back to the lobby: Avalon can't continue without anyone", () => {
    const room = start(6)
    allReady(room)
    room.players[0].act("remove", { playerId: room.players[1].me })
    expect(room.players[0].view.phase).toBe("lobby")
  })

  it("an away leader holds the game up and offers no Continue without", () => {
    const room = start(5)
    allReady(room)
    const leader = byId(room, g(room.players[0]).leader)
    leader.disconnect()
    room.sim.advance(16_000)
    const other = room.players.find(c => c !== leader)
    expect(other.view.stuck).toEqual([leader.me])
    other.act("openVote", { kind: "stuck" })
    expect(other.view.vote.choices).toEqual(["wait", "lobby", "else"])
  })
})

describe("fuzz and duplicates", () => {
  for (let seed = 1; seed <= 25; seed++) {
    it(`random play, seed ${seed}`, () => {
      let s = seed
      const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
      const pick = arr => arr[Math.floor(rng() * arr.length)]
      const room = start(5 + Math.floor(rng() * 6))
      const { sim, players } = room
      for (let step = 0; step < 600 && players[0].view.phase === "playing"; step++) {
        const c = pick(players)
        const v = g(c)
        const action = pick(["ready", "propose", "recordVote", "playCard", "proceed", "assassinate", "pause", "resume"])
        const size = v.sizes[v.quest - 1]
        const args = {
          propose: { ids: [...v.seats].sort(() => rng() - 0.5).slice(0, rng() < 0.8 ? size : size + 1) },
          recordVote: { approved: rng() < 0.6 },
          playCard: { card: pick(["success", "fail"]) },
          assassinate: { target: pick(v.seats) },
        }[action] ?? {}
        c.act(action, args)
        expect(sim.errors).toEqual([])
        if (players[0].view.phase !== "playing") break
        expect(["reveal", "propose", "vote", "mission", "result", "servants", "assassination"]).toContain(g(players[0]).phase)
        expect(g(players[0]).rejects).toBeLessThan(5)
      }
    })
  }

  it("sending every action twice gives the same game as once", () => {
    function run(times) {
      const room = start(5)
      const twice = (c, a, args) => { for (let i = 0; i < times; i++) c.act(a, args) }
      for (const c of room.players) twice(c, "ready")
      const leader = byId(room, g(room.players[0]).leader)
      const ids = g(leader).seats.slice(0, 2)
      twice(leader, "propose", { ids })
      twice(leader, "recordVote", { approved: false })
      const next = byId(room, g(room.players[0]).leader)
      twice(next, "propose", { ids })
      twice(next, "recordVote", { approved: true })
      for (const id of ids) twice(byId(room, id), "playCard", { card: "fail" })
      for (const c of room.players) twice(c, "ready")
      const st = JSON.parse(JSON.stringify(room.players[0].core.s))
      delete st.seq
      return st
    }
    expect(run(2)).toEqual(run(1))
  })
})
