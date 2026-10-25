// The phone's one socket to its room (SPEC section 4). Written and tested
// once; no game touches it.
//
// 1. The first message on every socket is the full current view, so there's
//    no gap between "fetch" and "subscribe" to miss an update in.
// 2. Every update is a full view numbered `seq`. Older numbers are ignored;
//    a skipped number asks for a fresh snapshot.
// 3. Heartbeat: "ping" every 10 s; no "pong" within 5 s means the socket is
//    dead, so it's closed and reopened.
// 4. Waking up (visible, focus, online) checks the socket at once: a sync
//    request that gets no answer within 1 s means it died while asleep.
// 5. A tab hidden for 10 minutes closes its socket on purpose and reconnects
//    when it's shown again.
// 6. "Room not found" only ever comes from the server saying so.
import { deviceId, loadSeat, saveSeat, loadProfile } from "../lib/profile.js"

const PING_MS = 10_000
const PONG_MS = 5_000
const WAKE_CHECK_MS = 1_000
const HIDDEN_SLEEP_MS = 10 * 60_000
const ACT_TIMEOUT_MS = 10_000

export class RoomConnection {
  constructor(code) {
    this.code = code
    this.ws = null
    this.status = "connecting"     // connecting | open | down | sleeping | notfound
    this.downSince = Date.now()
    this.view = null
    this.offset = 0                // server clock minus this phone's clock
    this.pending = new Map()
    this.actN = 0
    this.attempt = 0
    this.timers = {}
    this.changeFns = new Set()
    this.eventFns = new Set()
    this.deadWs = null             // test hook: a socket that silently stopped working
    this.onVisibility = () => this.visibilityChanged()
    this.onWake = () => this.wake()
  }

  // ── Lifecycle ───────────────────────────────────────────────

  start() {
    this.stopped = false
    document.addEventListener("visibilitychange", this.onVisibility)
    window.addEventListener("focus", this.onWake)
    window.addEventListener("online", this.onWake)
    window.addEventListener("pageshow", this.onWake)
    this.connect()
  }

  stop() {
    this.stopped = true
    document.removeEventListener("visibilitychange", this.onVisibility)
    window.removeEventListener("focus", this.onWake)
    window.removeEventListener("online", this.onWake)
    window.removeEventListener("pageshow", this.onWake)
    for (const t of Object.values(this.timers)) { clearTimeout(t); clearInterval(t) }
    this.drop()
  }

  connect() {
    if (this.stopped || this.status === "notfound") return
    clearTimeout(this.timers.reconnect)
    this.drop()
    const seat = loadSeat(this.code)
    const profile = loadProfile()
    const q = new URLSearchParams({ d: deviceId() })
    if (seat?.seatKey) q.set("k", seat.seatKey)
    if (profile) q.set("p", JSON.stringify(profile))
    const proto = location.protocol === "https:" ? "wss" : "ws"
    const ws = new WebSocket(`${proto}://${location.host}/api/room/${this.code}/ws?${q}`)
    this.ws = ws
    ws.onopen = () => {
      if (this.ws !== ws) return
      this.attempt = 0
      this.setStatus("open")
      clearInterval(this.timers.ping)
      this.timers.ping = setInterval(() => this.ping(), PING_MS)
    }
    ws.onmessage = e => {
      if (this.ws !== ws || this.deadWs === ws) return
      clearTimeout(this.timers.wakeCheck)
      if (e.data === "pong") { clearTimeout(this.timers.pong); return }
      let msg
      try { msg = JSON.parse(e.data) } catch { return }
      this.receive(msg)
    }
    ws.onclose = () => {
      if (this.ws !== ws || this.deadWs === ws) return
      this.ws = null
      this.lost()
    }
  }

