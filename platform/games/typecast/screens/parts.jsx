// Pieces shared by the Typecast screens: cream slots on the orange page,
// words as dark chips.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { ScoreChip } from "../../../app/components/kit.jsx"

export const CREAM = "#FFF1EA"
export const INK = "#2A2D34"
export const WARM = "#FBD7CC"
export const GREEN = "#1F8A4C"

export const cap = w => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)

// A name on a board: a player, or a name the room added on the roster.
export function useNameFor() {
  const { view, nameOf } = useRoomCtx()
  return id => {
    const custom = view.game.names.find(n => n.id === id)
    if (custom) return custom.name
    return nameOf(id)
  }
}

export const chipsFor = words => words.map(w => ({ id: `w:${w}`, label: cap(w), bg: INK, ink: CREAM }))
export const chipOf = w => (w ? `w:${w}` : null)

// `hold` keeps points out of the score while they're being revealed.
export function Page({ label, footer, footerH, hold = 0, children }) {
  const { view, theme } = useRoomCtx()
  const g = view.game
  const right = g.phase === "roster" ? null : <ScoreChip color={theme.btn} ink={theme.btnText}>Score {g.score - hold}</ScoreChip>
  return <Screen status={{ label, right }} footer={footer} footerH={footerH}>{children}</Screen>
}

export const guessLabel = g => `Guess ${g.gi + 1} of ${g.total}`
