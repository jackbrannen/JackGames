// An animated How to Play: tap-through screens, one line of text each. A
// screen never advances by itself; its animation plays when you arrive,
// rests a moment, then plays again (tap the scene to replay it now).
//
// tutorial: { bg, steps: [{ text, ms, still, scene(t) }] }
//   ms     how long the animation runs
//   still  true for a screen with nothing to replay: it plays once and stays
//   scene  draws the stage at t ms, in 340 × 360 stage coordinates
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../styles.js"

export const W = 340
export const H = 360
const REST_MS = 1800

export default function Tutorial({ tutorial }) {
  const { steps, bg } = tutorial
  const [i, setI] = useState(0)
  const [run, setRun] = useState(0)
  const [t, setT] = useState(0)
  const boxRef = useRef(null)
  const [scale, setScale] = useState(1)
  // Test hook: window.__tutorial = { step, t } holds one frame still
  // (the browser tests and screenshots use it).
  const hold = typeof window !== "undefined" ? window.__tutorial : null
  const shownI = hold ? Math.min(hold.step, steps.length - 1) : i
  const step = steps[shownI]

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / W)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    let start = performance.now()
    let raf
    const tick = now => {
      if (window.__tutorial) { setT(window.__tutorial.t + Math.random() * 1e-6); raf = requestAnimationFrame(tick); return }
      let el = now - start
      if (el > step.ms + REST_MS && !step.still) { start = now; el = 0 }
      if (step.still && el >= step.ms) { setT(step.ms); return }
      setT(el)
      raf = requestAnimationFrame(tick)
    }
    setT(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [i, run])

  const last = shownI === steps.length - 1
  const nav = { flex: "1 1 0", padding: 12, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }
  return (
    <div data-testid="tutorial" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div ref={boxRef} onClick={() => setRun(r => r + 1)} data-testid="tutorial-stage"
        style={{ position: "relative", width: "100%", height: H * scale, background: bg, overflow: "hidden", cursor: "pointer" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${scale})`, transformOrigin: "0 0", pointerEvents: "none" }}>
          {step.scene(hold ? hold.t : t)}
        </div>
      </div>
      {/* Every screen's line sits in the same cell, only this one showing,
          so the cell is as tall as the longest and the buttons never jump. */}
      <div style={{ display: "grid", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.4, color: "var(--on-mid)" }}>
        {steps.map((s, k) => (
          <div key={k} data-testid={k === shownI ? "tutorial-text" : undefined} aria-hidden={k !== shownI || undefined}
            style={{ gridArea: "1 / 1", visibility: k === shownI ? "visible" : "hidden" }}>{s.text}</div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={() => setI(i - 1)} disabled={i === 0} style={{ ...nav, background: "var(--dark)", color: "var(--on-dark)" }}>Back</button>
        <div style={{ flex: "0 0 auto", minWidth: 56, textAlign: "center", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, color: "var(--on-mid)", opacity: OPACITY.moderate }}>
          {shownI + 1} of {steps.length}
        </div>
        <button data-testid="tutorial-next" onClick={() => setI(last ? 0 : i + 1)} style={{ ...nav, background: "var(--accent)", color: "var(--on-accent)" }}>{last ? "Start over" : "Next"}</button>
      </div>
    </div>
  )
}
