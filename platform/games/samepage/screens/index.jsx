import Answering from "./Answering.jsx"
import Reveal, { submitProposal } from "./Reveal.jsx"
import EndExtra from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { answering: Answering, reveal: Reveal },
  proposals: { resolveRound: submitProposal },
  screenKey: view => view.game.round,
  EndExtra,
  tutorial,
}
