// The phrase is out: everyone votes on whether the official guess was
// right. Votes can change until one side wins; an exact split is Correct.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Title, PickRow, PickList, Name } from "../../../app/components/kit.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Page, Phrase, VoteTracker } from "./parts.jsx"

export default function Confirm() {
  const { view, act, toast, nameOf } = useRoomCtx()
  const g = view.game
  const mine = view.me ? g.votes[view.me] : undefined
  const vote = correct => act("vote", { correct }).catch(e => toast(e.message))
  const footer = view.me ? <FooterText>{mine === undefined ? "Vote above" : "Tap the other one to change your vote"}</FooterText> : null
  return (
    <Page footer={footer}>
      <Title note={<>Vote based on what <Name>{nameOf(g.turn.guesser)}</Name> said out loud.</>}>Did they guess the phrase?</Title>
      <Phrase kind="reveal" />
      {view.me && (
        <PickList mb={24}>
          <PickRow testId="vote-correct" selected={mine === true} onClick={() => vote(true)}>✅ Correct</PickRow>
          <PickRow testId="vote-incorrect" selected={mine === false} harmful onClick={() => vote(false)}>❌ Incorrect</PickRow>
        </PickList>
      )}
      <VoteTracker />
    </Page>
  )
}
