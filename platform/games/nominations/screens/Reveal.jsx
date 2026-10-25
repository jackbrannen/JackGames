// Who bluffed, who they argued for, and who got it right. Next round at 50%+.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { Page, Well, Nm, Pill, RIGHT, WRONG } from "./parts.jsx"

export default function Reveal() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const g = view.game
  const r = g.round
  const right = Object.keys(r.votes).filter(id => r.votes[id] === r.bluffer)
  const wrong = Object.keys(r.votes).filter(id => r.votes[id] !== r.bluffer)
  const ready = view.gate?.readyIds.includes(view.me)
  const last = g.ri + 1 >= g.total
  const footer = !view.me ? null : ready
    ? <FooterText>You're in. Waiting for the others.</FooterText>
    : <FooterButton onClick={() => act("ready")}>{last ? "See the final score" : "Next round"}</FooterButton>
  // Marks and points lead the row, so nothing sits at the right edge.
  const row = (lead, children) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: theme.panel }}>
      {lead}
      <span style={{ flex: 1, minWidth: 0, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>{children}</span>
    </div>
  )
  const list = (ids, mark, color) => ids.length === 0
    ? <div style={{ fontSize: FONT_SIZE.small, fontStyle: "italic", opacity: OPACITY.moderate, padding: "4px 12px" }}>Nobody</div>
    : ids.map(id => <div key={id}>{row(<span style={{ fontWeight: FONT_WEIGHT.black, color, width: 16 }}>{mark}</span>, nameOf(id))}</div>)

  return (
    <Page footer={footer}>
      <Title><Nm>{nameOf(r.bluffer)}</Nm> was the bluffer</Title>
      <Well>{r.text}</Well>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 24 }}>
        {row(<Pill>+{right.length}</Pill>, <><Nm>{nameOf(r.truth)}</Nm> truthfully picked <Nm>{nameOf(r.truthTarget)}</Nm></>)}
        {row(<Pill>+{wrong.length * 2}</Pill>, <><Nm>{nameOf(r.bluffer)}</Nm> bluffed with <Nm>{nameOf(r.bluffTarget)}</Nm><span style={{ opacity: OPACITY.moderate, fontWeight: FONT_WEIGHT.semibold }}> · 2 pts each fooled</span></>)}
      </div>
      <Section>Got it right <span style={{ opacity: OPACITY.moderate, fontWeight: FONT_WEIGHT.semibold }}>(+1 each)</span></Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>{list(right, "✓", RIGHT)}</div>
      <Section>Got it wrong</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>{list(wrong, "✗", WRONG)}</div>
    </Page>
  )
}
