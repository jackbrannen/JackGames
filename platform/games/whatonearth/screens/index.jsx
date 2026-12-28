import Ready from "./Ready.jsx"
import Intro from "./Intro.jsx"
import Playing from "./Playing.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import tutorial from "../tutorial.jsx"

// Menu tile: anyone can fix a score, during play or after.
function ScorePanel() {
  const { view, act, toast, theme, nameOf } = useRoomCtx()
  const g = view.game
  if (!g) return null
  const adjust = (playerId, delta) => act("adjustScore", { playerId, delta }).catch(e => toast(e.message))
  const rows = g.coop ? [[null, "Group", g.group]] : Object.entries(g.scores).map(([id, s]) => [id, nameOf(id), s])
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {rows.map(([id, label, score]) => (
        <div key={id ?? "group"} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ flex: 1, minWidth: 0, fontWeight: FONT_WEIGHT.heavy, fontSize: FONT_SIZE.body, overflowWrap: "anywhere" }}>{label}</span>
          <button onClick={() => adjust(id, -1)} aria-label={`${label} minus one`} style={{ width: 40, height: 40, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>−</button>
          <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, minWidth: 28, textAlign: "center" }}>{score}</div>
          <button onClick={() => adjust(id, 1)} aria-label={`${label} plus one`} style={{ width: 40, height: 40, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>+</button>
        </div>
      ))}
    </div>
  )
}

export default {
  phases: { ready: Ready, intro: Intro, playing: Playing },
  screenKey: view => `${view.game.ri}:${view.game.attempt}`,
  menuTiles: [{ id: "score", icon: "🏆", label: "Scores", Panel: ScorePanel }],
  tutorial,
}
