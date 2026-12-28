import { describe, it, expect } from "vitest"
import { Sim, seatedRoom, joinedRoom, profile } from "./harness.js"
import { readyCount, readyNeeded } from "../worker/room/lobbyRules.js"
import { DUMMY_DELETE_MS, EMPTY_DELETE_MS } from "../worker/room/core.js"
import { oldGameRedirect, RENAMED } from "../worker/redirect.js"

const game = c => c.view.game

function toCards(sim, players) {
  const { boy, girl } = game(players[0]).matchups[game(players[0]).round - 1]
  players.find(c => c.me === boy).act("raceReady")
  players.find(c => c.me === girl).act("raceReady")
  sim.advance(3000)
  return { boy, girl }
}

describe("connection", () => {
  it("sends a full snapshot on every connect, and seq only goes up", () => {
    const { sim, players } = seatedRoom(2, 2)
    const a = players[0]
    expect(a.view.players).toHaveLength(4)
    a.disconnect()
    players[1].act("start")
    a.connect()
    expect(a.view.phase).toBe("playing")
    expect(a.view.me).toBe(a.seats[a.code].playerId)
    const seqs = players[1].views
    expect([...seqs].sort((x, y) => x - y)).toEqual(seqs)
  })

  it("puts a reopened link back in the same seat, team and all", () => {
    const { sim, players } = seatedRoom(2, 2)
    const g1 = players[2]
    const id = g1.me
    g1.disconnect()
    sim.advance(60_000)
    g1.connect()
    expect(g1.me).toBe(id)
    expect(g1.view.players.find(p => p.id === id)).toMatchObject({ team: "girls", presence: "here" })
  })

  it("never shows a view from someone else's seat (seat keys, not names)", () => {
    const { sim, players } = seatedRoom(2, 2)
    const stranger = sim.client(profile("B1")).connect()
    expect(stranger.me).toBe(null)
    expect(stranger.act("start").ok).toBe(false)
  })

  it("sends views before the reply to the action that caused them", () => {
    const { players } = seatedRoom(2, 2)
    const order = []
    const orig = players[0].receive.bind(players[0])
    players[0].receive = msg => { order.push(msg.t); orig(msg) }
    players[0].act("start")
    expect(order).toEqual(["view", "reply"])
  })
})

describe("joining", () => {
  it("asks 'Take over this seat?' for a second device with the same name", () => {
    const { sim, players } = seatedRoom(2, 2)
    const laptop = sim.client(profile("B1")).connect()
    const r = laptop.join("boys")
    expect(r).toMatchObject({ ok: false, code: "seat_taken" })
    expect(r.error).toBe("B1 is already in this game. Take over this seat?")
    const old = players[0]
    const oldId = old.me
    expect(laptop.join("boys", { takeover: true }).ok).toBe(true)
    expect(laptop.me).toBe(oldId)
    expect(old.me).toBe(null)
    expect(old.seats[old.code]).toBeUndefined()
    expect(laptop.view.players).toHaveLength(4)
  })

  it("seats nobody mid-game; late arrivals watch the public view", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const late = sim.client(profile("Late")).connect()
    expect(late.join("boys").error).toBe("This game has started. You'll join the next one.")
    expect(late.view.game.matchups).toBeDefined()
    expect(late.view.watchers).toEqual(["Late"])
  })

  it("only joined players can remove someone, change settings or start", () => {
    const { sim, players } = seatedRoom(2, 2)
    const viewer = sim.client(null).connect()
    expect(viewer.act("remove", { playerId: players[1].me }).error).toBe("Join the game first.")
    expect(viewer.act("start").error).toBe("Join the game first.")
    expect(players[0].act("remove", { playerId: players[1].me }).ok).toBe(true)
    expect(players[0].view.players).toHaveLength(3)
    expect(players[1].me).toBe(null)
  })

  it("Leave in the lobby frees the seat", () => {
    const { players } = seatedRoom(2, 2)
    players[3].act("leave")
    expect(players[0].view.players.map(p => p.name)).toEqual(["B1", "B2", "G1"])
    expect(players[3].me).toBe(null)
  })
})

