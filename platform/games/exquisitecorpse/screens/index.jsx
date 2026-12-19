import Drawing from "./Drawing.jsx"
import Reveal from "./Reveal.jsx"
import AllChains from "./AllChains.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { drawing: Drawing, reveal: Reveal },
  screenKey: view => (view.game.phase === "drawing" ? `d${view.game.round}` : `r${view.game.ci}`),
  EndExtra: AllChains,
  tutorial,
}
