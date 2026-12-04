// Pieces shared by the Things in Rings screens: zone names and colors, the
// board with its zone panel, word chips and the page frame.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { useWide } from "../../../app/components/useWide.js"
import { ScoreChip, Label, Note } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"
import Venn, { ZONE_COLORS, ZONE_NAMES, FORCE_LIGHT_TEXT_ZONES } from "../Venn.jsx"
import { ZONES, RINGS } from "../game.js"

export { ZONE_COLORS, ZONE_NAMES }
export const ZONE_RINGS = { A: ["A"], B: ["B"], C: ["C"], AB: ["A", "B"], AC: ["A", "C"], BC: ["B", "C"], ABC: ["A", "B", "C"], OUTSIDE: [], NA: [] }
const DARK_TEXT = "#2A303C"
const LIGHT_TEXT = "#FFF4F0"
const LIGHT_ZONES = new Set(["AB", "ABC", "NA"])
export const zoneInk = zone => (FORCE_LIGHT_TEXT_ZONES.has(zone) || !LIGHT_ZONES.has(zone) ? LIGHT_TEXT : DARK_TEXT)
export const zoneTitle = zone => (zone === "NA" ? "N/A" : `${ZONE_NAMES[zone]} zone`)
export const ringTitle = ring => `${ZONE_NAMES[ring]} ring`
export const TEAM_LABEL = { boys: "Boys", girls: "Girls" }

export function useTeamColor() {
  const { def, theme } = useRoomCtx()
  return key => teamColor(def, theme, key)
}

// A word and a zone are the same size of chip, so "leverage in the Blue
// zone" reads as two matching pieces.
export const CHIP = { display: "inline-block", padding: "6px 10px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.3 }

// "Gold zone" on the zone's own color.
export function ZoneChip({ zone, label }) {
  return (
    <span data-testid="zone-chip" style={{ ...CHIP, background: ZONE_COLORS[zone], color: zoneInk(zone), whiteSpace: "nowrap" }}>
      {label ?? zoneTitle(zone)}
    </span>
  )
}

export function WordChip({ children, selected = false, onClick, muted = false, testId = "word" }) {
  const { theme } = useRoomCtx()
  const style = {
    ...CHIP,
    background: selected ? theme.btn : muted ? theme.mid : "#D9E2D5", color: selected ? theme.btnText : muted ? theme.onMid : DARK_TEXT,
    cursor: onClick ? "pointer" : "default", overflowWrap: "anywhere", textAlign: "left",
  }
  return onClick
    ? <button data-testid={testId} aria-pressed={selected} onClick={onClick} style={style}>{children}</button>
    : <span data-testid={testId} style={{ ...style, display: "inline-block" }}>{children}</span>
}

// Words already placed, by zone, for the diagram's labels.
export function zoneWords(cards) {
  return Object.fromEntries(ZONES.map(z => [z, cards.filter(c => c.zone === z).map(c => c.text)]))
}

// The rules (Knower, or after the game) or the hints for the rings that
// make up a zone, then the words placed there.
export function ZonePanel({ zone, cards, texts, textLabel }) {
  const { theme } = useRoomCtx()
  if (!zone) {
    return (
      <div data-testid="zone-panel" style={{ background: theme.panel, padding: "14px 16px", marginBottom: 16 }}>
        <Note mb={0}>Tap a zone to see its {textLabel.toLowerCase()} and the words placed there.</Note>
      </div>
    )
  }
  const placed = cards.filter(c => c.zone === zone)
  const rings = ZONE_RINGS[zone]
  return (
    <div data-testid="zone-panel" style={{ marginBottom: 16 }}>
      {rings.length > 0 && texts && (
        <div style={{ background: theme.panel, padding: "12px 16px", marginBottom: 4 }}>
          <Label>{textLabel} for this zone</Label>
          {rings.map(r => (
            <div key={r} style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, lineHeight: 1.6, marginBottom: 2, overflowWrap: "anywhere" }}>
              <ZoneChip zone={r} label={ringTitle(r)} /> {texts[r]}
            </div>
          ))}
        </div>
      )}
      <div style={{ background: ZONE_COLORS[zone], color: zoneInk(zone), padding: "12px 16px" }}>
        <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, marginBottom: 8 }}>{zoneTitle(zone)}</div>
        {placed.length === 0
          ? <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>Nothing placed here yet</div>
          : <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{placed.map(c => <WordChip key={c.id} muted={zone === "ABC"}>{c.text}</WordChip>)}</div>}
      </div>
    </div>
  )
}

// The diagram and the panel for the chosen zone.
// `selected`/`onTap` let a screen own the selection; otherwise taps only
// inspect, on this phone.
export function Board({ cards, texts, textLabel = "Hints", selected, onTap, full = false, disabled = false }) {
  const { theme } = useRoomCtx()
  const [inspect, setInspect] = useState(null)
  const zone = selected !== undefined ? selected : inspect
  const tap = onTap ?? (z => setInspect(prev => (prev === z ? null : z)))
  // On a phone the play board is cropped to the screen's edges. Wider than
  // the column (an iPad), it shows whole and centered, and stops at about
  // half the screen's height so the hands stay in view held sideways.
  const wide = useWide()
  const whole = full || wide
  return (
    <>
      <div style={{ margin: whole ? "0 auto 8px" : `0 -${SIDE}px 8px`, maxWidth: full ? 320 : wide ? "min(100%, 55dvh)" : undefined }}>
        <Venn onZoneTap={disabled ? undefined : tap} selectedZone={zone} zoneWords={zoneWords(cards)} full={whole} disabled={disabled} />
      </div>
      <ZonePanel zone={zone} cards={cards} texts={texts} textLabel={textLabel} />
    </>
  )
}

// Every ring's rule (or hint), for the Knower and the end screen.
export function RingList({ texts }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {RINGS.map(r => (
        <div key={r} data-testid="ring-text" style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.semibold, lineHeight: 1.6, marginBottom: 6, overflowWrap: "anywhere" }}>
          <ZoneChip zone={r} label={ringTitle(r)} /> {texts?.[r]}
        </div>
      ))}
    </div>
  )
}

// Status bar: the round, and how many words each team still holds.
export function Page({ footer, footerH, turn, board, children }) {
  const { view } = useRoomCtx()
  const color = useTeamColor()
  const g = view.game
  const left = team => g.cards.filter(c => c.owner === team && !c.zone).length
  const right = g.phase === "writing" ? null : ["boys", "girls"].map(k => <ScoreChip key={k} color={color(k)}>{TEAM_LABEL[k]} {left(k)} left</ScoreChip>)
  const label = g.phase === "writing" ? "Writing words" : g.phase === "replenish" ? "More words" : `Round ${g.round}`
  return <Screen status={{ label, right }} turn={turn} board={board} footer={footer} footerH={footerH}>{children}</Screen>
}