describe("presence", () => {
  it("marks a player away after 15 s with no socket, and back the moment they return", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const g2 = players[3]
    g2.disconnect()
    sim.advance(14_000)
    expect(players[0].view.players[3].presence).toBe("here")
    sim.advance(2_000)
    expect(players[0].view.players[3].presence).toBe("away")
    g2.connect()
    expect(players[0].view.players[3].presence).toBe("here")
  })

  it("treats a silent socket as gone from its last heartbeat", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const lastSeen = sim.t
    const connId = players[3].goSilent()
    sim.advance(25_000)
    sim.apply(players[0].core, players[0].core.dropStale(connId, lastSeen))
    sim.advance(1)
    expect(players[0].view.players[3].presence).toBe("away")
  })
})

describe("stuck game", () => {
  it("shows the Options bar only when the game waits on someone away, and the vote passes at 50%+ of those here", () => {
    const { sim, players } = seatedRoom(3, 3)
    players[0].act("start")
    const { boy } = toCards(sim, players)
    const away = players.find(c => c.me === boy)
    away.disconnect()
    sim.advance(16_000)
    const rest = players.filter(c => c !== away)
    expect(rest[0].view.stuck).toEqual([boy])
    rest[0].act("openVote", { kind: "stuck" })
    expect(rest[1].view.vote.choices).toEqual(["wait", "continue", "lobby", "else"])
    rest[0].act("castVote", { choice: "lobby" })
    rest[1].act("castVote", { choice: "lobby" })
    expect(rest[0].view.phase).toBe("playing")
    rest[2].act("castVote", { choice: "lobby" })
    expect(rest[0].view.phase).toBe("lobby")
    expect(rest[0].view.players).toHaveLength(6)
  })

  it("closes the vote and the bar the moment the player comes back", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const { girl } = toCards(sim, players)
    const away = players.find(c => c.me === girl)
    away.disconnect()
    sim.advance(16_000)
    players[0].act("openVote", { kind: "stuck" })
    expect(players[0].view.vote).not.toBe(null)
    away.connect()
    expect(players[0].view.vote).toBe(null)
    expect(players[0].view.stuck).toEqual([])
  })

  it("an away player never holds up a 50%+ screen", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const { boy, girl } = toCards(sim, players)
    const watchers = players.filter(c => c.me !== boy && c.me !== girl)
    watchers[0].act("proposeWinner", { winner: boy })
    watchers[1].disconnect()
    players.find(c => c.me === girl).disconnect()
    sim.advance(16_000)
    expect(players[0].view.game.round).toBe(2)
  })

  it("the Menu's Back to lobby is the same vote", () => {
    const { players } = seatedRoom(2, 2)
    players[0].act("start")
    players[0].act("openVote", { kind: "menu" })
    expect(players[1].view.vote.choices).toEqual(["keep", "lobby", "else"])
    players[0].act("castVote", { choice: "keep" })
    players[1].act("castVote", { choice: "keep" })
    expect(players[0].view.vote).toBe(null)
    expect(players[0].view.phase).toBe("playing")
  })

  it("'Play something else' opens the picker, then anyone picks", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    players[0].act("openVote", { kind: "menu" })
    players[0].act("castVote", { choice: "else" })
    players[1].act("castVote", { choice: "else" })
    expect(players[0].view.picking).toBe(true)
    players[2].act("pickGame", { gameId: "wordbirds" })
    const next = players[0].view.next
    expect(next.code).toMatch(/^NEXTROOM/)
    for (const c of players) c.followNext()
    expect(players.every(c => c.view.code === next.code && c.me)).toBe(true)
  })
})

