// Under the final score: each round's ranking against the group's guess,
// then everyone's words.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Section } from "../../../app/components/kit.jsx"
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"

const ord = n => `${n}${["th", "st", "nd", "rd"][(n % 100 >> 3 ^ 1) && n % 10] || "th"}`

export default function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  const past = g?.past ?? []
  const all = g?.allWords ?? []
  const wyr = g?.mode === "wyr"
  return (
    <>
      {past.length > 0 && (
        <Recap>
          {past.map((h, i) => (
            <RecapCard key={i} label={<><Strong>{nameOf(h.subject)}'s</Strong><Dim>{wyr ? " favorite · " : " ranking · "}</Dim><Strong>{h.right}</Strong><Dim> right</Dim></>}>
              {(wyr ? h.truth.slice(0, 1) : h.truth).map((w, k) => {
                const right = wyr ? h.guess[0] === w.id : h.guess[k] === w.id
                const had = h.guess.indexOf(w.id)
                return (
                  <div key={w.id} style={{ display: "flex", gap: 4, alignItems: "stretch" }}>
                    {!wyr && <div style={{ width: 32, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: theme.dark, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black }}>{k + 1}</div>}
                    <div style={{ flex: 1, minWidth: 0, background: theme.bg, padding: "8px 12px" }}>
                      <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, overflowWrap: "anywhere" }}>{w.text}</div>
                      <div style={{ fontSize: FONT_SIZE.min }}>
                        <Strong color={right ? theme.good : RED}>{right ? "✓" : "✗"}</Strong>
                        {wyr
                          ? <Dim>{right ? " the group got it" : " the group guessed something else"}</Dim>
                          : <Dim>{right ? " the group got it" : had >= 0 ? ` the group had it ${ord(had + 1)}` : " the group missed it"}</Dim>}
                        <Dim> · by </Dim><Strong>{nameOf(w.by)}</Strong>
                      </div>
                    </div>
                  </div>
                )
              })}
            </RecapCard>
          ))}
        </Recap>
      )}
      {all.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <Section>Everyone's words</Section>
          {all.map(x => (
            <div key={x.by} style={{ marginBottom: 14 }}>
              <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.bold, marginBottom: 4 }}>{nameOf(x.by)}</div>
              <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted, lineHeight: 1.5 }}>{x.words.join(", ")}</div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
