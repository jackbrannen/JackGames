// The room: one game code's entire state and every rule the platform owns
// (seats, lobby, presence, timers, pause, ready gates, the stuck-game vote,
// Play Again). Pure logic with no Cloudflare APIs, so the simulation tests
// drive it directly with a fake clock. Room.js adapts it to a Durable Object.
//
// Every entry point (connect, disconnect, message, alarm) returns effects:
//   { sends: [[connId, msg]], persist, spawn, destroy, prepare, log, images, clearImages, records, tasks }
// The adapter saves the state when persist is set, then sends, in order.
// Drawings (images) are stored beside the state, never inside it or a view:
// a game keeps only their ids, and phones fetch them by id over HTTP.
// Views always go out before the reply to the action that caused them.

import { GAMES } from "../../games/index.js"
import { startProblem, defaultSettings, checkSetting, clampSettings, teamsOf, readyNeeded } from "./lobbyRules.js"
import "./words.js"
import IDEAS from "../../data/random-ideas.json"

export const AWAY_MS = 15_000          // no live socket this long = "stepped away" (SPEC 6.1.2)
export const SWEEP_MS = 10_000         // how often a running game checks for dead sockets
export const STALE_MS = 25_000         // no heartbeat this long = the socket is dead
export const EMPTY_DELETE_MS = 24 * 3600_000
export const DUMMY_DELETE_MS = 2 * 3600_000
export const LIVE_MIN_MS = 100         // live messages: at most 10 a second per socket
export const IMAGE_MAX_CHARS = 600_000 // one drawing, as a data URL
const IMAGE_RE = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/

const PLATFORM_ACTIONS = new Set([
  "join", "leave", "remove", "setTeam", "setSetting", "start",
  "pause", "resume", "ready", "decline", "openVote", "castVote",
  "pickGame", "cancelPick", "playAgain", "poke", "message", "idea",
  "requestConfirm", "answerConfirm",
])
export { PLATFORM_ACTIONS }

export class UserError extends Error {
  constructor(message, code) {
    super(message)
    this.userError = true
    this.code = code
  }
}
const fail = (msg, code) => new UserError(msg, code)

function randomId() {
  return crypto.randomUUID()
}

