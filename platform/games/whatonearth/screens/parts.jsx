// Pieces shared by the What On Earth screens.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { ScoreChip, Section } from "../../../app/components/kit.jsx"
import { listNames } from "../../../app/lib/names.js"
import { rankRows } from "../../../app/components/EndScreen.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"

export function useRoles() {
  const { view, nameOf } = useRoomCtx()
  const g = view.game
  const earthlings = g.earthlings
  const aliens = view.players.filter(p => !p.left && !earthlings.includes(p.id)).map(p => p.id)
  return {
    earthlings, aliens,
    isEarthling: !!view.me && earthlings.includes(view.me),
    earthlingNames: listNames(earthlings.map(nameOf)),
  }
}

// Status bar: the round, and your score (or the group's, in co-op).
export function Page({ footer, footerH, turn, timer, pausable, children }) {
  const { view, theme } = useRoomCtx()
  const g = view.game
  const chip = g.coop
    ? <ScoreChip color={theme.accent} ink="#000">Team {g.group}/{g.maxGroup}</ScoreChip>
    : view.me ? <ScoreChip color={theme.accent} ink="#000">You {g.scores[view.me] ?? 0}</ScoreChip> : null
  return (
    <Screen status={{ label: `Round ${g.ri + 1} of ${g.rounds}`, right: chip }} turn={turn} timer={timer} pausable={pausable} footer={footer} footerH={footerH}>
      {children}
    </Screen>
  )
}

// The translator card: one tile per letter, blanks as empty outlined tiles.
export function Letters({ letters }) {
  const { theme } = useRoomCtx()
  return (
    <div data-testid="letters" aria-label={`Letters: ${letters.replace(/_/g, " blank ")}`} style={{ background: theme.mid, padding: "18px 10px", marginBottom: 20, display: "flex", justifyContent: "center", gap: 4 }}>
      {[...letters].map((l, i) => (
        <div key={i} style={{
          flex: "1 1 0", minWidth: 0, maxWidth: 34, height: 42, display: "flex", alignItems: "center", justifyContent: "center",
          background: l === "_" ? "transparent" : theme.accent, color: "#000",
          border: l === "_" ? `2px dashed ${theme.accent}` : "none",
          fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black,
        }}>{l === "_" ? "" : l}</div>
      ))}
    </div>
  )
}

// Everyone's score, highest first (or the group's, in co-op).
export function Scores() {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  if (g.coop) {
    return (
      <div style={{ marginBottom: 20 }}>
        <Section>Group score</Section>
        <div style={{ background: theme.panel, padding: "14px 16px", fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black }}>
          {g.group}<span style={{ fontSize: FONT_SIZE.heading, opacity: OPACITY.muted }}> / {g.maxGroup}</span>
        </div>
      </div>
    )
  }
  const rows = rankRows(Object.entries(g.scores).map(([id, score]) => ({ id, score })))
  const top = rows[0]?.score ?? 0
  return (
    <div style={{ marginBottom: 20 }}>
      <Section>Scores</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {rows.map(r => {
          const lead = r.score === top && top > 0
          return (
            <div key={r.id} data-testid="score-row" style={{ display: "flex" }}>
              <div style={{ minWidth: 48, padding: "10px 0", textAlign: "center", background: lead ? theme.accent : theme.dark, color: lead ? "#000" : "#FFF", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black }}>{r.score}</div>
              <div style={{ flex: 1, minWidth: 0, padding: "10px 16px", background: theme.panel, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>
                {nameOf(r.id)}{r.id === view.me && <span style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, marginLeft: 6 }}>you</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
