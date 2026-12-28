import { Submit, Topup, Pick, Countdown, Sounds, Guessing, Results, EndExtra } from "./Phases.jsx"
import TeamScorePanel from "../../../app/components/TeamScorePanel.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { submit: Submit, board: Pick, countdown: Countdown, sounds: Sounds, guessing: Guessing, results: Results, topup: Topup },
  screenKey: view => `${view.game.turnN}`,
  menuTiles: [{ id: "score", icon: "🏆", label: "Scores", Panel: TeamScorePanel }],
  EndExtra,
  tutorial,
}
