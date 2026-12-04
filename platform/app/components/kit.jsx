// The building blocks every game screen is made of (Jack's UI standards,
// rounds 1 to 3). Game screens don't set their own font sizes: a test in
// tests/crossgame.test.js fails if one does, so new screens reach for these.
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED, sideX, ON_RED, ON_TEAM } from "./styles.js"
import { useRoomCtx } from "../room/RoomContext.js"

const noteStyle = { fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, lineHeight: 1.5 }

// The one title style: 28px, heavy, left-aligned, with an optional one-line
// note under it.
export function Title({ children, note, testId }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h1 data-testid={testId} style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, lineHeight: 1.15, letterSpacing: "-0.5px" }}>{children}</h1>
      {note && <p style={{ ...noteStyle, marginTop: 6 }}>{note}</p>}
    </div>
  )
}

// A player's name inside a sentence ("The Assassin picked Kit96."): the
// game's accent color, heavy. Lists of names don't use it. A name too long
// for the line breaks rather than running off the screen.
export function Name({ children, color }) {
  const { theme } = useRoomCtx()
  return <span data-testid="name" style={{ color: color ?? theme.nameInk, fontWeight: FONT_WEIGHT.black, overflowWrap: "anywhere" }}>{children}</span>
}

// The tag on a card someone is moving ("Bo has it", "Moved by Bo"). The name
// is heavy and the words around it lighter; a long name is cut short with
// "…" so the words always show and the tag never runs past `style`'s width.
export function HolderTag({ before, who, after, bg, ink, style }) {
  const { theme } = useRoomCtx()
  if (!bg) { bg = theme.accent; ink = theme.onAccent }
  const words = t => <span style={{ fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal, flexShrink: 0 }}>{t}</span>
  return (
    <div data-testid="holder-tag" style={{ display: "flex", gap: 4, maxWidth: "100%", boxSizing: "border-box", background: bg, color: ink, fontSize: FONT_SIZE.min, padding: "2px 6px", whiteSpace: "nowrap", ...style }}>
      {before && <>{words(before)}{" "}</>}
      <span style={{ fontWeight: FONT_WEIGHT.black, overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{who}</span>
      {after && <>{" "}{words(after)}</>}
    </div>
  )
}

// Secondary copy: instructions, explanations.
export const Note = ({ children, mb = 16 }) => <p style={{ ...noteStyle, marginBottom: mb }}>{children}</p>

// The main line of copy on a screen, when it isn't a title.
export const Lead = ({ children, mb = 16 }) => <p style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.5, marginBottom: mb }}>{children}</p>

// A small label over a value ("Your word", "Bo guessed").
export const Label = ({ children, mb = 6 }) => <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate, marginBottom: mb }}>{children}</div>

// A word or name that is the point of the screen.
export const Big = ({ children, testId, mb = 0 }) => <div data-testid={testId} style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, lineHeight: 1.15, letterSpacing: "-0.5px", marginBottom: mb, overflowWrap: "anywhere" }}>{children}</div>

// A section heading inside a screen ("Scores", "Got it right").
export const Section = ({ children, mb = 10 }) => <div style={{ fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.heavy, marginBottom: mb }}>{children}</div>

// What a screen says once you've done your part. The waiting list shows who.
export const WaitingNote = () => <Lead>You're in. Waiting for the others.</Lead>

// Highlight boxes, one style per job:
//   prompt  what everyone answers: the game's dark color, large text
//   secret  only yours: solid team or accent color, at most one per screen
//   reveal  the answer coming out: outlined
export function Box({ kind = "prompt", color, ink, children, testId, mb = 20, center = false }) {
  const { theme } = useRoomCtx()
  const base = { padding: "18px 20px", marginBottom: mb, textAlign: center ? "center" : "left" }
  const style = kind === "secret"
    ? { ...base, background: color ?? theme.accent, color: color ? ink : theme.onAccent }
    : kind === "reveal"
      ? { ...base, border: `3px solid ${color ?? theme.ink}`, color: ink ?? theme.ink }
      : { ...base, background: color ?? theme.dark, color: color ? ink : theme.onDark }
  return <div data-testid={testId} style={style}>{children}</div>
}

// Large text inside a prompt box.
export const BoxText = ({ children, testId }) => <div data-testid={testId} style={{ fontSize: FONT_SIZE.heading + 2, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.3, overflowWrap: "anywhere" }}>{children}</div>

// Tap-to-pick rows (votes, several picks, a harmful pick, a role). The mark
// sits at the start: an empty ring, or ✓ once picked. The pick turns the
// accent color, or red when the choice hurts someone. Tap it again to undo.
// A locked list (`disabled`) stays fully readable: the browser's faded
// disabled look is for buttons, not for showing a vote that's in.
export function PickRow({ selected = false, harmful = false, onClick, disabled = false, tag, sub, children, testId = "option" }) {
  const { theme } = useRoomCtx()
  const bg = selected ? (harmful ? RED : theme.accent) : theme.panel
  const ink = selected ? (harmful ? ON_RED : theme.onAccent) : theme.onPanel
  return (
    <button data-testid={testId} onClick={disabled ? undefined : onClick} aria-disabled={disabled || undefined} aria-pressed={selected}
      style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", minWidth: 0, textAlign: "left", padding: "16px", background: bg, color: ink, cursor: disabled ? "default" : "pointer", pointerEvents: disabled ? "none" : undefined }}>
      <span aria-hidden="true" style={{
        width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
        background: selected ? ink : "transparent", color: bg, border: selected ? "none" : `2px solid ${ink}`, opacity: selected ? 1 : OPACITY.moderate,
        fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black,
      }}>{selected ? "✓" : ""}</span>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
        <span style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: selected ? FONT_WEIGHT.heavy : FONT_WEIGHT.bold }}>{children}</span>
        {tag && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.moderate, marginLeft: 8 }}>{tag}</span>}
        {sub && <span style={{ display: "block", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal, marginTop: 4, lineHeight: 1.4 }}>{sub}</span>}
      </span>
    </button>
  )
}

export const PickList = ({ children, mb = 16 }) => <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: mb }}>{children}</div>

// Whose turn it is and what you do now, on one line in that side's color:
// "Girls' turn · Guess!". What follows the dot is lighter.
export function TurnLine({ color, ink = ON_TEAM, who, what }) {
  return (
    <div data-testid="turn-line" style={{ background: color, color: ink, padding: `12px ${sideX()}`, fontSize: FONT_SIZE.body, lineHeight: 1.4 }}>
      <span style={{ fontWeight: FONT_WEIGHT.black }}>{who}</span>
      {what && <><span style={{ fontWeight: FONT_WEIGHT.black }}>{" · "}</span><span style={{ fontWeight: FONT_WEIGHT.medium }}>{what}</span></>}
    </div>
  )
}

// A score chip for the status bar ("You 3", "Boys 2").
export const ScoreChip = ({ children, color, ink = ON_TEAM }) => (
  <span style={{ background: color, color: ink, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, padding: "4px 8px", whiteSpace: "nowrap" }}>{children}</span>
)
