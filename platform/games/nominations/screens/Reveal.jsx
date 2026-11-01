// The votes turn over one by one on every phone at once, then who was
// bluffing, then ✓ or ✗ on each vote and the points. Next round at 50%+.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { useReveal, RevealCard, AfterReveal } from "../../../app/components/Reveal.jsx"
import { Title, Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { Page, Well, Nm, Pill, RIGHT, WRONG } from "./parts.jsx"

export default function Reveal() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const g = view.game
  const r = g.round
  const voters = Object.keys(r.votes)
  const right = voters.filter(id => r.votes[id] === r.bluffer)
  const wrong = voters.filter(id => r.votes[id] !== r.bluffer)
  // One beat a vote, a longer pause, then the bluffer.
  const reveal = useReveal(voters.length + 2, { step: 900 })
  const unmasked = reveal.isShown(voters.length + 1)
  const me = view.me
  const mine = !me ? 0 : me === r.bluffer ? wrong.length * 2 : me === r.truth ? right.length : r.votes[me] === r.bluffer ? 1 : 0
  const ready = view.gate?.readyIds.includes(view.me)
  const last = g.ri + 1 >= g.total
  const footer = !view.me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{last ? "See the final score" : "Next round"}</FooterButton>
  // Marks and points lead the row, so nothing sits at the right edge.
  const row = (lead, children) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: theme.panel }}>
      {lead}
      <span style={{ flex: 1, minWidth: 0, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>{children}</span>
    </div>
  )
  const dim = t => <span style={{ opacity: OPACITY.moderate, fontWeight: FONT_WEIGHT.semibold }}>{t}</span>

  return (
    <Page footer={footer} hold={reveal.done ? 0 : mine}>
      <Title>The votes</Title>
      <Well>{r.text}</Well>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 24 }}>
        {voters.length === 0 && <div style={{ fontSize: FONT_SIZE.small, fontStyle: "italic", opacity: OPACITY.moderate, padding: "4px 12px" }}>Nobody voted</div>}
        {voters.map((id, i) => {
          const ok = r.votes[id] === r.bluffer
          const mark = <span style={{ fontWeight: FONT_WEIGHT.black, color: ok ? RIGHT : WRONG, width: 16, visibility: unmasked ? "visible" : "hidden" }}>{ok ? "✓" : "✗"}</span>
          return (
            <RevealCard key={id} reveal={reveal} i={i}>
              {row(mark, <><Nm>{nameOf(id)}</Nm>{dim(" thinks ")}<Nm>{nameOf(r.votes[id])}</Nm>{dim(" bluffed")}</>)}
            </RevealCard>
          )
        })}
      </div>
      <RevealCard reveal={reveal} i={voters.length + 1} back={theme.dark} style={{ marginBottom: 24 }}>
        <div data-testid="bluffer" style={{ background: theme.btn, color: theme.btnText, padding: "16px 16px" }}>
          <div style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, lineHeight: 1.15, overflowWrap: "anywhere" }}>{nameOf(r.bluffer)} was the bluffer</div>
        </div>
      </RevealCard>
      <AfterReveal reveal={reveal}>
        <Section>Points</Section>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {row(<Pill>+{right.length}</Pill>, <><Nm>{nameOf(r.truth)}</Nm>{dim(" truthfully picked ")}<Nm>{nameOf(r.truthTarget)}</Nm>{dim(" · 1 pt each believer")}</>)}
          {row(<Pill>+{wrong.length * 2}</Pill>, <><Nm>{nameOf(r.bluffer)}</Nm>{dim(" bluffed with ")}<Nm>{nameOf(r.bluffTarget)}</Nm>{dim(" · 2 pts each fooled")}</>)}
          {row(<Pill>+1</Pill>, <>{dim("Each ")}✓{dim(" voter: ")}{right.length ? right.map(nameOf).join(", ") : dim("nobody")}</>)}
        </div>
      </AfterReveal>
    </Page>
  )
}
