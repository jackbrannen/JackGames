// Who wrote what and who chose it. Moves on at 50%+ ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import Results from "../../../app/components/Results.jsx"
import { rankRows } from "../../../app/components/EndScreen.jsx"
import { status } from "./parts.jsx"

export default function ResultsScreen() {
  const { view, act, me, nameOf } = useRoomCtx()
  const g = view.game
  const last = g.last
  const names = ids => ids.map(nameOf)
  const lastQuestion = g.qi + 1 >= g.total
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !me ? null : ready
    ? <FooterText>You're in. Waiting for the others.</FooterText>
    : <FooterButton onClick={() => act("ready")}>{lastQuestion ? "Show the winner" : "Next question"}</FooterButton>
  const scores = rankRows(view.players.filter(p => !p.left).map(p => ({ id: p.id, name: p.name, score: g.scores[p.id] ?? 0, likeCount: g.likeTotals[p.id] ?? 0 })))

  return (
    <Screen status={status(view)} footer={footer}>
      <Results
        question={{ text: last.question.text, authorName: nameOf(last.question.author) }}
        items={[...last.groups].sort((a, b) => b.votes - a.votes).map(gr => ({
          id: gr.id, text: gr.text, authorNames: names(gr.authors), voteCount: gr.votes,
          voterNames: names(gr.voters), isBonus: gr.authors.length > 1, likeCount: gr.likes,
        }))}
        notaCount={last.nota.length}
        skippedNames={names(last.skipped)}
        scores={scores}
      />
    </Screen>
  )
}
