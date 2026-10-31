// The big clue card from Fishbowl, shared with Reverse Charades: drag it
// right for Correct, left to skip (the footer buttons do the same). With
// swipe={false} it's the same card, just to read.
import { useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"

const SWIPE_PX = 90

export default function ClueCard({ clue, onCorrect, onSkip, canSkip, last, swipe = true }) {
  const { theme } = useRoomCtx()
  const [dx, setDx] = useState(0)
  const [fly, setFly] = useState(null)
  const start = useRef(null)
  const up = async () => {
    const d = dx
    start.current = null
    if (d > SWIPE_PX) { setFly("right"); await onCorrect().catch(() => {}); setFly(null) }
    else if (d < -SWIPE_PX && canSkip) { setFly("left"); await onSkip().catch(() => {}); setFly(null) }
    setDx(0)
  }
  if (!swipe) {
    return (
      <div data-testid="clue-card" style={{ background: "#FFFFFF", color: "#1A1A1A", minHeight: 200, padding: 24, marginBottom: 12, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <div data-testid="clue-text" style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, lineHeight: 1.15, overflowWrap: "anywhere" }}>{clue.text}</div>
      </div>
    )
  }
  const tint = dx > 30 ? theme.good : dx < -30 && canSkip ? theme.skip : "#FFFFFF"
  return (
    <div style={{ touchAction: "pan-y", userSelect: "none", marginBottom: 12 }}
      onPointerDown={e => { start.current = e.clientX }}
      onPointerMove={e => { if (start.current != null) setDx(e.clientX - start.current) }}
      onPointerUp={up} onPointerCancel={() => { start.current = null; setDx(0) }}>
      <div key={clue.id} data-testid="clue-card" style={{
        background: tint, color: tint === "#FFFFFF" ? "#1A1A1A" : "#FFFFFF", minHeight: 200, padding: 24, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center",
        transform: fly === "right" ? "translateX(120%) rotate(12deg)" : fly === "left" ? "translateX(-120%) rotate(-12deg)" : `translateX(${dx}px) rotate(${dx / 25}deg)`,
        transition: start.current != null ? "none" : "transform 0.25s ease, background 0.15s",
      }}>
        <div data-testid="clue-text" style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, lineHeight: 1.15, overflowWrap: "anywhere" }}>{clue.text}</div>
        {last && <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, marginTop: 12 }}>Last clue left!</div>}
      </div>
      <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.moderate, marginTop: 8 }}>
        Swipe right for Correct, left to skip.
      </div>
    </div>
  )
}

