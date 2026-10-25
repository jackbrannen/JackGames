import Writing from "./Writing.jsx"
import Solving from "./Solving.jsx"
import BoardResults from "./End.jsx"

export default {
  phases: { writing: Writing, guessing: Solving, scored: Solving, complete: Solving },
  screenKey: view => `${view.game.bi}`,
  EndExtra: BoardResults,
}
