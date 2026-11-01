// Under the final scores: every round's question, the real answer and who
// found it, and each fake with who wrote it and who fell for it.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, RecapBox, Dim, Strong, Names } from "../../../app/components/Recap.jsx"

export default function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const rounds = view.game?.past ?? []
  if (!rounds.length) return null
  return (
    <Recap>
      {rounds.map((r, i) => (
        <RecapCard key={i} label={<><Dim>Round {i + 1} · </Dim><Strong>{nameOf(r.asker)}</Strong><Dim> asked </Dim><Strong>{nameOf(r.target)}</Strong></>}>
          <RecapBox big text={r.question} />
          <RecapBox bg={theme.good} text={r.real.text}
            sub={<><Dim>The truth · chosen by </Dim><Names ids={r.real.voters} nameOf={nameOf} /></>} />
          {[...r.fakes].sort((a, b) => b.voters.length - a.voters.length).map(f => (
            <RecapBox key={f.id} bg={theme.bg} text={f.text}
              sub={<>
                {f.authors.length > 0 && <><Dim>by </Dim><Names ids={f.authors} nameOf={nameOf} /><Dim> · </Dim></>}
                {f.voters.length ? <><Dim>fooled </Dim><Names ids={f.voters} nameOf={nameOf} /></> : <Dim>fooled nobody</Dim>}
              </>} />
          ))}
        </RecapCard>
      ))}
    </Recap>
  )
}
