// Under the final scores: every question and its answers, most-picked
// first, with who wrote each and who picked it.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, RecapBox, Dim, Strong, Names } from "../../../app/components/Recap.jsx"

export default function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const rounds = view.game?.past ?? []
  if (!rounds.length) return null
  return (
    <Recap title="Question by question">
      {rounds.map((r, i) => {
        const top = Math.max(1, ...r.groups.map(gr => gr.votes))
        return (
          <RecapCard key={i} label={<><Dim>Question {i + 1} · by </Dim><Strong>{nameOf(r.question.author)}</Strong></>}>
            <RecapBox big text={r.question.text} />
            {[...r.groups].sort((a, b) => b.votes - a.votes).map(gr => (
              <RecapBox key={gr.id} bg={gr.votes === top ? theme.accent : theme.bg} ink={gr.votes === top ? theme.onAccent : undefined} text={gr.text}
                sub={<><Dim>by </Dim><Names ids={gr.authors} nameOf={nameOf} /><Dim> · </Dim>
                  {gr.voters.length ? <><Dim>picked by </Dim><Names ids={gr.voters} nameOf={nameOf} /></> : <Dim>no picks</Dim>}</>} />
            ))}
          </RecapCard>
        )
      })}
    </Recap>
  )
}
