// Pieces shared by the Nominations screens (Nominations/ui-text.md).
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { Box, BoxText, ScoreChip, Section, Lead } from "../../../app/components/kit.jsx"

export const RIGHT = "#8FE3A8"   // light marks that read on the crimson panels
export const WRONG = "#FFC2C2"

export const Nm = ({ children }) => <span style={{ fontWeight: 900 }}>{children}</span>

export function Pill({ children }) {
  const { theme } = useRoomCtx()
  return <ScoreChip color={theme.btn} ink={theme.btnText}>{children}</ScoreChip>
}

// The superlative everyone is arguing about: the prompt box.
export const Well = ({ children }) => <Box kind="prompt"><BoxText testId="superlative">{children}</BoxText></Box>

export function Speakers() {
  const { view, nameOf } = useRoomCtx()
  const [a, b] = view.game.round.speakers
  return (
    <div style={{ marginBottom: 20 }}>
      <Section>Giving speeches</Section>
      <Lead mb={2}>1. {nameOf(a)}</Lead>
      <Lead mb={0}>2. {nameOf(b)}</Lead>
    </div>
  )
}

// Status bar with the round and your score (right-aligned); `turn` is the
// shared turn line. `hold` keeps points out of your score while they're
// being revealed.
export function Page({ label, turn, footer, hold = 0, children }) {
  const { view } = useRoomCtx()
  const g = view.game
  const right = view.me ? <Pill>You {(g.scores[view.me] ?? 0) - hold}</Pill> : null
  return (
    <Screen status={{ label: label ?? `Round ${g.ri + 1} of ${g.total}`, right }} turn={turn} footer={footer}>
      {children}
    </Screen>
  )
}
