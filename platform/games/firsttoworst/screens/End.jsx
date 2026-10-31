// Under the final score: everyone's words.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"

export default function EndExtra() {
  const { view, nameOf } = useRoomCtx()
  const all = view.game?.allWords ?? []
  if (!all.length) return null
  return (
    <div style={{ marginTop: 24 }}>
      <Section>Everyone's words</Section>
      {all.map(x => (
        <div key={x.by} style={{ marginBottom: 14 }}>
          <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.bold, marginBottom: 4 }}>{nameOf(x.by)}</div>
          <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted, lineHeight: 1.5 }}>{x.words.join(", ")}</div>
        </div>
      ))}
    </div>
  )
}
