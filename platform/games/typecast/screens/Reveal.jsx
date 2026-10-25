// The caster's picks against the group's. Next board at 50%+.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { Page, CREAM, INK, GREEN, cap, useNameFor, guessLabel } from "./parts.jsx"

export default function Reveal() {
  const { view, act, nameOf } = useRoomCtx()
  const nameFor = useNameFor()
  const g = view.game
  const ready = view.gate?.readyIds.includes(view.me)
  const last = g.gi + 1 >= g.total
  const footer = !view.me ? null : ready
    ? <FooterText>You're in. Waiting for the others.</FooterText>
    : <FooterButton onClick={() => act("ready")}>{last ? "See the final score" : "Next board"}</FooterButton>
  return (
    <Page label={guessLabel(g)} footer={footer}>
      <Title>{nameOf(g.caster)}'s picks vs. the group</Title>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 20 }}>
        {g.slots.map((id, i) => {
          const right = g.cast[i] === g.guess[i]
          return (
            <div key={id} data-testid="reveal-slot" style={{ background: CREAM, color: INK, padding: 12, minWidth: 0 }}>
              <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, marginBottom: 6, overflowWrap: "anywhere" }}>{nameFor(id)}</div>
              <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, color: right ? GREEN : INK, overflowWrap: "anywhere" }}>{right ? "✓" : "✗"} {cap(g.cast[i])}</div>
              {!right && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, marginTop: 2, overflowWrap: "anywhere" }}>guessed {cap(g.guess[i])}</div>}
            </div>
          )
        })}
      </div>
      <Lead>The group matched {g.correct} of {g.slots.length}.</Lead>
    </Page>
  )
}
