import Writing from "./Writing.jsx"
import Assigning from "./Assigning.jsx"
import Voting from "./Voting.jsx"
import Reveal from "./Reveal.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Nm } from "./parts.jsx"
import { Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"

// Under the final scores: round by round.
function RoundByRound() {
  const { view, theme, nameOf } = useRoomCtx()
  const rounds = view.game?.history ?? []
  if (!rounds.length) return null
  return (
    <div style={{ marginTop: 32 }}>
      <Section mb={16}>Round by round</Section>
      {rounds.map((r, i) => {
        const right = Object.keys(r.votes).filter(id => r.votes[id] === r.bluffer)
        const wrong = Object.keys(r.votes).filter(id => r.votes[id] !== r.bluffer)
        return (
          <div key={i} style={{ background: theme.panel, color: theme.onPanel, padding: 16, marginBottom: 12 }}>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate, marginBottom: 10 }}>Round {i + 1}</div>
            <div style={{ background: theme.btn, color: theme.btnText, padding: "10px 14px", marginBottom: 4, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy }}>{r.text}</div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.moderate, marginBottom: 12 }}>Written by <Nm>{nameOf(r.author)}</Nm></div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, marginBottom: 4 }}><Nm>{nameOf(r.bluffer)}</Nm> bluffed with <Nm>{nameOf(r.bluffTarget)}</Nm> · fooled {wrong.length}</div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, marginBottom: 10 }}><Nm>{nameOf(r.truth)}</Nm> truthfully picked <Nm>{nameOf(r.truthTarget)}</Nm> · believed by {right.length}</div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: 0.75 }}>Spotted the bluffer: {right.length ? right.map(nameOf).join(", ") : "nobody"}</div>
          </div>
        )
      })}
    </div>
  )
}

export default {
  phases: { writing: Writing, assigning: Assigning, voting: Voting, reveal: Reveal },
  screenKey: view => `${view.game.ri}`,
  EndExtra: RoundByRound,
}
