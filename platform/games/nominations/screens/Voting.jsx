// A round: the two speakers argue (with a private reminder of their role
// and target); everyone else votes on who's bluffing.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Note, Lead, Box, Big, PickRow, PickList, WaitingNote } from "../../../app/components/kit.jsx"
import { Page, Well, Speakers } from "./parts.jsx"

export default function Voting() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const r = view.game.round
  const [pick, setPick] = useState(null)
  const [shown, setShown] = useState(false)

  if (r.mine) {
    const bluff = r.mine.role === "bluffer"
    const footer = shown
      ? <FooterText>Give your speech when it's your turn.</FooterText>
      : <FooterButton onClick={async () => setShown(true)}>Show who you argue for</FooterButton>
    return (
      <Page turn={{ color: theme.accent, ink: "#000", who: "You're up", what: "Give your speech" }} footer={footer}>
        <style>{"@keyframes nom-reveal { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }"}</style>
        <Well>{r.text}</Well>
        <Title note={bluff ? "Convince everyone this is true of this person:" : "You said this fits:"}>{bluff ? "You're the bluffer" : "You're the truth-teller"}</Title>
        {shown && (
          <div style={{ animation: "nom-reveal 0.35s ease-out" }}>
            <Box kind="secret"><Big testId="target">{nameOf(r.mine.target)}</Big></Box>
          </div>
        )}
        <Note mb={24}>{bluff ? "Make them think you're NOT the bluffer by making it sound like you picked this person on your own." : "Be convincing: you score for everyone who doesn't point the finger at you."}</Note>
        <Speakers />
      </Page>
    )
  }

  if (!view.me || r.myVote) {
    return (
      <Page footer={null}>
        <Well>{r.text}</Well>
        {view.me && <WaitingNote />}
        <Speakers />
      </Page>
    )
  }

  const footer = <FooterButton onClick={() => act("vote", { target: pick })} disabled={!pick}>{pick ? `Vote for ${nameOf(pick)}` : "Pick the bluffer"}</FooterButton>
  return (
    <Page footer={footer}>
      <Well>{r.text}</Well>
      <Speakers />
      <Title note="Vote after they've given their speeches.">Who's the bluffer?</Title>
      <PickList>
        {r.speakers.map(id => <PickRow key={id} selected={pick === id} onClick={() => setPick(pick === id ? null : id)}>{nameOf(id)}</PickRow>)}
      </PickList>
    </Page>
  )
}