describe("ending a lost-player vote", () => {
  // Five of six here; the sixth is holding up the writing.
  const stuckRoom = (here = 5) => {
    const { sim, players } = joinedRoom("firsttoworst", here + 1)
    players[0].act("start")
    const rest = players.slice(0, here)
    rest.forEach((p, i) => p.act("submitWords", { words: [1, 2, 3, 4, 5].map(n => `w${i} ${n}`) }))
    players[here].disconnect()
    sim.advance(16_000)
    rest[0].act("openVote", { kind: "stuck" })
    return { sim, rest, gone: players[here] }
  }
  const vote = (rest, choices) => choices.forEach((choice, i) => rest[i].act("castVote", { choice }))

  it("once everyone here has voted, a tie changes nothing and the vote closes", () => {
    const { rest } = stuckRoom()
    vote(rest, ["wait", "wait", "continue", "continue"])
    expect(rest[0].view.vote).not.toBe(null)
    vote([rest[4]], ["lobby"])
    expect(rest[0].view.vote).toBe(null)
    expect(rest[0].view.phase).toBe("playing")
    expect(rest[0].view.stuck).toHaveLength(1)
  })

  it("once everyone here has voted, the most votes wins", () => {
    const { rest, gone } = stuckRoom()
    vote(rest, ["wait", "continue", "continue", "lobby", "else"])
    expect(rest[0].view.vote).toBe(null)
    expect(rest[0].view.players.find(p => p.name === gone.profile.username).left).toBe(true)
  })

  it("each vote has its own id, so closing one doesn't hide the next", () => {
    const { rest } = stuckRoom()
    const first = rest[0].view.vote.id
    vote(rest, ["wait", "wait", "wait"])
    rest[1].act("openVote", { kind: "stuck" })
    expect(rest[0].view.vote.id).not.toBe(first)
  })

  it("a vote stands while its window is closed, and can be changed", () => {
    const { rest } = stuckRoom()
    vote(rest, ["wait"])
    expect(rest[0].view.vote.ballots[rest[0].me]).toBe("wait")
    vote(rest, ["continue", "continue", "continue"])
    expect(rest[0].view.stuck).toHaveLength(0)
  })

  it("anyone can leave the Play something else list and carry on", () => {
    const { rest } = stuckRoom()
    vote(rest, ["else", "else", "else"])
    expect(rest[4].view.picking).toBe(true)
    expect(rest[4].act("cancelPick").ok).toBe(true)
    expect(rest[0].view.picking).toBe(false)
    expect(rest[0].view.phase).toBe("playing")
  })
})

