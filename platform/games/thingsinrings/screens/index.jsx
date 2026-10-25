import Writing from "./Writing.jsx"
import Playing from "./Playing.jsx"
import Replenish from "./Replenish.jsx"
import End from "./End.jsx"
import LobbySlot from "./LobbySlot.jsx"
import KnowerTools from "./KnowerTools.jsx"

export default {
  phases: { writing: Writing, playing: Playing, replenish: Replenish },
  End,
  LobbySlot,
  lobbyTag: (view, p) => (view.lobby?.knower === p.id ? "Knower" : null),
  menuTiles: [{ id: "knower", icon: "🔮", label: "Knower tools", Panel: KnowerTools, show: view => view.me === view.game?.knower }],
}
