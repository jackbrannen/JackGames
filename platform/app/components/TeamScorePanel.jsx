// Menu → Scores for side games (Sound Board, Fishbowl, Reverse Charades):
// anyone can fix a side's score by 1 at a time, during play or after. The
// game handles `adjustScore` { team, delta } and keeps view.game.scores.
import { useRoomCtx } from "../room/RoomContext.js"
import { teamsOf } from "../../worker/room/lobbyRules.js"
import { teamColor } from "./teams.js"
import { FONT_SIZE, FONT_WEIGHT, ON_TEAM } from "./styles.js"

export default function TeamScorePanel() {
  const { view, act, toast, theme, def } = useRoomCtx()
  const g = view.game
  if (!g) return null
  const adjust = (team, delta) => act("adjustScore", { team, delta }).catch(e => toast(e.message))
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {teamsOf(def).map(({ key, label }) => (
        <div key={key} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 96, flexShrink: 0, padding: "9px 10px", background: teamColor(def, theme, key), color: ON_TEAM, fontWeight: FONT_WEIGHT.heavy, fontSize: FONT_SIZE.body, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
          <button onClick={() => adjust(key, -1)} aria-label={`${label} minus one`} style={{ width: 40, height: 40, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>−</button>
          <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, minWidth: 28, textAlign: "center" }}>{g.scores[key]}</div>
          <button onClick={() => adjust(key, 1)} aria-label={`${label} plus one`} style={{ width: 40, height: 40, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>+</button>
        </div>
      ))}
    </div>
  )
}