  // Closes the current socket without triggering a reconnect from its handler.
  drop() {
    const ws = this.ws
    this.ws = null
    clearInterval(this.timers.ping)
    clearTimeout(this.timers.pong)
    clearTimeout(this.timers.wakeCheck)
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = null
      try { ws.close() } catch {}
    }
    this.failPending()
  }

  lost() {
    clearInterval(this.timers.ping)
    this.failPending()
    if (this.stopped || this.status === "notfound" || this.status === "sleeping") return
    this.setStatus("down")
    const delay = Math.min(500 * 2 ** this.attempt, 10_000)
    this.attempt++
    clearTimeout(this.timers.reconnect)
    this.timers.reconnect = setTimeout(() => this.connect(), delay)
  }

  // Socket looks open but isn't answering: replace it now.
  kill() {
    this.drop()
    this.setStatus("down")
    this.attempt = 0
    this.connect()
  }

  ping() {
    if (this.ws?.readyState !== WebSocket.OPEN || this.deadWs === this.ws) return
    this.ws.send("ping")
    clearTimeout(this.timers.pong)
    this.timers.pong = setTimeout(() => this.kill(), PONG_MS)
  }

  wake() {
    if (this.stopped || this.status === "notfound") return
    if (document.visibilityState === "hidden") return
    if (this.status !== "open" || !this.ws) {
      this.attempt = 0
      this.connect()
      return
    }
    if (this.timers.wakeCheck) clearTimeout(this.timers.wakeCheck)
    this.send({ t: "sync" })
    this.timers.wakeCheck = setTimeout(() => this.kill(), WAKE_CHECK_MS)
  }

  visibilityChanged() {
    clearTimeout(this.timers.sleep)
    if (document.visibilityState === "hidden") {
      this.timers.sleep = setTimeout(() => {
        this.setStatus("sleeping")
        this.drop()
      }, HIDDEN_SLEEP_MS)
      return
    }
    if (this.status === "sleeping") this.setStatus("connecting")
    this.wake()
  }

  // ── Messages ────────────────────────────────────────────────

  receive(msg) {
    if (msg.t === "view") {
      if (this.view && this.view.code === msg.code && msg.seq < this.view.seq) return
      const skipped = this.view && this.view.code === msg.code && msg.seq > this.view.seq + 1
      this.view = msg
      this.offset = msg.now - Date.now()
      this.emitChange()
      if (skipped) this.send({ t: "sync" })
    } else if (msg.t === "seat") {
      saveSeat(msg.code, msg)
    } else if (msg.t === "reply") {
      const p = this.pending.get(msg.id)
      if (!p) return
      this.pending.delete(msg.id)
      clearTimeout(p.timer)
      if (msg.ok) p.resolve(msg.data)
      else p.reject(Object.assign(new Error(msg.error), { code: msg.code }))
    } else if (msg.t === "notfound") {
      this.setStatus("notfound")
      this.drop()
    } else if (msg.t === "notify" || msg.t === "live") {
      for (const fn of this.eventFns) fn(msg)
    }
  }

  send(obj) {
    if (this.ws?.readyState !== WebSocket.OPEN || this.deadWs === this.ws) return false
    this.ws.send(JSON.stringify(obj))
    return true
  }

  // Resolves on ok, rejects with the server's message. The new state always
  // arrives as a view before the reply does.
  act(action, args = {}) {
    return new Promise((resolve, reject) => {
      if (this.status !== "open") { reject(new Error("Reconnecting… try again in a moment.")); return }
      const id = ++this.actN
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error("No answer from the game. Try again."))
      }, ACT_TIMEOUT_MS)
      this.pending.set(id, { resolve, reject, timer })
      if (!this.send({ t: "act", id, action, args })) {
        this.pending.delete(id)
        clearTimeout(timer)
        reject(new Error("Reconnecting… try again in a moment."))
      }
    })
  }

  live(data) {
    this.send({ t: "live", data })
  }

  failPending() {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.reject(new Error("Connection lost. Try again."))
    }
    this.pending.clear()
  }

  // ── Subscriptions ───────────────────────────────────────────

  setStatus(status) {
    if (status === this.status) return
    if (status !== "open" && this.status === "open") this.downSince = Date.now()
    this.status = status
    this.emitChange()
  }

  emitChange() {
    for (const fn of this.changeFns) fn()
  }

  onChange(fn) {
    this.changeFns.add(fn)
    return () => this.changeFns.delete(fn)
  }

  onEvent(fn) {
    this.eventFns.add(fn)
    return () => this.eventFns.delete(fn)
  }

  // A toast that only this phone sees (an action's error message).
  localNotify(text) {
    const msg = { t: "notify", kind: "toast", id: `local${++this.actN}`, text }
    for (const fn of this.eventFns) fn(msg)
  }

  serverNow() {
    return Date.now() + this.offset
  }

  // Test hook (browser tests): the socket stops working and the page stops
  // reacting to it, the way a locked phone's frozen tab does. Waking (focus,
  // visible, online) finds it dead and replaces it.
  simulateDeadSocket() {
    this.deadWs = this.ws
    clearTimeout(this.timers.pong)
  }
}
