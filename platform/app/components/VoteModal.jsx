// The room vote (SPEC section 7): opened from the Options bar when the game
// waits only on players who are away, or from the Menu's Back to lobby. It
// shows on every phone and passes at 50%+ of the players who are here; once
// they've all voted, the most votes wins and a tie changes nothing.
// Pick a choice, then Vote sends it and closes the window. ✕ (or a tap
// outside) closes it without voting. Either way it's only this phone's
// window: a vote you've sent stands, and the top bar shows it and leads back.
import { useEffect, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { GAMES } from "../../games/index.js"
import { modalStyle } from "./Modal.jsx"
import { Name } from "./kit.jsx"
import { listNames } from "../lib/names.js"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export function voteLabels(v, nameOf) {
  const names = listNames(v.about.map(nameOf))
  return {
    wait: `Wait for ${names}`,
    continue: `Continue without ${names}`,
    lobby: "Back to lobby",
    else: "Play something else",
    keep: "Keep playing",
  }
}

export default function VoteModal() {
  const { view, closedVote } = useRoomCtx()
  const v = view.vote
  if (!v) return null
  if (v.kind === "switch") return <SwitchVote v={v} />
  if (v.id === closedVote) return null
  return <RoomVote key={v.id} v={v} />
}

function RoomVote({ v }) {
  const { view, theme, act, toast, nameOf, setClosedVote } = useRoomCtx()
  const mine = view.me ? v.ballots[view.me] ?? null : null
  const [pick, setPick] = useState(mine)
  const [busy, setBusy] = useState(false)
  // A choice can go away while you're looking (Continue without them).
  const gone = pick && !v.choices.includes(pick)
  useEffect(() => { if (gone) setPick(null) }, [gone])
  const close = () => setClosedVote(v.id)
  const labels = voteLabels(v, nameOf)
  const counts = {}
  for (const c of Object.values(v.ballots)) counts[c] = (counts[c] ?? 0) + 1
  const needed = Math.ceil(v.here / 2)
  const title = v.kind === "stuck"
    ? `${listNames(v.about.map(nameOf))} stepped away`
    : `${nameOf(v.openedBy)} wants to go back to the lobby`
  async function send() {
    setBusy(true)
    try { await act("castVote", { choice: pick }); close() } catch (e) { toast(e.message); setBusy(false) }
  }

  return (
    <div data-testid="vote" onClick={close} style={{ ...modalStyle.backdrop, zIndex: 230 }}>
      <div onClick={e => e.stopPropagation()} style={{ ...modalStyle.box, position: "relative" }}>
        <button onClick={close} aria-label="Close" style={{ position: "absolute", top: 8, right: 8, width: 44, height: 44, background: "transparent", color: "var(--on-mid)", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.heavy }}>✕</button>
        <div style={{ ...modalStyle.title, paddingRight: 32 }}>{title}</div>
        <p style={modalStyle.body}>
          {v.kind === "stuck" ? "What should the room do?" : "Back to the lobby ends this game for everyone."} {needed} of the {v.here} players here decide it.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {v.choices.map(c => (
            <button key={c} disabled={!view.me || busy} aria-pressed={pick === c} onClick={() => setPick(c)}
              style={{
                textAlign: "left", padding: "14px 16px",
                background: pick === c ? theme.accent : theme.dark, color: pick === c ? theme.onAccent : theme.onDark,
                fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy,
              }}>
              {labels[c]}<span style={{ fontWeight: 600, opacity: 0.85 }}> · {counts[c] ?? 0}</span>
            </button>
          ))}
        </div>
        {!view.me && <p style={modalStyle.body}>Players are voting.</p>}
        {mine && <p data-testid="my-vote" style={modalStyle.body}>You voted: <b style={{ color: "var(--on-mid)" }}>{labels[mine]}</b>. It still counts when this is closed.</p>}
        {view.me && (
          <button onClick={send} disabled={busy || !pick || pick === mine} style={modalStyle.action(theme.btn, theme.btnText)}>
            {busy ? "Voting…" : mine ? "Change vote" : "Vote"}
          </button>
        )}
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
  const btn = on => ({ padding: "14px 16px", textAlign: "left", background: on ? theme.accent : theme.dark, color: on ? theme.onAccent : theme.onDark, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy })
  return (
    <div data-testid="vote" style={{ ...modalStyle.backdrop, zIndex: 230 }}>
      <div style={modalStyle.box}>
        <div style={modalStyle.title}>
          {asker ? `Switch to ${game}?` : <><Name color={theme.nameOnMid}>{nameOf(v.openedBy)}</Name> wants to play {game}</>}
        </div>
        <p style={modalStyle.body}>
          {asker ? "Asking the others." : "Everyone moves to a new room if enough say yes."} {yes} of {needed} yes needed.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {asker
            ? <button onClick={() => cast("no")} style={modalStyle.cancel}>Cancel</button>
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
