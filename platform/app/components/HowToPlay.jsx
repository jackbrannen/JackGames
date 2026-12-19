// The How to play pop-up's contents: the game's animated walkthrough, when
// it has one, then the written rules.
import Tutorial from "./tutorial/Tutorial.jsx"
import RulesList from "./RulesList.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export default function HowToPlay({ gameId, tutorial }) {
  if (!tutorial) return <RulesList gameId={gameId} />
  return (
    <>
      <Tutorial tutorial={tutorial} />
      <div style={{ fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.black, color: "var(--on-mid)", marginTop: 12 }}>All the rules</div>
      <RulesList gameId={gameId} />
    </>
  )
}
