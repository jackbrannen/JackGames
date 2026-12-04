// Shown on every phone while the game is paused. Only Resume closes it
// (anyone joined can resume), so everyone sees the same frozen state.
import { useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { alpha } from "../theme.js"

export default function PauseModal() {
  const { view, theme, act, toast, nameOf } = useRoomCtx()
  const [busy, setBusy] = useState(false)
  if (!view.pause || view.phase !== "playing") return null
  async function resume() {
    setBusy(true)
    try { await act("resume") } catch (e) { toast(e.message) }
    setBusy(false)
  }
  return (
    <div data-testid="paused" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 210, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 20px" }}>
      <div style={{ background: theme.dark, width: "100%", maxWidth: 400, padding: 24, display: "flex", flexDirection: "column", gap: 16, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 900, color: theme.onDark }}>Paused</div>
        <p style={{ fontSize: 15, fontWeight: 600, color: alpha(theme.onDark, 0.85), lineHeight: 1.5 }}>
          {nameOf(view.pause.by)} has paused the game.
        </p>
        {view.me && (
          <button onClick={resume} disabled={busy} style={{ background: theme.accent, color: theme.onAccent, fontSize: 16, fontWeight: 900, padding: 16, width: "100%" }}>
            {busy ? "Resuming…" : "Resume"}
          </button>
        )}
      </div>
    </div>
  )
}