describe("players who need to be ready", () => {
  // Overboard, at the board everyone taps Ready on, with every spot filled.
  const board = n => {
    const { sim, players } = joinedRoom("overboard", n)
    players[0].act("start")
    players.forEach((p, i) => p.act("submitQuestion", { question: `q${i}`, hint: `h${i}`, depth: 1 }))
    const chips = players[0].core.s.game.chips
    const slots = game(players[0]).slots
    slots.forEach((id, i) => {
      const chip = chips.find(c => c.author === slots[(i + 1) % slots.length]).id
      expect(players[0].act("move", { chip, to: i, from: null }).ok).toBe(true)
    })
    return { sim, players }
  }
  const ready = list => list.forEach(p => p.act("setReady", { ready: true }))

  it("has a usual number for each size of room, and never lets one of two guessers decide", () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => readyCount(null, n))).toEqual([2, 3, 3, 4, 4, 5, 5, 6, 7, 7, 8])
    // Everyone but the one being guessed.
    expect([3, 4, 5, 6, 8, 10].map(n => readyNeeded(null, n, n - 1))).toEqual([2, 2, 3, 3, 4, 6])
    expect(readyNeeded(1, 6, 5)).toBe(5)
    expect(readyNeeded(3 / 5, 5, 4)).toBe(2)
    expect(readyNeeded(1 / 6, 6, 5)).toBe(1)
  })

  it("moves on at 4 of 6", () => {
    const { players } = board(6)
    ready(players.slice(0, 3))
    expect(game(players[0]).phase).toBe("assigning")
    expect(players[0].view.quorum).toEqual({ needed: 4, done: 3, of: 6 })
    ready([players[3]])
    expect(game(players[0]).phase).toBe("answering")
  })

  it("lowering it mid-game applies at once and can move the game on", () => {
    const { players } = board(6)
    ready(players.slice(0, 3))
    expect(players[5].act("setSetting", { key: "readyShare", value: 3 / 6 }).ok).toBe(true)
    expect(players[0].view.staged).toEqual({})
    expect(game(players[0]).phase).toBe("answering")
  })

  it("while paused it waits for Resume", () => {
    const { players } = board(6)
    ready(players.slice(0, 3))
    players[0].act("pause")
    players[0].act("setSetting", { key: "readyShare", value: 3 / 6 })
    expect(game(players[0]).phase).toBe("assigning")
    players[0].act("resume")
    expect(game(players[0]).phase).toBe("answering")
  })

  it("one lost player doesn't hold up a Ready screen; set to everyone, they do", () => {
    const { sim, players } = board(6)
    players[0].act("setSetting", { key: "readyShare", value: 1 })
    players[5].disconnect()
    sim.advance(16_000)
    ready(players.slice(0, 5))
    expect(players[0].view.stuck).toHaveLength(1)
    players[0].act("setSetting", { key: "readyShare", value: 5 / 6 })
    expect(game(players[0]).phase).toBe("answering")
  })

  it("refuses nonsense", () => {
    const { players } = board(4)
    for (const value of [0, -1, 1.5, "x"]) expect(players[0].act("setSetting", { key: "readyShare", value }).ok).toBe(false)
  })
})

describe("pause", () => {
  it("stores the time left and restarts it on resume", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const { boy, girl } = game(players[0]).matchups[0]
    players.find(c => c.me === boy).act("raceReady")
    players.find(c => c.me === girl).act("raceReady")
    sim.advance(1000)
    players[1].act("pause")
    expect(players[0].view.timers.countdown).toMatchObject({ endsAt: null, remainingMs: 2000 })
    expect(players[0].act("proposeWinner", { winner: boy }).error).toBe("The game is paused.")
    sim.advance(60_000)
    expect(game(players[0]).phase).toBe("countdown")
    players[2].act("resume")
    sim.advance(1999)
    expect(game(players[0]).phase).toBe("countdown")
    sim.advance(1)
    expect(game(players[0]).phase).toBe("cards")
  })
})

describe("play again", () => {
  it("moves everyone to a new two-word room, already joined, same sides; watchers get seats", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    const late = sim.client(profile("Late")).connect()
    for (let r = 0; r < 4; r++) {
      toCards(sim, players)
      players[0].act("proposeWinner", { winner: game(players[0]).matchups[game(players[0]).round - 1].boy })
      for (const c of players) if (players[0].view.phase === "playing" && game(players[0]).phase === "confirm") c.act("ready")
    }
    expect(players[0].view.phase).toBe("ended")
    expect(players[0].act("playAgain").ok).toBe(true)
    expect(players[1].act("playAgain").ok).toBe(true)
    const next = players[0].view.next
    expect(sim.rooms.size).toBe(2)
    for (const c of [...players, late]) c.followNext()
    const v = players[0].view
    expect(v.code).toBe(next.code)
    expect(v.phase).toBe("lobby")
    expect(v.players.map(p => [p.name, p.team])).toEqual([["B1", "boys"], ["B2", "boys"], ["G1", "girls"], ["G2", "girls"], ["Late", null]])
    expect(players.every(c => c.me)).toBe(true)
    expect(late.me).toBeTruthy()
  })

  it("sends a phone that was closed to the new room the next time it opens the old link", () => {
    const { sim, players } = seatedRoom(2, 2)
    const closed = players[3]
    closed.disconnect()
    players[0].act("start")
    players[0].act("openVote", { kind: "menu" })
    players[0].act("castVote", { choice: "else" })
    players[1].act("castVote", { choice: "else" })
    players[0].act("pickGame", { gameId: "wordbirds" })
    closed.connect()
    expect(closed.view.next).toBeTruthy()
    closed.followNext()
    expect(closed.me).toBeTruthy()
    expect(closed.view.players.find(p => p.id === closed.me).team).toBe("girls")
  })
})

