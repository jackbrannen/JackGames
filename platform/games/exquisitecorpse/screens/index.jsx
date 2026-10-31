import Drawing from "./Drawing.jsx"
import Reveal from "./Reveal.jsx"
import AllChains from "./AllChains.jsx"

export default {
  phases: { drawing: Drawing, reveal: Reveal },
  screenKey: view => (view.game.phase === "drawing" ? `d${view.game.round}` : `r${view.game.ci}`),
  EndExtra: AllChains,
}
