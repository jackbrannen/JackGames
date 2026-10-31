// The 5 × 5 board. Face-down cards are cream; a revealed card takes its
// color. Cluegivers see every color (they can hide them), with an X over the
// ones already found. The side's shared selection has a dashed outline.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { titleCase } from "../game.js"

const DARKER = { red: "#7A1010", blue: "#0E2560", tan: "#9A6E38", black: "#0A0A0A" }
const CROSS = { red: "#AA2020", blue: "#1A3A88", tan: "#C08848", black: "#383838" }

// `compact` is the smaller board on the end screen.
const sizeFor = (word, compact) => compact
  ? (word.length <= 4 ? FONT_SIZE.body : word.length <= 5 ? FONT_SIZE.small : FONT_SIZE.min)
  : (word.length <= 4 ? FONT_SIZE.heading : word.length <= 6 ? FONT_SIZE.body : word.length <= 7 ? FONT_SIZE.small : FONT_SIZE.min)

// Long words don't fit a card at the 13px minimum, so each gets one soft
// hyphen at a syllable-like break near its middle (Micro-scope, Washing-ton,
// Com-pound). It only shows if the word has to wrap.
const VOWEL = /[aeiouy]/
const ONSETS = new Set(["sc", "st", "sp", "sk", "sm", "sn", "sw", "sl", "pl", "pr", "tr", "br", "cr", "gr", "dr", "fr", "bl", "cl", "fl", "gl", "th", "ch", "sh", "ph", "wh"])
const ONSETS3 = new Set(["scr", "spr", "str", "spl", "thr", "shr"])
function breakPoint(w) {
  const v = i => VOWEL.test(w[i])
  let best = null
  let bestScore = Infinity
  for (let i = 3; i <= w.length - 3; i++) {
    // The break goes before i: before a single consonant (Revo-lution),
    // before a consonant pair or triple that can start a syllable
    // (Micro-scope, Com-pound, Sky-scraper), or between two consonants
    // that can't (Washing-ton).
    const onset = w.slice(i, i + 2)
    const ok = (v(i - 1) && !v(i) && v(i + 1))
      || (ONSETS.has(onset) && v(i + 2))
      || (ONSETS3.has(w.slice(i, i + 3)) && v(i + 3))
      || (!v(i - 1) && !v(i) && v(i + 1) && !ONSETS.has(w.slice(i - 1, i + 1)))
    if (!ok) continue
    const score = Math.abs(i - w.length / 2) - (ONSETS3.has(w.slice(i, i + 3)) ? 1.5 : 0)
    if (score < bestScore) { best = i; bestScore = score }
  }
  return best
}
export const hyphenate = text => text.split(" ").map(w => {
  const i = w.length >= 7 ? breakPoint(w.toLowerCase()) : null
  return i ? `${w.slice(0, i)}\u00AD${w.slice(i)}` : w
}).join(" ")

export default function Board({ cards, selected = null, onTap, showColors = false, compact = false }) {
  const { def, theme } = useRoomCtx()
  const full = c => ({ red: def.teamColors.red, blue: def.teamColors.blue, tan: theme.tan, black: theme.black })[c]
  return (
    <div data-testid="board" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 5, padding: 10 }}>
      {cards.map(card => {
        const known = card.color && (card.revealed || showColors)
        const bg = !known ? theme.card : card.revealed && showColors ? DARKER[card.color] : full(card.color)
        const ink = !known || card.color === "tan" ? theme.ink : "#FFFFFF"
        const tappable = !!onTap && !card.revealed
        return (
          <button key={card.id} lang="en" data-testid="card" data-word={card.word} onClick={tappable ? () => onTap(card.id) : undefined} aria-pressed={selected === card.id}
            aria-label={titleCase(card.word)} aria-disabled={!tappable || undefined}
            style={{
              aspectRatio: "1", minWidth: 0, overflow: "hidden", position: "relative", padding: 3,
              background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center",
              fontSize: sizeFor(card.word, compact), fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.1, letterSpacing: card.word.length > 8 ? "-0.3px" : undefined, overflowWrap: "anywhere", hyphens: "auto", WebkitHyphens: "auto",
              outline: selected === card.id ? `3px dashed ${known ? "#FFFFFF" : theme.ink}` : "none", outlineOffset: -4,
              cursor: tappable ? "pointer" : "default",
            }}>
            <span style={{ position: "relative", zIndex: 1, opacity: card.revealed ? OPACITY.muted : 1 }}>{hyphenate(titleCase(card.word))}</span>
            {card.revealed && showColors && (
              <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <line x1="0" y1="0" x2="100" y2="100" stroke={CROSS[card.color]} strokeWidth="26" />
                <line x1="100" y1="0" x2="0" y2="100" stroke={CROSS[card.color]} strokeWidth="26" />
              </svg>
            )}
          </button>
        )
      })}
    </div>
  )
}
