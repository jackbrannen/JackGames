import Drawing from "./Drawing.jsx"
import Guessing from "./Guessing.jsx"
import Voting from "./Voting.jsx"
import ResultsScreen from "./ResultsScreen.jsx"

export default {
  phases: { drawing: Drawing, guessing: Guessing, voting: Voting, results: ResultsScreen },
  screenKey: view => `${view.game.di ?? "d"}`,
}
