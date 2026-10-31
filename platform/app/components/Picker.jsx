// "Play something else": pick any game on the platform. The room makes the
// new room and moves everyone there, already joined (SPEC 9.3.3). From the
// end screen, half of the other players have to say yes first.
import { useState } from "react"
import { GAMES } from "../../games/index.js"
import { useRoomCtx } from "../room/RoomContext.js"
import { modalStyle } from "./Modal.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export default function Picker({ onClose }) {
  const { act, toast } = useRoomCtx()
  const [busy, setBusy] = useState(null)
  async function pick(id) {
    setBusy(id)
    try {
      await act("pickGame", { gameId: id })
      // From the end screen this asks the others first: the vote takes over.
      onClose?.()
    } catch (e) { toast(e.message); setBusy(null) }
  }
  return (
    <div data-testid="picker" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 240, overflowY: "auto" }}>
      <div onClick={e => e.stopPropagation()} style={{ maxWidth: 480, margin: "0 auto", padding: "24px 24px 64px" }}>
        <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, color: "white", marginBottom: 16 }}>Play something else</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {Object.values(GAMES).map(g => (
            <button key={g.id} onClick={() => pick(g.id)} disabled={!!busy}
              style={{ display: "block", width: "100%", background: g.theme.bg, color: g.theme.ink, padding: 20, textAlign: "left" }}>
              <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, lineHeight: 1.2, marginBottom: 5 }}>{busy === g.id ? "Setting up…" : g.name}</div>
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, marginBottom: 6, opacity: 0.8 }}>{g.players.min}+ players</div>
              <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: 0.75 }}>{g.tagline}</div>
            </button>
          ))}
          {onClose && <button onClick={onClose} style={{ ...modalStyle.cancel("#26262E"), marginTop: 8 }}>Cancel</button>}
        </div>
      </div>
    </div>
  )
}
