// "Play something else": pick any game on the platform. The room makes the
// new room and moves everyone there, already joined (SPEC 9.3.3). From the
// end screen, half of the other players have to say yes first. The games
// are grouped and drawn as on the hub.
import { useState } from "react"
import { groupedGames, GroupHeading, GameCard } from "./gameList.jsx"
import { useRoomCtx } from "../room/RoomContext.js"
import { modalStyle } from "./Modal.jsx"
import { FONT_SIZE, FONT_WEIGHT, COLUMN } from "./styles.js"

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
    <div data-testid="picker" onClick={onClose} style={{ position: "fixed", inset: 0, background: "#111118", color: "white", zIndex: 240, overflowY: "auto" }}>
      <div onClick={e => e.stopPropagation()} style={{ maxWidth: COLUMN, margin: "0 auto", padding: "32px 16px 64px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, marginBottom: 8 }}>Play something else</div>
        {groupedGames().map((group, i) => (
          <div key={group.name} data-testid="picker-group" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: i === 0 ? 0 : 28 }}>
            <GroupHeading group={group} />
            {group.games.map(g => (
              <GameCard key={g.id} game={g} testId="picker-game" onClick={() => pick(g.id)} disabled={!!busy} label={busy === g.id ? "Setting up…" : null} />
            ))}
          </div>
        ))}
        {onClose && <button onClick={onClose} style={{ ...modalStyle.cancel, marginTop: 20 }}>Cancel</button>}
      </div>
    </div>
  )
}
