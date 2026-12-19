import Statements from "./Statements.jsx"
import Discussion from "./Discussion.jsx"
import { Revealing, Reveal } from "./Verdict.jsx"
import { Guess, Judge } from "./Caught.jsx"
import End from "./End.jsx"
import { MyWordPanel } from "./parts.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { statements: Statements, discussion: Discussion, revealing: Revealing, reveal: Reveal, guess: Guess, judge: Judge },
  screenKey: view => view.game.round,
  menuTiles: [{ id: "myword", icon: "📖", label: "My word", Panel: MyWordPanel }],
  End,
  tutorial,
}
