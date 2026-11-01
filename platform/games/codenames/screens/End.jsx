// Under the winner: the whole board, and each turn's clue with the cards it found.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"
import { SIDE_NAME, titleCase } from "../game.js"
import Board from "./Board.jsx"

export default function EndExtra() {
  const { view, def, theme } = useRoomCtx()
  const g = view.game
  if (!g) return null
  const dot = c => ({ red: def.teamColors.red, blue: def.teamColors.blue, tan: theme.tan, black: theme.black })[c]
  return (
    <div style={{ marginTop: 24 }}>
      <Section>The board</Section>
      <div style={{ margin: `0 -${SIDE}px 20px` }}><Board cards={g.cards} showColors /></div>
      <Section>Turn history</Section>
      {g.history.map((h, i) => (
        <div key={i} style={{ marginBottom: 12 }}>
          <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.black, color: def.teamColors[h.team] }}>{SIDE_NAME[h.team]}: {h.clue} {h.number}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
            {h.reveals.length
              ? h.reveals.map(r => (
                <span key={r.card} style={{ background: dot(r.color), color: r.color === "tan" ? theme.ink : "#FFFFFF", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, padding: "3px 8px" }}>
                  {titleCase(g.cards[r.card].word)}
                </span>
              ))
              : <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted }}>No guesses</span>}
          </div>
        </div>
      ))}
    </div>
  )
}
