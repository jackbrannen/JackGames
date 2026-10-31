// Live messages for a drag (SPEC 8.7). The room drops any that come within
// 100 ms of the last one from the same phone, so a quick drag could lose its
// final position. This sends at most one per GAP_MS and holds back the
// newest one until it's allowed. Messages can still bunch up on the way, so
// once the finger settles it sends the last one again (repeating a drag
// position is harmless), and the final word always gets through.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "./RoomContext.js"

const GAP_MS = 150
const SETTLE_MS = 400

export function useLiveSender() {
  const { conn } = useRoomCtx()
  const st = useRef({ last: 0, latest: null, timer: null, settle: null })
  useEffect(() => () => { clearTimeout(st.current.timer); clearTimeout(st.current.settle) }, [])
  const out = () => {
    const s = st.current
    s.last = Date.now()
    conn.live(s.latest)
  }
  return data => {
    const s = st.current
    s.latest = data
    clearTimeout(s.settle)
    s.settle = setTimeout(() => { if (!s.timer) out() }, SETTLE_MS)
    if (s.timer) return
    const wait = s.last + GAP_MS - Date.now()
    if (wait <= 0) { out(); return }
    s.timer = setTimeout(() => { s.timer = null; out() }, wait)
  }
}
