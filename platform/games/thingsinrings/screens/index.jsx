import Writing from "./Writing.jsx"
import Playing from "./Playing.jsx"
import Replenish from "./Replenish.jsx"
import End from "./End.jsx"
import LobbySlot, { KnowerFooter } from "./LobbySlot.jsx"
import KnowerTools from "./KnowerTools.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { writing: Writing, playing: Playing, replenish: Replenish },
  End,
  LobbySlot,
  lobbyFooter: (view, me) => (view.lobby?.knower === me.id && !view.lobby.ready ? <KnowerFooter /> : null),
  lobbyTag: (view, p) => (view.lobby?.knower === p.id ? "Knower" : null),
  menuTiles: [{ id: "knower", icon: "🔮", label: "Knower tools", Panel: KnowerTools, show: view => view.me === view.game?.knower }],
  tutorial,
}
