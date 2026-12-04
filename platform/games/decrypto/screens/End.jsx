// Game over: who won and why, the tokens, and both sides' keywords with
// every clue given for them.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { SIDE, sideX } from "../../../app/components/styles.js"
import { SIDE_NAME } from "../game.js"
import { ClueSheet, Tokens } from "./Play.jsx"

const WHY = {
  intercepts: "Two Interceptions: code cracked.",
  miscomms: "Two Miscommunications: the other side fell apart.",
  rounds: "Most Interceptions after 8 rounds.",
}

export default function End() {
  const { view, theme, barH, def } = useRoomCtx()
  const w = view.game.winner
  const tie = w.team === "tie"
  const note = tie ? "Same Interceptions and Miscommunications after 8 rounds." : w.why === "rounds" && view.game.intercepts.boys === view.game.intercepts.girls ? "Level on Interceptions after 8 rounds: fewest Miscommunications wins." : WHY[w.why]
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, animation: "endGameIn 300ms ease-out both" }}>
      <EndActions>
        <EndHeader result={tie ? "It's a tie!" : <span style={{ color: teamColor(def, theme, w.team) }}>{SIDE_NAME[w.team]} win!</span>} note={note} />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Tokens /></div>
        <ClueSheet team="boys" columns={2} />
        <ClueSheet team="girls" columns={2} />
      </EndActions>
    </div>
  )
}
