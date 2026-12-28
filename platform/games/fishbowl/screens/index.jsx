import { Ready, Turn, EndExtra } from "./Phases.jsx"
import ClueWriter, { clueLobbyTag, ClueLobbyFooter } from "../../../app/components/ClueWriter.jsx"
import TeamScorePanel from "../../../app/components/TeamScorePanel.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { ready: Ready, turn: Turn },
  LobbySlot: ClueWriter,
  lobbyTag: clueLobbyTag,
  lobbyFooter: () => <ClueLobbyFooter />,
  screenKey: view => `${view.game.turnN}:${view.game.turnPlayer}`,
  menuTiles: [{ id: "score", icon: "🏆", label: "Scores", Panel: TeamScorePanel }],
  EndExtra,
  tutorial,
}
