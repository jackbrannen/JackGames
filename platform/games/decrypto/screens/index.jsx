import Play from "./Play.jsx"
import End from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { clue: Play, guess: Play, reveal: Play },
  screenKey: view => `${view.game.turn}`,
  End,
  tutorial,
}
