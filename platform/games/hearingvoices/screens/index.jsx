import { Reveal, Live, TimeUp, EndExtra } from "./Phases.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { reveal: Reveal, live: Live, timeup: TimeUp },
  screenKey: view => `${view.game.turnNo}:${view.game.phase === "reveal" ? "r" : "p"}`,
  EndExtra,
  tutorial,
}
