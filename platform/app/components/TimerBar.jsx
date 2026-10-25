// The draining bar for a server timer, right under the status bar. Where
// the clock is the main thing on screen, a game also shows the seconds as a
// big number under its main word (useCountdown), never at the right edge.
import { useRoomCtx } from "../room/RoomContext.js"
import { useCountdown } from "../room/useCountdown.js"
import { RED } from "./styles.js"

export default function TimerBar({ name, graceMs = 0 }) {
  const { theme } = useRoomCtx()
  const c = useCountdown(name, graceMs)
  if (!c) return null
  const low = c.ms <= 10_000
  return (
    <div data-testid="timer" style={{ height: 8, background: theme.dark }}>
      <div style={{ height: "100%", width: `${(c.ms / c.totalMs) * 100}%`, background: low ? RED : theme.accent, transition: "width 100ms linear" }} />
    </div>
  )
}
