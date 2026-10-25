// Typing indicators ride on live messages (SPEC 8.7): never saved, at most
// one every 2 s per phone, and they fade 4 s after the last one.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "./RoomContext.js"

const SEND_EVERY_MS = 2000
const SHOW_FOR_MS = 4000

export function useReportTyping() {
  const { conn } = useRoomCtx()
  const last = useRef(0)
  return () => {
    const now = Date.now()
    if (now - last.current < SEND_EVERY_MS) return
    last.current = now
    conn.live({ typing: true })
  }
}

export function useTypingIds() {
  const { conn } = useRoomCtx()
  const [seen, setSeen] = useState({})
  useEffect(() => conn.onEvent(msg => {
    if (msg.t === "live" && msg.data?.typing) setSeen(s => ({ ...s, [msg.from]: Date.now() }))
  }), [conn])
  useEffect(() => {
    const id = setInterval(() => setSeen(s => {
      const now = Date.now()
      const keep = Object.fromEntries(Object.entries(s).filter(([, t]) => now - t < SHOW_FOR_MS))
      return Object.keys(keep).length === Object.keys(s).length ? s : keep
    }), 1000)
    return () => clearInterval(id)
  }, [])
  return new Set(Object.keys(seen))
}
