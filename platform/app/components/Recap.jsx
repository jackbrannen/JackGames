// The end screen's round-by-round recap, under the scores: one card per
// round, a small label on top, then boxes for what was said. Lines mix
// your words (dim) with the game's data (heavy): build them from <Dim> and
// <Strong> pieces, never one interpolated string.
import { useRoomCtx } from "../room/RoomContext.js"
import { Section, ScoreChip } from "./kit.jsx"
import { teamColor } from "./teams.js"
import { teamsOf } from "../../worker/room/lobbyRules.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"
import { listNames } from "../lib/names.js"

export function Recap({ title = "Round by round", children }) {
  return (
    <div data-testid="recap" style={{ marginTop: 32 }}>
      <Section mb={10}>{title}</Section>
      {children}
    </div>
  )
}

export function RecapCard({ label, bg, children }) {
  const { theme } = useRoomCtx()
  return (
    <div data-testid="recap-card" style={{ background: bg ?? theme.panel, padding: 16, marginBottom: 12, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      {label && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy }}>{label}</div>}
      {children}
    </div>
  )
}

// A box inside a card: the thing itself, with an optional line under it.
export function RecapBox({ bg, ink, text, sub, big = false }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ background: bg ?? theme.dark, color: ink ?? theme.ink, padding: big ? "12px 14px" : "10px 12px", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      <div style={{ fontSize: big ? FONT_SIZE.bodyLg : FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.3, overflowWrap: "anywhere" }}>{text}</div>
      {sub && <div style={{ fontSize: FONT_SIZE.min, lineHeight: 1.4 }}>{sub}</div>}
    </div>
  )
}

export const Dim = ({ children }) => <span style={{ fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate }}>{children}</span>
export const Strong = ({ children, color }) => <span style={{ fontWeight: FONT_WEIGHT.black, color, overflowWrap: "anywhere" }}>{children}</span>

// "Ana and Bo", or `none` when the list is empty.
export const Names = ({ ids, nameOf, none = "nobody" }) => ids.length ? <Strong>{listNames(ids.map(nameOf))}</Strong> : <Dim>{none}</Dim>

// Team games: each round's points per side, as a row of team chips.
// `rounds` is [{ label, points: { boys: 3, girls: 5 } }].
export function TeamTally({ rounds, title = "Points by round" }) {
  const { def, theme } = useRoomCtx()
  if (!rounds.length) return null
  const teams = teamsOf(def)
  return (
    <Recap title={title}>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {rounds.map((r, i) => (
          <div key={i} data-testid="tally-row" style={{ display: "flex", alignItems: "center", gap: 10, background: theme.panel, padding: "10px 12px" }}>
            <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, minWidth: 0, overflowWrap: "anywhere" }}>{r.label}</span>
            <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              {teams.map(t => <ScoreChip key={t.key} color={teamColor(def, theme, t.key)}>{t.label} {r.points[t.key] ?? 0}</ScoreChip>)}
            </span>
          </div>
        ))}
      </div>
    </Recap>
  )
}
