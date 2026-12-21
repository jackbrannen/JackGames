// Pieces shared by the Mind Reader screens.
import { FONT_SIZE, FONT_WEIGHT, OPACITY, fitFont } from "../../../app/components/styles.js"
import { Label } from "../../../app/components/kit.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"

export const status = view => ({ label: `Round ${view.game.ri + 1} of ${view.game.total}` })

// The base word, as big as fits on one line. Always the same height, so a
// long word doesn't move what's under it.
export const bigLine = { minHeight: 85, display: "flex", alignItems: "center" }

export function BaseWord({ label, word, mb = 20 }) {
  return (
    <div style={{ marginBottom: mb, containerType: "inline-size" }}>
      <Label>{label}</Label>
      <div data-testid="base-word" style={{ ...bigLine, fontSize: fitFont(word, FONT_SIZE.card, 0.62), fontWeight: FONT_WEIGHT.black, lineHeight: 1.1, letterSpacing: "-1px" }}><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{word}</span></div>
    </div>
  )
}

export const faded = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate }

// A word starts as a faint bubble, then takes one color for a match and
// another for a known phrase.
export const wordColors = theme => ({
  match: { background: theme.wl, color: theme.onWl },
  phrase: { background: theme.accent, color: theme.onAccent },
})

export function Pill({ background, color, pop, children }) {
  return <span style={{ background, color, borderRadius: 999, padding: "4px 12px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, animation: pop ? "mrBadge 260ms ease-out both" : "none" }}>{children}</span>
}

// One typed word. Its badges hang off the top right corner: +1 for each other
// player who typed it, then ×2 for a known phrase (or +2 when nobody matched
// it), so a word never changes size. They cover the chip's padding, never its
// text. `zero`: your own second form of a word you already scored with.
export function Word({ text, n, phrase, zero, pop, selected, onClick, small = false }) {
  const { theme } = useRoomCtx()
  const colors = wordColors(theme)
  const look = selected ? { background: theme.dark, color: theme.onDark } : phrase ? colors.phrase : n > 0 ? colors.match : { background: "color-mix(in srgb, currentColor 11%, transparent)", color: "inherit" }
  const badges = zero ? [] : [n > 0 && `+${n}`, phrase && (n > 0 ? "×2" : "+2")].filter(Boolean)
  const Tag = onClick ? "button" : "span"
  return (
    <Tag data-testid="chip" data-n={n} data-phrase={phrase ? "" : undefined} onClick={onClick} aria-pressed={onClick ? !!selected : undefined}
      style={{
        position: "relative", display: "inline-block", maxWidth: "100%", textAlign: "left", overflowWrap: "anywhere", borderRadius: small ? 16 : 20, lineHeight: 1.25,
        fontSize: small ? FONT_SIZE.small : FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, padding: small ? "8px 14px" : "10px 16px", transition: "background 200ms, color 200ms", ...look,
      }}>
      {text}
      {badges.length > 0 && (
        <span style={{ position: "absolute", top: -11, right: -9, display: "flex", gap: 2 }}>
          {badges.map(b => <span key={b} data-testid="badge" style={{ background: theme.status, color: theme.statusInk, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, lineHeight: 1, padding: "3px 6px", borderRadius: 10, whiteSpace: "nowrap", animation: pop ? "mrBadge 260ms ease-out both" : "none" }}>{b}</span>)}
        </span>
      )}
    </Tag>
  )
}

// The thread's own pane: a shade lighter than the page (Jack, 2026-12-20).
export const PANE = "#D5CAFA"

// A player's initials in a colored circle, so a row has room for their words.
// The colors stay clear of the match purple and the real-term pink.
const CIRCLE = ["#0F766E", "#B45309", "#1D4ED8", "#15803D", "#B91C1C", "#0E7490", "#854D0E", "#334155", "#4D7C0F", "#9A3412"]
export function initialsOf(players) {
  const base = p => ((p.firstName?.[0] ?? p.name?.[0] ?? "?") + (p.lastName?.[0] ?? p.name?.[1] ?? "")).toUpperCase()
  const out = {}
  players.forEach((p, i) => {
    let s = base(p)
    // Two people with the same initials: add the next letter of the last name.
    if (players.some(o => o !== p && base(o) === s)) s += (p.lastName?.[1] ?? "").toLowerCase()
    out[p.id] = { text: s, color: CIRCLE[i % CIRCLE.length] }
  })
  return out
}
export function Initials({ text, color, size = 26 }) {
  return <span aria-hidden="true" style={{ flexShrink: 0, width: size, height: size, borderRadius: "50%", background: color, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: FONT_SIZE.eyebrow, letterSpacing: text.length > 2 ? "-0.5px" : 0, fontWeight: FONT_WEIGHT.black, lineHeight: 1 }}>{text}</span>
}
