// A server timer as seen on this phone: { ms, totalMs, paused } or null.
// The room owns the deadline; this only displays it, corrected for the
// phone's clock. `graceMs` hides a server-side grace period (see Same Page:
// the server waits a moment past zero so last-second submissions land).
import { useEffect, useState } from "react"
import { useRoomCtx } from "./RoomContext.js"

export function useCountdown(name, graceMs = 0) {
  const { view, serverNow } = useRoomCtx()
  const t = view.timers?.[name]
  const [, tick] = useState(0)
  const running = !!t && t.endsAt != null
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => tick(n => n + 1), 100)
    return () => clearInterval(id)
  }, [running])
  if (!t) return null
  const raw = t.endsAt != null ? t.endsAt - serverNow() : t.remainingMs
  return { ms: Math.max(0, raw - graceMs), totalMs: Math.max(1, (t.totalMs ?? raw) - graceMs), paused: t.endsAt == null }
}
