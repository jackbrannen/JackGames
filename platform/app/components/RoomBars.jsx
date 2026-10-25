// The thin bars along the top of a room screen:
//   Reconnecting…                 the socket has been down for 1.5 s+
//   Waiting for Sam · Options     the game only waits on players who are away
//   Watching · you'll join the next game
import { useRoomCtx } from "../room/RoomContext.js"
import { listNames } from "../lib/names.js"

export const BAR_H = 52
const bar = { position: "fixed", top: 0, left: 0, right: 0, height: BAR_H, zIndex: 250, padding: "0 16px", fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", gap: 12 }

// Which bar is showing, if any. Screens leave BAR_H of room for it.
export function topBar(view, showDown) {
  if (showDown) return "reconnecting"
  if (view && view.phase === "playing" && !view.vote && view.stuck.length > 0) return "stuck"
  if (view && !view.me && view.phase !== "lobby") return "watching"
  return null
}

export default function RoomBars() {
  const { view, theme, showDown, act, toast, nameOf } = useRoomCtx()
  const kind = topBar(view, showDown)
  return (
    <>
      {kind === "reconnecting" && (
        <div data-testid="reconnecting" style={{ ...bar, background: "#B03030", color: "white", justifyContent: "center" }}>
          Reconnecting…
        </div>
      )}
      {kind === "stuck" && (
        <div data-testid="options-bar" style={{ ...bar, background: theme.accent, color: "#000" }}>
          <span style={{ flex: 1 }}>Waiting for {listNames(view.stuck.map(nameOf))}</span>
          {view.me && (
            <button onClick={() => act("openVote", { kind: "stuck" }).catch(e => toast(e.message))}
              style={{ background: "#000", color: "white", fontSize: 14, fontWeight: 900, padding: "8px 14px" }}>
              Options
            </button>
          )}
        </div>
      )}
      {kind === "watching" && (
        <div data-testid="watching" style={{ ...bar, background: theme.notifBg, color: "white", justifyContent: "center" }}>
          Watching · you'll join the next game
        </div>
      )}
    </>
  )
}
