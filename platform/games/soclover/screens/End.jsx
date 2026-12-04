// Under the shared co-op end screen: each board's points and its four clues.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { NO_CLUE } from "../game.js"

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
            {!r.blank && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
                {r.clues.map((c, i) => (
                  <div key={i} style={{ background: c === NO_CLUE ? theme.dark : theme.btn, color: c === NO_CLUE ? theme.onDark : theme.btnText, padding: "8px 10px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", overflowWrap: "anywhere", minWidth: 0 }}>{c}</div>
                ))}
              </div>
            )}
          </RecapCard>
        </div>
      ))}
    </Recap>
  )
}
