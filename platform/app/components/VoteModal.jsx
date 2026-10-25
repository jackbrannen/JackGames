// The room vote (SPEC section 7): opened from the Options bar when the game
// waits only on players who are away, or from the Menu's Back to lobby. It
// shows on every phone and passes at 50%+ of the players who are here.
import { useRoomCtx } from "../room/RoomContext.js"
import { modalStyle } from "./Modal.jsx"
import { listNames } from "../lib/names.js"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export default function VoteModal() {
  const { view, theme, act, toast, nameOf } = useRoomCtx()
  const v = view.vote
  if (!v) return null
  const names = listNames(v.about.map(nameOf))
  const labels = {
    wait: `Wait for ${names}`,
    continue: `Continue without ${names}`,
    lobby: "Back to lobby",
    else: "Play something else",
    keep: "Keep playing",
  }
  const counts = {}
  for (const c of Object.values(v.ballots)) counts[c] = (counts[c] ?? 0) + 1
  const mine = view.me ? v.ballots[view.me] : null
  const needed = Math.ceil(v.here / 2)
  const title = v.kind === "stuck"
    ? `${names} stepped away`
    : `${nameOf(v.openedBy)} wants to go back to the lobby`

  return (
    <div data-testid="vote" style={{ ...modalStyle.backdrop, zIndex: 230 }}>
      <div style={modalStyle.box(theme.mid)}>
        <div style={modalStyle.title}>{title}</div>
        <p style={modalStyle.body}>
          {v.kind === "stuck" ? "What should the room do?" : "Back to the lobby ends this game for everyone."} {needed} of the {v.here} players here decide it.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {v.choices.map(c => (
            <button key={c} disabled={!view.me}
              onClick={() => act("castVote", { choice: c }).catch(e => toast(e.message))}
              style={{
                display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "14px 16px",
                background: mine === c ? theme.accent : theme.dark, color: mine === c ? "#000" : "white",
                fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy,
              }}>
              <span>{labels[c]}<span style={{ fontWeight: 600, opacity: 0.85 }}> · {counts[c] ?? 0}</span></span>
            </button>
          ))}
        </div>
        {!view.me && <p style={modalStyle.body}>Players are voting.</p>}
      </div>
    </div>
  )
}