// mulberry32: a small seeded generator. Its state lives in the room state,
// so a test can replay a game exactly and a restored room continues the
// same sequence.
function rngFor(s) {
  return () => {
    let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function newRoomState({ code, gameId, isDummy = false, players = [], settings, from = null, now, seed }) {
  const def = GAMES[gameId]
  if (!def) throw new Error(`unknown game ${gameId}`)
  const presence = {}
  for (const p of players) presence[p.id] = { offAt: now, away: false }
  return {
    v: 1,
    code,
    gameId,
    createdAt: now,
    isDummy: !!isDummy,
    from,
    phase: "lobby",              // "lobby" | "playing" | "ended"
    seq: 0,
    players: players.map(p => ({ ...p, left: false })),
    settings: { ...defaultSettings(def), ...(settings ?? {}) },
    staged: {},                  // mid-game setting changes, applied when the game calls ctx.applyStaged()
    game: null,
    lobby: def.lobbySetup?.() ?? null, // a game's own lobby step (the Things in Rings Knower)
    timers: {},                  // name -> { endsAt, remainingMs }
    pause: null,                 // { by, at }
    ready: null,                 // { ids, noIds } for phases with advance: "majority" | "share"
    vote: null,                  // { id, kind, about, ballots, openedBy }
    picking: false,              // the room voted to play something else
    proposal: null,              // { id, kind, action, by, key }: Start game (or a game's confirmable action) waiting on everyone's phone
    spawning: null,              // { gameId, at } while Play Again is being set up
    next: null,                  // { code, gameId, carriedIds }
    notice: null,                // why the room came back to the lobby
    presence,                    // playerId -> { offAt, away } when no live socket
    emptySince: now,
    rng: seed ?? (Math.random() * 2 ** 32) >>> 0,
  }
}

export class RoomCore {
  constructor(state, { now = () => Date.now(), newId = randomId } = {}) {
    this.s = state
    this.now = now
    this.newId = newId
    this.conns = new Map()       // connId -> { connId, playerId, deviceId, profile, at, liveAt }
    this.sweepAt = null
    this.fx = blankFx()
    this.toasts = []
    this.rng = rngFor(state)
  }

  get def() {
    return GAMES[this.s.gameId]
  }

  // ── Entry points ────────────────────────────────────────────

  connect(connId, { deviceId = null, seatKey = null, profile = null } = {}) {
    const s = this.s
    const p = seatKey ? s.players.find(q => q.seatKey === seatKey && !q.left) : null
    const conn = { connId, playerId: p?.id ?? null, deviceId, profile: cleanProfile(profile), at: this.now(), liveAt: 0 }
    this.conns.set(connId, conn)
    s.emptySince = null
    if (seatKey && !p) this.send(connId, { t: "seat", code: s.code, playerId: null, seatKey: null })
    if (p && s.presence[p.id]) {
      const wasAway = s.presence[p.id].away
      delete s.presence[p.id]
      this.fx.persist = true
      if (wasAway) {
        this.afterPresenceChange()
        this.commit()
        return this.take()
      }
    }
    this.send(connId, this.viewFor(conn))
    return this.take()
  }

  disconnect(connId) {
    const s = this.s
    const conn = this.conns.get(connId)
    if (!conn) return this.take()
    this.conns.delete(connId)
    if (conn.playerId && !this.hasConn(conn.playerId) && s.players.some(p => p.id === conn.playerId && !p.left)) {
      s.presence[conn.playerId] = { offAt: this.now(), away: false }
    }
    if (this.conns.size === 0) s.emptySince = this.now()
    this.fx.persist = true
    return this.take()
  }

  // A socket that stopped sending heartbeats: treat it as closed since its
  // last sign of life, so "stepped away" isn't delayed by the detection lag.
  dropStale(connId, lastSeenAt) {
    const conn = this.conns.get(connId)
    const fx = this.disconnect(connId)
    if (conn?.playerId && this.s.presence[conn.playerId]) {
      this.s.presence[conn.playerId].offAt = Math.min(this.s.presence[conn.playerId].offAt, lastSeenAt)
    }
    return fx
  }

  message(connId, msg) {
    const conn = this.conns.get(connId)
    if (!conn || !msg || typeof msg !== "object") return this.take()
    if (msg.t === "sync") {
      this.send(connId, this.viewFor(conn))
      return this.take()
    }
    if (msg.t === "live") {
      const now = this.now()
      if (!conn.playerId || now - conn.liveAt < LIVE_MIN_MS) return this.take()
      conn.liveAt = now
      for (const other of this.conns.values()) {
        if (other.connId !== connId) this.send(other.connId, { t: "live", from: conn.playerId, data: msg.data })
      }
      return this.take()
    }
    if (msg.t === "act") return this.act(conn, msg)
    return this.take()
  }

  alarm() {
    const s = this.s
    const now = this.now()
    let changed = false

    if (!s.pause) {
      const due = Object.entries(s.timers).filter(([, t]) => t.endsAt != null && t.endsAt <= now).sort((a, b) => a[1].endsAt - b[1].endsAt)
      for (const [name] of due) {
        if (!s.timers[name]) continue
        delete s.timers[name]
        changed = true
        if (s.phase === "playing" && s.game) {
          const pd = this.phaseDef()
          if (!pd?.onTimer) continue
          const before = JSON.stringify(this.s)
          try {
            this.runGame(null, (g, ctx) => pd.onTimer(g, ctx, name))
          } catch (e) {
            console.error("timer failed", name, e)
            this.s = JSON.parse(before)
            this.rng = rngFor(this.s)
            delete this.s.timers[name]
          }
        }
      }
    }

    for (const [id, pr] of Object.entries(s.presence)) {
      if (!pr.away && now - pr.offAt >= AWAY_MS) {
        pr.away = true
        changed = true
      }
    }
    if (changed) this.afterPresenceChange()

    if (this.sweepAt != null && this.sweepAt <= now) this.sweepAt = null

    const del = this.deleteAt()
    if (del != null && del <= now) {
      this.fx.destroy = true
      for (const conn of this.conns.values()) this.send(conn.connId, { t: "notfound" })
      return this.take()
    }
    if (changed) this.commit()
    this.flushToasts()
    return this.take()
  }

  nextAlarmAt() {
    const s = this.s
    const now = this.now()
    const times = []
    if (!s.pause) for (const t of Object.values(s.timers)) if (t.endsAt != null) times.push(t.endsAt)
    for (const pr of Object.values(s.presence)) if (!pr.away) times.push(pr.offAt + AWAY_MS)
    if (s.phase === "playing" && this.conns.size) {
      if (this.sweepAt == null || this.sweepAt < now) this.sweepAt = now + SWEEP_MS
      times.push(this.sweepAt)
    }
    const del = this.deleteAt()
    if (del != null) times.push(del)
    return times.length ? Math.min(...times) : null
  }

  deleteAt() {
    const s = this.s
    if (s.isDummy) return s.createdAt + DUMMY_DELETE_MS
    if (this.conns.size === 0 && s.emptySince != null) return s.emptySince + EMPTY_DELETE_MS
    return null
  }

  // Play Again / Play something else finished creating the new room.
  spawned({ code, gameId, carriedIds, seats }) {
    const s = this.s
    s.spawning = null
    s.next = { code, gameId, carriedIds }
    for (const [connId, playerId, seatKey] of seats) {
      if (this.conns.has(connId)) this.send(connId, { t: "seat", code, playerId, seatKey })
    }
    this.commit()
    return this.take()
  }

  spawnFailed() {
    this.s.spawning = null
    this.toast("Couldn't start the next game. Try again.")
    this.commit()
    this.flushToasts()
    return this.take()
  }

  // ── Actions ─────────────────────────────────────────────────

  act(conn, { id, action, args }) {
    const before = JSON.stringify(this.s)
    const connsBefore = new Map([...this.conns].map(([k, v]) => [k, { ...v }]))
    const sendsBefore = this.fx.sends.length
    const imagesBefore = this.fx.images.length
    const recordsBefore = this.fx.records.length
    const tasksBefore = this.fx.tasks.length
    let data = null
    try {
      if (typeof action !== "string") throw fail("Unknown action.")
      data = PLATFORM_ACTIONS.has(action)
        ? this[`do_${action}`](conn, args ?? {})
        : this.gameAction(conn, action, args ?? {})
    } catch (e) {
      this.s = JSON.parse(before)
      this.rng = rngFor(this.s)
      this.conns = connsBefore
      this.fx.sends.length = sendsBefore
      this.fx.images.length = imagesBefore
      this.fx.records.length = recordsBefore
      this.fx.tasks.length = tasksBefore
      this.toasts = []
      if (!e?.userError) console.error("action failed", action, e)
      this.send(conn.connId, {
        t: "reply", id, ok: false,
        error: e?.userError ? e.message : "Something went wrong. Try again.",
        code: e?.code ?? null,
      })
      return this.take()
    }
    this.normalize()
    this.maybeAutoStart()
    if (JSON.stringify(this.s) !== before) this.commit()
    this.send(conn.connId, { t: "reply", id, ok: true, data: data ?? null })
    this.flushToasts()
    return this.take()
  }

  seated(conn) {
    const p = conn.playerId && this.s.players.find(q => q.id === conn.playerId && !q.left)
    if (!p) throw fail("Join the game first.")
    return p
  }

  do_join(conn, { username, firstName, lastName, team, takeover }) {
    const s = this.s
    const name = clean(username)
    const first = clean(firstName)
    const last = clean(lastName)
    if (!name || !first || !last) throw fail("Fill in your first name, last name and display name.")
    const mine = conn.playerId && s.players.find(p => p.id === conn.playerId && !p.left)
    if (mine) throw fail("You've already joined.")
    conn.profile = { username: name, firstName: first, lastName: last }

    const existing = s.players.find(p => !p.left && p.name.toLowerCase() === name.toLowerCase())
    if (existing) {
      if (!takeover) throw fail(`${existing.name} is already in this game. Take over this seat?`, "seat_taken")
      existing.seatKey = this.newId()
      existing.firstName = first
      existing.lastName = last
      for (const other of this.conns.values()) {
        if (other.playerId === existing.id) {
          other.playerId = null
          this.send(other.connId, { t: "seat", code: s.code, playerId: null, seatKey: null })
        }
      }
      conn.playerId = existing.id
      delete s.presence[existing.id]
      this.send(conn.connId, { t: "seat", code: s.code, playerId: existing.id, seatKey: existing.seatKey })
      this.afterPresenceChange()
      return { playerId: existing.id }
    }

    if (s.phase !== "lobby") throw fail("This game has started. You'll join the next one.")
    const teams = teamsOf(this.def, s.settings)
    if (teams.length && !teams.some(t => t.key === team)) throw fail("Pick a side.")
    const p = {
      id: this.newId(), name, firstName: first, lastName: last,
      team: teams.length || teamsOf(this.def).some(t => t.key === team) ? team : null, seatKey: this.newId(), joinedAt: this.now(), left: false,
    }
    s.players.push(p)
    conn.playerId = p.id
    this.send(conn.connId, { t: "seat", code: s.code, playerId: p.id, seatKey: p.seatKey })
    return { playerId: p.id }
  }

  do_leave(conn) {
    const p = this.seated(conn)
    this.removePlayer(p, `${p.name} left.`)
  }

  do_remove(conn, { playerId }) {
    const me = this.seated(conn)
    const p = this.s.players.find(q => q.id === playerId && !q.left)
    if (!p) throw fail("They've already gone.")
    if (p.id === me.id) throw fail("Use Leave to leave the game.")
    this.removePlayer(p, `${me.name} removed ${p.name}.`)
  }

  do_setTeam(conn, { team }) {
    const p = this.seated(conn)
    if (this.s.phase !== "lobby") throw fail("Sides can only change in the lobby.")
    if (!teamsOf(this.def).some(t => t.key === team)) throw fail("Unknown side.")
    p.team = team
  }

  // In the lobby a change applies at once. Settings marked midGame can also
  // change during play; they're staged and the game applies them at the start
  // of its next turn or round (SPEC 5.5.4). An `instant` one (how many need
  // to be ready) applies now, and can move the game on by itself.
  do_setSetting(conn, { key, value }) {
    const s = this.s
    this.seated(conn)
    const meta = this.def.settings?.[key]
    const midGame = s.phase === "playing" && meta?.midGame
    if (s.phase !== "lobby" && !midGame) throw fail("Settings can only change in the lobby.")
    let clean
    try {
      clean = checkSetting(this.def, key, value, this.activeCount())
    } catch (e) {
      throw fail(e.message)
    }
    if (midGame && !meta.instant) {
      if (clean === s.settings[key]) delete s.staged[key]
      else s.staged[key] = clean
    } else {
      s.settings[key] = clean
      if (midGame) this.recheckReady()
    }
  }

  // How many of the `among` players on a Ready screen it takes to move on.
  readyNeeded(among) {
    return readyNeeded(this.s.settings.readyShare, this.activeCount(), among)
  }

  // The number needed changed, so the game may already have enough: a phase
  // with its own Ready list names its check as `onReady`.
  recheckReady() {
    const s = this.s
    if (s.phase !== "playing" || s.pause) return
    const pd = this.phaseDef()
    if (pd?.onReady) this.runGame(null, pd.onReady)
    else this.checkGate()
  }

  activeCount() {
    return this.s.players.filter(p => !p.left).length
  }

  applyStaged() {
    const s = this.s
    Object.assign(s.settings, s.staged)
    s.staged = {}
  }

  do_start(conn) {
    const s = this.s
    this.seated(conn)
    if (s.phase !== "lobby") throw fail("The game has already started.")
    const problem = this.startProblem()
    if (problem) throw fail(problem)
    // A game with a prepare step (Mr. White's word pair) starts once the
    // room has run it; until then the lobby shows it's being set up.
    if (this.def.prepare) {
      if (s.preparing && this.now() - s.preparing.at < 30_000) return
      s.preparing = { at: this.now() }
      this.fx.prepare = { gameId: s.gameId }
      return
    }
    this.startGame(null)
  }

  prepared(data) {
    const s = this.s
    if (!s.preparing || s.phase !== "lobby") return this.take()
    s.preparing = null
    const problem = this.startProblem()
    if (problem) this.toast(problem)
    else this.startGame(data)
    this.commit()
    this.flushToasts()
    return this.take()
  }

  prepareFailed(message) {
    this.s.preparing = null
    this.toast(message ?? "Couldn't start the game. Try again.")
    this.commit()
    this.flushToasts()
    return this.take()
  }

  // A game's mid-game task came back. Ignored if that game is over or has
  // moved on to another task.
  taskDone(id, data) {
    const s = this.s
    if (s.phase !== "playing" || !s.game || s.task?.id !== id) return this.take()
    const { name } = s.task
    s.task = null
    const before = JSON.stringify(this.s)
    try {
      this.runGame(null, (g, ctx) => this.def.onTask(g, ctx, name, data ?? null))
    } catch (e) {
      console.error("task result failed", name, e)
      this.s = JSON.parse(before)
      this.rng = rngFor(this.s)
    }
    this.commit()
    this.flushToasts()
    return this.take()
  }

  startProblem() {
    return startProblem(this.def, this.s.players, this.lobbyView(null), this.s.settings)
  }

  lobbyView(me) {
    const s = this.s
    return this.def.lobbyView && s.lobby ? this.def.lobbyView(s.lobby, me, s.settings) : null
  }

  // Games with autoStart (Things in Rings) start the moment nothing stands
  // in the way, instead of on a Start tap.
  maybeAutoStart() {
    const s = this.s
    if (s.phase !== "lobby" || !this.def.autoStart || this.def.prepare) return
    if (!this.startProblem()) this.startGame(null)
  }

  startGame(prepared) {
    const s = this.s
    s.players = s.players.filter(p => !p.left)
    // The hub's game log. Dummy Games are never logged.
    if (!s.isDummy) {
      this.fx.log = {
        at: this.now(), gameId: s.gameId, game: this.def.name, code: s.code,
        players: s.players.map(p => ({ firstName: p.firstName, lastName: p.lastName })),
      }
    }
    s.notice = null
    s.ideasSeen = {}
    this.fx.clearImages = true   // the last game's drawings
    s.shownExtras = {}
    s.task = null
    this.applyStaged()
    s.timers = {}
    s.pause = null
    s.vote = null
    s.picking = false
    s.phase = "playing"
    let ended = false
    s.game = this.def.setup({ ...this.gameCtx(null, new Set(), () => { ended = true }), prepared, lobby: s.lobby })
    s.phaseAt = this.now()
    this.resetGate()
    if (ended) this.finish()
    else this.checkGate()
  }

  do_pause(conn) {
    const s = this.s
    const p = this.seated(conn)
    if (s.phase !== "playing") throw fail("Nothing to pause.")
    if (s.pause) return
    const allowed = this.def.canPause ? this.def.canPause(s.game, p.id) : true
    if (allowed !== true) throw fail(typeof allowed === "string" ? allowed : "You can't pause right now.")
    const now = this.now()
    for (const t of Object.values(s.timers)) {
      if (t.endsAt != null) { t.remainingMs = Math.max(0, t.endsAt - now); t.endsAt = null }
    }
    s.pause = { by: p.id, at: now }
  }

  do_resume(conn) {
    const s = this.s
    this.seated(conn)
    if (!s.pause) return
    const now = this.now()
    for (const t of Object.values(s.timers)) {
      if (t.endsAt == null) { t.endsAt = now + (t.remainingMs ?? 0); t.remainingMs = null }
    }
    s.pause = null
    this.recheckReady()
  }

  do_ready(conn) {
    const s = this.s
    const p = this.seated(conn)
    if (s.phase !== "playing") throw fail("That can't be done right now.")
    if (s.pause) throw fail("The game is paused.")
    const pd = this.phaseDef()
    if (!pd?.advance || !s.ready) throw fail("That can't be done right now.")
    this.checkEligible(pd, p)
    s.ready.noIds = s.ready.noIds.filter(id => id !== p.id)
    if (!s.ready.ids.includes(p.id)) s.ready.ids.push(p.id)
    this.checkGate()
  }

  // The "No" side of a ready gate, for phases that declare onDecline. It's
  // counted the same way as Agree, and whichever reaches its share first wins.
  do_decline(conn) {
    const s = this.s
    const p = this.seated(conn)
    if (s.phase !== "playing") throw fail("That can't be done right now.")
    if (s.pause) throw fail("The game is paused.")
    const pd = this.phaseDef()
    if (!pd?.advance || !pd.onDecline || !s.ready) throw fail("That can't be done right now.")
    this.checkEligible(pd, p)
    s.ready.ids = s.ready.ids.filter(id => id !== p.id)
    if (!s.ready.noIds.includes(p.id)) s.ready.noIds.push(p.id)
    this.checkGate()
  }

  // Start game, and a game's actions marked `confirmable` (Same Page's
  // Submit matches), first show a confirm on every phone. Anyone can then
  // go ahead or cancel; it closes for everyone at once.
  do_requestConfirm(conn, { kind, action }) {
    const s = this.s
    const p = this.seated(conn)
    if (s.proposal && s.proposal.key === this.phaseKey()) return
    if (kind === "start") {
      if (s.phase !== "lobby") throw fail("The game has already started.")
      const problem = this.startProblem()
      if (problem) throw fail(problem)
    } else if (kind === "action") {
      const a = this.def.actions?.[action]
      if (!a?.confirmable) throw fail("Unknown action.")
      if (s.phase !== "playing" || (a.phase && !a.phase.includes(s.game?.phase))) throw fail("That can't be done right now.")
    } else {
      throw fail("Unknown action.")
    }
    s.proposal = { id: this.newId(), kind, action: kind === "action" ? action : null, by: p.id, key: this.phaseKey() }
  }

  do_answerConfirm(conn, { yes }) {
    const s = this.s
    this.seated(conn)
    const prop = s.proposal
    if (!prop || prop.key !== this.phaseKey()) { s.proposal = null; throw fail("That's already been decided.") }
    s.proposal = null
    if (!yes) return
    if (prop.kind === "start") return this.do_start(conn)
    return this.gameAction(conn, prop.action, {})
  }

  // Which moment a proposal belongs to: it lapses when the phase moves on.
  phaseKey() {
    const s = this.s
    return `${s.phase}:${s.game?.phase ?? ""}`
  }

  do_openVote(conn, { kind }) {
    const s = this.s
    const p = this.seated(conn)
    if (s.phase !== "playing") throw fail("There's no game to vote on.")
    if (s.vote) return
    if (kind === "stuck") {
      const { stuck } = this.waitingInfo()
      if (!stuck.length) throw fail("Nobody is holding the game up anymore.")
      s.vote = { id: this.newId(), kind, about: stuck, ballots: {}, openedBy: p.id }
    } else if (kind === "menu") {
      s.vote = { id: this.newId(), kind, about: [], ballots: {}, openedBy: p.id }
    } else {
      throw fail("Unknown vote.")
    }
  }

  do_castVote(conn, { choice }) {
    const s = this.s
    const p = this.seated(conn)
    if (!s.vote) throw fail("The vote has closed.")
    if (!this.voteChoices().includes(choice)) throw fail("That choice isn't available.")
    // The one who asked to switch games can call it off.
    if (s.vote.kind === "switch" && s.vote.openedBy === p.id) {
      if (choice === "no") s.vote = null
      return
    }
    s.vote.ballots[p.id] = choice
    this.tallyVote()
  }

  do_pickGame(conn, { gameId }) {
    const s = this.s
    const p = this.seated(conn)
    if (!GAMES[gameId]) throw fail("Unknown game.")
    if (!(s.phase === "ended" || (s.phase === "playing" && s.picking))) throw fail("Finish this game first.")
    // Mid-game the room already voted to play something else. From the end
    // screen, half of the other players here have to say yes first.
    if (s.phase === "ended") {
      if (s.vote || s.spawning || s.next) return
      s.vote = { id: this.newId(), kind: "switch", gameId, about: [], ballots: { [p.id]: "yes" }, openedBy: p.id }
      this.tallyVote()
      return
    }
    this.requestSpawn(gameId)
  }

  // Mid-game, the room voted to play something else but would rather carry on.
  do_cancelPick(conn) {
    const s = this.s
    const p = this.seated(conn)
    if (!s.picking || s.spawning || s.next) return
    s.picking = false
    this.toast(`${p.name} went back to the game.`)
  }

  do_playAgain(conn) {
    this.seated(conn)
    if (this.s.phase !== "ended") throw fail("Finish this game first.")
    this.requestSpawn(this.s.gameId)
  }

  do_poke(conn, { to }) {
    const me = this.seated(conn)
    const target = this.s.players.find(p => p.id === to && !p.left)
    if (!target) throw fail("They've left.")
    for (const c of this.conns.values()) {
      this.send(c.connId, { t: "notify", kind: "poke", id: this.newId(), from: me.name, fromId: me.id, to: target.name, toId: target.id })
    }
  }

  // Random ideas (SPEC 9.5.3): drawn here so two players never get the same
  // one, and an idea once shown isn't offered again in this room.
  // A game can mix its own ideas in (Telestrations: the other players' first
  // names), about one tap in four, each shown to a player once a game.
  do_idea(conn) {
    const me = this.seated(conn)
    const s = this.s
    const extras = s.phase === "playing" && this.def.ideaExtras ? this.def.ideaExtras(this.publicPlayers(), me.id) : []
    s.shownExtras ??= {}
    const seen = new Set(s.shownExtras[me.id] ?? [])
    const fresh = extras.filter(x => !seen.has(x))
    if (fresh.length && this.rng() < 0.25) {
      const idea = fresh[Math.floor(this.rng() * fresh.length)]
      s.shownExtras[me.id] = [...seen, idea]
      return { idea }
    }
    s.usedIdeas ??= []
    const used = new Set(s.usedIdeas)
    let idea = null
    for (let tries = 0; tries < 50 && !idea; tries++) {
      const pick = IDEAS[Math.floor(this.rng() * IDEAS.length)]
      if (!used.has(pick)) idea = pick
    }
    idea ??= IDEAS.find(i => !used.has(i)) ?? IDEAS[Math.floor(this.rng() * IDEAS.length)]
    s.usedIdeas.push(idea)
    if (s.usedIdeas.length > 2000) s.usedIdeas.splice(0, 500)
    // Who saw it, so a game can refuse a word copied from your own ideas
    // (First to Worst). Cleared when a game starts.
    s.ideasSeen ??= {}
    s.ideasSeen[me.id] = [...(s.ideasSeen[me.id] ?? []), idea].slice(-200)
    return { idea }
  }

  do_message(conn, { text }) {
    const me = this.seated(conn)
    const msg = String(text ?? "").trim().slice(0, 140)
    if (!msg) throw fail("Type a message first.")
    for (const c of this.conns.values()) {
      this.send(c.connId, { t: "notify", kind: "message", id: this.newId(), from: me.name, fromId: me.id, text: msg })
    }
  }

  gameAction(conn, name, args) {
    const s = this.s
    const def = this.def
    const a = def.actions?.[name]
    if (!a) throw fail("Unknown action.")
    const p = this.seated(conn)
    if (!(a.roomPhase ?? ["playing"]).includes(s.phase)) throw fail("That can't be done right now.")
    if (s.phase === "lobby") {
      if (!s.lobby) throw fail("That can't be done right now.")
      return a.run(s.lobby, { ...this.gameCtx(p.id, new Set(), () => {}), players: this.publicPlayers() }, args)
    }
    if (s.pause && !a.whilePaused) throw fail("The game is paused.")
    if (a.phase && !a.phase.includes(s.game?.phase)) throw fail("That can't be done right now.")
    if (a.who) {
      const ok = a.who(s.game, p.id)
      if (ok !== true) throw fail(typeof ok === "string" ? ok : "You can't do that right now.")
    }
    let out
    this.runGame(p.id, (g, ctx) => { out = a.run(g, ctx, args) })
    return out
  }

  // ── Game plumbing ───────────────────────────────────────────

  phaseDef() {
    const g = this.s.game
    return g ? this.def.phases?.[g.phase] ?? null : null
  }

  gameCtx(actorId, startedTimers, onEnd) {
    const s = this.s
    return {
      player: actorId,
      players: this.publicPlayers(),
      settings: s.settings,
      // Whether enough of `ids` are in `ready` to move on.
      enoughReady: (ids, ready) => ids.length > 0 && ids.filter(id => ready.includes(id)).length >= this.readyNeeded(ids.length),
      rng: this.rng,
      now: this.now(),
      timer: {
        start: (name, sec) => { startedTimers.add(name); this.startTimer(name, sec * 1000) },
        startMs: (name, ms) => { startedTimers.add(name); this.startTimer(name, ms) },
        cancel: name => { delete s.timers[name] },
        // What's left on a timer, in ms (it holds still while paused), or null.
        remaining: name => {
          const t = s.timers[name]
          if (!t) return null
          return t.endsAt != null ? Math.max(0, t.endsAt - this.now()) : t.remainingMs ?? 0
        },
      },
      applyStaged: () => this.applyStaged(),
      error: msg => fail(msg),
      notify: text => this.toast(text),
      end: onEnd,
      isAway: id => this.isAway(id),
      isDummy: s.isDummy,
      shownIdeas: () => s.ideasSeen?.[actorId] ?? [],   // the random ideas shown on this player's phone this game
      saveImage: dataUrl => this.saveImage(dataUrl),
      // Adds items to a list in Records, shared across rooms (Hearing Voices' high scores).
      record: (key, items, keep) => { this.fx.records.push({ key, items, keep }) },
      // Slow work mid-game (Mind Reader's phrase check): the room runs
      // def.tasks[name](env, input) and hands the result, or null if it
      // failed, to def.onTask. One at a time; a newer one replaces it.
      task: (name, input) => {
        s.task = { id: this.newId(), name }
        this.fx.tasks.push({ id: s.task.id, name, input })
      },
    }
  }

  // Runs a game handler. Phase changes cancel the old phase's timers and
  // reset its ready gate; ctx.end() finishes the game.
  runGame(actorId, fn, depth = 0) {
    const s = this.s
    const g = s.game
    const phaseBefore = g.phase
    const started = new Set()
    let ended = false
    fn(g, this.gameCtx(actorId, started, () => { ended = true }))
    if (ended) { this.finish(); return }
    if (g.phase !== phaseBefore) {
      s.phaseAt = this.now()
      for (const name of Object.keys(s.timers)) if (!started.has(name)) delete s.timers[name]
      s.vote = s.vote?.kind === "stuck" ? null : s.vote
      this.resetGate()
    }
    this.checkGate(depth + 1)
  }

  // A drawing sent with an action. Returns the id the game keeps; the image
  // itself is saved beside the state (fx.images) and served by id.
  saveImage(dataUrl) {
    if (typeof dataUrl !== "string" || dataUrl.length > IMAGE_MAX_CHARS || !IMAGE_RE.test(dataUrl)) {
      throw fail("That drawing couldn't be sent. Try again.")
    }
    const id = this.newId()
    this.fx.images.push([id, dataUrl])
    return id
  }

  startTimer(name, ms) {
    const s = this.s
    s.timers[name] = s.pause ? { endsAt: null, remainingMs: ms, totalMs: ms } : { endsAt: this.now() + ms, remainingMs: null, totalMs: ms }
  }

  resetGate() {
    const pd = this.phaseDef()
    this.s.ready = pd?.advance ? { ids: [...(pd.preReady?.(this.s.game) ?? [])], noIds: [] } : null
  }

  checkEligible(pd, p) {
    if (pd.gateEligible && !pd.gateEligible(this.s.game).includes(p.id)) throw fail(pd.gateRefusal ?? "You don't vote on this one.")
  }

  // Who a ready gate counts: everyone, or the players the phase names
  // (Mr. White: eliminated players don't vote).
  gateCounted() {
    const pd = this.phaseDef()
    let active = this.s.players.filter(p => !p.left)
    if (pd?.gateEligible) {
      const ids = new Set(pd.gateEligible(this.s.game))
      active = active.filter(p => ids.has(p.id))
    }
    return pd?.advance === "majority" ? active.filter(p => !this.isAway(p.id)) : active
  }

  checkGate(depth = 0) {
    const s = this.s
    if (depth > 50) throw new Error("ready gate loop")
    if (s.phase !== "playing" || s.pause || !s.ready) return
    const pd = this.phaseDef()
    if (!pd?.advance) return
    const counted = this.gateCounted()
    const yes = counted.filter(p => s.ready.ids.includes(p.id)).length
    const no = counted.filter(p => s.ready.noIds.includes(p.id)).length
    const reached = n => counted.length > 0 && n > 0 && (pd.advance === "share" ? n >= this.readyNeeded(counted.length) : n * 2 >= counted.length)
    // Both sides can only cross together when someone steps away; then the
    // bigger side wins, and Agree wins a tie (someone made the call).
    if (reached(yes) && (!pd.onDecline || !reached(no) || yes >= no)) {
      s.ready = null
      this.runGame(null, (g, ctx) => pd.onAdvance(g, ctx), depth)
    } else if (pd.onDecline && reached(no)) {
      s.ready = null
      this.runGame(null, (g, ctx) => pd.onDecline(g, ctx), depth)
    }
  }

  finish() {
    const s = this.s
    s.phase = "ended"
    s.timers = {}
    s.pause = null
    s.ready = null
    s.vote = null
    s.picking = false
  }

  backToLobby(notice) {
    const s = this.s
    s.phase = "lobby"
    s.game = null
    s.timers = {}
    s.pause = null
    s.ready = null
    s.vote = null
    s.picking = false
    s.notice = notice ?? null
    // A game can keep part of its lobby step (Fishbowl keeps the clues).
    s.lobby = this.def.lobbyReset && s.lobby ? this.def.lobbyReset(s.lobby) : this.def.lobbySetup?.() ?? null
    const gone = s.players.filter(p => p.left).map(p => p.id)
    s.players = s.players.filter(p => !p.left)
    for (const id of gone) delete s.presence[id]
    this.applyStaged()
    clampSettings(this.def, s.settings, this.activeCount())
    if (notice) this.toast(notice)
  }

  // Leave or Remove. In the lobby the seat is simply freed. Mid-game it's a
  // "Continue without": the game's own rule decides whether play goes on.
  removePlayer(p, why) {
    const s = this.s
    for (const c of this.conns.values()) {
      if (c.playerId === p.id) {
        c.playerId = null
        this.send(c.connId, { t: "seat", code: s.code, playerId: null, seatKey: null })
      }
    }
    delete s.presence[p.id]
    if (s.phase === "lobby") {
      s.players = s.players.filter(q => q.id !== p.id)
      clampSettings(this.def, s.settings, this.activeCount())
      if (s.lobby && this.def.onLobbyLeave) this.def.onLobbyLeave(s.lobby, p.id)
      return
    }
    if (s.phase === "ended") {
      p.left = true
      return
    }
    const can = this.canContinueWithout([p.id])
    p.left = true
    if (can !== true) {
      this.backToLobby(`${why} ${can}`)
      return
    }
    this.toast(why)
    if (this.def.onLeave) this.runGame(null, (g, ctx) => this.def.onLeave(g, p.id, ctx))
    this.afterPresenceChange()
  }

  // true, or the reason the game can't go on without these players.
  canContinueWithout(ids) {
    const s = this.s
    const def = this.def
    const remaining = s.players.filter(p => !p.left && !ids.includes(p.id))
    const min = def.players.continueMin ?? def.players.min
    if (remaining.length < min) return "Not enough players to continue."
    if (def.continueWithout) {
      const ctx = { players: this.publicPlayers() }
      for (const id of ids) {
        if (!def.continueWithout(s.game, id, ctx)) return "This game can't continue without them."
        ctx.players = ctx.players.map(q => (q.id === id ? { ...q, left: true } : q))
      }
    }
    return true
  }

  voteChoices() {
    const v = this.s.vote
    if (!v) return []
    if (v.kind === "menu") return ["keep", "lobby", "else"]
    if (v.kind === "switch") return ["yes", "no"]
    return this.canContinueWithout(v.about) === true ? ["wait", "continue", "lobby", "else"] : ["wait", "lobby", "else"]
  }

  hereCount() {
    return this.s.players.filter(p => !p.left && !this.isAway(p.id)).length
  }

  tallyVote() {
    const s = this.s
    const v = s.vote
    if (!v) return
    const here = this.hereCount()
    const counts = {}
    for (const [id, c] of Object.entries(v.ballots)) {
      if (s.players.some(p => p.id === id && !p.left && !this.isAway(id))) counts[c] = (counts[c] ?? 0) + 1
    }
    if (v.kind === "switch") {
      // Only the others count: 50%+ of them say yes, or more than half say no.
      const others = here - (this.isAway(v.openedBy) ? 0 : 1)
      const yes = Object.entries(v.ballots).filter(([id, c]) => c === "yes" && id !== v.openedBy && !this.isAway(id) && s.players.some(p => p.id === id && !p.left)).length
      const no = counts.no ?? 0
      if (yes * 2 >= others) { s.vote = null; this.requestSpawn(v.gameId) }
      else if (no * 2 > others) { s.vote = null; this.toast(`Not enough players wanted to switch to ${GAMES[v.gameId]?.name ?? "that game"}.`) }
      return
    }
    let winner = this.voteChoices().find(c => (counts[c] ?? 0) * 2 >= here && counts[c] > 0)
    // Everyone here has voted and nothing reached half: the most votes wins,
    // and a tie changes nothing. A split vote can't hang.
    if (!winner && here > 0 && Object.values(counts).reduce((a, n) => a + n, 0) >= here) {
      const top = Math.max(...Object.values(counts))
      const tied = Object.keys(counts).filter(c => counts[c] === top)
      winner = tied.length === 1 ? tied[0] : v.kind === "stuck" ? "wait" : "keep"
      if (tied.length > 1) this.toast("The vote was a tie, so nothing changes.")
    }
    if (!winner) return
    s.vote = null
    if (winner === "wait" || winner === "keep") return
    if (winner === "lobby") { this.backToLobby("The room voted to go back to the lobby."); return }
    if (winner === "else") { s.picking = true; return }
    if (winner === "continue") {
      const names = v.about.map(id => s.players.find(p => p.id === id)?.name).filter(Boolean)
      this.toast(`Continuing without ${names.join(" and ")}.`)
      for (const id of v.about) {
        const p = s.players.find(q => q.id === id && !q.left)
        if (!p || s.phase !== "playing") continue
        p.left = true
        delete s.presence[id]
        if (this.def.onLeave) this.runGame(null, (g, ctx) => this.def.onLeave(g, id, ctx))
      }
      this.checkGate()
    }
  }

  // After someone goes away or comes back: a stuck vote whose players are
  // all back closes, majority gates recount, open votes re-tally.
  afterPresenceChange() {
    const s = this.s
    if (s.vote?.kind === "stuck" && !s.vote.about.some(id => this.isAway(id))) s.vote = null
    if (s.vote) this.tallyVote()
    this.checkGate()
  }

  normalize() {
    const s = this.s
    if (s.phase !== "playing") {
      if (!(s.phase === "ended" && s.vote?.kind === "switch")) s.vote = null
      s.picking = false
    }
    if (s.proposal && s.proposal.key !== this.phaseKey()) s.proposal = null
    if (s.vote?.kind === "stuck" && !s.vote.about.some(id => this.isAway(id))) s.vote = null
  }

  requestSpawn(gameId) {
    const s = this.s
    const now = this.now()
    if (s.next) return
    if (s.spawning && now - s.spawning.at < 30_000) return
    const target = GAMES[gameId]
    const keepTeams = gameId === s.gameId || (target.teams === "boysGirls" && this.def.teams === "boysGirls")
    const carried = s.players.filter(p => !p.left).map(p => ({
      id: p.id, name: p.name, firstName: p.firstName, lastName: p.lastName,
      team: keepTeams ? p.team : null, seatKey: p.seatKey, joinedAt: now,
    }))
    const names = new Set(carried.map(p => p.name.toLowerCase()))
    const seats = []
    for (const c of this.conns.values()) {
      const u = c.profile?.username
      if (c.playerId || !u || names.has(u.toLowerCase())) continue
      names.add(u.toLowerCase())
      const p = { id: this.newId(), name: u, firstName: c.profile.firstName, lastName: c.profile.lastName, team: null, seatKey: this.newId(), joinedAt: now }
      carried.push(p)
      seats.push([c.connId, p.id, p.seatKey])
    }
    s.spawning = { gameId, at: now }
    this.fx.spawn = {
      gameId, isDummy: s.isDummy, from: s.code, players: carried,
      settings: gameId === s.gameId ? s.settings : undefined, seats,
    }
  }

  // ── Views ───────────────────────────────────────────────────

  hasConn(playerId) {
    for (const c of this.conns.values()) if (c.playerId === playerId) return true
    return false
  }

  isAway(id) {
    return !!this.s.presence[id]?.away
  }

  presenceOf(p) {
    if (p.left) return "left"
    if (this.isAway(p.id)) return "away"
    return "here"
  }

  publicPlayers() {
    return this.s.players.map(p => ({
      id: p.id, name: p.name, firstName: p.firstName, lastName: p.lastName,
      team: p.team, left: !!p.left, presence: this.presenceOf(p),
    }))
  }

  waitingInfo() {
    const s = this.s
    if (s.phase !== "playing" || !s.game) return { waiting: [], stuck: [] }
    const pd = this.phaseDef()
    const g = s.game
    const active = new Set(s.players.filter(p => !p.left).map(p => p.id))
    let waiting = []
    if (pd?.advance) {
      const counted = new Set(this.gateCounted().map(p => p.id))
      const eligible = pd.gateEligible ? new Set(pd.gateEligible(g)) : null
      waiting = [...active].filter(id => !eligible || eligible.has(id)).map(id => ({
        id, done: !!s.ready?.ids.includes(id) || !!s.ready?.noIds.includes(id),
        declined: !!s.ready?.noIds.includes(id), away: this.isAway(id), counted: counted.has(id),
      }))
    } else if (pd?.waitingOn) {
      // Everyone the phase involves (waitingAmong), ✓ for those no longer pending.
      const ctx = { players: this.publicPlayers() }
      const pending = pd.waitingOn(g, ctx)
      const among = pd.waitingAmong ? pd.waitingAmong(g, ctx) : pending
      waiting = among.filter(id => active.has(id)).map(id => ({ id, done: !pending.includes(id), away: this.isAway(id), counted: true }))
    }
    if (s.pause) return { waiting, stuck: [] }
    const stuck = new Set((pd?.needs?.(g) ?? []).filter(id => active.has(id) && this.isAway(id)))
    const pending = waiting.filter(w => !w.done && w.counted)
    if (pd?.advance !== "majority" && pending.length && pending.every(w => w.away)) for (const w of pending) stuck.add(w.id)
    return { waiting, stuck: [...stuck] }
  }

  quorumView(waiting) {
    const pd = this.phaseDef()
    if (this.s.phase !== "playing" || !(pd?.onReady || pd?.advance === "share") || !waiting.length) return null
    return { needed: this.readyNeeded(waiting.length), done: waiting.filter(w => w.done).length, of: waiting.length }
  }

  viewFor(conn) {
    const s = this.s
    const def = this.def
    const me = conn.playerId && s.players.some(p => p.id === conn.playerId && !p.left) ? conn.playerId : null
    const { waiting, stuck } = this.waitingInfo()
    const pd = this.phaseDef()
    let gate = null
    if (s.phase === "playing" && pd?.advance && s.ready) {
      const counted = this.gateCounted()
      gate = {
        mode: pd.advance,
        readyIds: s.ready.ids,
        noIds: s.ready.noIds,
        canDecline: !!pd.onDecline,
        declined: counted.filter(p => s.ready.noIds.includes(p.id)).length,
        counted: counted.length,
        needed: pd.advance === "share" ? this.readyNeeded(counted.length) : Math.ceil(counted.length / 2),
        done: counted.filter(p => s.ready.ids.includes(p.id)).length,
      }
    }
    const watchers = [...this.conns.values()]
      .filter(c => !c.playerId && c.profile?.username)
      .map(c => c.profile.username)
    return {
      t: "view",
      seq: s.seq,
      now: this.now(),
      code: s.code,
      gameId: s.gameId,
      isDummy: s.isDummy,
      phase: s.phase,
      me,
      players: this.publicPlayers(),
      watchers: [...new Set(watchers)],
      settings: s.settings,
      staged: s.staged,
      preparing: !!s.preparing,
      notice: s.notice,
      timers: s.timers,
      // When the game's phase last changed, on the room's clock: reveals
      // play from here, so every phone (and one that reloads) is in step.
      phaseAt: s.phaseAt ?? null,
      pause: s.pause,
      gate,
      // A Ready screen under the "need to be ready" setting: how many it takes.
      quorum: this.quorumView(waiting),
      waiting,
      // The waiting list is for phases where several people each hand
      // something in: a ready gate, or a phase with waitingAmong that
      // doesn't opt out. One player's turn (waitingOn alone) isn't listed.
      waitingShown: s.phase === "playing" && !!(pd?.advance || (pd?.waitingAmong && pd.waitingList !== false)),
      stuck,
      vote: s.vote ? { ...s.vote, choices: this.voteChoices(), here: this.hereCount() } : null,
      proposal: s.proposal && s.proposal.key === this.phaseKey() ? { id: s.proposal.id, kind: s.proposal.kind, action: s.proposal.action, by: s.proposal.by } : null,
      // For the Remove confirm: true, or why removing them ends the game.
      canContinue: s.phase === "playing"
        ? Object.fromEntries(s.players.filter(p => !p.left).map(p => [p.id, this.canContinueWithout([p.id])]))
        : null,
      picking: s.picking,
      spawning: !!s.spawning,
      next: s.next,
      lobby: s.phase === "lobby" ? this.lobbyView(me) : null,
      game: s.game ? def.view(s.game, me) : null,
      result: s.phase === "ended" && s.game ? def.endGame(s.game) : null,
    }
  }

  // ── Effects ─────────────────────────────────────────────────

  send(connId, msg) {
    this.fx.sends.push([connId, msg])
  }

  commit() {
    this.s.seq++
    this.fx.persist = true
    for (const conn of this.conns.values()) this.send(conn.connId, this.viewFor(conn))
  }

  toast(text) {
    this.toasts.push(text)
  }

  flushToasts() {
    for (const text of this.toasts) {
      const id = this.newId()
      for (const c of this.conns.values()) this.send(c.connId, { t: "notify", kind: "toast", id, text })
    }
    this.toasts = []
  }

  take() {
    const fx = this.fx
    this.fx = blankFx()
    return fx
  }
}

function blankFx() {
  return { sends: [], persist: false, spawn: null, destroy: false, prepare: null, log: null, images: [], clearImages: false, records: [], tasks: [] }
}

function clean(v) {
  return String(v ?? "").trim().slice(0, 40)
}

function cleanProfile(p) {
  if (!p || typeof p !== "object") return null
  const username = clean(p.username)
  if (!username) return null
  return { username, firstName: clean(p.firstName), lastName: clean(p.lastName) }
}
