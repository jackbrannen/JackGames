import Writing from "./Writing.jsx"
import Answering from "./Answering.jsx"
import Voting from "./Voting.jsx"
import ResultsScreen from "./ResultsScreen.jsx"
import EndExtra from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { writing: Writing, answering: Answering, voting: Voting, results: ResultsScreen },
  screenKey: view => `${view.game.phase === "writing" ? "w" : "r"}${view.game.ri}`,
  EndExtra,
  tutorial,
}
