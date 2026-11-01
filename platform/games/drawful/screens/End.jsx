// Under the final scores: every drawing, its real title and who found it,
// and each fake with who wrote it and who fell for it.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, RecapBox, Dim, Strong, Names } from "../../../app/components/Recap.jsx"
import { Picture } from "./parts.jsx"

export default function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const rounds = view.game?.past ?? []
  if (!rounds.length) return null
  return (
    <Recap title="Drawing by drawing">
      {rounds.map((r, i) => (
        <RecapCard key={i} label={<><Strong>{nameOf(r.artist)}'s</Strong><Dim> drawing</Dim></>}>
          <div style={{ width: "60%" }}><Picture id={r.image} mb={0} /></div>
          <RecapBox bg={theme.good} text={r.real.text}
            sub={<><Dim>The real title · found by </Dim><Names ids={r.real.voters} nameOf={nameOf} /></>} />
          {[...r.fakes].sort((a, b) => b.voters.length - a.voters.length).map(f => (
            <RecapBox key={f.id} bg={theme.bg} text={f.text}
              sub={<><Dim>by </Dim><Names ids={f.authors} nameOf={nameOf} /><Dim> · </Dim>
                {f.voters.length ? <><Dim>fooled </Dim><Names ids={f.voters} nameOf={nameOf} /></> : <Dim>fooled nobody</Dim>}</>} />
          ))}
        </RecapCard>
      ))}
    </Recap>
  )
}
