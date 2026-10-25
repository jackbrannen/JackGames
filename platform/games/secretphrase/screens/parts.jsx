// Pieces shared by the Secret Phrase screens.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { Box, BoxText, Label, ScoreChip, Section } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { teamsOf } from "../../../worker/room/lobbyRules.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, GREEN, RED } from "../../../app/components/styles.js"

export function useTeam() {
  const { def, theme } = useRoomCtx()
  return {
    label: key => teamsOf(def).find(t => t.key === key)?.label ?? key,
    color: key => teamColor(def, theme, key),
  }
}

// Status bar: the turn, and both scores.
export function Page({ footer, turn, timer, children }) {
  const { view } = useRoomCtx()
  const { label, color } = useTeam()
  const g = view.game
  const right = ["boys", "girls"].map(k => <ScoreChip key={k} color={color(k)}>{label(k)} {g.scores[k]}</ScoreChip>)
  return <Screen status={{ label: `Turn ${g.ti + 1} of ${g.total}`, right }} turn={turn} timer={timer} footer={footer}>{children}</Screen>
}

export function Phrase({ label = "The secret phrase", kind = "secret" }) {
  const { view } = useRoomCtx()
  return (
    <Box kind={kind}>
      <Label>{label}</Label>
      <BoxText testId="phrase">{view.game.phrase}</BoxText>
    </Box>
  )
}

// Everyone's vote, grouped by team: ✓ Correct, ✗ Incorrect, or — for no vote.
export function VoteTracker({ final = false }) {
  const { view, nameOf } = useRoomCtx()
  const { label, color } = useTeam()
  const votes = view.game.votes
  const people = view.players.filter(p => !p.left)
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 20 }}>
      {["boys", "girls"].map(k => (
        <div key={k} data-testid="vote-column" style={{ minWidth: 0 }}>
          <div style={{ borderTop: `4px solid ${color(k)}`, paddingTop: 8 }}><Section mb={6}>{label(k)}</Section></div>
          {people.filter(p => p.team === k).map(p => {
            const v = votes[p.id]
            const mark = v === true ? "✓" : v === false ? "✗" : final ? "—" : "…"
            return (
              <div key={p.id} style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "4px 0", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>
                <span style={{ width: 14, flexShrink: 0, fontWeight: FONT_WEIGHT.black, color: v === true ? GREEN : v === false ? RED : "inherit", opacity: v === undefined ? OPACITY.muted : 1 }}>{mark}</span>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{nameOf(p.id)}</span>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
