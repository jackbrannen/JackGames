// Reveals that play on one beat on every phone, the way Avalon deals its
// quest cards. Step i turns over `lead + i * step` ms after the phase began
// on the room's clock (view.phaseAt), so a phone that joins or reloads
// partway through starts where everyone else is, and steps it missed show
// without animating.
import { useEffect, useMemo, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"

// Sped up about 40% on 2026-11-13 (Jack: reveals felt slow); each game's
// own step was cut by the same share, keeping its rhythm.
export const FLIP_MS = 320

export function useReveal(count, { step = 650, lead = 350, at } = {}) {
  const { view, serverNow } = useRoomCtx()
  const start = at ?? view.phaseAt ?? 0
  const [, tick] = useState(0)
  const elapsed = serverNow() - start - lead
  const shown = Math.max(0, Math.min(count, Math.floor(elapsed / step) + 1))
  const initial = useMemo(() => shown, [start, count])
  // `done` waits for the last card to finish turning.
  const doneIn = Math.max(0, count - 1) * step + FLIP_MS - elapsed
  const done = doneIn <= 0
  useEffect(() => {
    if (done) return
    const next = shown < count ? (shown * step) - elapsed : doneIn
    const t = setTimeout(() => tick(n => n + 1), Math.max(0, next) + 5)
    return () => clearTimeout(t)
  })
  return { shown, done, isShown: i => i < shown, animate: i => i >= initial }
}

// One revealed thing. Face down (a blank panel the same size, so nothing
// moves) until its step, then it turns over.
export function RevealCard({ reveal, i, back, children, style }) {
  const { theme } = useRoomCtx()
  const up = reveal.isShown(i)
  return (
    <div style={{ position: "relative", transformStyle: "preserve-3d", ...style,
      transform: up ? "none" : "perspective(800px) rotateX(180deg)",
      animation: up && reveal.animate(i) ? `revealFlip ${FLIP_MS}ms ease both` : "none" }}>
      <div style={{ height: "100%", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>{children}</div>
      <div aria-hidden style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: "rotateX(180deg)", background: back ?? theme.dark }} />
    </div>
  )
}

// Something that waits for the reveal to finish (the score line, the
// verdict), then rises in.
export function AfterReveal({ reveal, children }) {
  const [initiallyDone] = useState(reveal.done)
  return (
    <div style={{ visibility: reveal.done ? "visible" : "hidden", animation: reveal.done && !initiallyDone ? "revealRise 300ms ease both" : "none" }}>
      {children}
    </div>
  )
}
