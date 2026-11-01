// How the turn went: the phrase, the score and the final votes. Next turn
// at 50%+.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead } from "../../../app/components/kit.jsx"
import { Page, Phrase, VoteTracker, useTeam } from "./parts.jsx"

export default function Result() {
  const { view, act } = useRoomCtx()
  const { label } = useTeam()
  const g = view.game
  const ready = view.gate?.readyIds.includes(view.me)
  const last = g.ti + 1 >= g.total
  const footer = !view.me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")}>{last ? "See the final score" : "Next turn"}</FooterButton>
  return (
    <Page footer={footer}>
      <Title testId="result-title">{g.outcome ? "They got it!" : "So close. The phrase was:"}</Title>
      <Phrase kind="reveal" label={g.outcome ? "The phrase" : "The secret phrase"} />
      <Lead>{label("boys")} {g.scores.boys} · {label("girls")} {g.scores.girls}</Lead>
      <VoteTracker final />
    </Page>
  )
}
