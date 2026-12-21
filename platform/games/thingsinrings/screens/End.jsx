// Game over: who won, the final board and the secret rules.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { Section } from "../../../app/components/kit.jsx"
import { SIDE, sideX } from "../../../app/components/styles.js"
import { Board, RingList, TEAM_LABEL } from "./parts.jsx"

export default function End() {
  const { view, theme, barH } = useRoomCtx()
  const g = view.game
  const winners = view.result?.winners ?? []
  const line = winners.length > 1 ? "It's a tie!" : winners.length ? `${TEAM_LABEL[winners[0]]} win!` : "Game over"
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, overflowX: "hidden" }}>
      <EndActions still>
        <EndHeader result={line} note={winners.length > 1 ? "Both teams emptied their hands." : null} />
        <Section>The secret rules</Section>
        <RingList texts={g.rules} />
        <Board cards={g.cards} texts={g.rules} textLabel="Rules" full />
      </EndActions>
    </div>
  )
}
