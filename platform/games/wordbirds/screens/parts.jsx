// Pieces shared by the Word Birds phase screens (look carried over from the
// Supabase version's play page).
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { TurnLine, ScoreChip } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, TEAM } from "../../../app/components/styles.js"

export const BOYS = TEAM.boys
export const GIRLS = TEAM.girls
export const CARD_GOOD_BG = "#FFFFFF"
export const CARD_BAD_BG = "#7D2B5B"
const cardBox = { width: "100%", aspectRatio: "98 / 124", display: "flex", alignItems: "center", justifyContent: "center" }

export function useMatchup() {
  const { view, nameOf } = useRoomCtx()
  const g = view.game
  const { boy, girl } = g.matchups[g.round - 1] ?? {}
  const me = view.me
  const competing = !!me && (me === boy || me === girl)
  const opponent = me === boy ? girl : me === girl ? boy : null
  return { g, boy, girl, competing, opponent, me, nameOf }
}

export function status(view) {
  const g = view.game
  return {
    label: `Round ${g.round} of ${g.matchups.length}`,
    right: <><ScoreChip color={BOYS}>Boys {g.scores.boys}</ScoreChip><ScoreChip color={GIRLS}>Girls {g.scores.girls}</ScoreChip></>,
  }
}

export function Versus({ big = false }) {
  const { boy, girl, nameOf } = useMatchup()
  return (
    <span style={{ fontSize: big ? FONT_SIZE.title : FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>
      <span style={{ color: BOYS }}>{nameOf(boy)}</span> vs <span style={{ color: GIRLS }}>{nameOf(girl)}</span>
    </span>
  )
}

// The turn line: your side's color when you're up, black for everyone
// judging. `you` and `judge` say what each of them does in this phase.
export function MatchupStrip({ you = "Shout it out!", judge = "You're judging. Call it when someone nails it." }) {
  const { competing, opponent, nameOf, me, boy } = useMatchup()
  const { view } = useRoomCtx()
  return competing
    ? <TurnLine color={me === boy ? BOYS : GIRLS} who={`You vs ${nameOf(opponent)}`} what={you} />
    : <TurnLine color="#000000" who={<Versus />} what={view.me ? judge : "Watching"} />
}

export function CardGrid({ cards }) {
  return (
    <div data-testid="cards" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, maxWidth: "84%", margin: "0 auto" }}>
      {cards.map((c, i) => c.type === "reverse"
        ? <div key={i} style={{ ...cardBox, background: CARD_BAD_BG, color: "white", fontSize: FONT_SIZE.huge, fontWeight: FONT_WEIGHT.black }}>⤾</div>
        : (
          <div key={i} data-testid="card" style={{
            ...cardBox, background: c.red ? CARD_BAD_BG : CARD_GOOD_BG, color: c.red ? "white" : "#000",
            border: c.red ? "none" : "1px solid rgba(34,26,18,0.15)", fontSize: FONT_SIZE.card, fontWeight: FONT_WEIGHT.black,
          }}>{c.value}</div>
        ))}
    </div>
  )
}
