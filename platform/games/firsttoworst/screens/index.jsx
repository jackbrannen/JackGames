import Writing from "./Writing.jsx"
import Ranking from "./Ranking.jsx"
import Intro from "./Intro.jsx"
import Guessing from "./Guessing.jsx"
import Reveal from "./Reveal.jsx"
import EndExtra from "./End.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { writing: Writing, ranking: Ranking, intro: Intro, guessing: Guessing, reveal: Reveal },
  screenKey: view => `${view.game.phase}${view.game.ri}`,
  EndExtra,
  tutorial,
}
