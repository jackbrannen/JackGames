// One random idea at a time, written on the button (SPEC 9.5.3). Ideas
// come from the room, so nobody else gets the same one. A short cooldown
// ring after each tap; every 10th tap rests 10 s ("chill for a second").
// Reset between prompts by changing the `key`.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"

const PRESS_CSS = ".riButton:active:not(:disabled){transform:scale(0.98);filter:brightness(1.1);}"

function RefreshIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  )
}

function CooldownRing({ durationMs, color, size = 20 }) {
  const [full, setFull] = useState(false)
  const r = (size - 3) / 2
  const c = 2 * Math.PI * r
  useEffect(() => {
    const raf = requestAnimationFrame(() => setFull(true))
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", top: 0, left: 0, transform: "rotate(-90deg)" }} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={full ? 0 : c} style={{ transition: `stroke-dashoffset ${durationMs}ms linear` }} />
    </svg>
  )
}

export default function RandomIdeas({ onIdea, cooldownMs = 900, longCooldownMs = 10_000 }) {
  const { act, theme, toast } = useRoomCtx()
  const [idea, setIdea] = useState(null)
  const [busy, setBusy] = useState(false)
  const [cooling, setCooling] = useState(null)
  const presses = useRef(0)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function press() {
    if (busy || cooling) return
    setBusy(true)
    try {
      const { idea: next } = await act("idea")
      setIdea(next)
      onIdea?.(next)
    } catch (e) {
      toast(e.message)
    }
    setBusy(false)
    presses.current++
    const breather = presses.current % 10 === 0
    const ms = breather ? longCooldownMs : cooldownMs
    setCooling({ ms, breather, key: presses.current })
    timer.current = setTimeout(() => setCooling(null), ms)
  }

  return (
    <>
      <style>{PRESS_CSS}</style>
      <button onClick={press} aria-label="Get a random idea" className="riButton"
        style={{ background: theme.input, color: theme.onInput, fontSize: 15, fontWeight: 800, padding: "14px 18px", width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left" }}>
        <span style={{ flex: 1, fontStyle: cooling?.breather ? "italic" : "normal" }}>
          {cooling?.breather ? "chill for a second" : idea ?? "✦ Random ideas"}
        </span>
        <span style={{ position: "relative", flexShrink: 0, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", color: theme.onInput, opacity: busy || cooling ? 0.65 : 1 }}>
          {cooling ? <CooldownRing key={cooling.key} durationMs={cooling.ms} color={theme.onInput} /> : <RefreshIcon />}
        </span>
      </button>
    </>
  )
}
