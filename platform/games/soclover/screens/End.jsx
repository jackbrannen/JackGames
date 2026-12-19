// Under the shared co-op end screen: each board's points, then the board
// itself (the right answer with its clues), each card marked right or wrong
// as the group last had it.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import Clover from "../Clover.jsx"

export default function BoardResults() {
  const { view, theme, nameOf } = useRoomCtx()
  const boards = view.result?.boards ?? []
  if (!boards.length) return null
  return (
    <Recap title="Board by board">
      {boards.map(r => (
        <div key={r.owner} data-testid="board-result">
          <RecapCard label={<>
            <Strong>{nameOf(r.owner)}'s</Strong><Dim> board · </Dim>
            {r.blank ? <Dim>no clues, skipped</Dim> : r.points === null ? <Dim>skipped</Dim>
              : <><Strong color={r.points === 5 ? theme.nameInk : undefined}>{r.points}</Strong><Dim>{r.points === 1 ? " point" : " points"}{r.points === 5 ? ", perfect" : ""}</Dim></>}
          </>}>
            {!r.blank && r.key && (
              <Clover id={`end-${r.owner}`} slots={r.key} pool={[]} clues={r.clues} showPool={false}
                marks={(r.correct ?? []).map(c => (c ? "right" : "wrong"))} />
            )}
          </RecapCard>
        </div>
      ))}
    </Recap>
  )
}
