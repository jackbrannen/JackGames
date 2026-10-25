// Poke with the shared cooldown: the button shows ✓ for 2 s, and every
// poke button rests for 10 s after any poke.
import { useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"

export function usePoke() {
  const { act, toast } = useRoomCtx()
  const [justSent, setJustSent] = useState(null)
  const [cooling, setCooling] = useState(false)
  const timers = useRef([])
  async function poke(id) {
    if (cooling) return
    setCooling(true)
    setJustSent(id)
    timers.current.push(setTimeout(() => setJustSent(null), 2000), setTimeout(() => setCooling(false), 10_000))
    try { await act("poke", { to: id }) } catch (e) { toast(e.message) }
  }
  return { poke, justSent, cooling }
}
