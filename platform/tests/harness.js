// Drives RoomCore the way the Durable Object does, with fake phones and a
// fake clock, so whole games run in milliseconds.
import { RoomCore, newRoomState } from "../worker/room/core.js"
import { TEAM_SETS } from "../worker/room/lobbyRules.js"

export class Sim {
  constructor({ gameId = "wordbirds", seed = 1, isDummy = false } = {}) {
    this.t = 1_700_000_000_000
    let n = 0
    this.newId = () => `id${++n}`
    this.rooms = new Map()
    this.clients = []
    this.connN = 0
    this.roomN = 0
    this.errors = []
    this.holdPrepare = false
    this.heldPrepares = []
    this.logs = []
    this.records = []
    this.holdTasks = false
    this.tasks = []           // every mid-game task asked for: { core, id, name, input }
    this.runTask = () => null // what a task comes back with (null: it failed)
    this.images = new Map()
    this.room = this.makeRoom("FIRSTROOM", { gameId, seed, isDummy })
  }

  makeRoom(code, init) {
    const state = newRoomState({ code, now: this.t, seed: 1, ...init })
    const core = new RoomCore(state, { now: () => this.t, newId: this.newId })
    this.rooms.set(code, core)
    return core
  }

  // Delivers effects the way Room.js does, including Play Again.
  apply(core, fx) {
    for (const [connId, msg] of fx.sends) {
      const c = this.clients.find(x => x.connId === connId && x.core === core)
      if (c) c.receive(JSON.parse(JSON.stringify(msg)))
    }
    if (fx.log) this.logs.push(fx.log)
    for (const r of fx.records) this.records.push(r)
    if (fx.clearImages) this.images.clear()
    for (const [id, data] of fx.images) this.images.set(id, data)
    if (fx.destroy) {
      for (const [code, r] of this.rooms) if (r === core) this.rooms.delete(code)
      return
    }
    if (fx.prepare) {
      // A test can hold prepares (setting holdPrepare) to deliver them late or out of order.
      if (this.holdPrepare) this.heldPrepares.push(core)
      else this.apply(core, core.prepared(core.def.prepareOffline(core.rng)))
    }
    for (const t of fx.tasks) {
      this.tasks.push({ core, ...t })
      if (!this.holdTasks) this.apply(core, core.taskDone(t.id, this.runTask(t.name, t.input)))
    }
    if (fx.spawn) {
      const code = `NEXTROOM${++this.roomN}`
      const sp = fx.spawn
      this.makeRoom(code, { gameId: sp.gameId, isDummy: sp.isDummy, players: sp.players, settings: sp.settings, from: sp.from, seed: 7 })
      this.apply(core, core.spawned({ code, gameId: sp.gameId, carriedIds: sp.players.map(p => p.id), seats: sp.seats }))
    }
  }

  client(profile) {
    const c = new Client(this, profile)
    this.clients.push(c)
    return c
  }

  // Moves the clock forward, firing every alarm that comes due on the way.
  advance(ms) {
    const target = this.t + ms
    for (;;) {
      let next = null
      let nextCore = null
      for (const core of this.rooms.values()) {
        const at = core.nextAlarmAt()
        if (at != null && at <= target && (next == null || at < next)) { next = at; nextCore = core }
      }
      if (next == null) break
      this.t = Math.max(this.t, next)
      this.apply(nextCore, nextCore.alarm())
    }
    this.t = target
  }
}

let deviceN = 0

export class Client {
  constructor(sim, profile) {
    this.sim = sim
    this.profile = profile ?? null
    this.deviceId = `dev${++deviceN}`
    this.seats = {}
    this.view = null
    this.views = []
    this.replies = {}
    this.notes = []
    this.actN = 0
    this.connId = null
    this.core = null
    this.notFound = false
  }

  get code() {
    return this.core?.s.code
  }

  get me() {
    return this.view?.me ?? null
  }

  connect(code) {
    const core = code ? this.sim.rooms.get(code) : this.core ?? this.sim.room
    this.core = core
    this.connId = `conn${++this.sim.connN}`
    this.view = null
    const seat = this.seats[core.s.code]
    this.sim.apply(core, core.connect(this.connId, { deviceId: this.deviceId, seatKey: seat?.seatKey, profile: this.profile }))
    return this
  }

  disconnect() {
    if (!this.connId) return this
    const id = this.connId
    this.connId = null
    this.sim.apply(this.core, this.core.disconnect(id))
    return this
  }

  // Socket stops answering without closing (a phone locked mid-game).
  goSilent() {
    const id = this.connId
    this.connId = null
    return id
  }

  receive(msg) {
    if (msg.t === "view") {
      if (this.view && msg.seq < this.view.seq) throw new Error(`view went backwards: ${this.view.seq} -> ${msg.seq}`)
      this.view = msg
      this.views.push(msg.seq)
    } else if (msg.t === "seat") {
      if (msg.playerId) this.seats[msg.code] = { playerId: msg.playerId, seatKey: msg.seatKey }
      else delete this.seats[msg.code]
    } else if (msg.t === "reply") {
      this.replies[msg.id] = msg
      if (!msg.ok && msg.error === "Something went wrong. Try again.") this.sim.errors.push(msg)
    } else if (msg.t === "notify") {
      this.notes.push(msg)
    } else if (msg.t === "notfound") {
      this.notFound = true
    }
  }

  act(action, args = {}) {
    if (!this.connId) throw new Error("not connected")
    const id = ++this.actN
    this.sim.apply(this.core, this.core.message(this.connId, { t: "act", id, action, args }))
    return this.replies[id]
  }

  join(team, extra = {}) {
    const p = this.profile
    return this.act("join", { username: p.username, firstName: p.firstName, lastName: p.lastName, team, ...extra })
  }

  // Follows view.next the way the app does: carries the seat over.
  followNext() {
    const next = this.view?.next
    if (!next) return false
    const seat = this.seats[this.code]
    if (seat && next.carriedIds.includes(seat.playerId) && !this.seats[next.code]) this.seats[next.code] = seat
    this.disconnect()
    this.connect(next.code)
    return true
  }
}

export function profile(name) {
  return { username: name, firstName: name, lastName: "Test" }
}

// A seated room for a game without sides: n players, all joined.
export function joinedRoom(gameId, n, opts = {}) {
  const sim = new Sim({ gameId, ...opts })
  const players = []
  for (let i = 0; i < n; i++) players.push(sim.client(profile(`P${i + 1}`)).connect())
  for (const c of players) {
    const r = c.join(null)
    if (!r.ok) throw new Error(r.error)
  }
  return { sim, players }
}

// A seated room: `boys` and `girls` players, all connected and joined.
export function seatedRoom(boys, girls, { teams = "boysGirls", ...opts } = {}) {
  const [one, two] = TEAM_SETS[teams].map(t => t.key)
  const sim = new Sim(opts)
  const players = []
  for (let i = 0; i < boys; i++) players.push(sim.client(profile(`B${i + 1}`)).connect())
  for (let i = 0; i < girls; i++) players.push(sim.client(profile(`G${i + 1}`)).connect())
  players.forEach((c, i) => {
    const r = c.join(i < boys ? one : two)
    if (!r.ok) throw new Error(r.error)
  })
  return { sim, players }
}
