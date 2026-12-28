import { Start, Playing, EndExtra } from "./Phases.jsx"
import ClueWriter, { clueLobbyTag, ClueLobbyFooter } from "../../../app/components/ClueWriter.jsx"
import TeamScorePanel from "../../../app/components/TeamScorePanel.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { start: Start, playing: Playing },
  LobbySlot: ClueWriter,
  lobbyTag: clueLobbyTag,
  lobbyFooter: () => <ClueLobbyFooter />,
  screenKey: view => `${view.game.turnN}:${view.game.guesser}`,
  menuTiles: [{ id: "score", icon: "🏆", label: "Scores", Panel: TeamScorePanel }],
  EndExtra,
  tutorial,
}
