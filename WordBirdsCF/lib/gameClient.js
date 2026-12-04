const WORKER_URL = process.env.NEXT_PUBLIC_WORKER_URL || "http://localhost:8787"
const WS_URL = WORKER_URL.replace(/^http/, "ws")

export async function apiCreate(isDummy) {
  const res = await fetch(`${WORKER_URL}/api/create`, { method: "POST", body: JSON.stringify({ isDummy }) })
  return res.json()
}

export async function apiGetState(code) {
  const res = await fetch(`${WORKER_URL}/api/${code}/state`)
  if (!res.ok) return { ok: false }
  return res.json()
}

export async function apiAction(code, path, body = {}) {
  const res = await fetch(`${WORKER_URL}/api/${code}${path}`, { method: "POST", body: JSON.stringify(body) })
  return res.json()
}

// Mirrors the reconnect-with-backoff / stable-timer pattern used by the
// Supabase channel version (see BUGS.md 2026-08-24 flapping-connection note):
// only reset backoff after the socket has stayed open a while, so a
// flapping connection can't reconnect unthrottled.
export function connectGameSocket(code, { onState, onOpen }) {
  let socket = null
  let cancelled = false
  let reconnectTimer = null
  let reconnectAttempt = 0
  let stableTimer = null

  function connect() {
    socket = new WebSocket(`${WS_URL}/api/${code}/ws`)
    socket.addEventListener("open", () => {
      if (cancelled) return
      clearTimeout(stableTimer)
      stableTimer = setTimeout(() => { reconnectAttempt = 0 }, 10000)
      onOpen?.()
    })
    socket.addEventListener("message", (e) => {
      if (cancelled) return
      try {
        const msg = JSON.parse(e.data)
        if (msg.type === "state") onState(msg.game, msg.players)
      } catch {}
    })
    socket.addEventListener("close", scheduleReconnect)
    socket.addEventListener("error", scheduleReconnect)
  }

  function scheduleReconnect() {
    if (cancelled || reconnectTimer) return
    clearTimeout(stableTimer)
    const delay = Math.min(2000 * 2 ** reconnectAttempt, 30000)
    reconnectAttempt++
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      if (!cancelled) connect()
    }, delay)
  }

  connect()

  return () => {
    cancelled = true
    if (reconnectTimer) clearTimeout(reconnectTimer)
    clearTimeout(stableTimer)
    socket?.close()
  }
}
