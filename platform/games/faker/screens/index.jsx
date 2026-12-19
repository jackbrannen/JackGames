import { Writing, Voting, Arguing, Reveal, endProposal, SIDE } from "./Phases.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, RecapBox, Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE } from "../../../app/components/styles.js"
import tutorial from "../tutorial.jsx"

// Under the final scores: every round, its take, who wrote it, everyone's
// real answer and who the faker was.
function RoundByRound() {
  const { view, theme, nameOf } = useRoomCtx()
  const rounds = view.game?.history ?? []
  if (!rounds.length) return null
  return (
    <Recap>
      {rounds.map((r, i) => {
        const by = s => Object.keys(r.sides).filter(id => r.sides[id] === s)
        return (
          <RecapCard key={i} label={<><Dim>Hot take {i + 1} · by </Dim><Strong>{nameOf(r.author)}</Strong></>}>
            <RecapBox bg={theme.btn} ink={theme.btnText} text={r.text} />
            <div data-testid="recap-round" style={{ fontSize: FONT_SIZE.small, lineHeight: 1.6, marginTop: 8 }}>
              <div><Dim>Faker: </Dim><Strong color={theme.nameInk}>{nameOf(r.faker)}</Strong></div>
              {["agree", "disagree"].map(s => (
                <div key={s}><Dim>{SIDE[s]}: </Dim>{by(s).length ? <Strong>{by(s).map(nameOf).join(", ")}</Strong> : <Dim>nobody</Dim>}</div>
              ))}
            </div>
          </RecapCard>
        )
      })}
    </Recap>
  )
}

export default {
  phases: { writing: Writing, voting: Voting, arguing: Arguing, reveal: Reveal },
  screenKey: view => `${view.game.ri}`,
  proposals: { endEarly: endProposal },
  EndExtra: RoundByRound,
  tutorial,
}
