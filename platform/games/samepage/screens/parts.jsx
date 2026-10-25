// Pieces shared by the Same Page screens (look carried over from the
// Supabase version's play page).
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"

export function status(view, label) {
  const g = view.game
  return { label: `Round ${g.round} of ${g.rounds} · ${label}` }
}

export function LetterSquare({ letter }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ width: 48, minHeight: 48, flexShrink: 0, background: theme.btn, color: theme.btnText, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>
      {letter}
    </div>
  )
}

// The prompt everyone answers: the game's dark color, large text.
export function PromptHeader({ prompt }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ display: "flex", alignItems: "stretch" }}>
      <LetterSquare letter={prompt.letter} />
      <div style={{ flex: 1, minWidth: 0, background: theme.dark, color: "white", display: "flex", alignItems: "center", padding: "10px 14px", fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.3 }}>{prompt.text}</div>
    </div>
  )
}

function BankBox({ value, children }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ flex: 1, minWidth: 0, background: theme.panel, padding: "10px 14px", display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, color: theme.ink, lineHeight: 1, flexShrink: 0 }}>{value}</div>
      <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: theme.ink, lineHeight: 1.25 }}>{children}</div>
    </div>
  )
}

// The board: the bank and this round's target, always in view.
export function BankBanner() {
  const { view } = useRoomCtx()
  const g = view.game
  return (
    <div data-testid="bank" style={{ display: "flex", gap: 8, padding: `12px ${SIDE}px 0` }}>
      <BankBox value={g.bank}>Banked matches<br /><span style={{ opacity: OPACITY.muted }}>cover empty rounds</span></BankBox>
      <BankBox value={g.target}>matching answers needed this round</BankBox>
    </div>
  )
}
