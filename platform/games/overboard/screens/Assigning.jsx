// One shared board: the room drags the anonymous hints onto players. Any
// change un-readies everyone; the game moves on once everyone is ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import DragBoard from "../../../app/components/DragBoard.jsx"
import { Title, Box } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { Page, TIERS, tier } from "./parts.jsx"

function Legend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
      {TIERS.map(t => (
        <span key={t.label} style={{ background: t.bg, color: t.ink, border: `1px solid ${t.border}`, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "4px 8px" }}>{t.label}</span>
      ))}
    </div>
  )
}

export default function Assigning() {
  const { view, act, nameOf, theme } = useRoomCtx()
  const g = view.game
  const me = view.me
  const ready = !!me && g.ready.includes(me)
  const full = g.board.every(c => c != null)
  const chips = g.chips.map(c => ({ id: c.id, label: c.hint, bg: tier(c.depth).bg, ink: tier(c.depth).ink, border: tier(c.depth).border }))
  const slots = g.slots.map((id, i) => ({ key: id, label: id === me ? `${nameOf(id)} (you)` : nameOf(id), chip: g.board[i] }))

  let footer = null
  if (me) {
    footer = ready
      ? <FooterButton variant="secondary" onClick={() => act("setReady", { ready: false })}>Ready ✓ · tap to undo</FooterButton>
      : <FooterButton onClick={() => act("setReady", { ready: true })} disabled={!full}>{full ? "Ready" : "Fill every slot first"}</FooterButton>
  }
  return (
    <Page label="Hand out the questions" footer={footer}>
      <Title note="Drag a hint onto each player. Nobody can get their own.">Who gets which question?</Title>
      {g.changed && <Box kind="secret" color={theme.accent} ink={theme.btnText} mb={16}><b>The board changed.</b> Take another look.</Box>}
      <Legend />
      <DragBoard id="questions" chips={chips} slots={slots} editable={!!me}
        onMove={(chip, to, from) => act("move", { chip, to, from })} emptyTray="Every question is placed" />
    </Page>
  )
}
