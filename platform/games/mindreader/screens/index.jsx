import Typing from "./Typing.jsx"
import Reveal from "./Reveal.jsx"
import EndExtra from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { typing: Typing, reveal: Reveal, pick: Reveal, wrap: Reveal },
  screenKey: view => view.game.ri,
  EndExtra,
  tutorial,
}
