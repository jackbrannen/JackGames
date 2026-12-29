// An animated How to Play: a pop-up in the game's own color. Top to bottom: a small "1 of 18" with an X in the corner, the screen's line of
// text, its animation, Replay, then Back and Next. A screen never advances by
// itself, and its animation plays once. When it's done, Next (quiet until
// then, but always working) lights up with one soft pulse and Replay appears.
//
// tutorial: { bg, ink, dark, btn, btnInk, steps: [{ text, ms, scene(t) }] }
//   ink    the text color on bg; white unless the game's page is light
//   ms     how long the animation runs; its last frame is what stays up
//   scene  draws the stage at t ms, in 340 × 400 stage coordinates
//   screen a bigger bordered screen { x, y, w, h }, if the usual one is too small
// The bordered box is the phone's screen: what's in it is what players see on
// their phones. The people, and this pop-up's text, are outside it.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../styles.js"
import { modalStyle } from "../Modal.jsx"
import { SCREEN } from "./pieces.jsx"

// The stage: a little wider than the 340 the scenes are drawn in, so there is
// room for people on both sides of the screen, with the screen in the middle.
const LEFT = -14
const W = 368
const H = 412

// `onFinish` and `finishLabel` are the last screen's button (the hub's Play).
export default function Tutorial({ tutorial, onClose, onFinish = onClose, finishLabel = "Done" }) {
  const { steps, screen = SCREEN, bg, ink = "#FFFFFF", dark, btn, btnInk } = tutorial
  const [i, setI] = useState(0)
  const [run, setRun] = useState(0)
  const [t, setT] = useState(0)
  const areaRef = useRef(null)
  const [scale, setScale] = useState(0)
  // Test hook: window.__tutorial = { step, t } holds one frame still
  // (the browser tests and screenshots use it).
  const hold = typeof window !== "undefined" ? window.__tutorial : null
  const shownI = hold ? Math.min(hold.step, steps.length - 1) : i
  const step = steps[shownI]
  const last = shownI === steps.length - 1
  const done = t >= step.ms
  const nextRef = useRef(null)

  // As big as the space left over allows, so nothing ever needs scrolling.
  useLayoutEffect(() => {
    const el = areaRef.current
    const fit = () => setScale(Math.min(el.clientWidth / W, el.clientHeight / H))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const start = performance.now()
    let raf
    const tick = now => {
      if (window.__tutorial) { setT(window.__tutorial.t + Math.random() * 1e-6); raf = requestAnimationFrame(tick); return }
      const el = Math.max(0, now - start)
      setT(Math.min(el, step.ms))
      if (el < step.ms) raf = requestAnimationFrame(tick)
    }
    setT(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [i, run])

  useEffect(() => {
    if (!done || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    nextRef.current.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: 450, easing: "ease-in-out" })
  }, [done])

  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  const go = n => { setT(0); setI(n) }
  const nav = { flex: "1 1 0", padding: 16, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }
  return (
    <div data-testid="tutorial" role="dialog" aria-label="How to play"
      onClick={onClose} style={{ ...modalStyle.backdrop, zIndex: 210, padding: 12, overflow: "hidden", touchAction: "none" }}>
      <div data-testid="tutorial-box" onClick={e => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 420, maxHeight: "100%", background: bg, color: ink, padding: "0 12px 12px", boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ position: "relative", flexShrink: 0, height: 48, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span data-testid="tutorial-count" style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate }}>{shownI + 1} of {steps.length}</span>
          <button onClick={onClose} aria-label="Close" data-testid="tutorial-close"
            style={{ position: "absolute", right: -8, top: 0, width: 48, height: 48, background: "transparent", color: ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden><path d="M3 3 17 17M17 3 3 17" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        {/* Every screen's line sits in the same cell, only this one showing,
            so the animation and buttons never move between screens. */}
        <div style={{ flexShrink: 0, display: "grid", alignItems: "end", textAlign: "center", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.3 }}>
          {steps.map((s, k) => (
            <div key={k} data-testid={k === shownI ? "tutorial-text" : undefined} aria-hidden={k !== shownI || undefined}
              style={{ gridArea: "1 / 1", visibility: k === shownI ? "visible" : "hidden", textWrap: "balance" }}>{s.text}</div>
          ))}
        </div>
        <div ref={areaRef} style={{ width: "100%", aspectRatio: `${W} / ${H}`, flexShrink: 1, minHeight: 0, marginTop: 8, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
          <div data-testid="tutorial-stage" data-playing={!done} style={{ position: "relative", flexShrink: 0, width: W * scale, height: H * scale }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: 340, height: 400, transform: `scale(${scale}) translateX(${-LEFT}px)`, transformOrigin: "0 0", pointerEvents: "none" }}>
              <div data-testid="tutorial-screen" style={{ position: "absolute", left: screen.x, top: screen.y, width: screen.w, height: screen.h, boxSizing: "border-box", border: "2.5px solid currentColor", borderRadius: 14, opacity: 0.6 }} />
              {step.scene(hold ? hold.t : t)}
            </div>
          </div>
        </div>
        <button data-testid="tutorial-replay" onClick={() => { setT(0); setRun(r => r + 1) }}
          style={{ flexShrink: 0, alignSelf: "center", background: "transparent", color: ink, opacity: done ? OPACITY.moderate : 0, visibility: done ? "visible" : "hidden", transition: done ? "opacity 250ms" : "none", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, padding: "8px 20px", margin: "2px 0 6px" }}>Replay</button>
        <div style={{ flexShrink: 0, display: "flex", gap: 8 }}>
          <button data-testid="tutorial-back" onClick={() => go(i - 1)} disabled={i === 0} style={{ ...nav, background: dark, color: "#FFFFFF" }}>Back</button>
          <button ref={nextRef} data-testid="tutorial-next" onClick={() => (last ? onFinish() : go(i + 1))} style={{ ...nav, background: done ? btn : dark, color: done ? btnInk : "#FFFFFF", transition: "background-color 250ms, color 250ms" }}>{last ? finishLabel : "Next"}</button>
        </div>
      </div>
    </div>
  )
}
