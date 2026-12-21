import Typing from "./Typing.jsx"
import Reveal from "./Reveal.jsx"
import EndExtra from "./End.jsx"

export default {
  phases: { typing: Typing, reveal: Reveal, pick: Reveal, wrap: Reveal },
  screenKey: view => view.game.ri,
  EndExtra,
}
