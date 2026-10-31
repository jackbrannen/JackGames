// The room vote (SPEC section 7): opened from the Options bar when the game
// waits only on players who are away, or from the Menu's Back to lobby. It
// shows on every phone and passes at 50%+ of the players who are here.
import { useRoomCtx } from "../room/RoomContext.js"
import { GAMES } from "../../games/index.js"
import { modalStyle } from "./Modal.jsx"
import { Name } from "./kit.jsx"
import { listNames } from "../lib/names.js"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export default function VoteModal() {
  const { view, theme, act, toast, nameOf } = useRoomCtx()
  const v = view.vote
  if (!v) return null
  if (v.kind === "switch") return <SwitchVote v={v} />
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

// From the end screen, someone picked another game: half of the other
// players here have to say yes (core.js tallyVote).
function SwitchVote({ v }) {
  const { view, theme, act, toast, nameOf } = useRoomCtx()
  const game = GAMES[v.gameId]?.name ?? "another game"
  const others = Math.max(0, v.here - 1)
  const needed = Math.ceil(others / 2)
  const yes = Object.entries(v.ballots).filter(([id, c]) => c === "yes" && id !== v.openedBy).length
  const mine = view.me ? v.ballots[view.me] : null
  const asker = v.openedBy === view.me
  const cast = choice => act("castVote", { choice }).catch(e => toast(e.message))
  const btn = on => ({ padding: "14px 16px", textAlign: "left", background: on ? theme.accent : theme.dark, color: on ? "#000" : "white", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy })
  return (
    <div data-testid="vote" style={{ ...modalStyle.backdrop, zIndex: 230 }}>
      <div style={modalStyle.box(theme.mid)}>
        <div style={modalStyle.title}>
          {asker ? `Switch to ${game}?` : <><Name color={theme.accent}>{nameOf(v.openedBy)}</Name> wants to play {game}</>}
        </div>
        <p style={modalStyle.body}>
          {asker ? "Asking the others." : "Everyone moves to a new room if enough say yes."} {yes} of {needed} yes needed.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {asker
            ? <button onClick={() => cast("no")} style={modalStyle.cancel(theme.dark)}>Cancel</button>
            : view.me
              ? (
                <>
                  <button onClick={() => cast("yes")} style={btn(mine === "yes")}>Yes, play {game}</button>
                  <button onClick={() => cast("no")} style={btn(mine === "no")}>No, stay here</button>
                </>
              )
              : <p style={modalStyle.body}>Players are voting.</p>}
        </div>
      </div>
    </div>
  )
}
