// Under the final score: each round's matchup, its cards, and who won it.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { BOYS, GIRLS, CARD_GOOD_BG, CARD_BAD_BG } from "./parts.jsx"

// The boys' and girls' blues and purples, darkened to read as text on white.
const INK = { boys: "#4E79A6", girls: "#9E4F91" }

export default function EndExtra() {
  const { view, nameOf } = useRoomCtx()
  const past = view.game?.past ?? []
  if (!past.length) return null
  return (
    <Recap>
      {past.map((r, i) => (
        <RecapCard key={i} label={<><Dim>Round {i + 1} · called by </Dim><Strong>{nameOf(r.by)}</Strong></>}>
          <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy }}>
            <Strong color={INK.boys}>{nameOf(r.boy)}</Strong><Dim> vs </Dim><Strong color={INK.girls}>{nameOf(r.girl)}</Strong>
          </div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {r.cards.map((c, k) => (
              <span key={k} style={{ width: 34, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: c.type === "reverse" || c.red ? CARD_BAD_BG : CARD_GOOD_BG, color: c.type === "reverse" || c.red ? "#FFFFFF" : "#000000", border: c.type === "letter" && !c.red ? "1px solid rgba(34,26,18,0.25)" : "none", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>
                {c.type === "reverse" ? "⤾" : c.value}
              </span>
            ))}
          </div>
          <div style={{ fontSize: FONT_SIZE.small }}>
            <Strong color={INK[r.team]}>{nameOf(r.winner)}</Strong><Dim> won for </Dim><Strong color={r.team === "boys" ? BOYS : GIRLS}>{r.team === "boys" ? "Boys" : "Girls"}</Strong>
            {r.redeals > 0 && <Dim>{` · after ${r.redeals === 1 ? "new letters" : `${r.redeals} sets of new letters`}`}</Dim>}
          </div>
        </RecapCard>
      ))}
    </Recap>
  )
}
