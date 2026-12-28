import Answering from "./Answering.jsx"
import Confirm from "./Confirm.jsx"
import Result from "./Result.jsx"
import EndExtra from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { answering: Answering, confirm: Confirm, result: Result },
  screenKey: view => `${view.game.ti}`,
  EndExtra,
  tutorial,
}
