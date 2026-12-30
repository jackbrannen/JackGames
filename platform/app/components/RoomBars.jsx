// The thin bars along the top of a room screen:
//   Reconnecting…                 the socket has been down for 1.5 s+
//   Waiting for Sam · Options     the game only waits on players who are away
//   Sam stepped away · Vote       a room vote you closed without voting
//   You voted: Wait for Sam · See vote   one you have voted in
//   Watching · you'll join the next game
import { useRoomCtx } from "../room/RoomContext.js"
import { listNames } from "../lib/names.js"
import { voteLabels } from "./VoteModal.jsx"
import { useKeyboardSlide } from "./Footer.jsx"
import { sideX } from "./styles.js"
import { ON_RED } from "./styles.js"

const RECONNECT = "#B03030"

export const BAR_H = 52
const bar = { position: "fixed", top: 0, left: 0, right: 0, height: BAR_H, zIndex: 250, padding: `0 ${sideX(16)}`, fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", gap: 12 }

// Which bar is showing, if any. Screens leave BAR_H of room for it.
export function topBar(view, showDown, closedVote = null) {
  if (showDown) return "reconnecting"
  if (view?.picking) return null   // the game list is up: nothing to wait for
  if (view?.vote && view.vote.kind !== "switch" && view.vote.id === closedVote) return "vote"
  if (view && view.phase === "playing" && !view.vote && view.stuck.length > 0) return "stuck"
  if (view && !view.me && view.phase !== "lobby") return "watching"
  return null
}

export default function RoomBars() {
  const { view, theme, showDown, act, toast, nameOf, closedVote, setClosedVote } = useRoomCtx()
  const kind = topBar(view, showDown, closedVote)
  const top = useKeyboardSlide()
  const myVote = view?.me ? view.vote?.ballots[view.me] : null
  const barButton = { flexShrink: 0, background: theme.onAccent, color: theme.accent, fontSize: 14, fontWeight: 900, padding: "8px 14px" }
  return (
    <>
      {kind === "reconnecting" && (
        <div data-testid="reconnecting" style={{ ...bar, top, background: RECONNECT, color: ON_RED, justifyContent: "center" }}>
          Reconnecting…
        </div>
      )}
      {kind === "stuck" && (
        <div data-testid="options-bar" style={{ ...bar, top, background: theme.accent, color: theme.onAccent }}>
          <span style={{ flex: 1 }}>Waiting for {listNames(view.stuck.map(nameOf))}</span>
          {view.me && (
            <button onClick={() => act("openVote", { kind: "stuck" }).catch(e => toast(e.message))}
              style={barButton}>
              Options
            </button>
          )}
        </div>
      )}
      {kind === "vote" && (
        <div data-testid="vote-bar" style={{ ...bar, top, background: theme.accent, color: theme.onAccent }}>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {myVote ? `You voted: ${voteLabels(view.vote, nameOf)[myVote]}` : view.vote.kind === "stuck" ? `${listNames(view.vote.about.map(nameOf))} stepped away` : "Back to the lobby?"}
          </span>
          <button onClick={() => setClosedVote(null)} style={barButton}>{view.me && !myVote ? "Vote" : "See vote"}</button>
        </div>
      )}
      {kind === "watching" && (
        <div data-testid="watching" style={{ ...bar, top, background: theme.notifBg, color: theme.onNotif, justifyContent: "center" }}>
          Watching · you'll join the next game
        </div>
      )}
    </>
  )
}
