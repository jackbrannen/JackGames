// Game over: who won, how many tiles the others had left, and the board.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { Section, ScoreChip } from "../../../app/components/kit.jsx"
import { Dim, Strong } from "../../../app/components/Recap.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { sideX } from "../../../app/components/styles.js"
import { TEAMS, TEAM_NAME } from "../game.js"
import { TEAM_FACE, CELL } from "./Tile.jsx"
import { Tiles } from "./Board.jsx"

export default function End() {
  const { view, theme, barH, def } = useRoomCtx()
  const { winner, count, board } = view.game
  const loser = TEAMS.find(t => t !== winner)
  const tiles = Object.values(board)
  const xs = tiles.map(t => t.x), ys = tiles.map(t => t.y)
  const [x, y] = [Math.min(...xs) - 0.6, Math.min(...ys) - 0.6]
  const [w, h] = [Math.max(...xs) + 0.6 - x, Math.max(...ys) + 0.6 - y]
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, animation: "endGameIn 300ms ease-out both" }}>
      <EndActions>
        <EndHeader result={<span style={{ color: TEAM_FACE[winner].dark }}>{TEAM_NAME[winner]} win!</span>}
          note={<><Strong>{TEAM_NAME[loser]}</Strong> <Dim>had</Dim> <Strong>{count[loser]}</Strong> <Dim>{count[loser] === 1 ? "tile left" : "tiles left"}</Dim></>} />
        <div style={{ display: "flex", gap: 6, marginBottom: 28 }}>
          {TEAMS.map(t => <ScoreChip key={t} color={teamColor(def, theme, t)}>{TEAM_NAME[t]} {count[t]}</ScoreChip>)}
        </div>
        <Section>The board</Section>
        {tiles.length > 0 && (
          <svg data-testid="end-board" viewBox={`${x * CELL} ${y * CELL} ${w * CELL} ${h * CELL}`} style={{ display: "block", width: "100%", maxWidth: w * CELL, maxHeight: "70dvh" }}>
            <Tiles board={board} />
          </svg>
        )}
      </EndActions>
    </div>
  )
}
