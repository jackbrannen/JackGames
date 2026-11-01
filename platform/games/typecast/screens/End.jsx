// Under the final score: every board, each name with the word its caster
// gave it and, when the group missed, the word the group gave instead.
// Words stay dark chips, as in the game.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { CREAM, INK, GREEN, cap, useNameFor } from "./parts.jsx"

const Chip = ({ word, small = false }) => (
  <span style={{ display: "inline-block", background: INK, color: CREAM, padding: small ? "3px 7px" : "5px 9px", fontSize: small ? FONT_SIZE.min : FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, overflowWrap: "anywhere", maxWidth: "100%" }}>{cap(word)}</span>
)

export default function EndExtra() {
  const { view, nameOf } = useRoomCtx()
  const nameFor = useNameFor()
  const past = view.game?.past ?? []
  if (!past.length) return null
  return (
    <Recap title="Board by board">
      {past.map(b => (
        <RecapCard key={b.caster} label={<><Strong>{nameOf(b.caster)}'s</Strong><Dim> casting · </Dim><Strong>{b.correct}</Strong><Dim> of {b.slots.length} matched</Dim></>}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
            {b.slots.map((id, i) => {
              const right = b.cast[i] === b.guess[i]
              return (
                <div key={id} style={{ background: CREAM, color: INK, padding: "10px 10px", minWidth: 0, display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                  <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, overflowWrap: "anywhere" }}>
                    <span style={{ color: right ? GREEN : INK, fontWeight: FONT_WEIGHT.black }}>{right ? "✓ " : "✗ "}</span>{nameFor(id)}
                  </div>
                  <Chip word={b.cast[i]} />
                  {!right && b.guess[i] && (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", fontSize: FONT_SIZE.min }}>
                      <Dim>group said</Dim><Chip word={b.guess[i]} small />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {b.left.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", fontSize: FONT_SIZE.min }}>
              <Dim>Left out</Dim>{b.left.map(w => <Chip key={w} word={w} small />)}
            </div>
          )}
        </RecapCard>
      ))}
    </Recap>
  )
}