describe("game log", () => {
  function playToEnd(sim, players) {
    for (let r = 0; r < 4; r++) {
      toCards(sim, players)
      players[0].act("proposeWinner", { winner: game(players[0]).matchups[game(players[0]).round - 1].boy })
      for (const c of players) if (players[0].view.phase === "playing" && game(players[0]).phase === "confirm") c.act("ready")
    }
  }

  it("logs a game once, when it starts, with everyone seated", () => {
    const { sim, players } = seatedRoom(2, 2)
    expect(sim.logs).toEqual([])
    players[0].act("start")
    expect(sim.logs).toEqual([{
      at: sim.t, gameId: "wordbirds", game: "Word Birds", code: "FIRSTROOM",
      players: ["B1", "B2", "G1", "G2"].map(n => ({ firstName: n, lastName: "Test" })),
    }])
    playToEnd(sim, players)
    expect(sim.logs).toHaveLength(1)
  })

  it("logs the Play Again game as its own session", () => {
    const { sim, players } = seatedRoom(2, 2)
    players[0].act("start")
    playToEnd(sim, players)
    for (const c of players) c.act("playAgain")
    for (const c of players) c.followNext()
    players[0].act("start")
    expect(sim.logs.map(l => l.code)).toEqual(["FIRSTROOM", players[0].view.code])
  })

  it("never logs a Dummy Game, or the Play Again game that follows it", () => {
    const { sim, players } = seatedRoom(2, 2, { isDummy: true })
    players[0].act("start")
    playToEnd(sim, players)
    for (const c of players) c.act("playAgain")
    for (const c of players) c.followNext()
    expect(players[0].view.isDummy).toBe(true)
    players[0].act("start")
    expect(players[0].view.phase).toBe("playing")
    expect(sim.logs).toEqual([])
  })
})

describe("room lifetime", () => {
  it("deletes a dummy room after 2 hours", () => {
    const sim = new Sim({ isDummy: true })
    const c = sim.client(profile("A")).connect()
    sim.advance(DUMMY_DELETE_MS - 1)
    expect(c.notFound).toBe(false)
    sim.advance(1)
    expect(c.notFound).toBe(true)
  })

  it("deletes a room 24 hours after the last phone leaves", () => {
    const sim = new Sim()
    const core = sim.room
    const c = sim.client(profile("A")).connect()
    sim.advance(EMPTY_DELETE_MS * 2)
    c.disconnect()
    expect(core.nextAlarmAt()).toBe(sim.t + EMPTY_DELETE_MS)
  })
})

describe("live messages", () => {
  it("relays drags to everyone else without saving them, at most 10 a second", () => {
    const { sim, players } = seatedRoom(2, 2)
    const core = players[0].core
    const seqBefore = core.s.seq
    const fx1 = core.message(players[0].connId, { t: "live", data: { x: 1 } })
    expect(fx1.persist).toBe(false)
    expect(fx1.sends.map(([id]) => id).sort()).toEqual(players.slice(1).map(c => c.connId).sort())
    expect(fx1.sends[0][1]).toEqual({ t: "live", from: players[0].me, data: { x: 1 } })
    expect(core.message(players[0].connId, { t: "live", data: { x: 2 } }).sends).toHaveLength(0)
    sim.advance(100)
    expect(core.message(players[0].connId, { t: "live", data: { x: 3 } }).sends).toHaveLength(3)
    expect(core.s.seq).toBe(seqBefore)
  })
})

