import Playing from "./Playing.jsx"
import Reveal from "./Reveal.jsx"
import AllChains from "./AllChains.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { playing: Playing, reveal: Reveal },
  screenKey: view => (view.game.phase === "playing" ? `p${view.game.round}` : `r${view.game.ci}`),
  EndExtra: AllChains,
  tutorial,
}
