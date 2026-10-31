import Play from "./Play.jsx"
import End from "./End.jsx"

export default {
  phases: { clue: Play, guess: Play, reveal: Play },
  screenKey: view => `${view.game.turn}`,
  End,
}