describe("Start game asks everyone", () => {
  it("shows the confirm on every phone; anyone can cancel or go ahead", () => {
    const { players } = seatedRoom(2, 2)
    expect(players[0].act("requestConfirm", { kind: "start" }).ok).toBe(true)
    for (const c of players) expect(c.view.proposal).toMatchObject({ kind: "start", by: players[0].me })
    players[1].act("answerConfirm", { yes: false })
    expect(players[0].view.proposal).toBe(null)
    expect(players[0].view.phase).toBe("lobby")
    players[3].act("requestConfirm", { kind: "start" })
    players[2].act("answerConfirm", { yes: true })
    expect(players[0].view.phase).toBe("playing")
    expect(players[0].view.proposal).toBe(null)
    expect(players[1].act("answerConfirm", { yes: true }).error).toBe("That's already been decided.")
  })

  it("won't ask while the game can't start", () => {
    const { players } = seatedRoom(1, 1)
    expect(players[0].act("requestConfirm", { kind: "start" }).error).toMatch(/Need/)
  })
})

describe("switching games from the end screen", () => {
  it("needs a yes from half of the other players", () => {
    const { players } = seatedRoom(2, 2)
    players[0].act("start")
    players[0].core.s.phase = "ended"
    players[0].act("pickGame", { gameId: "samepage" })
    expect(players[1].view.vote).toMatchObject({ kind: "switch", gameId: "samepage", openedBy: players[0].me })
    players[1].act("castVote", { choice: "yes" })
    expect(players[0].view.next).toBe(null)
    players[2].act("castVote", { choice: "yes" })
    expect(players[0].view.vote).toBe(null)
    expect(players[0].view.next?.gameId).toBe("samepage")
  })

  it("closes when most of the others say no, or the asker cancels", () => {
    const { players } = seatedRoom(2, 2)
    players[0].act("start")
    players[0].core.s.phase = "ended"
    players[0].act("pickGame", { gameId: "samepage" })
    players[1].act("castVote", { choice: "no" })
    players[2].act("castVote", { choice: "no" })
    expect(players[0].view.vote).toBe(null)
    expect(players[0].view.next).toBe(null)
    players[0].act("pickGame", { gameId: "samepage" })
    players[0].act("castVote", { choice: "no" })
    expect(players[0].view.vote).toBe(null)
  })
})

// The old Vercel games' subdomains, as they were in DNS on 2026-10-31.
const OLD_SUBDOMAINS = ["avalon", "codenames", "copycats", "decrypto", "drawful", "exquisitecorpse", "firsttoworst", "fishbowl", "gameofwhat", "hearingvoices", "mrwhite", "nominations", "overboard", "reversecharades", "samepage", "secretphrase", "soclover", "soundboard", "telestrations", "thingsinrings", "typecast", "whatonearth", "wordbirds"]

describe("old game addresses", () => {
  const go = u => oldGameRedirect(new URL(u))
  it("send each old subdomain, any path, to its game", () => {
    for (const sub of OLD_SUBDOMAINS) {
      const id = RENAMED[sub] ?? sub
      expect(go(`https://${sub}.jackbrannen.com/`)).toBe(`https://games.jackbrannen.com/${id}`)
      expect(go(`https://${sub}.jackbrannen.com/ROBINMEADOW/play?x=1`)).toBe(`https://games.jackbrannen.com/${id}`)
    }
  })
  it("leave the platform's own addresses alone", () => {
    expect(go("https://games.jackbrannen.com/wordbirds/ROBINMEADOW")).toBeNull()
    expect(go("https://jackgames.jackbrannen.workers.dev/wordbirds")).toBeNull()
    expect(go("http://127.0.0.1:3433/")).toBeNull()
  })
  it("send an unknown subdomain to the hub", () => {
    expect(go("https://alphajam.jackbrannen.com/")).toBe("https://games.jackbrannen.com/")
  })
})
