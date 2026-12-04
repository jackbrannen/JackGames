// The phone's one socket to the room. A trimmed copy of the platform's
// (platform/app/room/connection.js):
// 1. The first message on every socket is the full current view.
// 2. Every update is a full view numbered `seq`; older ones are ignored.
// 3. Heartbeat: "ping" every 10 s; no "pong" within 5 s means the socket is
//    dead, so it's closed and reopened.
// 4. Waking up (visible, focus, online) checks the socket at once: a sync
//    request with no answer within 1 s means it died while asleep.
// 5. A tab hidden for 10 minutes closes its socket and reconnects when shown.
const PING_MS = 10_000
const PONG_MS = 5_000
const WAKE_CHECK_MS = 1_000
const HIDDEN_SLEEP_MS = 10 * 60_000
const ACT_TIMEOUT_MS = 10_000
const DEVICE_KEY = "gifts:device"

// This browser's id, so the room can tell when a phone that joined as one
// name comes back as another and release the old name.
export function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return null
  }
}

export class RoomConnection {
  constructor(code, name) {
    this.code = code
    this.name = name
    this.ws = null
    this.status = "connecting"     // connecting | open | down | sleeping | rejected
    this.error = null
    this.view = null
    this.pending = new Map()
    this.actN = 0
    this.attempt = 0
    this.timers = {}
    this.changeFns = new Set()
    this.onVisibility = () => this.visibilityChanged()
    this.onWake = () => this.wake()
  }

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
    if (this.stopped || this.status === "rejected") return
    clearTimeout(this.timers.reconnect)
    this.drop()
    const proto = location.protocol === "https:" ? "wss" : "ws"
    const q = new URLSearchParams({ name: this.name })
    const device = deviceId()
    if (device) q.set("device", device)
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
      if (this.ws !== ws) return
      clearTimeout(this.timers.wakeCheck)
      if (e.data === "pong") { clearTimeout(this.timers.pong); return }
      let msg
      try { msg = JSON.parse(e.data) } catch { return }
      this.receive(msg)
    }
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.ws = null
      this.lost()
    }
  }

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
    if (this.stopped || this.status === "rejected" || this.status === "sleeping") return
    this.setStatus("down")
    const delay = Math.min(500 * 2 ** this.attempt, 10_000)
    this.attempt++
    clearTimeout(this.timers.reconnect)
    this.timers.reconnect = setTimeout(() => this.connect(), delay)
  }

  kill() {
    this.drop()
    this.setStatus("down")
    this.attempt = 0
    this.connect()
  }

  ping() {
    if (this.ws?.readyState !== WebSocket.OPEN) return
    this.ws.send("ping")
    clearTimeout(this.timers.pong)
    this.timers.pong = setTimeout(() => this.kill(), PONG_MS)
  }

  wake() {
    if (this.stopped || this.status === "rejected") return
    if (document.visibilityState === "hidden") return
    if (this.status !== "open" || !this.ws) {
      this.attempt = 0
      this.connect()
      return
    }
    clearTimeout(this.timers.wakeCheck)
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

  receive(msg) {
    if (msg.t === "view") {
      if (this.view && msg.seq < this.view.seq) return
      this.view = msg
      this.emitChange()
    } else if (msg.t === "reply") {
      const p = this.pending.get(msg.id)
      if (!p) return
      this.pending.delete(msg.id)
      clearTimeout(p.timer)
      if (msg.ok) p.resolve()
      else p.reject(new Error(msg.error))
    } else if (msg.t === "error") {
      this.error = msg.error
      this.setStatus("rejected")
      this.drop()
    }
  }

  send(obj) {
    if (this.ws?.readyState !== WebSocket.OPEN) return false
    this.ws.send(JSON.stringify(obj))
    return true
  }

  // Resolves on ok, rejects with the server's message. The new view always
  // arrives before the reply does.
  act(action, args = {}) {
    return new Promise((resolve, reject) => {
      if (this.status !== "open") { reject(new Error("Reconnecting… try again in a moment.")); return }
      const id = ++this.actN
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error("No answer. Check your connection and try again."))
      }, ACT_TIMEOUT_MS)
      this.pending.set(id, { resolve, reject, timer })
      if (!this.send({ t: "act", id, action, args })) {
        this.pending.delete(id)
        clearTimeout(timer)
        reject(new Error("Reconnecting… try again in a moment."))
      }
    })
  }

  failPending() {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.reject(new Error("Connection lost. Try again."))
    }
    this.pending.clear()
  }

  setStatus(status) {
    if (status === this.status) return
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
}
