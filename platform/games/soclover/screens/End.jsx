// Under the shared co-op end screen: how each board went.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"

export default function BoardResults() {
  const { view, theme, nameOf } = useRoomCtx()
  const boards = view.result?.boards ?? []
  return (
    <div style={{ marginTop: 28 }}>
      <Section>Board results</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {boards.map(r => (
          <div key={r.owner} data-testid="board-result" style={{ display: "flex" }}>
            <div style={{ minWidth: 48, padding: "12px 0", textAlign: "center", background: r.points === 5 ? theme.accent : theme.dark, color: r.points === 5 ? "#000" : "#FFF", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black }}>{r.points ?? "–"}</div>
            <div style={{ flex: 1, minWidth: 0, padding: "12px 16px", background: theme.panel, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold }}>
              {nameOf(r.owner)}'s board
              {(r.blank || r.points === null) && <span style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, marginLeft: 8 }}>{r.blank ? "no clues, skipped" : "skipped"}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
