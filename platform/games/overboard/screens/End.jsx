// Game over: no scores and no winner. One card per player, in the order
// they answered, with the reactions they earned (biggest first). Authors
// stay secret.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE, sideX } from "../../../app/components/styles.js"
import { REACTIONS } from "../game.js"
import { tier, useCards } from "./parts.jsx"

export default function End() {
  const { theme, barH, nameOf } = useRoomCtx()
  const cards = useCards()
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, animation: "endGameIn 300ms ease-out both", overflowX: "hidden" }}>
      <EndActions>
        <EndHeader result="How it landed" />
        {cards.map(c => {
          const t = tier(c.depth)
          const tallies = REACTIONS.map(e => ({ e, n: c.reactions?.[e] ?? 0 })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)
          return (
            <div key={c.answerer} data-testid="end-card" style={{ background: theme.mid, borderLeft: `5px solid ${t.onDark}`, padding: "16px 18px", marginBottom: 8 }}>
              <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, color: t.onDark, marginBottom: 4 }}>{nameOf(c.answerer)}</div>
              <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, lineHeight: 1.4, marginBottom: tallies.length ? 12 : 0, overflowWrap: "anywhere" }}>{c.question}</div>
              {tallies.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {tallies.map(({ e, n }, i) => (
                    <div key={e} data-testid="tally" style={{ display: "flex", alignItems: "center", gap: 4, borderRadius: 999, background: t.bg, color: t.ink, padding: i === 0 ? "8px 14px" : "6px 12px" }}>
                      <span style={{ fontSize: i === 0 ? FONT_SIZE.headingLg : FONT_SIZE.heading, lineHeight: 1 }}>{e}</span>
                      <span style={{ fontSize: i === 0 ? FONT_SIZE.heading : FONT_SIZE.note, fontWeight: FONT_WEIGHT.black }}>×{n}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </EndActions>
    </div>
  )
}
