// Pieces shared by the Overboard screens. Depth is the whole visual
// language: shallow reads as dark text on pale blue, deep as white on navy,
// crossing over between Diving team and Fishing trip. Every pairing clears
// WCAG AA (Overboard/components/theme.js has the measurements). `onDark` is
// the same tier as a text color on the dark cards.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { DEPTHS } from "../game.js"

export const TIERS = [
  { bg: "hsl(205, 100%, 97%)", ink: "hsl(205, 85%, 30%)", border: "hsl(205, 60%, 80%)", onDark: "hsl(205, 100%, 90%)", placeholder: "hsla(205, 85%, 30%, 0.65)" },
  { bg: "hsl(205, 90%, 88%)", ink: "hsl(205, 80%, 30%)", border: "hsl(205, 70%, 72%)", onDark: "hsl(205, 90%, 80%)", placeholder: "hsla(205, 80%, 30%, 0.65)" },
  { bg: "hsl(207, 75%, 62%)", ink: "hsl(207, 90%, 18%)", border: "hsl(207, 75%, 74%)", onDark: "hsl(207, 85%, 70%)", placeholder: "hsla(207, 90%, 18%, 0.65)" },
  { bg: "hsl(210, 80%, 42%)", ink: "#FFFFFF", border: "hsl(210, 80%, 56%)", onDark: "hsl(210, 90%, 64%)", placeholder: "rgba(255,255,255,0.65)" },
  { bg: "hsl(214, 85%, 22%)", ink: "#FFFFFF", border: "hsl(214, 80%, 40%)", onDark: "hsl(214, 90%, 66%)", placeholder: "rgba(255,255,255,0.65)" },
].map((t, i) => ({ ...t, label: DEPTHS[i] }))

export const tier = depth => TIERS[depth - 1] ?? TIERS[1]

// A depth tag: "Ocean floor" in its own colors.
export function DepthTag({ depth }) {
  const t = tier(depth)
  return (
    <span style={{ background: t.bg, color: t.ink, border: `1px solid ${t.border}`, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, padding: "6px 10px", whiteSpace: "nowrap" }}>
      {t.label}
    </span>
  )
}

export function Page({ label, footer, children }) {
  return <Screen status={{ label }} footer={footer}>{children}</Screen>
}

export function useCards() {
  const { view } = useRoomCtx()
  return view.game.cards ?? []
}
