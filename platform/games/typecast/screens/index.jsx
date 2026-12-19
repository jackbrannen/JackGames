import Roster from "./Roster.jsx"
import Casting from "./Casting.jsx"
import Guessing from "./Guessing.jsx"
import Reveal from "./Reveal.jsx"
import EndExtra from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { roster: Roster, casting: Casting, guessing: Guessing, reveal: Reveal },
  screenKey: view => `${view.game.gi}`,
  EndExtra,
  tutorial,
}
