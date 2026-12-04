// Pieces shared by the So Clover screens.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { ScoreChip } from "../../../app/components/kit.jsx"

// Status bar: which board, and the team's score so far.
// `hold` keeps points out of the team score while they're being revealed.
export function Page({ footer, footerH, timer, hold = 0, children }) {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  const label = g.phase === "writing" ? "Arrange your board" : `Board ${g.bi + 1} of ${g.order.length} · ${nameOf(g.board.owner)}'s`
  const right = g.phase === "writing" ? null : <ScoreChip color={theme.accent} ink={theme.onAccent}>Team {g.total - hold}</ScoreChip>
  return <Screen status={{ label, right }} timer={timer} footer={footer} footerH={footerH}>{children}</Screen>
}
