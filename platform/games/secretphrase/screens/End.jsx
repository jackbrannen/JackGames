// Under the final score: every turn's phrase, who answered and who guessed,
// and whether the room voted it Correct.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, RecapBox, Dim, Strong } from "../../../app/components/Recap.jsx"
import { useTeam } from "./parts.jsx"

// Light marks that read on the blue boxes.
const RIGHT = "#8FE3A8"
const WRONG = "#FFB3B5"

export default function EndExtra() {
  const { view, nameOf } = useRoomCtx()
  const { label } = useTeam()
  const past = view.game?.history ?? []
  if (!past.length) return null
  const guessers = t => (t.team === "boys" ? "girls" : "boys")
  return (
    <Recap title="Turn by turn">
      {past.map((t, i) => (
        <RecapCard key={i} label={<>
          <Dim>Turn {i + 1} · </Dim><Strong>{nameOf(t.primary)}</Strong><Dim> and </Dim><Strong>{nameOf(t.secondary)}</Strong>
          <Dim> answered · </Dim><Strong>{nameOf(t.guesser)}</Strong><Dim> guessed</Dim>
        </>}>
          <RecapBox text={typeof t.phrase === "string" ? t.phrase : t.phrase?.text ?? ""}
            sub={t.correct
              ? <><Strong color={RIGHT}>✓ Got it</Strong><Dim> · +1 </Dim><Strong>{label(guessers(t))}</Strong></>
              : <><Strong color={WRONG}>✗ Missed</Strong></>} />
        </RecapCard>
      ))}
    </Recap>
  )
}
