import Ready from "./Ready.jsx"
import Countdown from "./Countdown.jsx"
import Cards from "./Cards.jsx"
import Confirm from "./Confirm.jsx"
import EndExtra from "./End.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { BOYS, GIRLS } from "./parts.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import tutorial from "../tutorial.jsx"

// Menu tile: anyone can fix the team scores, during play or after.
function ScorePanel() {
  const { view, act, toast, theme } = useRoomCtx()
  const scores = view.game?.scores ?? { boys: 0, girls: 0 }
  const adjust = (team, delta) => act("adjustScore", { team, delta }).catch(e => toast(e.message))
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {[["boys", "Boys", BOYS], ["girls", "Girls", GIRLS]].map(([team, label, color]) => (
        <div key={team} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 64, color, fontWeight: FONT_WEIGHT.heavy, fontSize: FONT_SIZE.body }}>{label}</span>
          <button onClick={() => adjust(team, -1)} aria-label={`${label} minus one`} style={{ width: 40, height: 40, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>−</button>
          <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, color: theme.onMid, minWidth: 28, textAlign: "center" }}>{scores[team]}</div>
          <button onClick={() => adjust(team, 1)} aria-label={`${label} plus one`} style={{ width: 40, height: 40, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>+</button>
        </div>
      ))}
    </div>
  )
}

export default {
  phases: { ready: Ready, countdown: Countdown, cards: Cards, confirm: Confirm },
  screenKey: view => view.game.round,
  menuTiles: [{ id: "score", icon: "🏆", label: "Score", Panel: ScorePanel }],
  EndExtra,
  tutorial,
}
