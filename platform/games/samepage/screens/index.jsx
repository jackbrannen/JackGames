import Answering from "./Answering.jsx"
import Reveal from "./Reveal.jsx"

export default {
  phases: { answering: Answering, reveal: Reveal },
  screenKey: view => view.game.round,
}
