import Play from "./Play.jsx"
import LobbySlot from "./LobbySlot.jsx"
import EndExtra from "./End.jsx"

export default {
  phases: { clue: Play, guess: Play },
  LobbySlot,
  lobbyTag: (view, p) => (view.lobby?.cluegivers?.[p.team] === p.id ? "Cluegiver" : null),
  EndExtra,
  screenKey: view => `${view.game.turn}${view.game.history.length}`,
}
