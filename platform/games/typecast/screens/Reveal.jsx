// The caster's picks against the group's, on one beat on every phone: each
// name's word turns over, then its ✓ or ✗. Next board at 50%+.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { useReveal, RevealCard, AfterReveal } from "../../../app/components/Reveal.jsx"
import { Title, Lead } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { Page, CREAM, INK, GREEN, cap, useNameFor, guessLabel } from "./parts.jsx"

export default function Reveal() {
  const { view, act, nameOf, theme } = useRoomCtx()
  const nameFor = useNameFor()
  const g = view.game
  // Two beats a name: the word, then whether the group matched it.
  const reveal = useReveal(g.slots.length * 2, { step: 250, lead: 200 })
  const ready = view.gate?.readyIds.includes(view.me)
  const last = g.gi + 1 >= g.total
  const footer = !view.me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{last ? "See the final score" : "Next board"}</FooterButton>
  return (
    <Page label={guessLabel(g)} footer={footer} hold={reveal.done ? 0 : g.correct}>
      <Title>{nameOf(g.caster)}'s picks vs. the group</Title>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 20 }}>
        {g.slots.map((id, i) => {
          const right = g.cast[i] === g.guess[i]
          const marked = reveal.isShown(i * 2 + 1)
          return (
            <RevealCard key={id} reveal={reveal} i={i * 2} back={theme.dark}>
              <div data-testid="reveal-slot" style={{ background: CREAM, color: INK, padding: 12, minWidth: 0, height: "100%" }}>
                <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, marginBottom: 6, overflowWrap: "anywhere" }}>{nameFor(id)}</div>
                <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, color: marked && right ? GREEN : INK, overflowWrap: "anywhere", transition: "color 200ms ease" }}>
                  <span style={{ display: "inline-block", width: "1.1em", visibility: marked ? "visible" : "hidden", animation: marked && reveal.animate(i * 2 + 1) ? "revealRise 250ms ease both" : "none" }}>{right ? "✓" : "✗"}</span>{cap(g.cast[i])}
                </div>
                <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, marginTop: 2, overflowWrap: "anywhere", visibility: marked && !right ? "visible" : "hidden" }}>
                  {right ? "matched" : <>guessed {cap(g.guess[i])}</>}
                </div>
              </div>
            </RevealCard>
          )
        })}
      </div>
      <AfterReveal reveal={reveal}><Lead>The group matched {g.correct} of {g.slots.length}.</Lead></AfterReveal>
    </Page>
  )
}
